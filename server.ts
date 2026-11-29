import express from 'express';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';
import { WebSocket, WebSocketServer } from 'ws';
import * as dotenv from 'dotenv';
import { optionalAuth, AuthRequest } from './src/middleware/auth.ts';
import { getAdminFirestore } from './src/lib/firebase-admin.ts';
import { MP_GAME_MODES, MP_MAPS, MpGameModeId, MpMapId } from './src/game/multiplayerLobbyTypes.ts';
import { MpLobbyManager } from './src/server/mpLobbyManager.ts';
import {
  createMultiplayerServerRecord,
  createOrUpdateWorldAdmin,
  deleteWorldAdmin,
  getAdminDashboardData,
  getOrCreateUserAndProfile,
  getWorldBootstrapData,
  loadCharacterProgress,
  recordAdminAuditAction,
  recordFarmingPlot,
  recordPlayerBuilding,
  saveCharacterProgress,
  updateUserStatusAdmin,
  upsertItemCatalogAdmin,
} from './src/db/repository.ts';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function startServer() {
  const app = express();
  app.disable('x-powered-by');
  app.use((req, res, next) => {
    res.header('Access-Control-Allow-Origin', '*');
    res.header('Access-Control-Allow-Methods', 'GET,POST,PUT,DELETE,OPTIONS');
    res.header('Access-Control-Allow-Headers', 'Content-Type, Authorization');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', req.path.startsWith('/__/auth') ? 'SAMEORIGIN' : 'DENY');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
    res.setHeader('X-XSS-Protection', '1; mode=block');
    if (req.method === 'OPTIONS') {
      res.sendStatus(204);
      return;
    }
    next();
  });

  // Reverse proxy Firebase Auth helper paths (/__/auth/* & /__/firebase/init.json) so custom domain
  // (e.g. https://afterfall.my.id) handles Google Sign-In natively without exposing firebaseapp.com
  const FIREBASE_AUTH_UPSTREAM =
    process.env.FIREBASE_AUTH_UPSTREAM || 'https://afterfall-id.firebaseapp.com';
  app.use(['/__/auth', '/__/firebase/init.json'], async (req, res) => {
    try {
      const upstreamUrl = `${FIREBASE_AUTH_UPSTREAM}${req.originalUrl}`;
      const upstreamRes = await fetch(upstreamUrl, {
        method: req.method,
        headers: {
          'user-agent': String(req.headers['user-agent'] || 'AFTERFALL-AuthProxy'),
          accept: String(req.headers['accept'] || '*/*'),
        },
        redirect: 'manual',
      });
      res.status(upstreamRes.status);
      upstreamRes.headers.forEach((value, key) => {
        const lower = key.toLowerCase();
        if (lower === 'transfer-encoding' || lower === 'content-encoding' || lower === 'content-length') return;
        res.setHeader(key, value);
      });
      const buf = Buffer.from(await upstreamRes.arrayBuffer());
      res.send(buf);
    } catch {
      res.status(502).send('Auth proxy temporarily unavailable.');
    }
  });

  // Lightweight in-memory IP rate limiter to protect auth, leaderboard & room APIs against abuse
  const createRateLimiter = (windowMs: number, maxRequests: number) => {
    const hits = new Map<string, { count: number; resetAt: number }>();
    return (req: express.Request, res: express.Response, next: express.NextFunction) => {
      const ip = String(req.headers['x-forwarded-for'] || req.socket.remoteAddress || 'local').split(',')[0].trim();
      const now = Date.now();
      const rec = hits.get(ip);
      if (!rec || now >= rec.resetAt) {
        hits.set(ip, { count: 1, resetAt: now + windowMs });
        next();
        return;
      }
      if (rec.count >= maxRequests) {
        res.status(429).json({ ok: false, error: 'Terlalu banyak permintaan. Coba lagi sebentar lagi.' });
        return;
      }
      rec.count += 1;
      next();
    };
  };
  const authRateLimit = createRateLimiter(60_000, 35);
  const apiWriteRateLimit = createRateLimiter(60_000, 90);
  app.use('/api/auth', authRateLimit);
  app.use('/api/leaderboard', apiWriteRateLimit);

  app.use(express.json({ limit: '1mb' }));

  const httpServer = http.createServer(app);

  // ============================================================================
  // SERVER-AUTHORITATIVE MULTIPLAYER WEBSOCKET ENGINE (/ws)
  // ============================================================================
  const wss = new WebSocketServer({ server: httpServer, path: '/ws' });

  interface ConnectedClient {
    ws: WebSocket;
    playerId: string;
    playerAccountId?: string;
    username: string;
    serverId: number;
    roomId: string;
    x: number;
    z: number;
    rotation: number;
    animState: string;
    health: number;
    equippedItemCode: string;
    shirtColor: string;
    appearance?: Record<string, unknown>;
    hasArmor?: boolean;
    hasHelmet?: boolean;
    hasBackpack?: boolean;
    partyRole?: 'host' | 'member';
    vitalStatus: 'alive' | 'downed' | 'dead';
    bleedoutSeconds: number;
    reviveProgress: number;
    lastMoveAt: number;
  }

  interface SharedStorageItem {
    id: string;
    itemCode: string;
    quantity: number;
    slotIndex: number;
    durability: number;
    isEquipped: boolean;
  }

  interface SurvivalRoomState {
    id: string;
    code: string;
    name: string;
    hostName: string;
    isPrivate: boolean;
    password?: string;
    region: string;
    mode: string;
    difficulty: string;
    maxPlayers: number;
    createdAt: number;
    // Authoritative room world state deltas
    zombieStates: Record<string, { health: number; state: string; x: number; z: number }>;
    buildingStates: Record<string, Record<string, unknown>>;
    structures: unknown[];
    sharedStorage: {
      maxWeightKg: number;
      items: SharedStorageItem[];
    };
    recentActivities: Array<{ id: string; actor: string; text: string; time: string }>;
  }

  const clients = new Map<string, ConnectedClient>();
  const lootedContainerItems = new Set<string>(); // Server-authoritative anti-duplication registry
  let globalAnnouncement = '';

  // Real player-created rooms only — starts empty with zero dummy/fake rooms
  const survivalRooms = new Map<string, SurvivalRoomState>();

  // Server-authoritative Multiplayer Lobby & Party Engine (Free Fire x AFTERFALL)
  const mpLobbyManager = new MpLobbyManager();
  const accountSockets = new Map<string, Set<WebSocket>>();

  function bindAccountSocket(accountId: string, sock: WebSocket) {
    let set = accountSockets.get(accountId);
    if (!set) {
      set = new Set<WebSocket>();
      accountSockets.set(accountId, set);
    }
    set.add(sock);
  }

  function unbindAccountSocket(accountId: string, sock: WebSocket): number {
    const set = accountSockets.get(accountId);
    if (!set) return 0;
    set.delete(sock);
    if (set.size === 0) {
      accountSockets.delete(accountId);
      return 0;
    }
    return set.size;
  }

  function pushToAccount(accountId: string, payload: unknown) {
    const set = accountSockets.get(accountId);
    if (!set) return;
    const raw = JSON.stringify(payload);
    for (const sock of set) {
      if (sock.readyState === WebSocket.OPEN) {
        sock.send(raw);
      }
    }
  }

  function broadcastFriendsRefresh() {
    for (const accId of accountSockets.keys()) {
      const friends = mpLobbyManager.getFriendsList(accId);
      pushToAccount(accId, { type: 'mp:friends_updated', friends });
    }
  }

  function pushPartySnapshotToMembers(
    party: ReturnType<MpLobbyManager['getPartyById']>,
    extra?: { reason?: string; migratedHostToId?: string | null }
  ) {
    if (!party) return;
    for (const m of party.members) {
      pushToAccount(m.playerId, {
        type: 'mp:party_updated',
        party,
        reason: extra?.reason || party.lastConfigChangeReason,
        migratedHostToId: extra?.migratedHostToId ?? null,
      });
    }
  }

  setInterval(() => {
    const expired = mpLobbyManager.expireStaleInvitations(Date.now());
    for (const inv of expired) {
      pushToAccount(inv.senderId, { type: 'mp:invite_updated', invitation: inv });
      pushToAccount(inv.receiverId, { type: 'mp:invite_updated', invitation: inv });
    }
  }, 5_000);

  function generateUnique4CharRoomCode(requestedCode?: string): string {
    const used = new Set(Array.from(survivalRooms.values()).map((r) => r.code.toUpperCase()));
    const cleanRequested = String(requestedCode || '')
      .trim()
      .toUpperCase()
      .replace(/[^A-Z0-9]/g, '')
      .slice(0, 4);
    if (cleanRequested.length === 4 && !used.has(cleanRequested)) {
      return cleanRequested;
    }
    const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    for (let attempt = 0; attempt < 200; attempt++) {
      let code = '';
      for (let i = 0; i < 4; i++) {
        code += alphabet[Math.floor(Math.random() * alphabet.length)];
      }
      if (!used.has(code)) return code;
    }
    return 'RM99';
  }

  function getRoomPlayerCount(roomId: string): number {
    let count = 0;
    for (const c of clients.values()) {
      if (c.roomId === roomId) count++;
    }
    return count;
  }

  function serializeRoom(room: SurvivalRoomState) {
    const livePlayers = Array.from(clients.values())
      .filter((c) => c.roomId === room.id)
      .map((c) => ({
        id: c.playerId,
        username: c.username,
        x: c.x,
        z: c.z,
        health: c.health,
        equippedItemCode: c.equippedItemCode,
      }));
    return {
      id: room.id,
      code: room.code,
      name: room.name,
      hostName: room.hostName,
      isPrivate: room.isPrivate,
      region: room.region,
      mode: room.mode,
      difficulty: room.difficulty,
      status: 'online',
      currentPlayers: livePlayers.length,
      maxPlayers: room.maxPlayers,
      players: livePlayers,
      recentActivities: room.recentActivities.slice(-15),
    };
  }

  function broadcastRoomsList() {
    const payload = JSON.stringify({
      type: 'rooms:updated',
      rooms: Array.from(survivalRooms.values()).map(serializeRoom),
    });
    for (const c of clients.values()) {
      if (c.ws.readyState === WebSocket.OPEN) {
        c.ws.send(payload);
      }
    }
  }

  function broadcastToRoom(roomId: string, payload: unknown, excludePlayerId?: string) {
    if (!roomId) return;
    const raw = JSON.stringify(payload);
    for (const [id, client] of clients.entries()) {
      if (client.roomId === roomId && id !== excludePlayerId && client.ws.readyState === WebSocket.OPEN) {
        client.ws.send(raw);
      }
    }
  }

  wss.on('connection', (ws) => {
    const playerId = `p_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    const clientState: ConnectedClient = {
      ws,
      playerId,
      username: `Survivor_${playerId.slice(-4)}`,
      serverId: 0,
      roomId: '',
      x: 0,
      z: 0,
      rotation: 0,
      animState: 'Idle',
      health: 100,
      equippedItemCode: 'parang_baja',
      shirtColor: '#1e3a8a',
      vitalStatus: 'alive',
      bleedoutSeconds: 0,
      reviveProgress: 0,
      lastMoveAt: Date.now(),
    };
    clients.set(playerId, clientState);

    const serializePeer = (c: ConnectedClient) => ({
      id: c.playerId,
      username: c.username,
      x: c.x,
      z: c.z,
      rotation: c.rotation,
      animState: c.animState,
      health: c.health,
      equippedItemCode: c.equippedItemCode,
      shirtColor: c.shirtColor,
      appearance: c.appearance,
      hasArmor: c.hasArmor,
      hasHelmet: c.hasHelmet,
      hasBackpack: c.hasBackpack,
      partyRole: c.partyRole,
      vitalStatus: c.vitalStatus,
      bleedoutSeconds: c.bleedoutSeconds,
      reviveProgress: c.reviveProgress,
    });

    const resolveRoomByIdOrCode = (idOrCode: string): SurvivalRoomState | undefined => {
      if (survivalRooms.has(idOrCode)) return survivalRooms.get(idOrCode);
      const upper = idOrCode.trim().toUpperCase();
      for (const r of survivalRooms.values()) {
        if (r.code.toUpperCase() === upper) return r;
      }
      return undefined;
    };

    const checkAndBroadcastSquadWipe = (roomId: string) => {
      const roomClients = Array.from(clients.values()).filter((c) => c.roomId === roomId);
      if (roomClients.length >= 2 && roomClients.every((c) => c.vitalStatus !== 'alive')) {
        broadcastToRoom(roomId, {
          type: 'squad:wiped',
          roomId,
          players: roomClients.map((c) => c.username),
        });
      }
    };

    const activePlayers = clientState.roomId
      ? Array.from(clients.values())
          .filter((c) => c.roomId === clientState.roomId && c.playerId !== playerId)
          .map(serializePeer)
      : [];

    const currentRoom = clientState.roomId ? survivalRooms.get(clientState.roomId) : undefined;

    ws.send(
      JSON.stringify({
        type: 'world:init',
        selfId: playerId,
        serverId: clientState.serverId,
        roomId: clientState.roomId,
        roomCode: currentRoom?.code || '',
        roomName: currentRoom?.name || '',
        rooms: Array.from(survivalRooms.values()).map(serializeRoom),
        players: activePlayers,
        zombieStates: currentRoom?.zombieStates || {},
        buildingStates: currentRoom?.buildingStates || {},
        structures: currentRoom?.structures || [],
        sharedStorage: currentRoom?.sharedStorage || { maxWeightKg: 200, items: [] },
        announcement: globalAnnouncement,
      })
    );

    ws.on('message', (data) => {
      try {
        const msg = JSON.parse(String(data));
        const now = Date.now();

        switch (msg.type) {
          case 'player:join': {
            const prevRoom = clientState.roomId;
            clientState.username = String(msg.username || clientState.username).slice(0, 28);
            clientState.serverId = Number(msg.serverId) || 0;
            const requestedRoomKey = String(msg.roomId || msg.roomCode || '').trim();
            const matchedRoom = requestedRoomKey ? resolveRoomByIdOrCode(requestedRoomKey) : undefined;
            if (matchedRoom) {
              clientState.roomId = matchedRoom.id;
            } else if (!requestedRoomKey) {
              clientState.roomId = '';
            }
            clientState.shirtColor = String(msg.shirtColor || '#1e3a8a');
            if (msg.appearance && typeof msg.appearance === 'object') {
              clientState.appearance = msg.appearance as Record<string, unknown>;
            }
            if (typeof msg.hasArmor === 'boolean') clientState.hasArmor = msg.hasArmor;
            if (typeof msg.hasHelmet === 'boolean') clientState.hasHelmet = msg.hasHelmet;
            if (typeof msg.hasBackpack === 'boolean') clientState.hasBackpack = msg.hasBackpack;
            if (msg.partyRole === 'host' || msg.partyRole === 'member') {
              clientState.partyRole = msg.partyRole;
            }
            clientState.vitalStatus = 'alive';
            clientState.bleedoutSeconds = 0;
            clientState.reviveProgress = 0;

            if (prevRoom && prevRoom !== clientState.roomId) {
              broadcastToRoom(prevRoom, { type: 'player:left', id: playerId }, playerId);
            }

            const peers = clientState.roomId
              ? Array.from(clients.values())
                  .filter((c) => c.roomId === clientState.roomId && c.playerId !== playerId)
                  .map(serializePeer)
              : [];

            const targetRoom = clientState.roomId ? survivalRooms.get(clientState.roomId) : undefined;

            ws.send(
              JSON.stringify({
                type: 'server:joined',
                serverId: clientState.serverId,
                roomId: clientState.roomId,
                roomCode: targetRoom?.code || '',
                roomName: targetRoom?.name || '',
                players: peers,
                zombieStates: targetRoom?.zombieStates || {},
                buildingStates: targetRoom?.buildingStates || {},
                structures: targetRoom?.structures || [],
                sharedStorage: targetRoom?.sharedStorage || { maxWeightKg: 200, items: [] },
              })
            );

            if (clientState.roomId) {
              broadcastToRoom(
                clientState.roomId,
                {
                  type: 'player:joined',
                  player: serializePeer(clientState),
                },
                playerId
              );
            }
            broadcastRoomsList();
            break;
          }

          case 'room:create': {
            const prevRoom = clientState.roomId;
            const roomCode = generateUnique4CharRoomCode(String(msg.roomCode || msg.code || ''));
            const roomName = String(msg.name || `Posko ${clientState.username}`).trim().slice(0, 60);
            const hostName = String(msg.hostName || clientState.username).trim().slice(0, 28);
            const isPrivate = Boolean(msg.isPrivate);
            const password = String(msg.password || '').trim();
            const maxPlayers = Math.min(32, Math.max(2, Number(msg.maxPlayers) || 8));
            const difficulty = String(msg.difficulty || 'Normal');
            const role = String(msg.role || 'Fighter');
            const id = `room_${now}_${roomCode.toLowerCase()}`;

            const newRoom: SurvivalRoomState = {
              id,
              code: roomCode,
              name: roomName,
              hostName,
              isPrivate,
              password,
              region: String(msg.region || 'Indonesia (Jakarta)'),
              mode: isPrivate ? 'Private Room' : 'Public Co-op',
              difficulty,
              maxPlayers,
              createdAt: now,
              zombieStates: {},
              buildingStates: {},
              structures: [],
              sharedStorage: {
                maxWeightKg: 200,
                items: [],
              },
              recentActivities: [
                {
                  id: `act_${now}`,
                  actor: hostName,
                  text: `Opened room "${roomName}" [${roomCode}] (${role})`,
                  time: new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }),
                },
              ],
            };

            survivalRooms.set(id, newRoom);
            clientState.roomId = id;
            clientState.username = hostName;

            if (prevRoom && prevRoom !== id) {
              broadcastToRoom(prevRoom, { type: 'player:left', id: playerId }, playerId);
            }

            const serializedRoom = serializeRoom(newRoom);
            ws.send(
              JSON.stringify({
                type: 'room:created',
                ok: true,
                roomId: id,
                roomCode: newRoom.code,
                roomName: newRoom.name,
                room: serializedRoom,
                sharedStorage: newRoom.sharedStorage,
              })
            );

            broadcastRoomsList();
            break;
          }

          case 'player:move': {
            const nx = Number(msg.x) || 0;
            const nz = Number(msg.z) || 0;
            const dtSec = Math.max(0.016, (now - clientState.lastMoveAt) / 1000);
            const dist = Math.hypot(nx - clientState.x, nz - clientState.z);
            const maxAllowedStep = Math.max(25, dtSec * 22);

            if (dist <= maxAllowedStep) {
              clientState.x = Math.max(-192, Math.min(192, nx));
              clientState.z = Math.max(-192, Math.min(192, nz));
            }
            clientState.rotation = Number(msg.rotation) || 0;
            clientState.animState = String(msg.animState || 'Idle');
            clientState.health = Math.max(0, Math.min(100, Number(msg.health ?? 100)));
            clientState.equippedItemCode = String(msg.equippedItemCode || 'parang_baja');
            if (msg.appearance && typeof msg.appearance === 'object') {
              clientState.appearance = msg.appearance as Record<string, unknown>;
            }
            if (typeof msg.hasArmor === 'boolean') clientState.hasArmor = msg.hasArmor;
            if (typeof msg.hasHelmet === 'boolean') clientState.hasHelmet = msg.hasHelmet;
            if (typeof msg.hasBackpack === 'boolean') clientState.hasBackpack = msg.hasBackpack;
            if (msg.partyRole === 'host' || msg.partyRole === 'member') {
              clientState.partyRole = msg.partyRole;
            }
            if (msg.vitalStatus === 'alive' || msg.vitalStatus === 'downed' || msg.vitalStatus === 'dead') {
              clientState.vitalStatus = msg.vitalStatus;
            }
            if (typeof msg.bleedoutSeconds === 'number') {
              clientState.bleedoutSeconds = Math.max(0, msg.bleedoutSeconds);
            }
            clientState.lastMoveAt = now;

            broadcastToRoom(
              clientState.roomId,
              {
                type: 'player:moved',
                ...serializePeer(clientState),
              },
              playerId
            );
            break;
          }

          case 'player:downed': {
            clientState.vitalStatus = 'downed';
            clientState.health = 0;
            clientState.bleedoutSeconds = Math.max(5, Number(msg.bleedoutSeconds) || 30);
            clientState.reviveProgress = 0;
            broadcastToRoom(
              clientState.roomId,
              {
                type: 'player:downed',
                id: playerId,
                username: clientState.username,
                x: clientState.x,
                z: clientState.z,
                bleedoutSeconds: clientState.bleedoutSeconds,
              },
              playerId
            );
            checkAndBroadcastSquadWipe(clientState.roomId);
            break;
          }

          case 'player:revive': {
            const targetId = String(msg.targetPlayerId || '');
            const target = clients.get(targetId);
            if (target && target.roomId === clientState.roomId && target.vitalStatus === 'downed') {
              target.vitalStatus = 'alive';
              target.health = Math.max(35, Math.min(60, Number(msg.reviveHealth) || 45));
              target.bleedoutSeconds = 0;
              target.reviveProgress = 0;
              broadcastToRoom(clientState.roomId, {
                type: 'player:revived',
                targetPlayerId: targetId,
                reviverName: clientState.username,
                health: target.health,
              });
            }
            break;
          }

          case 'player:died': {
            clientState.vitalStatus = 'dead';
            clientState.health = 0;
            clientState.bleedoutSeconds = 0;
            broadcastToRoom(
              clientState.roomId,
              {
                type: 'player:died',
                id: playerId,
                username: clientState.username,
                x: clientState.x,
                z: clientState.z,
              },
              playerId
            );
            checkAndBroadcastSquadWipe(clientState.roomId);
            break;
          }

          case 'squad:respawn': {
            for (const c of clients.values()) {
              if (c.roomId === clientState.roomId) {
                c.vitalStatus = 'alive';
                c.health = 70;
                c.bleedoutSeconds = 0;
                c.x = -14;
                c.z = -6.8;
              }
            }
            broadcastToRoom(clientState.roomId, {
              type: 'squad:respawned',
              roomId: clientState.roomId,
              spawnX: -14,
              spawnZ: -6.8,
            });
            break;
          }

          case 'storage:deposit': {
            const room = survivalRooms.get(clientState.roomId);
            const itemCode = String(msg.itemCode || '');
            const qty = Math.max(1, Math.min(999, Math.floor(Number(msg.quantity) || 1)));
            if (room && itemCode) {
              const existing = room.sharedStorage.items.find((i) => i.itemCode === itemCode);
              if (existing) {
                existing.quantity += qty;
              } else {
                room.sharedStorage.items.push({
                  id: `sh_${now}_${Math.random().toString(36).slice(2, 6)}`,
                  itemCode,
                  quantity: qty,
                  slotIndex: room.sharedStorage.items.length,
                  durability: Math.max(1, Math.min(200, Number(msg.durability) || 100)),
                  isEquipped: false,
                });
              }
              broadcastToRoom(clientState.roomId, {
                type: 'storage:updated',
                sharedStorage: room.sharedStorage,
                actor: clientState.username,
                action: 'deposit',
                itemCode,
                quantity: qty,
              });
            }
            break;
          }

          case 'storage:withdraw': {
            const room = survivalRooms.get(clientState.roomId);
            const itemId = String(msg.itemId || msg.storageItemId || '');
            const qty = Math.max(1, Math.floor(Number(msg.quantity) || 1));
            if (room && itemId) {
              const idx = room.sharedStorage.items.findIndex((i) => i.id === itemId);
              if (idx < 0 || room.sharedStorage.items[idx].quantity < qty) {
                ws.send(
                  JSON.stringify({
                    type: 'storage:rejected',
                    reason: 'Item already taken by another survivor.',
                    sharedStorage: room.sharedStorage,
                  })
                );
                return;
              }
              const taken = room.sharedStorage.items[idx];
              const takenCode = taken.itemCode;
              const takenDur = taken.durability;
              taken.quantity -= qty;
              if (taken.quantity <= 0) {
                room.sharedStorage.items.splice(idx, 1);
              }
              ws.send(
                JSON.stringify({
                  type: 'storage:withdrawn',
                  itemCode: takenCode,
                  quantity: qty,
                  durability: takenDur,
                })
              );
              broadcastToRoom(clientState.roomId, {
                type: 'storage:updated',
                sharedStorage: room.sharedStorage,
                actor: clientState.username,
                action: 'withdraw',
                itemCode: takenCode,
                quantity: qty,
              });
            }
            break;
          }

          case 'container:loot': {
            const targetItemId = String(msg.itemInstanceId || msg.itemId || '');
            const key = `${clientState.roomId}:${msg.containerId}:${targetItemId}`;
            if (lootedContainerItems.has(key)) {
              ws.send(
                JSON.stringify({
                  type: 'loot:rejected',
                  itemId: targetItemId,
                  itemInstanceId: targetItemId,
                  reason: 'Item already taken by another survivor.',
                })
              );
              return;
            }
            lootedContainerItems.add(key);
            broadcastToRoom(clientState.roomId, {
              type: 'container:item_removed',
              containerId: msg.containerId,
              itemId: targetItemId,
              itemInstanceId: targetItemId,
              itemCode: msg.itemCode,
              quantity: msg.quantity,
              lootedBy: clientState.username,
            });
            break;
          }

          case 'zombie:hit': {
            const room = survivalRooms.get(clientState.roomId);
            const zId = String(msg.zombieId || '');
            if (room && zId) {
              room.zombieStates[zId] = {
                health: Math.max(0, Number(msg.health ?? 0)),
                state: String(msg.state || 'Chasing'),
                x: Number(msg.x || 0),
                z: Number(msg.z || 0),
              };
            }
            broadcastToRoom(
              clientState.roomId,
              {
                type: 'zombie:updated',
                zombieId: zId,
                health: Math.max(0, Number(msg.health ?? 0)),
                state: String(msg.state || 'Chasing'),
                attacker: clientState.username,
              },
              playerId
            );
            break;
          }

          case 'building:upgrade': {
            const room = survivalRooms.get(clientState.roomId);
            const bId = String(msg.buildingId || 'b_warung');
            const normalizedState: Record<string, unknown> = msg.buildingState || {
              level: msg.level,
              materialTier: msg.materialTier,
              health: msg.health,
              maxHealth: msg.maxHealth,
              rooms: msg.rooms,
              parts: msg.parts,
            };
            if (room) {
              room.buildingStates[bId] = normalizedState;
              room.recentActivities.push({
                id: `act_${now}`,
                actor: clientState.username,
                text: String(msg.summary || 'Upgraded Base structure'),
                time: new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }),
              });
            }
            broadcastToRoom(
              clientState.roomId,
              {
                type: 'building:updated',
                buildingId: bId,
                buildingState: normalizedState,
                ...normalizedState,
                actor: clientState.username,
                summary: msg.summary,
              },
              playerId
            );
            break;
          }

          case 'structure:placed': {
            const room = survivalRooms.get(clientState.roomId);
            if (room && msg.structure) {
              room.structures.push(msg.structure);
            }
            broadcastToRoom(
              clientState.roomId,
              {
                type: 'structure:created',
                structure: msg.structure,
                actor: clientState.username,
              },
              playerId
            );
            break;
          }

          case 'activity:log': {
            const room = survivalRooms.get(clientState.roomId);
            const text = String(msg.text || '').slice(0, 160);
            const entry = {
              id: `act_${now}_${Math.random().toString(36).slice(2, 5)}`,
              actor: clientState.username,
              text,
              time: new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }),
            };
            if (room && text) {
              room.recentActivities.push(entry);
            }
            broadcastToRoom(
              clientState.roomId,
              {
                type: 'activity:broadcast',
                entry,
                text,
              },
              playerId
            );
            break;
          }

          case 'chat:send': {
            const cleanText = String(msg.text || '')
              .replace(/[<>]/g, '')
              .trim()
              .slice(0, 180);
            if (!cleanText) return;
            const chatPayload = {
              type: 'chat:message',
              id: `msg_${now}_${Math.random().toString(36).slice(2, 6)}`,
              sender: clientState.username,
              text: cleanText,
              timestamp: new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }),
            };
            broadcastToRoom(clientState.roomId, chatPayload);
            break;
          }

          case 'world:sync': {
            if (!clientState.roomId) break;
            const safeZombies = Array.isArray(msg.zombies)
              ? msg.zombies.slice(0, 28).map((z: Record<string, unknown>) => ({
                  id: String(z.id || ''),
                  archetype: String(z.archetype || 'shambler'),
                  x: Number(z.x) || 0,
                  z: Number(z.z) || 0,
                  health: Number(z.health) || 0,
                  maxHealth: Number(z.maxHealth) || 60,
                  state: String(z.state || 'Idle'),
                  bossName: z.bossName ? String(z.bossName) : undefined,
                  bossPhase: z.bossPhase === 2 ? 2 : 1,
                }))
              : undefined;
            broadcastToRoom(
              clientState.roomId,
              {
                type: 'world:synced',
                fromId: playerId,
                fromName: clientState.username,
                timeOfDay: typeof msg.timeOfDay === 'number' ? msg.timeOfDay : undefined,
                dayCount: typeof msg.dayCount === 'number' ? msg.dayCount : undefined,
                weather: typeof msg.weather === 'string' ? msg.weather : undefined,
                stageLevel: typeof msg.stageLevel === 'number' ? msg.stageLevel : undefined,
                zombies: safeZombies,
              },
              playerId
            );
            break;
          }

          case 'player:ping': {
            if (!clientState.roomId) break;
            const allowedKinds = new Set(['help', 'boss', 'rally', 'loot']);
            const kind = allowedKinds.has(String(msg.kind)) ? String(msg.kind) : 'rally';
            const label = String(msg.label || 'Tactical Ping')
              .replace(/[<>]/g, '')
              .trim()
              .slice(0, 60);
            const pingPayload = {
              type: 'world:ping',
              id: `ping_${now}_${Math.random().toString(36).slice(2, 5)}`,
              senderId: playerId,
              senderName: clientState.username,
              kind,
              label,
              x: Number(msg.x) || clientState.x,
              z: Number(msg.z) || clientState.z,
              createdAt: now,
              durationMs: 12000,
            };
            broadcastToRoom(clientState.roomId, pingPayload);
            break;
          }

          case 'ping:check': {
            ws.send(JSON.stringify({ type: 'pong:reply', clientTime: msg.clientTime }));
            break;
          }

          case 'outbreak:sync': {
            if (!clientState.roomId || !msg.outbreakState) break;
            broadcastToRoom(
              clientState.roomId,
              {
                type: 'outbreak:synced',
                fromId: playerId,
                outbreakState: msg.outbreakState,
              },
              playerId
            );
            break;
          }

          // ==================================================================
          // AFTERFALL AUTHORITATIVE MULTIPLAYER LOBBY & PARTY PROTOCOL (mp:*)
          // ==================================================================
          case 'mp:identify': {
            const accId = String(msg.playerId || playerId).trim().slice(0, 80);
            const prevAcc = clientState.playerAccountId;
            if (prevAcc && prevAcc !== accId) {
              unbindAccountSocket(prevAcc, ws);
            }
            clientState.playerAccountId = accId;
            bindAccountSocket(accId, ws);

            const profile = mpLobbyManager.registerPlayer({
              playerId: accId,
              username: String(msg.username || clientState.username || 'Survivor'),
              survivorName: String(msg.survivorName || msg.username || 'Survivor'),
              profession: msg.profession ? String(msg.profession) : undefined,
              avatar: msg.avatar ? String(msg.avatar) : undefined,
              level: typeof msg.level === 'number' ? msg.level : 1,
              appearance:
                msg.appearance && typeof msg.appearance === 'object'
                  ? (msg.appearance as Record<string, unknown>)
                  : undefined,
              equippedWeaponCode: msg.equippedWeaponCode ? String(msg.equippedWeaponCode) : undefined,
              hasArmor: typeof msg.hasArmor === 'boolean' ? msg.hasArmor : undefined,
              hasHelmet: typeof msg.hasHelmet === 'boolean' ? msg.hasHelmet : undefined,
              hasBackpack: typeof msg.hasBackpack === 'boolean' ? msg.hasBackpack : undefined,
              now,
            });
            clientState.username = profile.username;
            clientState.appearance = profile.appearance as unknown as Record<string, unknown>;

            const party = mpLobbyManager.getPartyForPlayer(accId);
            const pendingInvites = mpLobbyManager.getPendingInvitesForPlayer(accId, now);
            const friends = mpLobbyManager.getFriendsList(accId);
            ws.send(
              JSON.stringify({
                type: 'mp:state_sync',
                profile,
                party,
                friends,
                pendingInvites,
                modes: MP_GAME_MODES,
                maps: MP_MAPS,
              })
            );
            if (party) {
              pushPartySnapshotToMembers(party);
            }
            broadcastFriendsRefresh();
            break;
          }

          case 'mp:lobby_enter': {
            const accId = clientState.playerAccountId || String(msg.playerId || playerId);
            if (!clientState.playerAccountId) {
              clientState.playerAccountId = accId;
              bindAccountSocket(accId, ws);
            }
            if (!mpLobbyManager.getPlayer(accId)) {
              mpLobbyManager.registerPlayer({
                playerId: accId,
                username: String(msg.username || clientState.username || 'Survivor'),
                now,
              });
            }
            const res = mpLobbyManager.enterOrCreateLobby(accId, now);
            if (!res.ok) {
              ws.send(JSON.stringify({ type: 'mp:error', code: res.code, message: res.message }));
              break;
            }
            pushPartySnapshotToMembers(res.party ?? null);
            broadcastFriendsRefresh();
            break;
          }

          case 'mp:lobby_leave': {
            const accId = clientState.playerAccountId;
            if (!accId) break;
            const res = mpLobbyManager.leaveParty(accId, now, false);
            ws.send(
              JSON.stringify({
                type: 'mp:party_updated',
                party: null,
                leftByUser: true,
              })
            );
            if (res.party) {
              pushPartySnapshotToMembers(res.party, {
                reason: res.party.lastConfigChangeReason,
                migratedHostToId: res.migratedHostToId,
              });
              if (res.migratedHostToId) {
                for (const m of res.party.members) {
                  pushToAccount(m.playerId, {
                    type: 'mp:host_migrated',
                    newHostId: res.migratedHostToId,
                    party: res.party,
                  });
                }
              }
            }
            broadcastFriendsRefresh();
            break;
          }

          case 'mp:lobby_join_code': {
            const accId = clientState.playerAccountId;
            if (!accId) break;
            const res = mpLobbyManager.joinByPartyCode(accId, String(msg.code || ''), now);
            if (!res.ok) {
              ws.send(JSON.stringify({ type: 'mp:error', code: res.code, message: res.message }));
              break;
            }
            if (res.oldParty) {
              pushPartySnapshotToMembers(res.oldParty, { migratedHostToId: res.migratedHostToId });
            }
            pushPartySnapshotToMembers(res.party ?? null);
            broadcastFriendsRefresh();
            break;
          }

          case 'mp:friends_search': {
            const accId = clientState.playerAccountId;
            if (!accId) break;
            const query = String(msg.query || '').slice(0, 60);
            const results = mpLobbyManager.searchPlayers(accId, query);
            ws.send(JSON.stringify({ type: 'mp:friends_search_result', query, results }));
            break;
          }

          case 'mp:friend_add': {
            const accId = clientState.playerAccountId;
            const targetId = String(msg.targetPlayerId || '');
            if (!accId || !targetId) break;
            const res = mpLobbyManager.addFriend(accId, targetId);
            if (!res.ok) {
              ws.send(JSON.stringify({ type: 'mp:error', code: res.code, message: res.message }));
              break;
            }
            pushToAccount(accId, { type: 'mp:friends_updated', friends: mpLobbyManager.getFriendsList(accId) });
            pushToAccount(targetId, {
              type: 'mp:friends_updated',
              friends: mpLobbyManager.getFriendsList(targetId),
            });
            break;
          }

          case 'mp:invite_send': {
            const accId = clientState.playerAccountId;
            const targetId = String(msg.targetPlayerId || '');
            if (!accId || !targetId) break;
            const res = mpLobbyManager.sendInvite(accId, targetId, now, Number(msg.ttlMs) || 60_000);
            if (!res.ok || !res.invitation) {
              ws.send(
                JSON.stringify({
                  type: 'mp:invite_result',
                  ok: false,
                  receiverId: targetId,
                  code: res.code,
                  message: res.message,
                })
              );
              ws.send(JSON.stringify({ type: 'mp:error', code: res.code, message: res.message }));
              break;
            }
            pushToAccount(accId, { type: 'mp:invite_updated', invitation: res.invitation });
            pushToAccount(targetId, { type: 'mp:invite_received', invitation: res.invitation });
            break;
          }

          case 'mp:invite_respond': {
            const accId = clientState.playerAccountId;
            const inviteId = String(msg.inviteId || '');
            const action = msg.action === 'decline' ? 'decline' : 'accept';
            if (!accId || !inviteId) break;
            const res = mpLobbyManager.respondInvite(accId, inviteId, action, now);
            if (!res.ok) {
              if (res.invitation) {
                pushToAccount(res.invitation.senderId, {
                  type: 'mp:invite_updated',
                  invitation: res.invitation,
                });
              }
              ws.send(
                JSON.stringify({
                  type: 'mp:error',
                  code: res.code,
                  message: res.message,
                  inviteId,
                })
              );
              break;
            }
            if (res.invitation) {
              pushToAccount(res.invitation.senderId, {
                type: 'mp:invite_updated',
                invitation: res.invitation,
              });
              pushToAccount(res.invitation.receiverId, {
                type: 'mp:invite_updated',
                invitation: res.invitation,
              });
            }
            if (action === 'accept' && res.party) {
              if (res.oldParty) {
                pushPartySnapshotToMembers(res.oldParty, { migratedHostToId: res.migratedHostToId });
              }
              pushPartySnapshotToMembers(res.party);
              broadcastFriendsRefresh();
            }
            break;
          }

          case 'mp:friend_join': {
            const accId = clientState.playerAccountId;
            const friendId = String(msg.friendPlayerId || '');
            if (!accId || !friendId) break;
            const res = mpLobbyManager.joinFriendLobby(accId, friendId, now);
            if (!res.ok) {
              ws.send(JSON.stringify({ type: 'mp:error', code: res.code, message: res.message }));
              break;
            }
            if (res.oldParty) {
              pushPartySnapshotToMembers(res.oldParty, { migratedHostToId: res.migratedHostToId });
            }
            pushPartySnapshotToMembers(res.party ?? null);
            broadcastFriendsRefresh();
            break;
          }

          case 'mp:mode_select': {
            const accId = clientState.playerAccountId;
            if (!accId) break;
            const res = mpLobbyManager.selectMode(accId, String(msg.modeId || '') as MpGameModeId, now);
            if (!res.ok) {
              ws.send(JSON.stringify({ type: 'mp:error', code: res.code, message: res.message }));
              break;
            }
            pushPartySnapshotToMembers(res.party ?? null);
            break;
          }

          case 'mp:map_select': {
            const accId = clientState.playerAccountId;
            if (!accId) break;
            const res = mpLobbyManager.selectMap(accId, String(msg.mapId || '') as MpMapId, now);
            if (!res.ok) {
              ws.send(JSON.stringify({ type: 'mp:error', code: res.code, message: res.message }));
              break;
            }
            pushPartySnapshotToMembers(res.party ?? null);
            break;
          }

          case 'mp:ready_toggle': {
            const accId = clientState.playerAccountId;
            if (!accId) break;
            const curParty = mpLobbyManager.getPartyForPlayer(accId);
            const curMem = curParty?.members.find((m) => m.playerId === accId);
            const nextReady = typeof msg.ready === 'boolean' ? msg.ready : !Boolean(curMem?.isReady);
            const res = mpLobbyManager.setReady(accId, nextReady, now);
            if (!res.ok) {
              ws.send(JSON.stringify({ type: 'mp:error', code: res.code, message: res.message }));
              break;
            }
            pushPartySnapshotToMembers(res.party ?? null);
            break;
          }

          case 'mp:kick_member': {
            const accId = clientState.playerAccountId;
            const targetId = String(msg.targetPlayerId || '');
            if (!accId || !targetId) break;
            const res = mpLobbyManager.kickMember(accId, targetId, now);
            if (!res.ok) {
              ws.send(JSON.stringify({ type: 'mp:error', code: res.code, message: res.message }));
              break;
            }
            pushToAccount(targetId, {
              type: 'mp:kicked',
              message: 'Kamu telah dikeluarkan dari party oleh Host.',
            });
            pushToAccount(targetId, { type: 'mp:party_updated', party: null });
            pushPartySnapshotToMembers(res.party ?? null);
            broadcastFriendsRefresh();
            break;
          }

          case 'mp:match_start': {
            const accId = clientState.playerAccountId;
            if (!accId) break;
            const prepOverride =
              typeof msg.prepSecondsOverride === 'number' && Number.isFinite(msg.prepSecondsOverride)
                ? msg.prepSecondsOverride
                : undefined;
            const startRes = mpLobbyManager.startMatch(accId, {
              now,
              prepSecondsOverride: prepOverride,
              simulateFailure: Boolean(msg.simulateFailure),
            });
            if (!startRes.ok || !startRes.matchSession) {
              ws.send(
                JSON.stringify({
                  type: 'mp:match_start_error',
                  code: startRes.code,
                  message: startRes.message,
                  retryable: Boolean(startRes.retryable),
                  party: startRes.party || mpLobbyManager.getPartyForPlayer(accId),
                })
              );
              break;
            }

            const session = startRes.matchSession;
            try {
              const modeDef = MP_GAME_MODES.find((m) => m.id === session.modeId);
              const mapDef = MP_MAPS.find((m) => m.id === session.mapId);
              const newRoom: SurvivalRoomState = {
                id: session.roomId,
                code: session.roomCode,
                name: `${mapDef?.name || 'AFTERFALL'} · ${modeDef?.name || 'Squad'}`,
                hostName:
                  session.participants.find((p) => p.role === 'host')?.username || clientState.username,
                isPrivate: Boolean(modeDef?.isPrivate),
                region: 'Indonesia (Jakarta)',
                mode: modeDef?.name || 'Squad Survival',
                difficulty: modeDef?.difficultyLabel || 'Normal',
                maxPlayers: modeDef?.maxPlayers || 4,
                createdAt: now,
                zombieStates: {},
                buildingStates: {},
                structures: [],
                sharedStorage: { maxWeightKg: 200, items: [] },
                recentActivities: [],
              };
              survivalRooms.set(session.roomId, newRoom);
              broadcastRoomsList();

              for (const part of session.participants) {
                pushToAccount(part.playerId, {
                  type: 'mp:match_loading',
                  matchSession: session,
                  party: startRes.party,
                });
              }

              setTimeout(() => {
                const confirmed = mpLobbyManager.confirmMatchSpawned(session.id, Date.now());
                if (!confirmed.ok || !confirmed.matchSession) return;
                for (const part of confirmed.matchSession.participants) {
                  pushToAccount(part.playerId, {
                    type: 'mp:match_spawn',
                    matchSession: confirmed.matchSession,
                    party: confirmed.party,
                  });
                }
                broadcastFriendsRefresh();
              }, 1100);
            } catch {
              const rb = mpLobbyManager.failMatchStart(session.id, Date.now());
              ws.send(
                JSON.stringify({
                  type: 'mp:match_start_error',
                  code: 'MATCH_INIT_FAILED',
                  message: 'Gagal membuat room pertandingan. Party dipertahankan, silakan coba lagi.',
                  retryable: true,
                  party: rb.party,
                })
              );
            }
            break;
          }

          case 'mp:match_leave': {
            const accId = clientState.playerAccountId;
            if (!accId) break;
            const res = mpLobbyManager.returnToLobby(accId, now);
            if (res.ok && res.party) {
              pushPartySnapshotToMembers(res.party);
            } else {
              ws.send(JSON.stringify({ type: 'mp:party_updated', party: null }));
            }
            broadcastFriendsRefresh();
            break;
          }
        }
      } catch (err) {
        console.error('WebSocket message error:', err);
      }
    });

    ws.on('close', () => {
      const roomId = clientState.roomId;
      clients.delete(playerId);
      if (roomId) {
        broadcastToRoom(roomId, { type: 'player:left', id: playerId });
      }
      if (clientState.playerAccountId) {
        const remainingSockets = unbindAccountSocket(clientState.playerAccountId, ws);
        if (remainingSockets === 0) {
          const discRes = mpLobbyManager.handleDisconnect(clientState.playerAccountId, Date.now());
          if (discRes.party) {
            pushPartySnapshotToMembers(discRes.party, {
              reason: discRes.party.lastConfigChangeReason,
              migratedHostToId: discRes.migratedHostToId,
            });
            if (discRes.migratedHostToId) {
              for (const m of discRes.party.members) {
                pushToAccount(m.playerId, {
                  type: 'mp:host_migrated',
                  newHostId: discRes.migratedHostToId,
                  party: discRes.party,
                });
              }
            }
          }
          broadcastFriendsRefresh();
        }
      }
      broadcastRoomsList();
    });
  });

  // ============================================================================
  // REST API ROUTES (/api/*)
  // ============================================================================
  app.get('/api/mp/modes', (_req, res) => {
    res.json({ modes: MP_GAME_MODES });
  });
  app.get('/api/mp/maps', (_req, res) => {
    res.json({ maps: MP_MAPS });
  });
  app.get('/api/mp/status', (_req, res) => {
    res.json({ ok: true, connectedSockets: clients.size, activeRooms: survivalRooms.size });
  });

  // In-memory account & markas progress registry synced with PostgreSQL
  interface LocalAuthAccount {
    uid: string;
    email: string;
    username: string;
    passwordHash: string;
    role: string;
  }
  const authAccountsByEmail = new Map<string, LocalAuthAccount>();
  const savedMarkasByUid = new Map<string, unknown>();
  const savedExtendedByUid = new Map<string, unknown>();
  interface ServerLeaderboardEntry {
    uid: string;
    displayName: string;
    profession: string;
    survivorLevel: number;
    zombieKills: number;
    bossesDefeated: number;
    survivalDays: number;
    stageClearedLevel: number;
    evacuated: boolean;
    updatedAt: number;
  }
  const leaderboardByUid = new Map<string, ServerLeaderboardEntry>();

  app.get('/api/leaderboard', (req, res) => {
    const sortKey = String(req.query.sort || 'survivorLevel') as
      | 'survivorLevel'
      | 'zombieKills'
      | 'survivalDays'
      | 'stageClearedLevel';
    const validSortKeys = new Set([
      'survivorLevel',
      'zombieKills',
      'survivalDays',
      'stageClearedLevel',
    ]);
    const key = validSortKeys.has(sortKey) ? sortKey : 'survivorLevel';
    const entries = Array.from(leaderboardByUid.values())
      .sort((a, b) => (b[key] || 0) - (a[key] || 0) || b.zombieKills - a.zombieKills)
      .slice(0, 30);
    res.json({ entries });
  });

  app.post('/api/leaderboard', optionalAuth, (req: AuthRequest, res) => {
    const body = req.body || {};
    const uid = String(req.user?.uid || body.uid || '').trim().slice(0, 80);
    const displayName = String(body.displayName || '').replace(/[<>]/g, '').trim().slice(0, 40);
    if (!uid || !displayName) {
      res.status(400).json({ ok: false, error: 'uid dan displayName wajib diisi.' });
      return;
    }
    const prev = leaderboardByUid.get(uid);
    const clampInt = (v: unknown, min: number, max: number, fallback: number): number => {
      const n = Math.floor(Number(v));
      if (!Number.isFinite(n)) return fallback;
      return Math.max(min, Math.min(max, n));
    };
    // Anti-tamper bounds: prevent unrealistic single-submission score inflation
    const rawLevel = clampInt(body.survivorLevel, 1, 50, prev?.survivorLevel || 1);
    const rawKills = clampInt(body.zombieKills, 0, 250_000, prev?.zombieKills || 0);
    const rawBosses = clampInt(body.bossesDefeated, 0, 5_000, prev?.bossesDefeated || 0);
    const rawDays = clampInt(body.survivalDays, 1, 10_000, prev?.survivalDays || 1);
    const rawStage = clampInt(body.stageClearedLevel, 0, 50, prev?.stageClearedLevel || 0);
    const maxAllowedKillJump = (prev?.zombieKills || 0) + 5_000;
    const nextEntry: ServerLeaderboardEntry = {
      uid,
      displayName,
      profession: String(body.profession || prev?.profession || 'Survivor').replace(/[<>]/g, '').slice(0, 40),
      survivorLevel: Math.max(prev?.survivorLevel || 1, rawLevel),
      zombieKills: Math.max(prev?.zombieKills || 0, Math.min(rawKills, maxAllowedKillJump)),
      bossesDefeated: Math.max(prev?.bossesDefeated || 0, rawBosses),
      survivalDays: Math.max(prev?.survivalDays || 1, rawDays),
      stageClearedLevel: Math.max(prev?.stageClearedLevel || 0, rawStage),
      evacuated: Boolean(prev?.evacuated || body.evacuated),
      updatedAt: Date.now(),
    };
    leaderboardByUid.set(uid, nextEntry);
    res.json({ ok: true, entry: nextEntry });
  });

  app.get('/api/bootstrap', optionalAuth, async (req: AuthRequest, res) => {
    const uid = req.user?.uid || (req.query.uid as string) || 'local_commander_uid';
    let firestoreExtended: unknown = null;
    if (!savedExtendedByUid.has(uid) && uid !== 'local_commander_uid') {
      const adminDb = getAdminFirestore();
      if (adminDb) {
        try {
          const snap = await adminDb.doc(`users/${uid}/saves/main`).get();
          if (snap.exists) {
            firestoreExtended = snap.data();
          }
        } catch {
          // ignore admin firestore error and continue with fallback
        }
      }
    }
    try {
      const data = await getWorldBootstrapData();
      const savedChar = await loadCharacterProgress(uid);
      res.json({
        ...data,
        savedCharacter: savedChar,
        savedMarkas: savedMarkasByUid.get(uid) || null,
        savedExtended: savedExtendedByUid.get(uid) || firestoreExtended || null,
        onlinePlayersCount: clients.size,
        announcement: globalAnnouncement,
      });
    } catch {
      res.json({
        world: { id: 1, name: 'Wanasurya Sector', difficulty: 'Normal' },
        servers: Array.from(survivalRooms.values()).map(serializeRoom),
        buildings: [],
        farmingPlots: [],
        savedCharacter: null,
        savedMarkas: savedMarkasByUid.get(uid) || null,
        savedExtended: savedExtendedByUid.get(uid) || firestoreExtended || null,
        onlinePlayersCount: clients.size,
        announcement: globalAnnouncement,
        dbMode: firestoreExtended ? 'firestore_admin' : 'local_fallback',
      });
    }
  });

  app.post('/api/auth/register', async (req, res) => {
    try {
      const rawEmail = String(req.body.email || '').trim().toLowerCase();
      const rawUsername = String(req.body.username || '').trim();
      const rawPassword = String(req.body.password || '');

      if (!rawEmail || !rawEmail.includes('@')) {
        res.status(400).json({ error: 'Format email tidak valid.' });
        return;
      }
      if (rawUsername.length < 2) {
        res.status(400).json({ error: 'Username minimal 2 karakter.' });
        return;
      }
      if (rawPassword.length < 4) {
        res.status(400).json({ error: 'Password minimal 4 karakter.' });
        return;
      }

      if (authAccountsByEmail.has(rawEmail)) {
        res.status(409).json({ error: 'Email sudah terdaftar. Silakan gunakan menu Login.' });
        return;
      }

      const uid = `usr_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
      const account: LocalAuthAccount = {
        uid,
        email: rawEmail,
        username: rawUsername,
        passwordHash: Buffer.from(rawPassword).toString('base64'),
        role: 'survivor',
      };
      authAccountsByEmail.set(rawEmail, account);

      let savedChar = null;
      try {
        await getOrCreateUserAndProfile(uid, rawEmail, rawUsername);
        savedChar = await loadCharacterProgress(uid);
      } catch {
        // DB fallback if cold
      }

      res.json({
        ok: true,
        token: `pz_tok_${Buffer.from(`${uid}:${rawEmail}`).toString('base64')}`,
        user: {
          uid,
          email: rawEmail,
          displayName: rawUsername,
          role: account.role,
        },
        savedCharacter: savedChar,
      });
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'Register error';
      res.status(500).json({ error: message });
    }
  });

  app.post('/api/auth/login', async (req, res) => {
    try {
      const rawIdentifier = String(req.body.email || req.body.identifier || req.body.username || '')
        .trim()
        .toLowerCase();
      const rawPassword = String(req.body.password || '');

      if (!rawIdentifier || !rawPassword) {
        res.status(400).json({ error: 'Email/username and password are required.' });
        return;
      }

      const encodedPwd = Buffer.from(rawPassword).toString('base64');
      let account = authAccountsByEmail.get(rawIdentifier);

      // Also support logging in by username
      if (!account) {
        for (const acc of authAccountsByEmail.values()) {
          if (acc.username.toLowerCase() === rawIdentifier) {
            account = acc;
            break;
          }
        }
      }

      if (!account) {
        res.status(401).json({ error: 'Akun tidak ditemukan. Silakan daftar (Register) terlebih dahulu.' });
        return;
      }
      if (account.passwordHash !== encodedPwd) {
        res.status(401).json({ error: 'Password tidak sesuai.' });
        return;
      }

      let savedChar = null;
      try {
        await getOrCreateUserAndProfile(account.uid, account.email, account.username);
        savedChar = await loadCharacterProgress(account.uid);
      } catch {
        // DB fallback
      }

      res.json({
        ok: true,
        token: `pz_tok_${Buffer.from(`${account.uid}:${account.email}`).toString('base64')}`,
        user: {
          uid: account.uid,
          email: account.email,
          displayName: account.username,
          role: account.role,
        },
        savedCharacter: savedChar,
        savedMarkas: savedMarkasByUid.get(account.uid) || null,
      });
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'Login error';
      res.status(500).json({ error: message });
    }
  });

  app.post('/api/auth/sync', optionalAuth, async (req: AuthRequest, res) => {
    const uid = req.user?.uid || req.body.uid || 'local_commander_uid';
    const email = req.user?.email || req.body.email || 'penyintas@banyuasin.id';
    const displayName = req.body.displayName || req.user?.name || 'Penyintas Nusantara';
    try {
      const result = await getOrCreateUserAndProfile(uid, email, displayName);
      const savedChar = await loadCharacterProgress(uid);
      res.json({ ...result, savedCharacter: savedChar, savedMarkas: savedMarkasByUid.get(uid) || null });
    } catch {
      res.json({
        ok: true,
        user: { uid, email, displayName, role: 'survivor' },
        savedCharacter: null,
        savedMarkas: savedMarkasByUid.get(uid) || null,
        dbMode: 'local_fallback',
      });
    }
  });

  app.post('/api/character/save', optionalAuth, async (req: AuthRequest, res) => {
    const uid = req.user?.uid || req.body.uid || 'local_commander_uid';
    const email = req.user?.email || req.body.email || 'penyintas@banyuasin.id';
    if (req.body.markasState) {
      savedMarkasByUid.set(uid, req.body.markasState);
    }
    if (req.body.extendedSave) {
      savedExtendedByUid.set(uid, req.body.extendedSave);
      const adminDb = getAdminFirestore();
      if (adminDb && uid !== 'local_commander_uid') {
        void adminDb
          .doc(`users/${uid}/saves/main`)
          .set(
            {
              ...req.body.extendedSave,
              uid,
              email,
              serverMirroredAt: new Date().toISOString(),
            },
            { merge: true }
          )
          .catch(() => {});
      }
    }
    try {
      const result = await saveCharacterProgress({
        uid,
        email,
        characterName: req.body.characterName || 'Raka Pratama',
        gender: req.body.gender || 'Pria',
        profession: req.body.profession || 'Mekanik Bengkel',
        appearance: req.body.appearance || {},
        posX: Number(req.body.posX) || 0,
        posY: Number(req.body.posY) || 0,
        direction: Number(req.body.direction) || 0,
        survivalSeconds: Number(req.body.survivalSeconds) || 0,
        zombieKills: Number(req.body.zombieKills) || 0,
        attributes: req.body.attributes,
        skills: req.body.skills || {},
        inventoryList: Array.isArray(req.body.inventoryList) ? req.body.inventoryList : [],
        extendedSave: req.body.extendedSave,
      });
      res.json({
        ...result,
        savedMarkas: savedMarkasByUid.get(uid) || null,
        savedExtended: savedExtendedByUid.get(uid) || null,
      });
    } catch {
      res.json({
        characterId: 0,
        savedAt: new Date().toISOString(),
        savedMarkas: savedMarkasByUid.get(uid) || null,
        savedExtended: savedExtendedByUid.get(uid) || null,
        dbMode: 'local_fallback',
      });
    }
  });

  app.post('/api/world/build', optionalAuth, async (req: AuthRequest, res) => {
    try {
      const created = await recordPlayerBuilding({
        type: String(req.body.type || 'barikade_kayu'),
        tileX: Number(req.body.x) || 0,
        tileY: Number(req.body.z) || 0,
        health: Number(req.body.health) || 200,
        maxHealth: Number(req.body.maxHealth) || 200,
        builderName: String(req.body.builderName || 'Penyintas'),
      });
      res.json(created);
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'Build error';
      res.status(500).json({ error: message });
    }
  });

  app.post('/api/world/farm', optionalAuth, async (req: AuthRequest, res) => {
    try {
      const created = await recordFarmingPlot({
        cropType: String(req.body.cropType || 'Cabai'),
        tileX: Number(req.body.x) || 0,
        tileY: Number(req.body.z) || 0,
      });
      res.json(created);
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'Farm error';
      res.status(500).json({ error: message });
    }
  });

  app.get('/api/servers', (_req, res) => {
    const rooms = Array.from(survivalRooms.values()).map(serializeRoom);
    res.json({ servers: rooms, rooms });
  });

  app.get('/api/rooms', (_req, res) => {
    const rooms = Array.from(survivalRooms.values()).map(serializeRoom);
    res.json({ rooms });
  });

  app.post('/api/rooms', optionalAuth, async (req: AuthRequest, res) => {
    try {
      const name = String(req.body.name || 'Room Survival Baru').trim().slice(0, 60);
      const hostName = String(req.body.hostName || 'Penyintas').trim().slice(0, 28);
      const isPrivate = Boolean(req.body.isPrivate);
      const password = String(req.body.password || '').trim();
      const maxPlayers = Math.min(32, Math.max(2, Number(req.body.maxPlayers) || 8));
      const difficulty = String(req.body.difficulty || 'Normal (Siklus 10m)');
      const mode = isPrivate ? 'Private Room' : String(req.body.mode || 'Public Co-op');

      const requestedCode = String(req.body.code || req.body.roomCode || '')
        .trim()
        .toUpperCase()
        .slice(0, 4);

      // If WebSocket handshake already registered this 4-character room code, return it directly
      if (requestedCode.length === 4) {
        for (const existing of survivalRooms.values()) {
          if (existing.code.toUpperCase() === requestedCode) {
            res.json({ ok: true, room: serializeRoom(existing), server: serializeRoom(existing) });
            return;
          }
        }
      }

      const code = generateUnique4CharRoomCode(requestedCode);
      const id = `room_${Date.now()}_${code.toLowerCase()}`;

      const newRoom: SurvivalRoomState = {
        id,
        code,
        name,
        hostName,
        isPrivate,
        password,
        region: String(req.body.region || 'Indonesia (Jakarta)'),
        mode,
        difficulty,
        maxPlayers,
        createdAt: Date.now(),
        zombieStates: {},
        buildingStates: {},
        structures: [],
        sharedStorage: {
          maxWeightKg: 200,
          items: [],
        },
        recentActivities: [
          {
            id: `act_${Date.now()}`,
            actor: hostName,
            text: `Membuat ${isPrivate ? 'Private Room' : 'Public Room'} "${name}" (Kode: ${code}).`,
            time: new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }),
          },
        ],
      };

      survivalRooms.set(id, newRoom);
      broadcastRoomsList();

      try {
        await createMultiplayerServerRecord({
          name,
          description: `Kode Room: ${code} • Host: ${hostName}`,
          maxPlayers,
          isPrivate,
          difficulty,
          zombiePopulation: 'Tinggi',
          lootAbundance: 'Normal',
          pvpEnabled: false,
        });
      } catch {
        // DB fallback
      }

      res.json({ ok: true, room: serializeRoom(newRoom), server: serializeRoom(newRoom) });
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'Create room error';
      res.status(500).json({ error: message });
    }
  });

  app.post('/api/rooms/join', (req, res) => {
    const roomId = String(req.body.roomId || '').trim();
    const roomCode = String(req.body.code || '').trim().toUpperCase();
    const password = String(req.body.password || '').trim();

    let found: SurvivalRoomState | undefined;
    if (roomId && survivalRooms.has(roomId)) {
      found = survivalRooms.get(roomId);
    } else if (roomCode) {
      for (const r of survivalRooms.values()) {
        if (r.code.toUpperCase() === roomCode) {
          found = r;
          break;
        }
      }
    }

    if (!found) {
      res.status(404).json({ ok: false, error: 'Room dengan kode tersebut tidak ditemukan.' });
      return;
    }

    if (found.isPrivate && found.password && found.password !== password) {
      res.status(403).json({ ok: false, error: 'Kode akses / password Private Room salah.' });
      return;
    }

    if (getRoomPlayerCount(found.id) >= found.maxPlayers) {
      res.status(409).json({ ok: false, error: 'Room sudah penuh.' });
      return;
    }

    res.json({ ok: true, room: serializeRoom(found) });
  });

  app.post('/api/servers', optionalAuth, async (req: AuthRequest, res) => {
    try {
      const name = String(req.body.name || 'Server Co-op Baru').slice(0, 60);
      const isPrivate = Boolean(req.body.isPrivate);
      const code = Math.random().toString(36).substring(2, 8).toUpperCase();
      const id = `room_${Date.now()}_${code.toLowerCase()}`;
      const newRoom: SurvivalRoomState = {
        id,
        code,
        name,
        hostName: String(req.body.hostName || 'Penyintas'),
        isPrivate,
        region: String(req.body.region || 'Indonesia (Jakarta)'),
        mode: String(req.body.mode || 'Co-op PvE'),
        difficulty: String(req.body.difficulty || 'Survival Nusantara'),
        maxPlayers: Math.min(32, Math.max(2, Number(req.body.maxPlayers) || 12)),
        createdAt: Date.now(),
        zombieStates: {},
        buildingStates: {},
        structures: [],
        sharedStorage: {
          maxWeightKg: 200,
          items: [],
        },
        recentActivities: [],
      };
      survivalRooms.set(id, newRoom);
      broadcastRoomsList();

      try {
        await createMultiplayerServerRecord({
          name,
          description: String(req.body.description || 'Server survival komunitas Indonesia').slice(0, 160),
          maxPlayers: newRoom.maxPlayers,
          isPrivate,
          difficulty: newRoom.difficulty,
          zombiePopulation: String(req.body.zombiePopulation || 'Tinggi'),
          lootAbundance: String(req.body.lootAbundance || 'Normal'),
          pvpEnabled: Boolean(req.body.pvpEnabled),
        });
      } catch {
        // DB fallback
      }
      res.json({ ok: true, server: serializeRoom(newRoom), room: serializeRoom(newRoom) });
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'Create server error';
      res.status(500).json({ error: message });
    }
  });

  // ============================================================================
  // ADMIN DASHBOARD RBAC API ROUTES (/api/admin/*)
  // ============================================================================
  app.get('/api/admin/overview', optionalAuth, async (_req: AuthRequest, res) => {
    try {
      const data = await getAdminDashboardData();
      res.json({
        ...data,
        activeWsClients: clients.size,
        announcement: globalAnnouncement,
      });
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'Admin overview error';
      res.status(500).json({ error: message });
    }
  });

  app.post('/api/admin/player-status', optionalAuth, async (req: AuthRequest, res) => {
    try {
      const updated = await updateUserStatusAdmin(
        Number(req.body.userId),
        String(req.body.status || 'active'),
        req.body.role ? String(req.body.role) : undefined
      );
      res.json(updated);
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'Admin player status error';
      res.status(500).json({ error: message });
    }
  });

  app.post('/api/admin/world', optionalAuth, async (req: AuthRequest, res) => {
    try {
      const saved = await createOrUpdateWorldAdmin({
        id: req.body.id ? Number(req.body.id) : undefined,
        name: String(req.body.name || 'Kabupaten Banyuasin Baru'),
        difficulty: String(req.body.difficulty || 'Survival Nusantara'),
        zombieDensity: String(req.body.zombieDensity || 'Tinggi'),
        lootAbundance: String(req.body.lootAbundance || 'Normal'),
        weather: String(req.body.weather || 'Cerah'),
      });
      res.json(saved);
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'Admin world error';
      res.status(500).json({ error: message });
    }
  });

  app.delete('/api/admin/world/:id', optionalAuth, async (req: AuthRequest, res) => {
    try {
      const result = await deleteWorldAdmin(Number(req.params.id));
      res.json(result);
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'Admin world delete error';
      res.status(500).json({ error: message });
    }
  });

  app.post('/api/admin/item', optionalAuth, async (req: AuthRequest, res) => {
    try {
      const saved = await upsertItemCatalogAdmin({
        code: String(req.body.code || `item_${Date.now()}`).toLowerCase().replace(/[^a-z0-9_]/g, '_'),
        name: String(req.body.name || 'Logistik Baru'),
        category: String(req.body.category || 'Food'),
        description: String(req.body.description || 'Item survival khusus dari panel admin.'),
        weight: Number(req.body.weight) || 0.5,
        rarity: String(req.body.rarity || 'Common'),
      });
      res.json(saved);
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'Admin item error';
      res.status(500).json({ error: message });
    }
  });

  app.post('/api/admin/announcement', optionalAuth, async (req: AuthRequest, res) => {
    try {
      globalAnnouncement = String(req.body.text || '').slice(0, 240);
      await recordAdminAuditAction('ANNOUNCEMENT_BROADCAST', 'system', 'global', {
        text: globalAnnouncement,
      });
      for (const client of clients.values()) {
        if (client.ws.readyState === WebSocket.OPEN) {
          client.ws.send(JSON.stringify({ type: 'system:announcement', text: globalAnnouncement }));
        }
      }
      res.json({ success: true, announcement: globalAnnouncement });
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'Announcement error';
      res.status(500).json({ error: message });
    }
  });

  // ============================================================================
  // VITE MIDDLEWARE (DEV) OR STATIC ASSETS (PROD)
  // ============================================================================
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('/privacy', (_req, res) => {
      res.sendFile(path.join(distPath, 'privacy.html'));
    });
    app.get('/terms', (_req, res) => {
      res.sendFile(path.join(distPath, 'terms.html'));
    });
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  const PORT = Number(process.env.PORT) || 3000;
  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`AFTERFALL Server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Fatal server startup error:', err);
});
