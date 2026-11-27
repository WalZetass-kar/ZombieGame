import React, { useCallback, useEffect, useState } from 'react';
import {
  Users,
  PlusCircle,
  KeyRound,
  Share2,
  Send,
  Wifi,
  Globe,
  Lock,
  Play,
} from 'lucide-react';
import { CoopPlayerRole, GameDifficulty, RemotePlayerState } from '../game/types';
import { generateUniqueRoomCode, getCoopRoleBonusMeta } from '../game/rules';
import { getApiUrl } from '../lib/endpoints';
import {
  findCoopRoomInCloud,
  listCoopRoomsFromCloud,
  saveCoopRoomToCloud,
} from '../lib/firebaseSync';
import { GameButton, GameModal, GameTabs } from './ui/GameUI';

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
  wsRooms?: MultiplayerServerRecord[];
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
  activeRoomCode = '',
  onUpdateActiveRoomCode,
  onRegisterRoomViaWs,
  selectedRole = 'Fighter',
  onSelectRole,
  hostUsername = 'Survivor',
  onJoinServer,
  onEnterMultiplayerWorld,
  wsRooms = [],
  remotePlayers,
  chatMessages,
  onSendChat,
  wsConnected,
}) => {
  const [rooms, setRooms] = useState<MultiplayerServerRecord[]>([]);
  const [selectedRoomId, setSelectedRoomId] = useState<string | null>(null);
  const [activeView, setActiveView] = useState<'browse' | 'create' | 'join_code' | 'invite'>('browse');
  const [roomFilter, setRoomFilter] = useState<'all' | 'public' | 'private'>('all');

  const [newRoomName, setNewRoomName] = useState('');
  const [newRoomVisibility, setNewRoomVisibility] = useState<'public' | 'private'>('public');
  const [newRoomPassword, setNewRoomPassword] = useState('');
  const [newRoomDifficulty, setNewRoomDifficulty] = useState<GameDifficulty>('Normal');
  const [newRoomMaxPlayers, setNewRoomMaxPlayers] = useState(8);

  const [joinCodeInput, setJoinCodeInput] = useState('');
  const [joinPasswordInput, setJoinPasswordInput] = useState('');
  const [feedback, setFeedback] = useState<{ text: string; isError?: boolean } | null>(null);
  const [chatInput, setChatInput] = useState('');

  const fetchRooms = useCallback(async () => {
    const mergedByCode = new Map<string, MultiplayerServerRecord>();
    for (const r of wsRooms) {
      if (r.code) mergedByCode.set(r.code.toUpperCase(), r);
    }
    try {
      const res = await fetch(getApiUrl('/api/rooms'));
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data.rooms)) {
          for (const r of data.rooms as MultiplayerServerRecord[]) {
            if (r.code) mergedByCode.set(r.code.toUpperCase(), r);
          }
        }
      }
    } catch {
      // ignore if backend API unreachable (e.g. static Vercel hosting)
    }
    // Merge persisted cloud rooms from Firestore if authenticated
    try {
      const cloudRooms = await listCoopRoomsFromCloud();
      for (const cr of cloudRooms) {
        if (!mergedByCode.has(cr.code.toUpperCase())) {
          mergedByCode.set(cr.code.toUpperCase(), cr);
        }
      }
    } catch {
      // ignore
    }
    setRooms(Array.from(mergedByCode.values()));
  }, [wsRooms]);

  useEffect(() => {
    if (isOpen) fetchRooms();
  }, [isOpen, fetchRooms]);

  if (!isOpen) return null;

  const currentRoom =
    (activeRoomCode
      ? rooms.find((r) => r.id === connectedServerId || r.code === activeRoomCode)
      : undefined) || undefined;
  const inspectedRoom = rooms.find((r) => r.id === selectedRoomId) || currentRoom || rooms[0];

  const filteredRooms = rooms.filter((r) => {
    if (roomFilter === 'public') return !r.isPrivate;
    if (roomFilter === 'private') return Boolean(r.isPrivate);
    return true;
  });

  const handleCreateRoom = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    const existingCodes = rooms.map((r) => (r.code || '').toUpperCase());
    const generatedCode = generateUniqueRoomCode(existingCodes);
    const roomTitle = newRoomName.trim() || `${hostUsername}'s Room`;
    const isPrivate = newRoomVisibility === 'private';

    onUpdateActiveRoomCode?.(generatedCode);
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

    try {
      const res = await fetch(getApiUrl('/api/rooms'), {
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
          region: 'Indonesia',
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        setFeedback({ text: data.error || 'Failed to create room.', isError: true });
        return;
      }
      setNewRoomName('');
      setNewRoomPassword('');
      if (data.room) {
        void saveCoopRoomToCloud({
          id: data.room.id,
          code: data.room.code || generatedCode,
          name: data.room.name,
          hostName: hostUsername,
          isPrivate,
          password: newRoomPassword.trim() || undefined,
          region: 'Indonesia',
          mode: isPrivate ? 'Private Room' : 'Public Co-op',
          difficulty: newRoomDifficulty,
          status: 'online',
          currentPlayers: 1,
          maxPlayers: newRoomMaxPlayers,
        });
        onJoinServer(data.room);
        setSelectedRoomId(data.room.id);
        setFeedback({ text: `Room created [${data.room.code || generatedCode}]` });
        setActiveView('invite');
      }
      await fetchRooms();
    } catch {
      // Cloud Firestore room creation fallback when hosted on static Vercel without separate WS server
      const cloudRoom: MultiplayerServerRecord = {
        id: `cloud_${generatedCode.toLowerCase()}`,
        code: generatedCode,
        name: roomTitle,
        hostName: hostUsername,
        isPrivate,
        region: 'Indonesia',
        mode: isPrivate ? 'Private Room' : 'Public Co-op',
        difficulty: newRoomDifficulty,
        status: 'online',
        currentPlayers: 1,
        maxPlayers: newRoomMaxPlayers,
      };
      const saved = await saveCoopRoomToCloud({
        ...cloudRoom,
        code: generatedCode,
        hostName: hostUsername,
        isPrivate,
        password: newRoomPassword.trim() || undefined,
        difficulty: newRoomDifficulty,
      });
      if (saved) {
        setNewRoomName('');
        setNewRoomPassword('');
        setRooms((prev) => [cloudRoom, ...prev.filter((r) => r.code !== generatedCode)]);
        onJoinServer(cloudRoom);
        setSelectedRoomId(cloudRoom.id);
        setFeedback({ text: `Room created in Cloud [${generatedCode}]` });
        setActiveView('invite');
      } else {
        setFeedback({ text: 'Server Multiplayer tidak terjangkau. Pastikan server Co-op berjalan atau login akun AFTERFALL.', isError: true });
      }
    }
  };

  const handleJoinByCode = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    const cleanCode = joinCodeInput.trim().toUpperCase();
    if (!cleanCode) return;
    try {
      const res = await fetch(getApiUrl('/api/rooms/join'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code: cleanCode, password: joinPasswordInput.trim() }),
      });
      const data = await res.json();
      if (res.ok && data.ok && data.room) {
        onJoinServer(data.room);
        setSelectedRoomId(data.room.id);
        setFeedback({ text: `Joined ${data.room.name}` });
        setJoinCodeInput('');
        setJoinPasswordInput('');
        await fetchRooms();
        return;
      }
      // Check Cloud Firestore room registry before reporting not found
      const cloudLookup = await findCoopRoomInCloud(cleanCode, joinPasswordInput.trim());
      if (cloudLookup.ok && cloudLookup.room) {
        onJoinServer(cloudLookup.room);
        setSelectedRoomId(cloudLookup.room.id);
        setFeedback({ text: `Joined ${cloudLookup.room.name}` });
        setJoinCodeInput('');
        setJoinPasswordInput('');
        return;
      }
      setFeedback({ text: data.error || cloudLookup.error || 'Room tidak ditemukan.', isError: true });
    } catch {
      const cloudLookup = await findCoopRoomInCloud(cleanCode, joinPasswordInput.trim());
      if (cloudLookup.ok && cloudLookup.room) {
        onJoinServer(cloudLookup.room);
        setSelectedRoomId(cloudLookup.room.id);
        setFeedback({ text: `Joined ${cloudLookup.room.name}` });
        setJoinCodeInput('');
        setJoinPasswordInput('');
      } else {
        setFeedback({ text: cloudLookup.error || 'Gagal bergabung ke room.', isError: true });
      }
    }
  };

  const handleCopyInvite = () => {
    const code = currentRoom?.code || activeRoomCode;
    if (!code) {
      setFeedback({ text: 'Buat atau gabung room terlebih dahulu.', isError: true });
      return;
    }
    const url = `${window.location.origin}${window.location.pathname}?room=${code}`;
    try {
      navigator.clipboard?.writeText(url);
    } catch {
      // ignore
    }
    setFeedback({ text: `Copied invite link [${code}]` });
  };

  return (
    <GameModal
      isOpen={isOpen}
      onClose={onClose}
      title="Multiplayer"
      icon={<Users className="w-5 h-5" />}
      testId="multiplayer-room-modal"
      headerRight={
        <span
          className={`flex items-center gap-1.5 px-2.5 py-1 text-xs font-mono rounded border ${
            wsConnected
              ? 'bg-[#122417] border-[#2c5735] text-[#86efac]'
              : 'bg-[#291717] border-[#592b2b] text-[#fca5a5]'
          }`}
        >
          <Wifi className="w-3.5 h-3.5" />
          {wsConnected
            ? currentRoom?.code || activeRoomCode
              ? `Room ${currentRoom?.code || activeRoomCode}`
              : 'Lobby Connected'
            : 'Offline'}
        </span>
      }
    >
      <GameTabs
        active={activeView}
        onChange={setActiveView}
        tabs={[
          { id: 'browse', label: 'Rooms', icon: <Globe className="w-3.5 h-3.5" />, badge: rooms.length },
          { id: 'create', label: 'Create', icon: <PlusCircle className="w-3.5 h-3.5" /> },
          { id: 'join_code', label: 'Join Code', icon: <KeyRound className="w-3.5 h-3.5" /> },
          { id: 'invite', label: 'Invite', icon: <Share2 className="w-3.5 h-3.5" /> },
        ]}
      />

      {feedback && (
        <div
          className={`px-4 py-1.5 text-xs font-mono border-b ${
            feedback.isError
              ? 'bg-[#2b1010] border-[#ef4444] text-[#fecaca]'
              : 'bg-[#112416] border-[#22c55e] text-[#bbf7d0]'
          }`}
        >
          {feedback.text}
        </div>
      )}

      <div className="flex-1 flex flex-col sm:grid sm:grid-cols-12 overflow-y-auto sm:overflow-hidden min-h-0">
        {/* Left: Rooms / Create / Join / Invite */}
        <div className="sm:col-span-7 p-3 sm:p-4 sm:overflow-y-auto border-b sm:border-b-0 sm:border-r border-[#263028] space-y-3 font-mono text-xs shrink-0 sm:shrink sm:min-h-0">
          {activeView === 'browse' && (
            <>
              <div className="flex items-center gap-1.5">
                {(['all', 'public', 'private'] as const).map((f) => (
                  <GameButton
                    key={f}
                    size="sm"
                    variant={roomFilter === f ? 'amber' : 'secondary'}
                    onClick={() => setRoomFilter(f)}
                  >
                    {f}
                  </GameButton>
                ))}
              </div>

              <div className="space-y-1.5">
                {filteredRooms.length === 0 ? (
                  <div
                    data-testid="mp-empty-rooms"
                    className="p-5 bg-[#131815] border border-dashed border-[#2b372e] rounded text-center space-y-2.5"
                  >
                    <div className="text-[#cbd5e1] font-bold">Belum ada room aktif</div>
                    <div className="text-[11px] text-[#8a948c]">
                      Buat room baru untuk bermain bersama teman, atau masukkan kode undangan di tab Join Code.
                    </div>
                    <GameButton
                      size="sm"
                      variant="success"
                      icon={<PlusCircle className="w-3.5 h-3.5" />}
                      onClick={() => setActiveView('create')}
                    >
                      Create Room
                    </GameButton>
                  </div>
                ) : (
                  filteredRooms.map((r) => {
                    const isSel = inspectedRoom?.id === r.id;
                    return (
                      <button
                        key={r.id}
                        type="button"
                        onClick={() => setSelectedRoomId(r.id)}
                        className={`w-full px-3 py-2.5 rounded border text-left flex items-center justify-between gap-2 cursor-pointer ${
                          isSel
                            ? 'bg-[#1c251f] border-[#eab308] text-white'
                            : 'bg-[#151a17] border-[#252f27] text-[#d6d3cd] hover:border-[#3c4a40]'
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="font-bold truncate flex items-center gap-1.5">
                            {r.isPrivate ? <Lock className="w-3 h-3 text-[#fca5a5]" /> : <Globe className="w-3 h-3 text-[#86efac]" />}
                            {r.name}
                          </div>
                          <div className="text-[10px] text-[#949e95]">
                            [{r.code}] · {r.difficulty || 'Normal'}
                          </div>
                        </div>
                        <span className="text-[11px] text-[#86efac] shrink-0">
                          {r.currentPlayers}/{r.maxPlayers}
                        </span>
                      </button>
                    );
                  })
                )}
              </div>

              {/* Contextual Selected Room Details */}
              {inspectedRoom && (
                <div className="p-3 bg-[#151a17] border border-[#2f3c32] rounded flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="font-bold text-white">{inspectedRoom.name}</div>
                    <div className="text-[11px] text-[#949e95]">
                      Host: {inspectedRoom.hostName || 'Host'} · Code: {inspectedRoom.code} · {inspectedRoom.difficulty}
                    </div>
                  </div>
                  <div className="flex gap-1.5">
                    <GameButton size="sm" variant="secondary" onClick={() => onJoinServer(inspectedRoom)}>
                      Select
                    </GameButton>
                    <GameButton
                      size="sm"
                      variant="primary"
                      icon={<Play className="w-3.5 h-3.5" />}
                      onClick={() =>
                        onEnterMultiplayerWorld
                          ? onEnterMultiplayerWorld(inspectedRoom)
                          : onJoinServer(inspectedRoom)
                      }
                    >
                      Play
                    </GameButton>
                  </div>
                </div>
              )}
            </>
          )}

          {activeView === 'create' && (
            <form onSubmit={handleCreateRoom} className="space-y-3">
              <input
                type="text"
                required
                data-testid="mp-create-name-input"
                value={newRoomName}
                onChange={(e) => setNewRoomName(e.target.value)}
                placeholder="Room Name"
                className="w-full h-9 px-3 bg-[#0d100e] border border-[#2d352e] rounded text-white"
              />

              <div className="grid grid-cols-2 gap-2">
                <GameButton
                  size="sm"
                  variant={newRoomVisibility === 'public' ? 'success' : 'secondary'}
                  onClick={() => setNewRoomVisibility('public')}
                >
                  Public
                </GameButton>
                <GameButton
                  size="sm"
                  variant={newRoomVisibility === 'private' ? 'primary' : 'secondary'}
                  onClick={() => setNewRoomVisibility('private')}
                >
                  Private
                </GameButton>
              </div>

              {newRoomVisibility === 'private' && (
                <input
                  type="text"
                  value={newRoomPassword}
                  onChange={(e) => setNewRoomPassword(e.target.value)}
                  placeholder="Password (optional)"
                  className="w-full h-9 px-3 bg-[#0d100e] border border-[#2d352e] rounded text-white"
                />
              )}

              <div className="grid grid-cols-2 gap-2">
                <select
                  value={newRoomDifficulty}
                  onChange={(e) => setNewRoomDifficulty(e.target.value as GameDifficulty)}
                  className="h-9 px-2.5 bg-[#0d100e] border border-[#2d352e] rounded text-white"
                >
                  <option value="Survival">Survival</option>
                  <option value="Normal">Normal</option>
                  <option value="Hardcore">Hardcore</option>
                </select>
                <select
                  value={newRoomMaxPlayers}
                  onChange={(e) => setNewRoomMaxPlayers(Number(e.target.value))}
                  className="h-9 px-2.5 bg-[#0d100e] border border-[#2d352e] rounded text-white"
                >
                  <option value={2}>2 Players</option>
                  <option value={4}>4 Players</option>
                  <option value={8}>8 Players</option>
                  <option value={16}>16 Players</option>
                </select>
              </div>

              <div className="grid grid-cols-4 gap-1.5">
                {COOP_ROLES.map((role) => (
                  <GameButton
                    key={role}
                    size="sm"
                    variant={selectedRole === role ? 'amber' : 'secondary'}
                    title={getCoopRoleBonusMeta(role).description}
                    onClick={() => onSelectRole?.(role)}
                  >
                    {role}
                  </GameButton>
                ))}
              </div>

              <GameButton type="submit" variant="success" fullWidth data-testid="mp-create-room-btn">
                Create Room
              </GameButton>
            </form>
          )}

          {activeView === 'join_code' && (
            <form onSubmit={handleJoinByCode} className="space-y-3">
              <input
                type="text"
                maxLength={6}
                required
                value={joinCodeInput}
                onChange={(e) => setJoinCodeInput(e.target.value.toUpperCase())}
                placeholder="Masukkan Kode Room (4 huruf/angka)"
                className="w-full h-10 px-3 bg-[#0d100e] border border-[#2d352e] rounded text-white tracking-widest uppercase"
              />
              <input
                type="text"
                value={joinPasswordInput}
                onChange={(e) => setJoinPasswordInput(e.target.value)}
                placeholder="Password (if private)"
                className="w-full h-9 px-3 bg-[#0d100e] border border-[#2d352e] rounded text-white"
              />
              <GameButton type="submit" variant="primary" fullWidth>
                Join
              </GameButton>
            </form>
          )}

          {activeView === 'invite' && (
            <div className="p-4 bg-[#151a17] border border-[#2c362e] rounded text-center space-y-3">
              {currentRoom?.code || activeRoomCode ? (
                <>
                  <div className="text-[11px] text-[#a8a29e]">ROOM CODE</div>
                  <div
                    data-testid="mp-invite-room-code"
                    className="text-3xl font-black tracking-[0.3em] text-[#fde047]"
                  >
                    {currentRoom?.code || activeRoomCode}
                  </div>
                  <div className="flex flex-wrap items-center justify-center gap-2">
                    <GameButton variant="amber" icon={<Share2 className="w-4 h-4" />} onClick={handleCopyInvite}>
                      Copy Invite Link
                    </GameButton>
                    {currentRoom && onEnterMultiplayerWorld && (
                      <GameButton
                        variant="primary"
                        icon={<Play className="w-4 h-4" />}
                        onClick={() => onEnterMultiplayerWorld(currentRoom)}
                      >
                        Enter Room
                      </GameButton>
                    )}
                  </div>
                </>
              ) : (
                <div className="space-y-2.5 py-2">
                  <div className="text-[#cbd5e1] font-bold">Belum tergabung di room</div>
                  <div className="text-[11px] text-[#8a948c]">
                    Buat room baru atau gabung dengan kode untuk membagikan link undangan ke teman.
                  </div>
                  <GameButton size="sm" variant="success" onClick={() => setActiveView('create')}>
                    Create Room
                  </GameButton>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Right: Squad & Radio Chat */}
        <div className="sm:col-span-5 p-3 sm:p-4 bg-[#0e120f] flex flex-col gap-2.5 sm:gap-3 sm:overflow-hidden font-mono text-xs shrink-0 sm:shrink sm:min-h-0">
          <div className="flex items-center justify-between text-[#a8a29e]">
            <span>
              In Room: {activeRoomCode ? remotePlayers.length + 1 : 0}
            </span>
            <span>Role: {selectedRole}</span>
          </div>

          {activeRoomCode && (
            <div className="flex flex-wrap gap-1 text-[10px]">
              <span className="px-1.5 py-0.5 rounded bg-[#142318] border border-[#2a5434] text-[#86efac]">
                {hostUsername} (You)
              </span>
              {remotePlayers.map((rp) => (
                <span
                  key={rp.id}
                  className="px-1.5 py-0.5 rounded bg-[#161c24] border border-[#2d3e52] text-[#93c5fd]"
                >
                  {rp.username}
                </span>
              ))}
            </div>
          )}

          <div className="flex-1 min-h-[120px] sm:min-h-0 overflow-y-auto space-y-1.5 bg-[#121714] border border-[#242d26] rounded p-2.5">
            {chatMessages.length === 0 ? (
              <div className="text-[11px] text-[#6e7870] text-center py-6">
                {activeRoomCode
                  ? 'Belum ada pesan radio. Mulai obrolan dengan skuadmu.'
                  : 'Gabung atau buat room untuk menggunakan Radio Chat.'}
              </div>
            ) : (
              chatMessages.map((m, i) => (
                <div key={i} className="leading-snug">
                  <span className="text-[#fde047] font-bold">{m.sender}: </span>
                  <span className="text-[#e7e5df]">{m.text}</span>
                </div>
              ))
            )}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!chatInput.trim()) return;
              onSendChat(chatInput.trim());
              setChatInput('');
            }}
            className="flex gap-1.5"
          >
            <input
              type="text"
              value={chatInput}
              onChange={(e) => setChatInput(e.target.value)}
              placeholder="Message..."
              className="flex-1 h-9 px-2.5 bg-[#151a17] border border-[#2c362e] rounded text-white"
            />
            <GameButton type="submit" size="md" variant="primary" icon={<Send className="w-3.5 h-3.5" />} />
          </form>
        </div>
      </div>
    </GameModal>
  );
};
