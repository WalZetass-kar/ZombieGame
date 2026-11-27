import React, { useEffect, useState } from 'react';
import {
  Users,
  UserPlus,
  Search,
  Check,
  X,
  Crown,
  Copy,
  Send,
  Play,
  LogOut,
  MessageSquare,
  ChevronLeft,
  Bell,
  Swords,
  ShieldCheck,
} from 'lucide-react';
import { CAMPAIGN_LEVELS } from '../game/campaignShopSystem';
import { INDONESIAN_ITEMS } from '../game/itemsData';
import { soundEngine } from '../game/sound';
import { CharacterAppearance } from '../game/types';
import {
  FriendRequestRecord,
  LobbyInviteRecord,
  SocialUserProfile,
  SquadLobbyMember,
  SquadLobbyState,
  computePlayerFriendCode,
  respondToFriendRequest,
  searchSocialPlayers,
  sendFriendRequestToPlayer,
  sendLobbyInviteToFriend,
  sendSquadChat,
} from '../lib/socialSquadService';
import { MainMenuTabBar, MainMenuTabId } from './MainMenuTabBar';
import { PixelCharacterPreview } from './PixelCharacterPreview';
import { GameButton } from './ui/GameUI';

interface SquadLobbyPanelProps {
  isOpen: boolean;
  onClose: () => void;
  onSwitchMainTab?: (tab: MainMenuTabId) => void;
  coins?: number;
  dailyClaimable?: boolean;
  selfUid: string;
  isCloudAuth: boolean;
  selfMember: SquadLobbyMember;
  unlockedCampaignLevel: number;
  lobby: SquadLobbyState | null;
  friends: SocialUserProfile[];
  friendRequests: FriendRequestRecord[];
  lobbyInvites: LobbyInviteRecord[];
  onCreateLobby: (campaignLevel: number) => Promise<void>;
  onJoinLobbyCode: (code: string) => Promise<{ ok: boolean; message: string }>;
  onAcceptInvite: (invite: LobbyInviteRecord) => Promise<void>;
  onDeclineInvite: (inviteId: string) => Promise<void>;
  onLeaveLobby: () => Promise<void>;
  onToggleReady: () => Promise<void>;
  onStartSquadMatch: (mode: 'campaign' | 'survival', campaignLevel: number) => Promise<void>;
}

