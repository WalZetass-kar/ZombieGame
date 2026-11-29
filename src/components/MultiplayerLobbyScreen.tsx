import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Bell,
  Check,
  CheckCircle2,
  Compass,
  Copy,
  Crown,
  Loader2,
  Lock,
  LogIn,
  LogOut,
  MapPin,
  Play,
  RefreshCw,
  Search,
  Shield,
  Swords,
  UserCheck,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import {
  getMpGameMode,
  getMpMap,
  MP_GAME_MODES,
  MP_MAPS,
  MpFriendRecord,
  MpGameModeId,
  MpInvitationStatus,
  MpMapId,
  MpPartyInvitation,
  MpPartyState,
} from '../game/multiplayerLobbyTypes';
import { PixelCharacterPreview } from './PixelCharacterPreview';
import { ConfirmActionModal, ConfirmActionRequest } from './ui/ConfirmActionModal';

export type MpLobbyTransportMode = 'connecting' | 'ws' | 'firestore' | 'local';

interface MultiplayerLobbyScreenProps {
  isOpen: boolean;
  selfPlayerId: string;
  party: MpPartyState | null;
  wsConnected: boolean;
  transportMode?: MpLobbyTransportMode;
  isAuthenticated?: boolean;
  onOpenAuthLogin?: () => void;
  onCreateLocalRoom?: () => void;
  friends: { online: MpFriendRecord[]; offline: MpFriendRecord[] };
  searchResults: MpFriendRecord[] | null;
  pendingInvites: MpPartyInvitation[];
  sentInviteStatus: Record<string, MpInvitationStatus>;
  lobbyNotice: string | null;
  startMatchError: { message: string; retryable: boolean } | null;
  onDismissNotice: () => void;
  onLeaveLobby: () => void;
  onJoinByCode: (code: string) => void;
  onSelectMode: (modeId: MpGameModeId) => void;
  onSelectMap: (mapId: MpMapId) => void;
  onToggleReady: () => void;
  onStartMatch: () => void;
  onKickMember: (targetPlayerId: string) => void;
  onSendInvite: (targetPlayerId: string) => void;
  onAddFriend: (targetPlayerId: string) => void;
  onSearchPlayers: (query: string) => void;
  onJoinFriendLobby: (friendPlayerId: string) => void;
  onAcceptInvite: (inviteId: string) => void;
  onDeclineInvite: (inviteId: string) => void;
}

