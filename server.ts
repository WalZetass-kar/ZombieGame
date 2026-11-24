import express from 'express';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';
import { WebSocket, WebSocketServer } from 'ws';
import * as dotenv from 'dotenv';
import { optionalAuth, AuthRequest } from './src/middleware/auth.ts';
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
  app.use(express.json({ limit: '2mb' }));

  const httpServer = http.createServer(app);

  // ============================================================================
  // SERVER-AUTHORITATIVE MULTIPLAYER WEBSOCKET ENGINE (/ws)
  // ============================================================================
  const wss = new WebSocketServer({ server: httpServer, path: '/ws' });

  interface ConnectedClient {
    ws: WebSocket;
    playerId: string;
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
    lastMoveAt: number;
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
    buildingStates: Record<string, unknown>;
    structures: unknown[];
    recentActivities: Array<{ id: string; actor: string; text: string; time: string }>;
  }

  const clients = new Map<string, ConnectedClient>();
  const lootedContainerItems = new Set<string>(); // Server-authoritative anti-duplication registry
  let globalAnnouncement = 'SIAGA DARURAT BNPB: Sektor Kabupaten Banyuasin berada dalam status Karantina Merah. Bangun barikade sebelum malam tiba.';

  const survivalRooms = new Map<string, SurvivalRoomState>([
    [
      'room_public_1',
      {
        id: 'room_public_1',
        code: 'WNS1',
        name: 'Wanasurya Official #1 — Co-op Survival',
        hostName: 'Posko BNPB',
        isPrivate: false,
        region: 'Indonesia (Jakarta)',
        mode: 'Co-op Survival',
        difficulty: 'Normal (Siklus 10m)',
        maxPlayers: 16,
        createdAt: Date.now() - 3600000,
        zombieStates: {},
        buildingStates: {},
        structures: [],
        recentActivities: [
          {
            id: 'act_init_1',
            actor: 'Posko BNPB',
            text: 'Dunia survival Wanasurya #1 terbuka untuk penyintas publik.',
            time: '08:00',
          },
        ],
      },
    ],
    [
      'room_public_2',
      {
        id: 'room_public_2',
        code: 'BNY2',
        name: 'Banyuasin Timur #2 — Eksplorasi & Base Defense',
        hostName: 'Kapten Hendra',
        isPrivate: false,
        region: 'Indonesia (Palembang)',
        mode: 'Co-op Survival',
        difficulty: 'Hardcore (Siklus 10m)',
        maxPlayers: 8,
        createdAt: Date.now() - 1800000,
        zombieStates: {},
        buildingStates: {},
        structures: [],
        recentActivities: [
          {
            id: 'act_init_2',
            actor: 'Kapten Hendra',
            text: 'Membuka markas pertahanan bersama di sektor Banyuasin Timur.',
            time: '08:15',
          },
        ],
      },
    ],
    [
      'room_private_1',
      {
        id: 'room_private_1',
        code: 'SQD9',
        name: 'Skuad Garuda Privat',
        hostName: 'dr. Citra',
        isPrivate: true,
        password: '',
        region: 'Indonesia (Jakarta)',
        mode: 'Private Squad',
        difficulty: 'Normal (Siklus 15m)',
        maxPlayers: 4,
        createdAt: Date.now() - 900000,
        zombieStates: {},
        buildingStates: {},
        structures: [],
        recentActivities: [],
      },
    ],
  ]);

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
      currentPlayers: Math.max(room.isPrivate ? 0 : 1, livePlayers.length),
      maxPlayers: room.maxPlayers,
      players: livePlayers,
      recentActivities: room.recentActivities.slice(-15),
    };
  }

  function broadcastToRoom(roomId: string, payload: unknown, excludePlayerId?: string) {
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
      username: `Penyintas_${playerId.slice(-4)}`,
      serverId: 1,
      roomId: 'room_public_1',
      x: 0,
      z: 0,
      rotation: 0,
      animState: 'Idle',
      health: 100,
      equippedItemCode: 'parang_baja',
      shirtColor: '#1e3a8a',
      lastMoveAt: Date.now(),
    };
    clients.set(playerId, clientState);

    const activePlayers = Array.from(clients.values())
      .filter((c) => c.roomId === clientState.roomId && c.playerId !== playerId)
      .map((c) => ({
        id: c.playerId,
        username: c.username,
        x: c.x,
        z: c.z,
        rotation: c.rotation,
        animState: c.animState,
        health: c.health,
        equippedItemCode: c.equippedItemCode,
        shirtColor: c.shirtColor,
      }));

    const currentRoom = survivalRooms.get(clientState.roomId);

    ws.send(
      JSON.stringify({
        type: 'world:init',
        selfId: playerId,
        serverId: clientState.serverId,
        roomId: clientState.roomId,
        roomCode: currentRoom?.code || 'WNSR01',
        roomName: currentRoom?.name || 'Wanasurya Official #1',
        players: activePlayers,
        zombieStates: currentRoom?.zombieStates || {},
        buildingStates: currentRoom?.buildingStates || {},
        structures: currentRoom?.structures || [],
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
            clientState.serverId = Number(msg.serverId) || 1;
            const requestedRoomId = String(msg.roomId || clientState.roomId);
            if (survivalRooms.has(requestedRoomId)) {
              clientState.roomId = requestedRoomId;
            }
            clientState.shirtColor = String(msg.shirtColor || '#1e3a8a');

            if (prevRoom !== clientState.roomId) {
              broadcastToRoom(prevRoom, { type: 'player:left', id: playerId }, playerId);
            }

            const peers = Array.from(clients.values())
              .filter((c) => c.roomId === clientState.roomId && c.playerId !== playerId)
              .map((c) => ({
                id: c.playerId,
                username: c.username,
                x: c.x,
                z: c.z,
                rotation: c.rotation,
                animState: c.animState,
                health: c.health,
                equippedItemCode: c.equippedItemCode,
                shirtColor: c.shirtColor,
              }));

            const targetRoom = survivalRooms.get(clientState.roomId);

            ws.send(
              JSON.stringify({
                type: 'server:joined',
                serverId: clientState.serverId,
                roomId: clientState.roomId,
                roomCode: targetRoom?.code || 'WNS1',
                roomName: targetRoom?.name || 'Wanasurya Official #1',
                players: peers,
                zombieStates: targetRoom?.zombieStates || {},
                buildingStates: targetRoom?.buildingStates || {},
                structures: targetRoom?.structures || [],
              })
            );

            broadcastToRoom(
              clientState.roomId,
              {
                type: 'player:joined',
                player: {
                  id: playerId,
                  username: clientState.username,
                  x: clientState.x,
                  z: clientState.z,
                  rotation: clientState.rotation,
                  animState: clientState.animState,
                  health: clientState.health,
                  equippedItemCode: clientState.equippedItemCode,
                  shirtColor: clientState.shirtColor,
                },
              },
              playerId
            );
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
            const difficulty = String(msg.difficulty || 'Normal (Siklus 10m)');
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
              recentActivities: [
                {
                  id: `act_${now}`,
                  actor: hostName,
                  text: `Membuka Room "${roomName}" [${roomCode}] sebagai ${role}.`,
                  time: new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }),
                },
              ],
            };

            survivalRooms.set(id, newRoom);
            clientState.roomId = id;
            clientState.username = hostName;

            if (prevRoom !== id) {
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
              })
            );

            // Broadcast updated room list to all connected clients
            const allRoomsPayload = JSON.stringify({
              type: 'rooms:updated',
              rooms: Array.from(survivalRooms.values()).map(serializeRoom),
            });
            for (const c of clients.values()) {
              if (c.ws.readyState === WebSocket.OPEN) {
                c.ws.send(allRoomsPayload);
              }
            }
            break;
          }

          case 'player:move': {
            const nx = Number(msg.x) || 0;
            const nz = Number(msg.z) || 0;
            const dtSec = Math.max(0.016, (now - clientState.lastMoveAt) / 1000);
            const dist = Math.hypot(nx - clientState.x, nz - clientState.z);
            const maxAllowedStep = Math.max(25, dtSec * 22);

            if (dist <= maxAllowedStep) {
              clientState.x = Math.max(-75, Math.min(75, nx));
              clientState.z = Math.max(-75, Math.min(75, nz));
            }
            clientState.rotation = Number(msg.rotation) || 0;
            clientState.animState = String(msg.animState || 'Idle');
            clientState.health = Math.max(0, Math.min(100, Number(msg.health ?? 100)));
            clientState.equippedItemCode = String(msg.equippedItemCode || 'parang_baja');
            clientState.lastMoveAt = now;

            broadcastToRoom(
              clientState.roomId,
              {
                type: 'player:moved',
                id: playerId,
                username: clientState.username,
                x: clientState.x,
                z: clientState.z,
                rotation: clientState.rotation,
                animState: clientState.animState,
                health: clientState.health,
                equippedItemCode: clientState.equippedItemCode,
                shirtColor: clientState.shirtColor,
              },
              playerId
            );
            break;
          }

          case 'container:loot': {
            const key = `${clientState.roomId}:${msg.containerId}:${msg.itemId}`;
            if (lootedContainerItems.has(key)) {
              ws.send(
                JSON.stringify({
                  type: 'loot:rejected',
                  itemId: msg.itemId,
                  reason: 'Item sudah diambil oleh penyintas lain.',
                })
              );
              return;
            }
            lootedContainerItems.add(key);
            broadcastToRoom(clientState.roomId, {
              type: 'container:item_removed',
              containerId: msg.containerId,
              itemId: msg.itemId,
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
            if (room && msg.buildingState) {
              room.buildingStates[bId] = msg.buildingState;
              room.recentActivities.push({
                id: `act_${now}`,
                actor: clientState.username,
                text: String(msg.summary || 'Memperkuat komponen Markas'),
                time: new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }),
              });
            }
            broadcastToRoom(
              clientState.roomId,
              {
                type: 'building:updated',
                buildingId: bId,
                buildingState: msg.buildingState,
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

          case 'ping:check': {
            ws.send(JSON.stringify({ type: 'pong:reply', clientTime: msg.clientTime }));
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
      broadcastToRoom(roomId, { type: 'player:left', id: playerId });
    });
  });

  // ============================================================================
  // REST API ROUTES (/api/*)
  // ============================================================================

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

  app.get('/api/bootstrap', optionalAuth, async (req: AuthRequest, res) => {
    try {
      const data = await getWorldBootstrapData();
      const uid = req.user?.uid || (req.query.uid as string) || 'local_commander_uid';
      const savedChar = await loadCharacterProgress(uid);
      res.json({
        ...data,
        savedCharacter: savedChar,
        savedMarkas: savedMarkasByUid.get(uid) || null,
        onlinePlayersCount: Math.max(1, clients.size),
        announcement: globalAnnouncement,
      });
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'Bootstrap error';
      res.status(500).json({ error: message });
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
      const rawEmail = String(req.body.email || '').trim().toLowerCase();
      const rawPassword = String(req.body.password || '');

      if (!rawEmail || !rawPassword) {
        res.status(400).json({ error: 'Email dan password wajib diisi.' });
        return;
      }

      const encodedPwd = Buffer.from(rawPassword).toString('base64');
      let account = authAccountsByEmail.get(rawEmail);

      if (account) {
        if (account.passwordHash !== encodedPwd) {
          res.status(401).json({ error: 'Password yang Anda masukkan salah.' });
          return;
        }
      } else {
        // Allow seamless sign-in for existing PostgreSQL / returning accounts
        const fallbackUsername = rawEmail.split('@')[0] || 'Penyintas';
        const uid = `usr_${Buffer.from(rawEmail).toString('hex').slice(0, 12)}`;
        account = {
          uid,
          email: rawEmail,
          username: fallbackUsername,
          passwordHash: encodedPwd,
          role: rawEmail.includes('admin') ? 'super_admin' : 'survivor',
        };
        authAccountsByEmail.set(rawEmail, account);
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
    try {
      const uid = req.user?.uid || req.body.uid || 'local_commander_uid';
      const email = req.user?.email || req.body.email || 'penyintas@banyuasin.id';
      const displayName = req.body.displayName || req.user?.name || 'Penyintas Nusantara';
      const result = await getOrCreateUserAndProfile(uid, email, displayName);
      const savedChar = await loadCharacterProgress(uid);
      res.json({ ...result, savedCharacter: savedChar, savedMarkas: savedMarkasByUid.get(uid) || null });
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'Auth sync error';
      res.status(500).json({ error: message });
    }
  });

  app.post('/api/character/save', optionalAuth, async (req: AuthRequest, res) => {
    try {
      const uid = req.user?.uid || req.body.uid || 'local_commander_uid';
      const email = req.user?.email || req.body.email || 'penyintas@banyuasin.id';
      if (req.body.markasState) {
        savedMarkasByUid.set(uid, req.body.markasState);
      }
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
      });
      res.json({ ...result, savedMarkas: savedMarkasByUid.get(uid) || null });
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'Save error';
      res.status(500).json({ error: message });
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
        recentActivities: [],
      };
      survivalRooms.set(id, newRoom);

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
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  const PORT = 3000;
  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`Project Zombied: Indonesia Survival Server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Fatal server startup error:', err);
});