export const SquadLobbyPanel: React.FC<SquadLobbyPanelProps> = ({
  isOpen,
  onClose,
  onSwitchMainTab,
  coins,
  dailyClaimable,
  selfUid,
  isCloudAuth,
  selfMember,
  unlockedCampaignLevel,
  lobby,
  friends,
  friendRequests,
  lobbyInvites,
  onCreateLobby,
  onJoinLobbyCode,
  onAcceptInvite,
  onDeclineInvite,
  onLeaveLobby,
  onToggleReady,
  onStartSquadMatch,
}) => {
  const [rightTab, setRightTab] = useState<'friends' | 'search' | 'requests' | 'chat'>('friends');
  const [searchInput, setSearchInput] = useState('');
  const [searchResults, setSearchResults] = useState<SocialUserProfile[]>([]);
  const [searching, setSearching] = useState(false);
  const [joinCodeInput, setJoinCodeInput] = useState('');
  const [chatInput, setChatInput] = useState('');
  const [selectedMode, setSelectedMode] = useState<'campaign' | 'survival'>('campaign');
  const [selectedLevel, setSelectedLevel] = useState<number>(1);
  const [feedback, setFeedback] = useState<{ text: string; tone: 'ok' | 'err' } | null>(null);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);

  const selfFriendCode = computePlayerFriendCode(selfUid);

  useEffect(() => {
    if (isOpen && !lobby) {
      void onCreateLobby(selectedLevel);
    }
  }, [isOpen, lobby, onCreateLobby, selectedLevel]);

  if (!isOpen) return null;

  const membersList: SquadLobbyMember[] = lobby
    ? Object.values(lobby.members || {}).sort((a, b) => {
        if (a.uid === selfUid) return -1;
        if (b.uid === selfUid) return 1;
        return a.joinedAt - b.joinedAt;
      })
    : [selfMember];

  // Fill 4-slot Free Fire-style Squad lineup: [Left1, Center(You/Host), Right1, Right2]
  const orderedSlots: Array<SquadLobbyMember | null> = [
    membersList[1] || null,
    membersList[0] || selfMember,
    membersList[2] || null,
    membersList[3] || null,
  ];

  const isHost = !lobby || lobby.hostUid === selfUid;
  const selfReady = Boolean(lobby?.members?.[selfUid]?.ready);
  const allReady = membersList.every((m) => m.ready || m.isHost);
  const pendingNotifs = friendRequests.length + lobbyInvites.length;

  const showMsg = (text: string, tone: 'ok' | 'err' = 'ok') => {
    setFeedback({ text, tone });
    window.setTimeout(() => setFeedback(null), 3200);
  };

  const handleCopy = (val: string, label: string) => {
    navigator.clipboard?.writeText(val).catch(() => {});
    setCopiedCode(label);
    soundEngine.playButtonClick();
    window.setTimeout(() => setCopiedCode(null), 1600);
  };

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!searchInput.trim()) return;
    setSearching(true);
    const res = await searchSocialPlayers(searchInput, selfUid);
    setSearchResults(res);
    setSearching(false);
    if (res.length === 0) {
      showMsg('Pemain tidak ditemukan. Pastikan teman sudah login akun AFTERFALL.', 'err');
    }
  };

  const handleJoinCodeSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!joinCodeInput.trim()) return;
    const res = await onJoinLobbyCode(joinCodeInput.trim().toUpperCase());
    showMsg(res.message, res.ok ? 'ok' : 'err');
    if (res.ok) setJoinCodeInput('');
  };

  const handleSendChat = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatInput.trim() || !lobby) return;
    await sendSquadChat(lobby.code, selfUid, selfMember.displayName, chatInput);
    setChatInput('');
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="AFTERFALL Squad Lobby"
      data-testid="squad-lobby-screen"
      className="fixed inset-0 z-50 bg-[#070a09]/98 flex flex-col text-[#e7e5df] pointer-events-auto overflow-hidden"
    >
      {/* TOP BAR: Unified Main Menu Navigation Tabs + Copyable Player ID & Squad Code */}
      <MainMenuTabBar
        activeTab="squad"
        onSelectTab={onSwitchMainTab}
        onBack={onClose}
        title="MABAR SQUAD"
        subtitle={`SQUAD LOBBY · ${membersList.length}/4 SURVIVORS`}
        coins={coins}
        dailyClaimable={dailyClaimable}
        squadMemberCount={membersList.length}
        pendingSocialCount={pendingNotifs}
        rightSlot={
          <div className="flex flex-wrap items-center gap-1.5 font-mono text-[10px]">
            <button
              type="button"
              data-testid="squad-self-id-chip"
              onClick={() => handleCopy(selfFriendCode, 'id')}
              className="h-8 px-2.5 bg-[#141b16] hover:bg-[#1c261f] border border-[#2d3a30] rounded flex items-center gap-1.5 text-[#fde047] cursor-pointer"
              title="Salin ID Pemain untuk diberikan ke teman"
            >
              <span>ID: <strong>{selfFriendCode}</strong></span>
              <Copy className="w-3 h-3" />
              {copiedCode === 'id' && <span className="text-[#4ade80]">✓</span>}
            </button>

            {lobby && (
              <button
                type="button"
                data-testid="squad-lobby-code-chip"
                onClick={() => handleCopy(lobby.code, 'lobby')}
                className="h-8 px-2.5 bg-[#1b2214] hover:bg-[#25301b] border border-[#4ade80]/60 rounded flex items-center gap-1.5 text-[#86efac] cursor-pointer"
                title="Salin Kode Lobby Squad"
              >
                <span>Squad: <strong className="text-white">{lobby.code}</strong></span>
                <Copy className="w-3 h-3" />
                {copiedCode === 'lobby' && <span className="text-[#fde047]">✓</span>}
              </button>
            )}
          </div>
        }
      />

      {/* REAL-TIME INCOMING INVITE BANNER */}
      {lobbyInvites.length > 0 && (
        <div
          data-testid="squad-invite-banner"
          className="px-4 py-2 bg-[#2a1f0a] border-b border-[#eab308] flex flex-wrap items-center justify-between gap-2 text-xs font-mono shrink-0"
        >
          <span className="text-[#fef08a] font-bold">
            📨 {lobbyInvites[0].fromName} ({lobbyInvites[0].fromFriendCode}) mengundangmu ke Squad [{lobbyInvites[0].lobbyCode}] · {lobbyInvites[0].modeLabel}
          </span>
          <div className="flex items-center gap-1.5">
            <GameButton
              size="sm"
              variant="success"
              onClick={() => void onAcceptInvite(lobbyInvites[0])}
            >
              Gabung Squad
            </GameButton>
            <GameButton
              size="sm"
              variant="danger"
              onClick={() => void onDeclineInvite(lobbyInvites[0].id)}
            >
              Tolak
            </GameButton>
          </div>
        </div>
      )}

      {feedback && (
        <div
          className={`px-4 py-1.5 text-xs font-mono text-center shrink-0 ${
            feedback.tone === 'ok'
              ? 'bg-[#102917] text-[#86efac] border-b border-[#22c55e]/50'
              : 'bg-[#361313] text-[#fecaca] border-b border-[#ef4444]/50'
          }`}
        >
          {feedback.text}
        </div>
      )}

      {/* MAIN BODY: Left = FF-Style 4-Character Full-Body HD Stage | Right = Friends / Search / Invites / Chat */}
      <div className="flex-1 flex flex-col lg:grid lg:grid-cols-12 min-h-0 overflow-y-auto lg:overflow-hidden">
        {/* CENTER / LEFT: 4-PLAYER FULL-BODY HD SQUAD STAGE */}
        <div className="lg:col-span-8 flex flex-col justify-between p-3 sm:p-4 bg-gradient-to-b from-[#0b100d] via-[#090d0b] to-[#070908] min-h-[340px] lg:min-h-0">
          {/* 4-Slot Standing Lineup */}
          <div
            data-testid="squad-lineup-stage"
            className="flex-1 grid grid-cols-2 sm:grid-cols-4 gap-2 sm:gap-3 items-end my-auto py-2"
          >
            {orderedSlots.map((member, slotIdx) => {
              const isCenterHero = slotIdx === 1;
              if (!member) {
                return (
                  <button
                    key={`empty_${slotIdx}`}
                    type="button"
                    data-testid={`squad-empty-slot-${slotIdx}`}
                    onClick={() => {
                      soundEngine.playButtonClick();
                      setRightTab(friends.length > 0 ? 'friends' : 'search');
                    }}
                    className="h-52 sm:h-64 rounded-md border-2 border-dashed border-[#2a362d] hover:border-[#eab308]/80 bg-[#0d120f]/60 hover:bg-[#141d17]/80 flex flex-col items-center justify-center gap-2 transition-all cursor-pointer group"
                  >
                    <div className="w-11 h-11 rounded-full bg-[#151e18] border border-[#324236] group-hover:border-[#fde047] flex items-center justify-center text-[#86efac] group-hover:text-[#fde047]">
                      <UserPlus className="w-5 h-5" />
                    </div>
                    <div className="text-[11px] font-mono font-bold text-[#a8a29e] group-hover:text-white">
                      + Undang Teman
                    </div>
                    <div className="text-[9px] font-mono text-[#68756c]">Slot Squad #{slotIdx + 1}</div>
                  </button>
                );
              }

              const wepName =
                INDONESIAN_ITEMS[member.equippedWeaponCode]?.name.split(' ')[0] || 'Parang';

              return (
                <div
                  key={member.uid}
                  data-testid={`squad-member-card-${member.uid === selfUid ? 'self' : member.uid}`}
                  className={`rounded-md border overflow-hidden flex flex-col bg-[#0e1410]/95 shadow-xl transition-all ${
                    isCenterHero
                      ? 'border-[#eab308] ring-1 ring-[#eab308]/40'
                      : member.ready
                      ? 'border-[#22c55e]/70'
                      : 'border-[#2b372e]'
                  }`}
                >
                  <div className="px-2 py-1.5 bg-[#131a15] border-b border-[#243028] flex items-center justify-between gap-1 font-mono text-[10px]">
                    <span className="font-bold text-white truncate flex items-center gap-1">
                      {member.isHost && <Crown className="w-3 h-3 text-[#fde047] shrink-0" />}
                      <span className="truncate">{member.displayName}</span>
                    </span>
                    <span className="text-[9px] text-[#fde047] shrink-0">Lv.{member.level}</span>
                  </div>

                  <PixelCharacterPreview
                    appearance={member.appearance}
                    equippedWeaponCode={member.equippedWeaponCode}
                    hasArmor={member.hasArmor}
                    hasHelmet={member.hasHelmet}
                    hasBackpack={member.hasBackpack}
                    compassDir="SE"
                    pose="idle"
                    variant="diorama"
                    width={260}
                    height={210}
                    className="w-full block bg-[#090b0d]"
                  />

                  <div className="px-2 py-1.5 bg-[#101612] border-t border-[#222d26] flex items-center justify-between gap-1 font-mono text-[9px]">
                    <span className="text-[#94a398] truncate">{wepName}</span>
                    <span
                      className={`px-1.5 py-0.5 rounded font-bold uppercase ${
                        member.isHost
                          ? 'bg-[#422006] text-[#fde047]'
                          : member.ready
                          ? 'bg-[#14532d] text-[#86efac]'
                          : 'bg-[#27272a] text-[#a1a1aa]'
                      }`}
                    >
                      {member.isHost ? 'HOST' : member.ready ? 'SIAP' : 'BELUM'}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>

          {/* BOTTOM ACTION BAR: Mode/Level Picker + READY / START MATCH */}
          <div className="mt-3 p-3 bg-[#101612] border border-[#28342b] rounded-md flex flex-wrap items-center justify-between gap-2.5 font-mono text-xs">
            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center gap-1 bg-[#0a0e0c] border border-[#242e27] rounded p-0.5">
                <button
                  type="button"
                  disabled={!isHost}
                  onClick={() => setSelectedMode('campaign')}
                  className={`px-2.5 py-1 rounded text-[11px] font-bold cursor-pointer ${
                    selectedMode === 'campaign'
                      ? 'bg-[#ca8a04] text-[#090c0a]'
                      : 'text-[#a8a29e] hover:text-white'
                  }`}
                >
                  Kampanye Lv.1–30
                </button>
                <button
                  type="button"
                  disabled={!isHost}
                  onClick={() => setSelectedMode('survival')}
                  className={`px-2.5 py-1 rounded text-[11px] font-bold cursor-pointer ${
                    selectedMode === 'survival'
                      ? 'bg-[#16a34a] text-white'
                      : 'text-[#a8a29e] hover:text-white'
                  }`}
                >
                  Open World Co-op
                </button>
              </div>

              {selectedMode === 'campaign' && (
                <select
                  disabled={!isHost}
                  value={selectedLevel}
                  onChange={(e) => setSelectedLevel(Number(e.target.value))}
                  className="h-8 px-2 bg-[#141b16] border border-[#2f3c33] rounded text-[11px] text-[#fde047] font-bold"
                >
                  {CAMPAIGN_LEVELS.filter((c) => c.level <= Math.max(1, unlockedCampaignLevel)).map((c) => (
                    <option key={c.level} value={c.level}>
                      {c.title}
                    </option>
                  ))}
                </select>
              )}
            </div>

            <div className="flex items-center gap-2 ml-auto">
              {lobby && membersList.length > 1 && (
                <GameButton
                  size="sm"
                  variant="ghost"
                  icon={<LogOut className="w-3.5 h-3.5" />}
                  onClick={() => void onLeaveLobby()}
                >
                  Keluar Squad
                </GameButton>
              )}

              {isHost ? (
                <GameButton
                  size="md"
                  variant="amber"
                  icon={<Play className="w-4 h-4" />}
                  data-testid="squad-start-match-btn"
                  disabled={!allReady}
                  onClick={() => void onStartSquadMatch(selectedMode, selectedLevel)}
                >
                  {allReady ? 'MULAI MABAR' : 'Menunggu Teman SIAP...'}
                </GameButton>
              ) : (
                <GameButton
                  size="md"
                  variant={selfReady ? 'secondary' : 'success'}
                  icon={<ShieldCheck className="w-4 h-4" />}
                  data-testid="squad-toggle-ready-btn"
                  onClick={() => void onToggleReady()}
                >
                  {selfReady ? 'Batal Siap' : 'SIAP (READY)'}
                </GameButton>
              )}
            </div>
          </div>
        </div>

        {/* RIGHT PANEL: FRIENDS · FIND FRIENDS · REQUESTS · SQUAD CHAT */}
        <div className="lg:col-span-4 bg-[#0d120f] border-t lg:border-t-0 lg:border-l border-[#253028] flex flex-col min-h-[300px] lg:min-h-0">
          {/* Sub-Tabs */}
          <div className="grid grid-cols-4 border-b border-[#242e27] bg-[#111713] font-mono text-[10px] shrink-0">
            {(
              [
                { id: 'friends', label: `Teman (${friends.length})`, icon: Users },
                { id: 'search', label: 'Cari', icon: Search },
                { id: 'requests', label: pendingNotifs > 0 ? `Masuk (${pendingNotifs})` : 'Masuk', icon: Bell },
                { id: 'chat', label: 'Chat', icon: MessageSquare },
              ] as const
            ).map((t) => {
              const Icon = t.icon;
              const active = rightTab === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  data-testid={`squad-tab-${t.id}`}
                  onClick={() => {
                    soundEngine.playButtonClick();
                    setRightTab(t.id);
                  }}
                  className={`py-2.5 px-1 flex flex-col items-center gap-0.5 border-b-2 transition-colors cursor-pointer ${
                    active
                      ? 'border-[#eab308] text-[#fde047] bg-[#18201a] font-bold'
                      : 'border-transparent text-[#94a398] hover:text-white'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span className="truncate max-w-full">{t.label}</span>
                </button>
              );
            })}
          </div>

          {!isCloudAuth && (
            <div className="m-2.5 p-2.5 bg-[#2a1f0a] border border-[#d97706]/70 rounded text-[10px] font-mono text-[#fde68a]">
              Login dengan akun Google / Email AFTERFALL untuk mencari teman online & undang squad lintas perangkat!
            </div>
          )}

          {/* TAB 1: FRIENDS LIST */}
          {rightTab === 'friends' && (
            <div className="flex-1 p-3 overflow-y-auto space-y-2.5 font-mono text-xs">
              {/* Quick Join by 4-char Squad Code */}
              <form onSubmit={handleJoinCodeSubmit} className="flex gap-1.5">
                <input
                  type="text"
                  maxLength={4}
                  value={joinCodeInput}
                  onChange={(e) => setJoinCodeInput(e.target.value.toUpperCase())}
                  placeholder="Kode Squad (4 huruf)"
                  data-testid="squad-join-code-input"
                  className="flex-1 h-8 px-2.5 bg-[#151c17] border border-[#2d3a30] rounded text-white uppercase tracking-widest text-xs focus:outline-none focus:border-[#eab308]"
                />
                <GameButton type="submit" size="sm" variant="primary" data-testid="squad-join-code-btn">
                  Gabung
                </GameButton>
              </form>

              {friends.length === 0 ? (
                <div className="p-4 text-center bg-[#121814] border border-[#242f27] rounded space-y-2 text-[11px] text-[#94a398]">
                  <div>Belum ada teman di daftar.</div>
                  <GameButton size="sm" variant="amber" onClick={() => setRightTab('search')}>
                    Cari Teman Sekarang
                  </GameButton>
                </div>
              ) : (
                friends.map((fr) => (
                  <div
                    key={fr.uid}
                    className="p-2.5 bg-[#131a15] border border-[#27332a] rounded flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <div className="font-bold text-white flex items-center gap-1.5 truncate">
                        <span
                          className={`w-2 h-2 rounded-full shrink-0 ${
                            fr.status === 'online'
                              ? 'bg-[#4ade80]'
                              : fr.status === 'in_lobby'
                              ? 'bg-[#fde047]'
                              : fr.status === 'in_game'
                              ? 'bg-[#38bdf8]'
                              : 'bg-[#52525b]'
                          }`}
                        />
                        <span className="truncate">{fr.displayName}</span>
                      </div>
                      <div className="text-[10px] text-[#8a948c]">
                        {fr.friendCode} · Lv.{fr.level} ·{' '}
                        {fr.status === 'online'
                          ? 'Online'
                          : fr.status === 'in_lobby'
                          ? 'Di Lobby'
                          : fr.status === 'in_game'
                          ? 'Sedang Main'
                          : 'Offline'}
                      </div>
                    </div>
                    <GameButton
                      size="sm"
                      variant="success"
                      disabled={!lobby}
                      onClick={async () => {
                        if (!lobby) return;
                        const res = await sendLobbyInviteToFriend({
                          lobbyCode: lobby.code,
                          fromUid: selfUid,
                          fromName: selfMember.displayName,
                          toUid: fr.uid,
                          modeLabel:
                            selectedMode === 'campaign' ? `Kampanye Lv.${selectedLevel}` : 'Open World Co-op',
                        });
                        showMsg(res.message, res.ok ? 'ok' : 'err');
                      }}
                    >
                      + Undang
                    </GameButton>
                  </div>
                ))
              )}
            </div>
          )}

          {/* TAB 2: SEARCH FRIENDS BY ID OR USERNAME */}
          {rightTab === 'search' && (
            <div className="flex-1 p-3 overflow-y-auto space-y-3 font-mono text-xs">
              <form onSubmit={handleSearch} className="flex gap-1.5">
                <input
                  type="text"
                  value={searchInput}
                  onChange={(e) => setSearchInput(e.target.value)}
                  placeholder="Cari Username atau ID (AF-123456)"
                  data-testid="friend-search-input"
                  className="flex-1 h-9 px-2.5 bg-[#151c17] border border-[#2d3a30] rounded text-white text-xs focus:outline-none focus:border-[#eab308]"
                />
                <GameButton
                  type="submit"
                  size="sm"
                  variant="amber"
                  disabled={searching}
                  data-testid="friend-search-submit-btn"
                >
                  {searching ? '...' : 'Cari'}
                </GameButton>
              </form>

              <div className="text-[10px] text-[#8a948c]">
                Bagikan ID kamu <strong className="text-[#fde047]">{selfFriendCode}</strong> ke teman, atau ketik nama/ID teman di atas.
              </div>

              <div className="space-y-2">
                {searchResults.map((p) => {
                  const alreadyFriend = friends.some((f) => f.uid === p.uid);
                  return (
                    <div
                      key={p.uid}
                      className="p-2.5 bg-[#131a15] border border-[#28352b] rounded flex items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <div className="font-bold text-white truncate">{p.displayName}</div>
                        <div className="text-[10px] text-[#94a398]">
                          {p.friendCode} · Lv.{p.level} · {p.profession}
                        </div>
                      </div>
                      {alreadyFriend ? (
                        <span className="text-[10px] text-[#86efac] font-bold">✓ Teman</span>
                      ) : (
                        <GameButton
                          size="sm"
                          variant="primary"
                          icon={<UserPlus className="w-3.5 h-3.5" />}
                          onClick={async () => {
                            const res = await sendFriendRequestToPlayer({
                              fromUid: selfUid,
                              fromName: selfMember.displayName,
                              fromLevel: selfMember.level,
                              toUid: p.uid,
                            });
                            showMsg(res.message, res.ok ? 'ok' : 'err');
                          }}
                        >
                          Tambah
                        </GameButton>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* TAB 3: FRIEND REQUESTS & LOBBY INVITES */}
          {rightTab === 'requests' && (
            <div className="flex-1 p-3 overflow-y-auto space-y-2.5 font-mono text-xs">
              {friendRequests.length === 0 && lobbyInvites.length === 0 && (
                <div className="p-4 text-center bg-[#121814] border border-[#242f27] rounded text-[11px] text-[#94a398]">
                  Tidak ada permintaan pertemanan atau undangan masuk.
                </div>
              )}

              {lobbyInvites.map((inv) => (
                <div
                  key={inv.id}
                  className="p-2.5 bg-[#231b0b] border border-[#eab308]/70 rounded space-y-2"
                >
                  <div className="text-[#fde047] font-bold">
                    🎮 Undangan Squad [{inv.lobbyCode}] dari {inv.fromName}
                  </div>
                  <div className="text-[10px] text-[#d6d3cd]">{inv.modeLabel}</div>
                  <div className="flex gap-1.5">
                    <GameButton size="sm" variant="success" fullWidth onClick={() => void onAcceptInvite(inv)}>
                      Gabung
                    </GameButton>
                    <GameButton size="sm" variant="danger" fullWidth onClick={() => void onDeclineInvite(inv.id)}>
                      Tolak
                    </GameButton>
                  </div>
                </div>
              ))}

              {friendRequests.map((req) => (
                <div
                  key={req.id}
                  className="p-2.5 bg-[#131a15] border border-[#29362c] rounded flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <div className="font-bold text-white truncate">{req.fromName}</div>
                    <div className="text-[10px] text-[#94a398]">
                      {req.fromFriendCode} · Lv.{req.fromLevel}
                    </div>
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      aria-label="Terima"
                      onClick={async () => {
                        const res = await respondToFriendRequest({
                          request: req,
                          accept: true,
                          selfProfile: {
                            uid: selfUid,
                            displayName: selfMember.displayName,
                            level: selfMember.level,
                            equippedWeaponCode: selfMember.equippedWeaponCode,
                            appearance: selfMember.appearance,
                          },
                        });
                        showMsg(res.message, res.ok ? 'ok' : 'err');
                      }}
                      className="w-8 h-8 rounded bg-[#14532d] hover:bg-[#16a34a] text-white flex items-center justify-center cursor-pointer"
                    >
                      <Check className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      aria-label="Tolak"
                      onClick={async () => {
                        const res = await respondToFriendRequest({
                          request: req,
                          accept: false,
                          selfProfile: {
                            uid: selfUid,
                            displayName: selfMember.displayName,
                            level: selfMember.level,
                            equippedWeaponCode: selfMember.equippedWeaponCode,
                            appearance: selfMember.appearance,
                          },
                        });
                        showMsg(res.message, res.ok ? 'ok' : 'err');
                      }}
                      className="w-8 h-8 rounded bg-[#450a0a] hover:bg-[#dc2626] text-white flex items-center justify-center cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* TAB 4: SQUAD LOBBY CHAT */}
          {rightTab === 'chat' && (
            <div className="flex-1 flex flex-col min-h-0 p-3 gap-2 font-mono text-xs">
              <div className="flex-1 overflow-y-auto space-y-1.5 pr-1">
                {(lobby?.messages || []).map((m) => (
                  <div
                    key={m.id}
                    className={`px-2 py-1.5 rounded text-[11px] ${
                      m.senderUid === 'system'
                        ? 'bg-[#121a14] text-[#86efac] border border-[#213325]'
                        : 'bg-[#151c17] text-[#e7e5df] border border-[#263229]'
                    }`}
                  >
                    <span className="text-[#fde047] font-bold">{m.senderName}</span>{' '}
                    <span className="text-[9px] text-[#78847c]">{m.time}</span>
                    <div className="mt-0.5 break-words">{m.text}</div>
                  </div>
                ))}
              </div>
              <form onSubmit={handleSendChat} className="flex gap-1.5 shrink-0">
                <input
                  type="text"
                  value={chatInput}
                  onChange={(e) => setChatInput(e.target.value)}
                  placeholder="Tulis pesan squad..."
                  className="flex-1 h-8 px-2.5 bg-[#151c17] border border-[#2d3a30] rounded text-white text-xs focus:outline-none focus:border-[#eab308]"
                />
                <GameButton type="submit" size="sm" variant="primary" icon={<Send className="w-3.5 h-3.5" />}>
                  Kirim
                </GameButton>
              </form>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