export const MultiplayerLobbyScreen: React.FC<MultiplayerLobbyScreenProps> = ({
  isOpen,
  selfPlayerId,
  party,
  wsConnected,
  transportMode = wsConnected ? 'ws' : 'connecting',
  isAuthenticated = false,
  onOpenAuthLogin,
  onCreateLocalRoom,
  friends,
  searchResults,
  pendingInvites,
  sentInviteStatus,
  lobbyNotice,
  startMatchError,
  onDismissNotice,
  onLeaveLobby,
  onJoinByCode,
  onSelectMode,
  onSelectMap,
  onToggleReady,
  onStartMatch,
  onKickMember,
  onSendInvite,
  onAddFriend,
  onSearchPlayers,
  onJoinFriendLobby,
  onAcceptInvite,
  onDeclineInvite,
}) => {
  const [friendsDrawerOpen, setFriendsDrawerOpen] = useState(false);
  const [modeModalOpen, setModeModalOpen] = useState(false);
  const [mapModalOpen, setMapModalOpen] = useState(false);
  const [invitesOpen, setInvitesOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [joinCodeInput, setJoinCodeInput] = useState('');
  const [copiedCode, setCopiedCode] = useState(false);
  const [confirmRequest, setConfirmRequest] = useState<ConfirmActionRequest | null>(null);

  useEffect(() => {
    if (!friendsDrawerOpen) return;
    const t = window.setTimeout(() => {
      onSearchPlayers(searchQuery);
    }, 180);
    return () => window.clearTimeout(t);
  }, [friendsDrawerOpen, searchQuery, onSearchPlayers]);

  if (!isOpen) return null;

  const currentMode = getMpGameMode(party?.modeId || 'squad_survival');
  const currentMap = getMpMap(party?.mapId || 'abandoned_city');
  const isHost = Boolean(party && party.hostId === selfPlayerId);
  const selfMember = party?.members.find((m) => m.playerId === selfPlayerId) || null;
  const memberCount = party?.members.length || 0;
  const maxPlayers = party?.maxPlayers || currentMode.maxPlayers;
  const minPlayers = party?.minPlayers || currentMode.minPlayers;
  const unreadyMembers = (party?.members || []).filter((m) => m.role !== 'host' && !m.isReady);

  let startDisabledReason: string | null = null;
  if (!party) startDisabledReason = 'Menghubungkan ke server lobby...';
  else if (party.status === 'loading') startDisabledReason = 'Memuat pertandingan...';
  else if (memberCount < minPlayers)
    startDisabledReason = `Minimal ${minPlayers} survivor (${memberCount}/${minPlayers})`;
  else if (memberCount > maxPlayers)
    startDisabledReason = `Terlalu banyak pemain (maks ${maxPlayers})`;
  else if (unreadyMembers.length > 0)
    startDisabledReason = `Menunggu Ready: ${unreadyMembers.map((u) => u.username).join(', ')}`;

  const handleCopyCode = () => {
    if (!party?.code) return;
    try {
      void navigator.clipboard?.writeText(party.code);
    } catch {
      // ignore clipboard errors
    }
    setCopiedCode(true);
    window.setTimeout(() => setCopiedCode(false), 1600);
  };

  const slots = [0, 1, 2, 3] as const;

  const displayedSearchList =
    searchQuery.trim().length > 0 && searchResults !== null
      ? searchResults
      : friends.online;

  return (
    <div
      data-testid="mp-lobby-screen"
      className="fixed inset-0 z-[65] h-[100dvh] w-[100dvw] overflow-hidden flex flex-col bg-[#080b0a] text-[#ebe7df] select-none font-sans"
    >
      {/* Atmospheric AFTERFALL Survival Staging Backdrop */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(ellipse at 50% 25%, rgba(185, 28, 28, 0.16) 0%, rgba(15, 23, 20, 0.88) 48%, #070908 100%)',
        }}
      />
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 bottom-14 h-24 opacity-35"
        style={{
          background:
            'radial-gradient(ellipse at 50% 100%, rgba(234, 88, 12, 0.25) 0%, rgba(0, 0, 0, 0) 75%)',
        }}
      />

      {/* TOP HEADER BAR */}
      <header className="relative z-10 shrink-0 h-11 sm:h-12 px-2.5 sm:px-4 border-b border-[#253129] bg-[#0c110e] flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <button
            type="button"
            data-testid="mp-leave-lobby-btn"
            onClick={() => {
              if (!party) {
                onLeaveLobby();
                return;
              }
              setConfirmRequest({
                title: 'Tinggalkan Lobby Party?',
                message: isHost
                  ? 'Kamu akan keluar dari room ini dan peran Host berpindah otomatis ke anggota berikutnya.'
                  : 'Kamu akan keluar dari squad dan kembali ke Menu Utama.',
                confirmLabel: 'Leave Lobby',
                variant: 'danger',
                onConfirm: onLeaveLobby,
              });
            }}
            className="min-h-9 px-2.5 py-1.5 rounded bg-[#18201b] hover:bg-[#27332b] border border-[#324137] text-[11px] font-mono font-bold text-[#ebe6dc] flex items-center gap-1.5 cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#dc2626]"
          >
            <LogOut className="w-3.5 h-3.5 text-[#dc2626]" />
            <span>Leave Lobby</span>
          </button>

          <div
            data-testid="mp-transport-pill"
            className="hidden md:flex items-center gap-1.5 px-2 py-1 rounded bg-[#111714] border border-[#27332b] text-[10px] font-mono"
          >
            <span
              className={`w-2 h-2 rounded-full ${
                transportMode === 'ws' || transportMode === 'firestore'
                  ? 'bg-[#22c55e]'
                  : 'bg-[#f59e0b]'
              }`}
            />
            <span className="text-[#a3aba5]">
              {transportMode === 'ws'
                ? 'LIVE SERVER'
                : transportMode === 'firestore'
                ? 'CLOUD ONLINE'
                : transportMode === 'local'
                ? 'MODE LOKAL'
                : 'CONNECTING'}
            </span>
          </div>

          {party?.code && (
            <button
              type="button"
              data-testid="mp-lobby-code-pill"
              onClick={handleCopyCode}
              title="Salin Kode Lobby"
              className="px-2 py-1 rounded bg-[#111815] hover:bg-[#19231e] border border-[#3a4a3f] text-[10px] sm:text-xs font-mono text-[#fde047] flex items-center gap-1.5 cursor-pointer shrink-0"
            >
              <span className="text-[#8a9a8f] hidden sm:inline">KODE:</span>
              <span className="font-black tracking-wider">{party.code}</span>
              {copiedCode ? (
                <Check className="w-3 h-3 text-[#4ade80]" />
              ) : (
                <Copy className="w-3 h-3 text-[#94a3b8]" />
              )}
            </button>
          )}
        </div>

        {/* Center Active Config Summary */}
        <div className="hidden lg:flex items-center gap-2 px-3 py-1 rounded-full bg-[#121915] border border-[#2c3a31] text-[11px] font-mono">
          <Swords className="w-3.5 h-3.5 text-[#f59e0b]" />
          <span className="font-bold text-white uppercase">{currentMode.name}</span>
          <span className="text-[#4a5b50]">•</span>
          <MapPin className="w-3.5 h-3.5 text-[#4ade80]" />
          <span className="text-[#cbd5e1]">{currentMap.name}</span>
          <span className="text-[#4a5b50]">•</span>
          <span className="text-[#fde047] font-bold">
            {memberCount}/{maxPlayers}
          </span>
        </div>

        {/* Right Actions: Join Code, Friends, Incoming Invites */}
        <div className="flex items-center gap-1.5 shrink-0">
          <div className="hidden sm:flex items-center bg-[#111714] border border-[#2c3930] rounded overflow-hidden">
            <input
              type="text"
              value={joinCodeInput}
              onChange={(e) => setJoinCodeInput(e.target.value.toUpperCase().slice(0, 8))}
              placeholder="Kode..."
              data-testid="mp-join-code-input"
              className="w-20 px-2 py-1 bg-transparent text-[11px] font-mono text-white placeholder-[#64748b] focus:outline-none uppercase"
            />
            <button
              type="button"
              data-testid="mp-join-code-btn"
              disabled={!joinCodeInput.trim()}
              onClick={() => {
                if (joinCodeInput.trim()) {
                  onJoinByCode(joinCodeInput.trim());
                  setJoinCodeInput('');
                }
              }}
              className="px-2 py-1 bg-[#1e293b] hover:bg-[#334155] disabled:opacity-40 text-[10px] font-mono font-bold text-[#38bdf8] cursor-pointer"
            >
              Join
            </button>
          </div>

          <button
            type="button"
            data-testid="mp-open-friends-btn"
            onClick={() => {
              setFriendsDrawerOpen((v) => !v);
              setInvitesOpen(false);
            }}
            className="px-2.5 py-1.5 rounded bg-[#0e2230] hover:bg-[#133145] border border-[#38bdf8]/50 text-[11px] font-mono font-bold text-[#7dd3fc] flex items-center gap-1.5 cursor-pointer"
          >
            <UserPlus className="w-3.5 h-3.5" />
            <span>Invite Friends</span>
            <span className="px-1.5 py-0.2 rounded bg-[#08151f] text-[#4ade80] text-[10px]">
              {friends.online.length}
            </span>
          </button>

          <button
            type="button"
            data-testid="mp-invites-bell"
            onClick={() => {
              setInvitesOpen((v) => !v);
              setFriendsDrawerOpen(false);
            }}
            className="relative p-1.5 rounded bg-[#141c17] hover:bg-[#1e2922] border border-[#2e3c33] text-[#cbd5e1] cursor-pointer"
            title="Undangan Masuk"
          >
            <Bell className="w-4 h-4" />
            {pendingInvites.length > 0 && (
              <span className="absolute -top-1 -right-1 px-1 min-w-4 h-4 rounded-full bg-[#dc2626] text-[9px] font-mono font-bold text-white flex items-center justify-center">
                {pendingInvites.length}
              </span>
            )}
          </button>
        </div>
      </header>

      {/* CONFIG CHANGE OR ERROR BANNER */}
      {(startMatchError || lobbyNotice || party?.lastConfigChangeReason) && (
        <div
          data-testid="mp-lobby-banner"
          className={`relative z-10 shrink-0 px-3 py-1.5 text-[11px] font-mono flex items-center justify-between gap-2 border-b ${
            startMatchError
              ? 'bg-[#450a0a]/95 border-[#ef4444] text-[#fecaca]'
              : 'bg-[#17211b]/92 border-[#2f4236] text-[#fde047]'
          }`}
        >
          <div className="flex items-center gap-2 truncate">
            <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">
              {startMatchError?.message || lobbyNotice || party?.lastConfigChangeReason}
            </span>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            {startMatchError?.retryable && isHost && (
              <button
                type="button"
                data-testid="mp-retry-start-btn"
                onClick={onStartMatch}
                className="px-2 py-0.5 rounded bg-[#dc2626] hover:bg-[#ef4444] text-white font-bold text-[10px] flex items-center gap-1 cursor-pointer"
              >
                <RefreshCw className="w-3 h-3" />
                Retry
              </button>
            )}
            <button
              type="button"
              onClick={onDismissNotice}
              className="p-0.5 text-[#94a3b8] hover:text-white cursor-pointer"
              aria-label="Tutup pemberitahuan"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* CENTER 4-SLOT CHARACTER PODIUM STAGE OR FALLBACK SETUP */}
      <main className="relative z-10 flex-1 min-h-0 px-2 sm:px-6 py-1.5 sm:py-3 grid grid-cols-4 gap-1.5 sm:gap-3 items-stretch max-w-6xl w-full mx-auto">
        {!party && transportMode === 'local' ? (
          <div
            data-testid="mp-vercel-fallback-card"
            className="col-span-4 rounded-xl border border-[#2c3830] bg-[#101512] p-4 sm:p-6 flex flex-col sm:flex-row items-center justify-between gap-4 my-auto max-w-3xl w-full mx-auto shadow-2xl"
          >
            <div className="space-y-1.5 min-w-0 text-center sm:text-left">
              <div className="text-[10px] font-mono uppercase tracking-[0.2em] text-[#f59e0b] font-bold">
                MULTIPLAYER ONLINE &amp; LOKAL
              </div>
              <h2 className="text-xl sm:text-2xl font-black uppercase font-['Big_Shoulders_Display'] tracking-wider text-[#ebe6dc]">
                {isAuthenticated
                  ? 'Menyiapkan Cloud Lobby AFTERFALL'
                  : 'Masuk Akun untuk Mabar Lintas Perangkat'}
              </h2>
              <p className="text-xs font-mono text-[#a3aba5] leading-relaxed max-w-xl">
                Hosting web statis (Vercel) memakai sinkronisasi Firebase Firestore agar mabar tetap jalan tanpa server VPS. Login akun AFTERFALL untuk membuat squad online, atau langsung buka Room Solo Lokal untuk bermain sekarang.
              </p>
            </div>
            <div className="flex flex-col sm:flex-row gap-2 shrink-0 w-full sm:w-auto">
              {!isAuthenticated && onOpenAuthLogin && (
                <button
                  type="button"
                  data-testid="mp-fallback-login-btn"
                  onClick={onOpenAuthLogin}
                  className="min-h-[44px] px-4 py-2 rounded-lg bg-[#b91c1c] hover:bg-[#dc2626] text-white font-mono text-xs font-bold uppercase tracking-wider cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#dc2626]"
                >
                  Login Akun Online
                </button>
              )}
              {onCreateLocalRoom && (
                <button
                  type="button"
                  data-testid="mp-fallback-local-btn"
                  onClick={onCreateLocalRoom}
                  className="min-h-[44px] px-4 py-2 rounded-lg bg-[#161e19] hover:bg-[#212d25] border border-[#324137] text-[#ebe6dc] font-mono text-xs font-bold uppercase tracking-wider cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#dc2626]"
                >
                  Buat Room Solo Lokal
                </button>
              )}
            </div>
          </div>
        ) : (
          slots.map((slotIndex) => {
            const member = party?.members.find((m) => m.slotIndex === slotIndex) || null;
            const isSlotLocked = slotIndex >= maxPlayers;
            const isSelf = member?.playerId === selfPlayerId;

            return (
              <div
                key={slotIndex}
                data-testid={`mp-slot-${slotIndex}`}
                className={`relative rounded-xl border flex flex-col justify-between overflow-hidden transition-all ${
                  member
                    ? isSelf
                      ? 'bg-[#121714] border-[#b91c1c]/80'
                      : 'bg-[#0e1512] border-[#2b3b31]'
                    : isSlotLocked
                    ? 'bg-[#0a0e0c] border-[#1b241e] opacity-55'
                    : 'bg-[#0c120f] border-dashed border-[#2c3b31] hover:border-[#3c4d41]'
                }`}
              >
                {member ? (
                  <>
                    {/* Slot Top Badges: Host Crown / Member Kick */}
                    <div className="shrink-0 px-2 pt-1.5 flex items-center justify-between gap-1 z-10">
                      {member.role === 'host' ? (
                        <span
                          data-testid="mp-slot-host-badge"
                          className="px-1.5 py-0.5 rounded bg-[#2a1d08] border border-[#eab308]/70 text-[9px] sm:text-[10px] font-mono font-bold text-[#fde047] flex items-center gap-1"
                        >
                          <Crown className="w-3 h-3" />
                          HOST
                        </span>
                      ) : (
                        <span className="px-1.5 py-0.5 rounded bg-[#111915] border border-[#2a382f] text-[9px] font-mono text-[#a3aba5]">
                          SLOT {slotIndex + 1}
                        </span>
                      )}

                      {isHost && !isSelf && (
                        <button
                          type="button"
                          data-testid={`mp-kick-btn-${member.playerId}`}
                          onClick={() => {
                            setConfirmRequest({
                              title: `Keluarkan ${member.username}?`,
                              message: 'Pemain ini akan langsung dikeluarkan dari lobby party.',
                              confirmLabel: 'Kick Pemain',
                              variant: 'danger',
                              onConfirm: () => onKickMember(member.playerId),
                            });
                          }}
                          title={`Keluarkan ${member.username}`}
                          className="px-1.5 py-0.5 rounded bg-[#450a0a] hover:bg-[#991b1b] border border-[#ef4444]/50 text-[9px] font-mono font-bold text-[#fecaca] cursor-pointer"
                        >
                          Kick
                        </button>
                      )}
                    </div>

                    {/* Smooth 32-Bit Survivor Character on Staging Platform */}
                    <div className="relative flex-1 min-h-0 flex items-center justify-center px-1">
                      <div
                        aria-hidden
                        className="pointer-events-none absolute bottom-2 left-1/2 -translate-x-1/2 w-3/4 h-4 rounded-full blur-sm"
                        style={{
                          background:
                            member.role === 'host'
                              ? 'rgba(185, 28, 28, 0.24)'
                              : member.isReady
                              ? 'rgba(34, 197, 94, 0.22)'
                              : 'rgba(148, 163, 184, 0.14)',
                        }}
                      />
                      <PixelCharacterPreview
                        appearance={member.appearance}
                        equippedWeaponCode={member.equippedWeaponCode}
                        hasArmor={member.hasArmor}
                        hasHelmet={member.hasHelmet}
                        hasBackpack={member.hasBackpack}
                        compassDir="SE"
                        pose="idle"
                        variant="studio"
                        width={190}
                        height={200}
                        className="w-full h-full max-h-full object-contain rounded-lg"
                      />
                    </div>

                    {/* Slot Bottom Nameplate + Online + Ready Status */}
                    <div className="shrink-0 px-2 py-1.5 bg-[#090d0b] border-t border-[#1e2822] space-y-1">
                      <div className="flex items-center justify-between gap-1">
                        <div className="flex items-center gap-1 min-w-0">
                          <span
                            className={`w-2 h-2 rounded-full shrink-0 ${
                              member.onlineStatus === 'offline' ? 'bg-[#64748b]' : 'bg-[#22c55e]'
                            }`}
                          />
                          <span className="text-[11px] sm:text-xs font-bold text-[#ebe6dc] truncate">
                            {member.username}
                            {isSelf ? ' (Kamu)' : ''}
                          </span>
                        </div>
                        <span className="text-[9px] font-mono text-[#a3aba5] shrink-0">
                          Lv.{member.level}
                        </span>
                      </div>

                      <div
                        data-testid={`mp-slot-ready-${slotIndex}`}
                        className={`w-full py-0.5 rounded text-center text-[9px] sm:text-[10px] font-mono font-black tracking-wider uppercase border ${
                          member.role === 'host'
                            ? 'bg-[#2a1a05] border-[#d97706]/70 text-[#fde047]'
                            : member.isReady
                            ? 'bg-[#0b2e1a] border-[#22c55e]/75 text-[#4ade80]'
                            : 'bg-[#161d19] border-[#334139] text-[#a3aba5]'
                        }`}
                      >
                        {member.role === 'host'
                          ? 'LEADER · SIAP'
                          : member.isReady
                          ? 'READY'
                          : 'BELUM SIAP'}
                      </div>
                    </div>
                  </>
                ) : isSlotLocked ? (
                  <div className="flex-1 flex flex-col items-center justify-center p-2 text-center gap-1.5">
                    <Lock className="w-5 h-5 text-[#475569]" />
                    <span className="text-[10px] font-mono font-bold text-[#64748b] uppercase">
                      Terkunci
                    </span>
                    <span className="text-[9px] font-mono text-[#475569] hidden sm:inline">
                      Batas {currentMode.name}
                    </span>
                  </div>
                ) : (
                  <div className="flex-1 flex flex-col items-center justify-center p-2 text-center gap-2">
                    <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-full bg-[#111915] border border-[#2a3930] flex items-center justify-center">
                      <Users className="w-5 h-5 sm:w-6 sm:h-6 text-[#4b5e53]" />
                    </div>
                    <div className="text-[10px] font-mono text-[#7c8c82] hidden sm:block">
                      Slot Kosong {slotIndex + 1}
                    </div>
                    <button
                      type="button"
                      data-testid={`mp-slot-invite-btn-${slotIndex}`}
                      onClick={() => {
                        setFriendsDrawerOpen(true);
                        setInvitesOpen(false);
                      }}
                      className="min-h-9 px-2.5 py-1.5 rounded bg-[#141d18] hover:bg-[#1e2a23] border border-[#324237] text-[10px] sm:text-xs font-mono font-bold text-[#ebe6dc] flex items-center gap-1 cursor-pointer"
                    >
                      <UserPlus className="w-3.5 h-3.5 text-[#38bdf8]" />
                      <span>Invite</span>
                    </button>
                  </div>
                )}
              </div>
            );
          })
        )}
      </main>

      {/* BOTTOM TACTICAL CONTROL DOCK */}
      <footer className="relative z-10 shrink-0 px-2.5 sm:px-5 py-2 border-t border-[#253129] bg-[#0b100d] flex items-center justify-between gap-2">
        {/* Left: Mode & Map Selectors */}
        <div className="flex items-center gap-2 min-w-0">
          <button
            type="button"
            data-testid="mp-select-mode-btn"
            disabled={!isHost}
            onClick={() => isHost && setModeModalOpen(true)}
            title={isHost ? 'Pilih Game Mode' : 'Hanya Host yang dapat memilih mode'}
            className={`px-2.5 sm:px-3.5 py-1.5 rounded-lg border text-left transition flex items-center gap-2 ${
              isHost
                ? 'bg-[#141d17] hover:bg-[#1c2920] border-[#d97706]/70 cursor-pointer'
                : 'bg-[#101612] border-[#26322a] opacity-90 cursor-default'
            }`}
          >
            <Swords className="w-4 h-4 text-[#f59e0b] shrink-0" />
            <div className="min-w-0">
              <div className="text-[9px] font-mono uppercase text-[#94a39b] flex items-center gap-1">
                <span>Mode</span>
                {!isHost && <span className="text-[#64748b]">(Host)</span>}
              </div>
              <div className="text-xs sm:text-sm font-bold text-white truncate max-w-[115px] sm:max-w-[160px]">
                {currentMode.name}
              </div>
            </div>
          </button>

          <button
            type="button"
            data-testid="mp-select-map-btn"
            disabled={!isHost}
            onClick={() => isHost && setMapModalOpen(true)}
            title={isHost ? 'Pilih Map Pertempuran' : 'Hanya Host yang dapat memilih map'}
            className={`px-2.5 sm:px-3.5 py-1.5 rounded-lg border text-left transition flex items-center gap-2 ${
              isHost
                ? 'bg-[#141d17] hover:bg-[#1c2920] border-[#22c55e]/60 cursor-pointer'
                : 'bg-[#101612] border-[#26322a] opacity-90 cursor-default'
            }`}
          >
            <Compass className="w-4 h-4 text-[#4ade80] shrink-0" />
            <div className="min-w-0">
              <div className="text-[9px] font-mono uppercase text-[#94a39b] flex items-center gap-1">
                <span>Map</span>
                {!isHost && <span className="text-[#64748b]">(Host)</span>}
              </div>
              <div className="text-xs sm:text-sm font-bold text-white truncate max-w-[120px] sm:max-w-[170px]">
                {currentMap.name}
              </div>
            </div>
          </button>
        </div>

        {/* Right: Host Start Match / Member Ready */}
        <div className="flex items-center gap-2 shrink-0">
          {isHost && startDisabledReason && (
            <span className="hidden md:inline text-[11px] font-mono text-[#f59e0b]">
              {startDisabledReason}
            </span>
          )}

          {!party ? (
            transportMode === 'local' ? (
              <button
                key="mp-local-create-btn"
                type="button"
                data-testid="mp-create-local-footer-btn"
                onClick={() => onCreateLocalRoom?.()}
                className="min-h-10 px-4 sm:px-6 py-2 rounded-lg border border-[#38473c] bg-[#161e19] hover:bg-[#212c24] text-[#ebe6dc] font-mono text-xs sm:text-sm font-black uppercase tracking-wider flex items-center gap-2 cursor-pointer"
              >
                <Play className="w-4 h-4 fill-current text-[#dc2626]" />
                <span>Room Solo Lokal</span>
              </button>
            ) : (
              <button
                key="mp-connecting-btn"
                type="button"
                disabled
                className="px-4 sm:px-7 py-2 sm:py-2.5 rounded-lg border border-[#2d3831] bg-[#161c18] text-[#9ca3af] font-mono text-xs sm:text-sm font-black uppercase tracking-wider flex items-center gap-2 opacity-75 cursor-not-allowed"
              >
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Menghubungkan...</span>
              </button>
            )
          ) : isHost ? (
            <button
              key="mp-host-start-btn"
              type="button"
              data-testid="mp-start-match-btn"
              disabled={Boolean(startDisabledReason)}
              onClick={() => {
                setConfirmRequest({
                  title: `Mulai Pertandingan ${currentMode.name}?`,
                  message: `Semua survivor di squad akan sinkron memasuki sektor ${currentMap.name}.`,
                  details: [
                    `Mode: ${currentMode.name} · Map: ${currentMap.name}`,
                    `Jumlah Survivor: ${memberCount}/${maxPlayers}`,
                  ],
                  confirmLabel: 'Mulai Match',
                  variant: 'primary',
                  onConfirm: onStartMatch,
                });
              }}
              className={`min-h-10 px-4 sm:px-7 py-2 sm:py-2.5 rounded-lg border font-mono text-xs sm:text-sm font-black uppercase tracking-wider flex items-center gap-2 shadow-lg transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#dc2626] ${
                startDisabledReason
                  ? 'bg-[#2a1717] text-[#9ca3af] border-[#4b2525] opacity-75 cursor-not-allowed'
                  : 'bg-[#b91c1c] hover:bg-[#dc2626] text-white border-[#f87171]/60 cursor-pointer'
              }`}
            >
              {party.status === 'loading' ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Play className="w-4 h-4 fill-current" />
              )}
              <span>Start Match</span>
            </button>
          ) : (
            <button
              key="mp-member-ready-btn"
              type="button"
              data-testid="mp-ready-btn"
              onClick={() => {
                if (selfMember?.isReady) {
                  setConfirmRequest({
                    title: 'Batalkan Status Ready?',
                    message: 'Host tidak akan bisa memulai pertandingan sebelum kamu siap kembali.',
                    confirmLabel: 'Ya, Batalkan Ready',
                    variant: 'amber',
                    onConfirm: onToggleReady,
                  });
                } else {
                  onToggleReady();
                }
              }}
              className={`min-h-10 px-5 sm:px-8 py-2 sm:py-2.5 rounded-lg border font-mono text-xs sm:text-sm font-black uppercase tracking-wider flex items-center gap-2 shadow-lg cursor-pointer transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#dc2626] ${
                selfMember?.isReady
                  ? 'bg-[#ca8a04] hover:bg-[#eab308] border-[#fde047] text-[#090c0a]'
                  : 'bg-[#15803d] hover:bg-[#16a34a] border-[#4ade80] text-white'
              }`}
            >
              {selfMember?.isReady ? <X className="w-4 h-4" /> : <CheckCircle2 className="w-4 h-4" />}
              <span>{selfMember?.isReady ? 'Cancel Ready' : 'Ready'}</span>
            </button>
          )}
        </div>
      </footer>

      {/* SLIDE-OVER FRIENDS & INVITE DRAWER */}
      {friendsDrawerOpen && (
        <aside
          data-testid="mp-friends-drawer"
          className="absolute top-11 sm:top-12 bottom-14 right-0 z-30 w-full max-w-sm bg-[#0c120f]/98 border-l border-[#2c3b32] shadow-2xl flex flex-col overflow-hidden"
        >
          <div className="p-3 border-b border-[#223027] flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-mono font-bold text-[#7dd3fc]">
              <Users className="w-4 h-4" />
              <span>INVITE &amp; TEMAN SURVIVOR</span>
            </div>
            <button
              type="button"
              data-testid="mp-close-friends-btn"
              onClick={() => setFriendsDrawerOpen(false)}
              className="p-1 rounded hover:bg-[#1a241e] text-[#94a3b8] hover:text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="p-2.5 border-b border-[#1c2720]">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-[#64748b] absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari username, ID, atau AF-Code..."
                data-testid="mp-friend-search-input"
                className="w-full pl-8 pr-3 py-1.5 rounded bg-[#121a15] border border-[#2a382f] text-xs font-mono text-white placeholder-[#64748b] focus:outline-none focus:border-[#38bdf8]"
              />
            </div>
          </div>

          <div className="flex-1 min-h-0 overflow-y-auto p-2.5 space-y-3">
            {/* Online / Search Matches */}
            <div className="space-y-1.5">
              <div className="text-[10px] font-mono font-bold uppercase tracking-wider text-[#4ade80]">
                {searchQuery.trim()
                  ? `Hasil Pencarian (${displayedSearchList.length})`
                  : `Online (${friends.online.length})`}
              </div>
              {displayedSearchList.length === 0 ? (
                <div className="p-3 rounded bg-[#111714] border border-[#222d26] text-[11px] font-mono text-[#64748b] text-center">
                  Belum ada survivor online yang cocok.
                </div>
              ) : (
                displayedSearchList.map((f) => {
                  const invSt = sentInviteStatus[f.playerId] || f.inviteStatus;
                  const alreadyInParty = Boolean(party?.members.some((m) => m.playerId === f.playerId));
                  const inMatch = f.onlineStatus === 'in_match';
                  const isOffline = f.onlineStatus === 'offline';

                  return (
                    <div
                      key={f.playerId}
                      data-testid={`mp-friend-row-${f.playerId}`}
                      className="p-2 rounded-lg bg-[#111915] border border-[#243229] flex items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span
                            className={`w-2 h-2 rounded-full shrink-0 ${
                              isOffline
                                ? 'bg-[#64748b]'
                                : inMatch
                                ? 'bg-[#ef4444]'
                                : 'bg-[#22c55e]'
                            }`}
                          />
                          <span className="text-xs font-bold text-white truncate">{f.username}</span>
                          {f.isFriend && <UserCheck className="w-3 h-3 text-[#4ade80] shrink-0" />}
                        </div>
                        <div className="text-[10px] font-mono text-[#8a9a90] truncate">
                          {f.friendCode} ·{' '}
                          {inMatch
                            ? 'Dalam Match'
                            : f.onlineStatus === 'in_lobby'
                            ? `Di Lobby (${f.partyMemberCount}/${f.partyMaxPlayers})`
                            : isOffline
                            ? 'Offline'
                            : 'Online'}
                        </div>
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        {!f.isFriend && (
                          <button
                            type="button"
                            onClick={() => onAddFriend(f.playerId)}
                            title="Tambah Teman"
                            className="px-1.5 py-1 rounded bg-[#16201a] hover:bg-[#1f2e25] border border-[#2e4035] text-[10px] font-mono text-[#bbf7d0] cursor-pointer"
                          >
                            +Teman
                          </button>
                        )}
                        {f.canJoin && (
                          <button
                            type="button"
                            data-testid={`mp-join-friend-btn-${f.playerId}`}
                            onClick={() => onJoinFriendLobby(f.playerId)}
                            className="px-2 py-1 rounded bg-[#14532d] hover:bg-[#166534] border border-[#4ade80]/60 text-[10px] font-mono font-bold text-[#dcfce7] flex items-center gap-1 cursor-pointer"
                          >
                            <LogIn className="w-3 h-3" />
                            Join
                          </button>
                        )}
                        <button
                          type="button"
                          data-testid={`mp-invite-btn-${f.playerId}`}
                          disabled={alreadyInParty || inMatch || isOffline || invSt === 'sending' || invSt === 'pending'}
                          onClick={() => onSendInvite(f.playerId)}
                          className="px-2 py-1 rounded bg-[#0c2638] hover:bg-[#113954] disabled:bg-[#171f1c] disabled:text-[#64748b] border border-[#38bdf8]/50 disabled:border-[#28332c] text-[10px] font-mono font-bold text-[#7dd3fc] cursor-pointer disabled:cursor-not-allowed"
                        >
                          {alreadyInParty
                            ? 'Di Tim'
                            : inMatch
                            ? 'In Match'
                            : invSt === 'sending'
                            ? 'Sending...'
                            : invSt === 'pending'
                            ? 'Pending'
                            : invSt === 'accepted'
                            ? 'Accepted'
                            : invSt === 'declined'
                            ? 'Declined'
                            : invSt === 'expired'
                            ? 'Expired'
                            : 'Invite'}
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            {/* Offline Friends */}
            {friends.offline.length > 0 && !searchQuery.trim() && (
              <div className="space-y-1.5 pt-1 border-t border-[#1e2922]">
                <div className="text-[10px] font-mono font-bold uppercase tracking-wider text-[#64748b]">
                  Offline ({friends.offline.length})
                </div>
                {friends.offline.map((f) => (
                  <div
                    key={f.playerId}
                    className="p-2 rounded-lg bg-[#0d120f] border border-[#1e2620] flex items-center justify-between gap-2 opacity-75"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="w-2 h-2 rounded-full bg-[#475569] shrink-0" />
                        <span className="text-xs font-bold text-[#cbd5e1] truncate">{f.username}</span>
                      </div>
                      <div className="text-[10px] font-mono text-[#64748b]">{f.friendCode} · Offline</div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </aside>
      )}

      {/* INCOMING INVITES PANEL */}
      {invitesOpen && (
        <aside
          data-testid="mp-invites-drawer"
          className="absolute top-12 right-3 z-30 w-80 max-w-[calc(100vw-24px)] bg-[#0c120f]/98 border border-[#38bdf8]/50 rounded-xl shadow-2xl p-3 space-y-2.5"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-mono font-bold text-[#7dd3fc]">UNDANGAN MASUK ({pendingInvites.length})</span>
            <button
              type="button"
              onClick={() => setInvitesOpen(false)}
              className="p-0.5 text-[#94a3b8] hover:text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          {pendingInvites.length === 0 ? (
            <div className="p-3 text-[11px] font-mono text-[#64748b] text-center">
              Tidak ada undangan aktif.
            </div>
          ) : (
            pendingInvites.map((inv) => {
              const modeDef = getMpGameMode(inv.modeId);
              const mapDef = getMpMap(inv.mapId);
              return (
                <div
                  key={inv.id}
                  className="p-2.5 rounded-lg bg-[#121a16] border border-[#2c3b32] space-y-2"
                >
                  <div className="text-xs font-bold text-white">
                    {inv.senderName} mengundangmu!
                  </div>
                  <div className="text-[10px] font-mono text-[#94a39b]">
                    {modeDef.name} · {mapDef.name}
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setConfirmRequest({
                          title: `Terima Undangan ${inv.senderName}?`,
                          message: `Kamu akan bergabung ke lobby [${inv.partyCode}] (${modeDef.name} · ${mapDef.name}).`,
                          confirmLabel: 'Gabung Lobby',
                          variant: 'primary',
                          onConfirm: () => onAcceptInvite(inv.id),
                        });
                      }}
                      className="flex-1 py-1.5 rounded bg-[#15803d] hover:bg-[#16a34a] text-white text-[11px] font-mono font-bold cursor-pointer"
                    >
                      Accept
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setConfirmRequest({
                          title: 'Tolak Undangan?',
                          message: `Undangan dari ${inv.senderName} ke lobby [${inv.partyCode}] akan ditolak.`,
                          confirmLabel: 'Tolak',
                          variant: 'danger',
                          onConfirm: () => onDeclineInvite(inv.id),
                        });
                      }}
                      className="flex-1 py-1.5 rounded bg-[#331a1a] hover:bg-[#451f1f] text-[#fca5a5] text-[11px] font-mono font-bold cursor-pointer"
                    >
                      Decline
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </aside>
      )}

      {/* SELECT GAME MODE MODAL (HOST) */}
      {modeModalOpen && (
        <div
          data-testid="mp-mode-modal"
          className="fixed inset-0 z-40 bg-black/75 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div className="max-w-lg w-full bg-[#0e1411] border border-[#2f3e34] rounded-xl p-4 space-y-3 shadow-2xl">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 font-mono text-sm font-black text-white">
                <Swords className="w-4 h-4 text-[#f59e0b]" />
                <span>PILIH GAME MODE</span>
              </div>
              <button
                type="button"
                onClick={() => setModeModalOpen(false)}
                className="p-1 text-[#94a3b8] hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-[60dvh] overflow-y-auto">
              {MP_GAME_MODES.map((m) => {
                const selected = party?.modeId === m.id;
                const blockedBySize = memberCount > m.maxPlayers;
                return (
                  <button
                    key={m.id}
                    type="button"
                    data-testid={`mp-mode-option-${m.id}`}
                    disabled={blockedBySize}
                    onClick={() => {
                      if (selected) {
                        setModeModalOpen(false);
                        return;
                      }
                      setModeModalOpen(false);
                      setConfirmRequest({
                        title: `Ubah Mode ke ${m.name}?`,
                        message: 'Mengganti Game Mode akan me-reset status Ready seluruh anggota tim.',
                        details: [`Batas Pemain: ${m.minPlayers}-${m.maxPlayers}P`, `Persiapan Damai: ${m.prepSeconds} detik`],
                        confirmLabel: 'Ubah Mode',
                        variant: 'amber',
                        onConfirm: () => onSelectMode(m.id),
                      });
                    }}
                    className={`p-3 rounded-lg border text-left transition cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${
                      selected
                        ? 'bg-[#1b271f] border-[#f59e0b]'
                        : 'bg-[#121915] hover:bg-[#17211c] border-[#29372e]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span className="text-xs font-bold text-white">{m.name}</span>
                      <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-black/40 text-[#fde047]">
                        {m.minPlayers === m.maxPlayers ? `${m.maxPlayers}P` : `${m.minPlayers}–${m.maxPlayers}P`}
                      </span>
                    </div>
                    <p className="text-[10px] font-mono text-[#94a39b] mt-1">{m.subtitle}</p>
                    <div className="text-[9px] font-mono text-[#4ade80] mt-1.5">
                      {m.difficultyLabel} · Persiapan Damai {m.prepSeconds}s
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* SELECT MAP MODAL (HOST) */}
      {mapModalOpen && (
        <div
          data-testid="mp-map-modal"
          className="fixed inset-0 z-40 bg-black/75 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div className="max-w-lg w-full bg-[#0e1411] border border-[#2f3e34] rounded-xl p-4 space-y-3 shadow-2xl">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 font-mono text-sm font-black text-white">
                <Shield className="w-4 h-4 text-[#4ade80]" />
                <span>PILIH MAP AFTERFALL</span>
              </div>
              <button
                type="button"
                onClick={() => setMapModalOpen(false)}
                className="p-1 text-[#94a3b8] hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-h-[60dvh] overflow-y-auto">
              {MP_MAPS.map((mp) => {
                const selected = party?.mapId === mp.id;
                return (
                  <button
                    key={mp.id}
                    type="button"
                    data-testid={`mp-map-option-${mp.id}`}
                    onClick={() => {
                      if (selected) {
                        setMapModalOpen(false);
                        return;
                      }
                      setMapModalOpen(false);
                      setConfirmRequest({
                        title: `Pilih Sektor ${mp.name}?`,
                        message: 'Mengganti peta pertempuran akan me-reset status Ready seluruh anggota tim.',
                        details: [`Ancaman: ${mp.threatLabel}`, `Loot Utama: ${mp.lootLabel}`],
                        confirmLabel: 'Pilih Map Ini',
                        variant: 'amber',
                        onConfirm: () => onSelectMap(mp.id),
                      });
                    }}
                    className={`p-3 rounded-lg border text-left transition cursor-pointer ${
                      selected
                        ? 'bg-[#13261a] border-[#4ade80]'
                        : 'bg-[#121915] hover:bg-[#17211c] border-[#29372e]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span className="text-xs font-bold text-white">{mp.name}</span>
                      <span
                        className="text-[9px] font-mono px-1.5 py-0.5 rounded bg-black/40 font-bold"
                        style={{ color: mp.accentColor }}
                      >
                        {mp.threatLabel}
                      </span>
                    </div>
                    <div className="text-[10px] font-mono text-[#7dd3fc] mt-0.5">{mp.subtitle}</div>
                    <p className="text-[10px] text-[#a3b0a6] mt-1 leading-snug">{mp.description}</p>
                    <div className="text-[9px] font-mono text-[#fde047] mt-1.5">
                      Loot: {mp.lootLabel}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}
      <ConfirmActionModal request={confirmRequest} onClose={() => setConfirmRequest(null)} />
    </div>
  );
};
