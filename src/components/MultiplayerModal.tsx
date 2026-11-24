import React, { useState, useEffect, useCallback } from 'react';
import {
  X,
  Users,
  Radio,
  PlusCircle,
  Send,
  Wifi,
  ShieldCheck,
  Server,
  Lock,
  Globe,
  Share2,
  KeyRound,
  Play,
  Activity,
} from 'lucide-react';
import { RemotePlayerState, CoopPlayerRole } from '../game/types';
import { generateUniqueRoomCode, getCoopRoleBonusMeta } from '../game/rules';

export interface MultiplayerServerRecord {
  id: string;
  code?: string;
  name: string;
  hostName?: string;
  isPrivate?: boolean;
  region: string;
  mode: string;
  difficulty?: string;
  status: string;
  currentPlayers: number;
  maxPlayers: number;
  recentActivities?: Array<{ id: string; actor: string; text: string; time: string }>;
}

export interface RoomCreateHandshakePayload {
  roomCode: string;
  name: string;
  hostName: string;
  isPrivate: boolean;
  password?: string;
  difficulty: string;
  maxPlayers: number;
  role: CoopPlayerRole;
}

interface MultiplayerModalProps {
  isOpen: boolean;
  onClose: () => void;
  connectedServerId: string;
  activeRoomCode?: string;
  onUpdateActiveRoomCode?: (code: string) => void;
  onRegisterRoomViaWs?: (payload: RoomCreateHandshakePayload) => void;
  selectedRole?: CoopPlayerRole;
  onSelectRole?: (role: CoopPlayerRole) => void;
  hostUsername?: string;
  onJoinServer: (server: MultiplayerServerRecord) => void;
  onEnterMultiplayerWorld?: (server: MultiplayerServerRecord) => void;
  remotePlayers: RemotePlayerState[];
  chatMessages: Array<{ sender: string; text: string; time: string }>;
  onSendChat: (text: string) => void;
  wsConnected: boolean;
}

const COOP_ROLES: CoopPlayerRole[] = ['Builder', 'Fighter', 'Medic', 'Scavenger'];

export const MultiplayerModal: React.FC<MultiplayerModalProps> = ({
  isOpen,
  onClose,
  connectedServerId,
  activeRoomCode = 'WNS1',
  onUpdateActiveRoomCode,
  onRegisterRoomViaWs,
  selectedRole = 'Fighter',
  onSelectRole,
  hostUsername = 'Penyintas',
  onJoinServer,
  onEnterMultiplayerWorld,
  remotePlayers,
  chatMessages,
  onSendChat,
  wsConnected,
}) => {
  const [rooms, setRooms] = useState<MultiplayerServerRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [roomFilter, setRoomFilter] = useState<'all' | 'public' | 'private'>('all');
  const [activeView, setActiveView] = useState<'browse' | 'create' | 'join_code' | 'invite'>('browse');

  // Create Room State
  const [newRoomName, setNewRoomName] = useState('');
  const [newRoomVisibility, setNewRoomVisibility] = useState<'public' | 'private'>('public');
  const [newRoomPassword, setNewRoomPassword] = useState('');
  const [newRoomDifficulty, setNewRoomDifficulty] = useState('Normal (Siklus 10m)');
  const [newRoomMaxPlayers, setNewRoomMaxPlayers] = useState(8);

  // Join by Code State
  const [joinCodeInput, setJoinCodeInput] = useState('');
  const [joinPasswordInput, setJoinPasswordInput] = useState('');
  const [roomStatusMessage, setRoomStatusMessage] = useState<string | null>(null);
  const [roomErrorMessage, setRoomErrorMessage] = useState<string | null>(null);
  const [inviteCopied, setInviteCopied] = useState(false);

  // Radio Chat
  const [chatInput, setChatInput] = useState('');

  const fetchRooms = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/rooms');
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data.rooms)) {
          setRooms(data.rooms);
        }
      }
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (isOpen) {
      fetchRooms();
    }
  }, [isOpen, fetchRooms]);

  if (!isOpen) return null;

  const currentRoom =
    rooms.find((r) => r.id === connectedServerId || r.code === activeRoomCode) || rooms[0];

  const filteredRooms = rooms.filter((r) => {
    if (roomFilter === 'public') return !r.isPrivate;
    if (roomFilter === 'private') return Boolean(r.isPrivate);
    return true;
  });

  const initiateCreateRoomHandshake = async (customTitle?: string) => {
    setRoomErrorMessage(null);
    setRoomStatusMessage(null);

    // 1. Generate unique 4-character uppercase alphanumeric room code
    const existingCodes = rooms.map((r) => (r.code || '').toUpperCase());
    const generatedCode = generateUniqueRoomCode(existingCodes);
    const roomTitle = (customTitle ?? newRoomName).trim() || `Posko ${hostUsername} [${generatedCode}]`;
    const isPrivate = newRoomVisibility === 'private';

    // 2. Update activeRoomCode state immediately
    onUpdateActiveRoomCode?.(generatedCode);

    // 3. Initiate WebSocket handshake to register the new room on the backend
    onRegisterRoomViaWs?.({
      roomCode: generatedCode,
      name: roomTitle,
      hostName: hostUsername,
      isPrivate,
      password: newRoomPassword.trim(),
      difficulty: newRoomDifficulty,
      maxPlayers: newRoomMaxPlayers,
      role: selectedRole,
    });

    // 4. Sync with REST endpoint and update local room list
    try {
      const res = await fetch('/api/rooms', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          code: generatedCode,
          roomCode: generatedCode,
          name: roomTitle,
          hostName: hostUsername,
          isPrivate,
          password: newRoomPassword.trim(),
          difficulty: newRoomDifficulty,
          maxPlayers: newRoomMaxPlayers,
          region: 'Indonesia (Jakarta)',
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        setRoomErrorMessage(data.error || 'Gagal membuat room.');
        return;
      }
      setNewRoomName('');
      setNewRoomPassword('');
      await fetchRooms();
      if (data.room) {
        onUpdateActiveRoomCode?.(data.room.code || generatedCode);
        onJoinServer(data.room);
        setRoomStatusMessage(
          `Room "${data.room.name}" (${data.room.isPrivate ? 'Private' : 'Public'}) terdaftar di WebSocket Server! Kode Room 4-Karakter: ${data.room.code || generatedCode}`
        );
        setActiveView('invite');
      }
    } catch {
      setRoomErrorMessage('Gagal menghubungi server multiplayer.');
    }
  };

  const handleCreateRoom = async (e: React.FormEvent) => {
    e.preventDefault();
    await initiateCreateRoomHandshake();
  };

  const handleJoinByCode = async (e: React.FormEvent) => {
    e.preventDefault();
    setRoomErrorMessage(null);
    setRoomStatusMessage(null);
    const cleanCode = joinCodeInput.trim().toUpperCase();
    if (!cleanCode) {
      setRoomErrorMessage('Masukkan kode room terlebih dahulu.');
      return;
    }
    try {
      const res = await fetch('/api/rooms/join', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          code: cleanCode,
          password: joinPasswordInput.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        setRoomErrorMessage(data.error || 'Room tidak ditemukan atau kode akses salah.');
        return;
      }
      if (data.room) {
        onJoinServer(data.room);
        setRoomStatusMessage(`Berhasil bergabung ke room "${data.room.name}" (Kode: ${data.room.code})!`);
        setJoinCodeInput('');
        setJoinPasswordInput('');
      }
    } catch {
      setRoomErrorMessage('Gagal bergabung ke room.');
    }
  };

  const handleCopyInvite = () => {
    const code = currentRoom?.code || activeRoomCode || 'WNSR01';
    const inviteUrl = `${window.location.origin}${window.location.pathname}?room=${code}`;
    try {
      navigator.clipboard?.writeText(inviteUrl);
    } catch {
      // fallback
    }
    setInviteCopied(true);
    setRoomStatusMessage(`Tautan undangan teman & Kode Room [${code}] disalin!`);
    setTimeout(() => setInviteCopied(false), 3000);
  };

  return (
    <div
      data-testid="multiplayer-room-modal"
      className="fixed inset-0 z-40 flex items-center justify-center bg-[#090c0a]/90 p-4 font-sans text-[#e7e5df]"
    >
      <div className="w-full max-w-5xl bg-[#111512] border border-[#2b352d] rounded-lg shadow-2xl flex flex-col max-h-[90vh] overflow-hidden">
        {/* Top Game Header */}
        <div className="flex items-center justify-between px-5 py-3.5 bg-[#151a17] border-b border-[#2b352d]">
          <div className="flex items-center gap-3">
            <Users className="w-5 h-5 text-[#ef4444]" />
            <div>
              <h2 className="text-lg font-bold tracking-wider uppercase font-['Big_Shoulders_Display'] text-white">
                MULTIPLAYER SURVIVAL — ROOM & CO-OP LOBBY
              </h2>
              <p className="text-[11px] font-mono text-[#949e95]">
                REAL-TIME SYNC: POSISI PEMAIN • INVENTORY & LOOT • ZOMBIE • BANGUNAN MARKAS • AKTIVITAS
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <span
              className={`flex items-center gap-1.5 px-2.5 py-1 text-xs font-mono rounded border ${
                wsConnected
                  ? 'bg-[#132517] border-[#2c5735] text-[#86efac]'
                  : 'bg-[#291717] border-[#592b2b] text-[#fca5a5]'
              }`}
            >
              <Wifi className="w-3.5 h-3.5" />
              {wsConnected ? `SYNC AKTIF · ROOM [${currentRoom?.code || activeRoomCode}]` : 'MENYAMBUNGKAN...'}
            </span>
            <button
              type="button"
              data-testid="mp-close-btn"
              onClick={onClose}
              className="p-1.5 bg-[#1a201c] hover:bg-[#28312a] border border-[#2d352e] rounded text-[#949e95] hover:text-white cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* 5 Core Multiplayer Action Tabs: Public Room, Private Room, Create Room, Join Room, Invite Friends */}
        <div className="flex flex-wrap items-center justify-between gap-2 px-5 py-2.5 bg-[#0d100e] border-b border-[#262f28] text-xs font-mono">
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              data-testid="mp-filter-public"
              onClick={() => {
                setActiveView('browse');
                setRoomFilter('public');
              }}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded border cursor-pointer transition-colors ${
                activeView === 'browse' && roomFilter === 'public'
                  ? 'bg-[#991b1b] border-[#f87171] text-white font-bold'
                  : 'bg-[#161b18] border-[#2c362e] text-[#a8a29e] hover:text-white'
              }`}
            >
              <Globe className="w-3.5 h-3.5" /> Public Room
            </button>

            <button
              type="button"
              data-testid="mp-filter-private"
              onClick={() => {
                setActiveView('browse');
                setRoomFilter('private');
              }}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded border cursor-pointer transition-colors ${
                activeView === 'browse' && roomFilter === 'private'
                  ? 'bg-[#991b1b] border-[#f87171] text-white font-bold'
                  : 'bg-[#161b18] border-[#2c362e] text-[#a8a29e] hover:text-white'
              }`}
            >
              <Lock className="w-3.5 h-3.5" /> Private Room
            </button>

            <button
              type="button"
              data-testid="mp-tab-create"
              onClick={() => setActiveView('create')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded border cursor-pointer transition-colors ${
                activeView === 'create'
                  ? 'bg-[#14532d] border-[#4ade80] text-white font-bold'
                  : 'bg-[#161b18] border-[#2c362e] text-[#a8a29e] hover:text-white'
              }`}
            >
              <PlusCircle className="w-3.5 h-3.5" /> Create Room
            </button>

            <button
              type="button"
              data-testid="mp-tab-join"
              onClick={() => setActiveView('join_code')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded border cursor-pointer transition-colors ${
                activeView === 'join_code'
                  ? 'bg-[#1e3a8a] border-[#60a5fa] text-white font-bold'
                  : 'bg-[#161b18] border-[#2c362e] text-[#a8a29e] hover:text-white'
              }`}
            >
              <KeyRound className="w-3.5 h-3.5" /> Join Room
            </button>

            <button
              type="button"
              data-testid="mp-invite-friends-btn"
              onClick={() => {
                setActiveView('invite');
                handleCopyInvite();
              }}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded border cursor-pointer transition-colors ${
                activeView === 'invite'
                  ? 'bg-[#854d0e] border-[#facc15] text-[#fef08a] font-bold'
                  : 'bg-[#161b18] border-[#2c362e] text-[#fde047] hover:bg-[#222923]'
              }`}
            >
              <Share2 className="w-3.5 h-3.5" /> Invite Friends
            </button>
          </div>

          <button
            type="button"
            onClick={() => {
              setActiveView('browse');
              setRoomFilter('all');
              fetchRooms();
            }}
            className="text-[#949e95] hover:text-white underline cursor-pointer"
          >
            {loading ? 'Memuat...' : `Semua Room (${rooms.length})`}
          </button>
        </div>

        {/* Status / Error Feedback */}
        {(roomStatusMessage || roomErrorMessage) && (
          <div
            className={`px-5 py-2 text-xs font-mono border-b ${
              roomErrorMessage
                ? 'bg-[#7f1d1d]/40 border-[#ef4444] text-[#fecaca]'
                : 'bg-[#14532d]/40 border-[#4ade80] text-[#bbf7d0]'
            }`}
          >
            {roomErrorMessage ? `⚠️ ${roomErrorMessage}` : `✓ ${roomStatusMessage}`}
          </div>
        )}

        {/* Main Body Grid */}
        <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 overflow-hidden">
          {/* Left 7 Columns: Active View (Browse Public/Private Rooms, Create Room, Join by Code, Invite Friends) */}
          <div className="lg:col-span-7 p-5 flex flex-col border-b lg:border-b-0 lg:border-r border-[#2b352d] overflow-y-auto space-y-4">
            {/* VIEW 1: CREATE ROOM */}
            {activeView === 'create' && (
              <form
                onSubmit={handleCreateRoom}
                data-testid="mp-create-room-form"
                className="p-4 bg-[#151a17] border border-[#2f3b32] rounded space-y-3.5 text-xs font-mono"
              >
                <div className="flex items-center justify-between border-b border-[#252f28] pb-2">
                  <span className="text-sm font-bold uppercase text-[#86efac] flex items-center gap-2">
                    <PlusCircle className="w-4 h-4" /> Buat Room Survival Baru
                  </span>
                  <span className="text-[10px] text-[#949e95]">Host: {hostUsername}</span>
                </div>

                <div>
                  <label className="block text-[#a8a29e] mb-1">Nama Room Survival</label>
                  <input
                    type="text"
                    required
                    data-testid="mp-create-name-input"
                    value={newRoomName}
                    onChange={(e) => setNewRoomName(e.target.value)}
                    placeholder="Contoh: Posko Pertahanan Wanasurya #7"
                    className="w-full px-3 py-2 bg-[#0d100e] border border-[#2d352e] rounded text-white"
                  />
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-[#a8a29e] mb-1">Tipe Akses Room</label>
                    <div className="grid grid-cols-2 gap-1.5">
                      <button
                        type="button"
                        data-testid="mp-create-type-public"
                        onClick={() => setNewRoomVisibility('public')}
                        className={`py-2 px-2 rounded border text-center cursor-pointer ${
                          newRoomVisibility === 'public'
                            ? 'bg-[#14532d] border-[#4ade80] text-white font-bold'
                            : 'bg-[#0d100e] border-[#2d352e] text-[#a8a29e]'
                        }`}
                      >
                        🌐 Public Room
                      </button>
                      <button
                        type="button"
                        data-testid="mp-create-type-private"
                        onClick={() => setNewRoomVisibility('private')}
                        className={`py-2 px-2 rounded border text-center cursor-pointer ${
                          newRoomVisibility === 'private'
                            ? 'bg-[#991b1b] border-[#f87171] text-white font-bold'
                            : 'bg-[#0d100e] border-[#2d352e] text-[#a8a29e]'
                        }`}
                      >
                        🔒 Private Room
                      </button>
                    </div>
                  </div>

                  <div>
                    <label className="block text-[#a8a29e] mb-1">Kapasitas Pemain</label>
                    <select
                      value={newRoomMaxPlayers}
                      onChange={(e) => setNewRoomMaxPlayers(Number(e.target.value))}
                      className="w-full px-3 py-2 bg-[#0d100e] border border-[#2d352e] rounded text-white"
                    >
                      <option value={2}>2 Pemain (Duo)</option>
                      <option value={4}>4 Pemain (Squad)</option>
                      <option value={8}>8 Pemain (Komunitas)</option>
                      <option value={16}>16 Pemain (Server Besar)</option>
                    </select>
                  </div>
                </div>

                {newRoomVisibility === 'private' && (
                  <div>
                    <label className="block text-[#a8a29e] mb-1">Password Private Room (Opsional)</label>
                    <input
                      type="text"
                      value={newRoomPassword}
                      onChange={(e) => setNewRoomPassword(e.target.value)}
                      placeholder="Kosongkan jika hanya menggunakan Kode Undangan"
                      className="w-full px-3 py-2 bg-[#0d100e] border border-[#2d352e] rounded text-white"
                    />
                  </div>
                )}

                <div>
                  <label className="block text-[#a8a29e] mb-1">Siklus Serangan Zombie & Kesulitan</label>
                  <select
                    value={newRoomDifficulty}
                    onChange={(e) => setNewRoomDifficulty(e.target.value)}
                    className="w-full px-3 py-2 bg-[#0d100e] border border-[#2d352e] rounded text-white"
                  >
                    <option value="Normal (Siklus 10m)">Normal — Siklus Serangan Zombie 10 Menit</option>
                    <option value="Persiapan Panjang (Siklus 15m)">Santai — Siklus Serangan Zombie 15 Menit</option>
                    <option value="Hardcore Wanasurya">Hardcore — Populasi Zombie Padat</option>
                  </select>
                </div>

                <div>
                  <label className="block text-[#a8a29e] mb-1">Peran Spesialisasi Co-op (Opsional)</label>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                    {COOP_ROLES.map((role) => {
                      const meta = getCoopRoleBonusMeta(role);
                      const active = selectedRole === role;
                      return (
                        <button
                          key={role}
                          type="button"
                          data-testid={`mp-role-${role.toLowerCase()}`}
                          onClick={() => onSelectRole?.(role)}
                          className={`p-2 rounded border text-left cursor-pointer transition-colors ${
                            active
                              ? 'bg-[#14532d] border-[#4ade80] text-white'
                              : 'bg-[#0d100e] border-[#2d352e] text-[#a8a29e] hover:text-white'
                          }`}
                        >
                          <div className="font-bold text-[11px]">{meta.label}</div>
                          <div className="text-[9px] text-[#949e95] leading-tight mt-0.5">{meta.description}</div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="flex items-center justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setActiveView('browse')}
                    className="px-4 py-2 bg-[#1a201c] border border-[#2d352e] rounded text-[#a8a29e] cursor-pointer"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    data-testid="mp-create-room-btn"
                    className="px-5 py-2 bg-[#14532d] hover:bg-[#166534] border border-[#4ade80] rounded text-white font-bold uppercase cursor-pointer"
                  >
                    Buat & Buka Room (Kode 4-Digit)
                  </button>
                </div>
              </form>
            )}

            {/* VIEW 2: JOIN ROOM BY CODE */}
            {activeView === 'join_code' && (
              <form
                onSubmit={handleJoinByCode}
                data-testid="mp-join-room-form"
                className="p-4 bg-[#151a17] border border-[#2f3b32] rounded space-y-3.5 text-xs font-mono"
              >
                <div className="text-sm font-bold uppercase text-[#93c5fd] flex items-center gap-2 border-b border-[#252f28] pb-2">
                  <KeyRound className="w-4 h-4" /> Join Room Menggunakan Kode Undangan
                </div>

                <div>
                  <label className="block text-[#a8a29e] mb-1">Kode Room (4 Karakter, mis. WNS1, BNY2, SQD9)</label>
                  <input
                    type="text"
                    required
                    maxLength={6}
                    data-testid="mp-join-code-input"
                    value={joinCodeInput}
                    onChange={(e) => setJoinCodeInput(e.target.value.toUpperCase())}
                    placeholder="Masukkan Kode Room 4-Karakter..."
                    className="w-full px-3 py-2 bg-[#0d100e] border border-[#2d352e] rounded text-white uppercase tracking-widest font-bold"
                  />
                </div>

                <div>
                  <label className="block text-[#a8a29e] mb-1">Password Room (Jika Private Room Berpassword)</label>
                  <input
                    type="password"
                    value={joinPasswordInput}
                    onChange={(e) => setJoinPasswordInput(e.target.value)}
                    placeholder="Opsional"
                    className="w-full px-3 py-2 bg-[#0d100e] border border-[#2d352e] rounded text-white"
                  />
                </div>

                <div className="flex items-center justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setActiveView('browse')}
                    className="px-4 py-2 bg-[#1a201c] border border-[#2d352e] rounded text-[#a8a29e] cursor-pointer"
                  >
                    Lihat Daftar Room
                  </button>
                  <button
                    type="submit"
                    data-testid="mp-join-by-code-btn"
                    className="px-5 py-2 bg-[#1e3a8a] hover:bg-[#1d4ed8] border border-[#60a5fa] rounded text-white font-bold uppercase cursor-pointer"
                  >
                    Gabung ke Room
                  </button>
                </div>
              </form>
            )}

            {/* VIEW 3: INVITE FRIENDS PANEL */}
            {activeView === 'invite' && (
              <div
                data-testid="mp-invite-banner"
                className="p-4 bg-[#151a17] border border-[#facc15]/60 rounded space-y-3 text-xs font-mono"
              >
                <div className="flex items-center justify-between border-b border-[#252f28] pb-2">
                  <span className="text-sm font-bold uppercase text-[#fde047] flex items-center gap-2">
                    <Share2 className="w-4 h-4" /> Undang Teman ke Dunia Survival Ini
                  </span>
                  <span className="px-2 py-0.5 bg-[#0d100e] border border-[#facc15] rounded text-[#fde047] font-bold">
                    KODE: {currentRoom?.code || activeRoomCode}
                  </span>
                </div>

                <p className="text-[#d6d3cd] leading-relaxed">
                  Bagikan Kode Room <strong>{currentRoom?.code || activeRoomCode}</strong> atau tautan di bawah ini kepada temanmu. Semua pemain di room yang sama berbagi sinkronisasi posisi, penjarahan logistik, pertarungan zombie, dan upgrade markas 6 ruangan secara real-time.
                </p>

                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    readOnly
                    value={`${window.location.origin}${window.location.pathname}?room=${currentRoom?.code || activeRoomCode}`}
                    className="flex-1 px-3 py-2 bg-[#0d100e] border border-[#2d352e] rounded text-[#86efac]"
                  />
                  <button
                    type="button"
                    onClick={handleCopyInvite}
                    className="px-4 py-2 bg-[#854d0e] hover:bg-[#a16207] border border-[#facc15] rounded text-white font-bold cursor-pointer"
                  >
                    {inviteCopied ? 'Tersalin ✓' : 'Salin Link'}
                  </button>
                </div>
              </div>
            )}

            {/* ROOM LIST (PUBLIC & PRIVATE ROOMS) */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between text-xs font-mono text-[#a8a29e]">
                <span className="uppercase font-bold flex items-center gap-1.5 text-[#e7e5df]">
                  <Server className="w-3.5 h-3.5 text-[#ef4444]" />
                  {roomFilter === 'public'
                    ? 'DAFTAR PUBLIC ROOM TERBUKA'
                    : roomFilter === 'private'
                    ? 'DAFTAR PRIVATE ROOM'
                    : 'DAFTAR ROOM SURVIVAL AKTIF'}{' '}
                  ({filteredRooms.length})
                </span>
                <span>Klik Gabung untuk sinkronisasi dunia</span>
              </div>

              {filteredRooms.map((srv) => {
                const isCurrent = srv.id === connectedServerId || srv.code === activeRoomCode;
                return (
                  <div
                    key={srv.id}
                    data-testid={`mp-room-card-${srv.code || srv.id}`}
                    className={`p-3.5 rounded border flex items-center justify-between gap-3 transition-colors ${
                      isCurrent
                        ? 'bg-[#19231c] border-[#4ade80]'
                        : 'bg-[#151916] border-[#262e28] hover:border-[#3b473e]'
                    }`}
                  >
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-bold text-white">{srv.name}</span>
                        <span
                          className={`text-[10px] font-mono px-2 py-0.5 rounded border ${
                            srv.isPrivate
                              ? 'bg-[#2a1215] border-[#ef4444]/60 text-[#fca5a5]'
                              : 'bg-[#112618] border-[#4ade80]/50 text-[#86efac]'
                          }`}
                        >
                          {srv.isPrivate ? '🔒 PRIVATE ROOM' : '🌐 PUBLIC ROOM'}
                        </span>
                        {srv.code && (
                          <span className="text-[10px] font-mono px-2 py-0.5 bg-[#0d100e] border border-[#2d352e] rounded text-[#fde047]">
                            KODE: {srv.code}
                          </span>
                        )}
                      </div>
                      <div className="text-xs font-mono text-[#949e95]">
                        Host: <strong className="text-[#d6d3cd]">{srv.hostName || 'Posko'}</strong> • Pemain:{' '}
                        <strong className="text-white">
                          {srv.currentPlayers}/{srv.maxPlayers}
                        </strong>{' '}
                        • {srv.difficulty || srv.mode}
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => onJoinServer(srv)}
                        className={`px-3.5 py-2 text-xs font-mono font-bold uppercase rounded cursor-pointer ${
                          isCurrent
                            ? 'bg-[#15803d] text-white'
                            : 'bg-[#991b1b] hover:bg-[#b91c1c] text-white'
                        }`}
                      >
                        {isCurrent ? 'TERHUBUNG ✓' : 'JOIN ROOM'}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Launch / Enter Multiplayer Survival World CTA */}
            {onEnterMultiplayerWorld && currentRoom && (
              <div className="pt-2 mt-auto">
                <button
                  type="button"
                  data-testid="mp-enter-world-btn"
                  onClick={() => onEnterMultiplayerWorld(currentRoom)}
                  className="w-full py-3 bg-[#991b1b] hover:bg-[#b91c1c] border border-[#f87171]/60 rounded text-sm font-bold uppercase tracking-wider text-white flex items-center justify-center gap-2 shadow-lg cursor-pointer"
                >
                  <Play className="w-4 h-4 fill-current" /> MASUK KE DUNIA MULTIPLAYER ({currentRoom.name})
                </button>
              </div>
            )}
          </div>

          {/* Right 5 Columns: Connected Squad, Live Sync Activity & Radio Chat */}
          <div className="lg:col-span-5 p-5 bg-[#0e110f] flex flex-col overflow-hidden space-y-3">
            {/* Active Players in Current Room */}
            <div>
              <h3 className="text-xs font-mono uppercase tracking-wider text-[#86efac] flex items-center justify-between">
                <span className="flex items-center gap-1.5">
                  <ShieldCheck className="w-3.5 h-3.5" /> PENYINTAS DI ROOM [{currentRoom?.code || activeRoomCode}] ({remotePlayers.length + 1})
                </span>
                <button
                  type="button"
                  onClick={handleCopyInvite}
                  className="text-[11px] text-[#fde047] hover:underline cursor-pointer"
                >
                  + Invite Friends
                </button>
              </h3>
              <div className="mt-2 space-y-1.5 max-h-28 overflow-y-auto">
                <div className="px-2.5 py-1.5 bg-[#161b18] border border-[#2d352e] rounded flex items-center justify-between text-xs font-mono">
                  <span className="font-bold text-[#fde047]">{hostUsername} (Anda)</span>
                  <span className="text-[10px] text-[#86efac]">ONLINE · SYNCED</span>
                </div>
                {remotePlayers.map((rp) => (
                  <div
                    key={rp.id}
                    className="px-2.5 py-1.5 bg-[#151916] border border-[#262e28] rounded flex items-center justify-between text-xs font-mono"
                  >
                    <span className="font-semibold text-[#e7e5df]">{rp.username}</span>
                    <span className="text-[10px] text-[#949e95]">
                      ({Math.round(rp.x)}, {Math.round(rp.z)}) • HP {Math.round(rp.health)}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {/* Live Room Synchronization Status (Position, Inventory, Resource, Zombie, Building, Activity) */}
            <div className="p-2.5 bg-[#131815] border border-[#263028] rounded text-[11px] font-mono space-y-1">
              <div className="text-[#7dd3fc] font-bold flex items-center gap-1.5 uppercase">
                <Activity className="w-3.5 h-3.5" /> Sinkronisasi Dunia Room Aktif
              </div>
              <div className="text-[#949e95] text-[10px]">
                ✓ Posisi & Senjata • ✓ Anti-Duplikasi Loot & Resource • ✓ Zombie AI & Combat • ✓ Upgrade Markas 6 Ruangan
              </div>
            </div>

            {/* Radio Chat */}
            <div className="flex-1 flex flex-col border border-[#2d352e] rounded bg-[#121613] overflow-hidden">
              <div className="px-3 py-2 bg-[#161a17] border-b border-[#2d352e] flex items-center gap-2 text-xs font-mono text-[#949e95]">
                <Radio className="w-3.5 h-3.5 text-[#ef4444]" /> RADIO TIM ROOM ({currentRoom?.code || activeRoomCode})
              </div>

              <div className="flex-1 p-3 overflow-y-auto space-y-2 text-xs">
                {chatMessages.map((msg, i) => (
                  <div key={i} className="leading-relaxed">
                    <span className="font-mono text-[10px] text-[#68736a]">[{msg.time}] </span>
                    <span className="font-bold text-[#fde047]">{msg.sender}: </span>
                    <span className="text-[#e7e5df]">{msg.text}</span>
                  </div>
                ))}
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!chatInput.trim()) return;
                  onSendChat(chatInput.trim());
                  setChatInput('');
                }}
                className="flex border-t border-[#2d352e]"
              >
                <input
                  type="text"
                  value={chatInput}
                  onChange={(e) => setChatInput(e.target.value)}
                  placeholder="Kirim pesan radio ke anggota room..."
                  className="flex-1 bg-[#0d100e] px-3 py-2 text-xs text-[#e7e5df] focus:outline-none"
                />
                <button
                  type="submit"
                  className="px-3.5 bg-[#991b1b] hover:bg-[#b91c1c] text-white flex items-center justify-center cursor-pointer"
                >
                  <Send className="w-3.5 h-3.5" />
                </button>
              </form>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
