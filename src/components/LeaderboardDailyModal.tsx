import React, { useCallback, useEffect, useState } from 'react';
import { Gift, RefreshCw, Trophy, UploadCloud, CheckCircle2, Package, Coins, Award } from 'lucide-react';
import { INDONESIAN_ITEMS } from '../game/itemsData';
import {
  DAILY_REWARD_TIERS,
  canClaimDailyReward,
  getNextDailyRewardTier,
} from '../game/progressionSystem';
import { DailyRewardState, LeaderboardEntry } from '../game/types';
import { getApiUrl } from '../lib/endpoints';
import { fetchGlobalLeaderboardFromCloud } from '../lib/firebaseSync';
import { MainMenuTabBar, MainMenuTabId } from './MainMenuTabBar';
import { ConfirmActionModal, ConfirmActionRequest } from './ui/ConfirmActionModal';
import { GameButton, GameTabs } from './ui/GameUI';

interface LeaderboardDailyModalProps {
  isOpen: boolean;
  initialTab?: 'leaderboard' | 'daily';
  onClose: () => void;
  onSwitchMainTab?: (tab: MainMenuTabId) => void;
  coins?: number;
  squadMemberCount?: number;
  pendingSocialCount?: number;
  currentUid: string;
  currentDisplayName: string;
  dailyReward: DailyRewardState;
  onClaimDailyReward: () => void;
  onSyncMyScore: () => Promise<void>;
}

export const LeaderboardDailyModal: React.FC<LeaderboardDailyModalProps> = ({
  isOpen,
  initialTab = 'leaderboard',
  onClose,
  onSwitchMainTab,
  coins,
  squadMemberCount,
  pendingSocialCount,
  currentUid,
  currentDisplayName,
  dailyReward,
  onClaimDailyReward,
  onSyncMyScore,
}) => {
  const [tab, setTab] = useState<'leaderboard' | 'daily'>(initialTab);
  const [sortBy, setSortBy] = useState<
    'survivorLevel' | 'zombieKills' | 'survivalDays' | 'stageClearedLevel'
  >('survivorLevel');
  const [entries, setEntries] = useState<LeaderboardEntry[]>([]);
  const [loading, setLoading] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [confirmRequest, setConfirmRequest] = useState<ConfirmActionRequest | null>(null);

  useEffect(() => {
    if (isOpen) setTab(initialTab);
  }, [isOpen, initialTab]);

  const loadLeaderboard = useCallback(async () => {
    setLoading(true);
    try {
      const cloudWithTimeout = Promise.race<LeaderboardEntry[]>([
        fetchGlobalLeaderboardFromCloud(sortBy, 25).catch(() => []),
        new Promise<LeaderboardEntry[]>((resolve) => setTimeout(() => resolve([]), 1600)),
      ]);
      const [cloudRows, apiRes] = await Promise.all([
        cloudWithTimeout,
        fetch(getApiUrl(`/api/leaderboard?sort=${sortBy}`))
          .then((r) => (r.ok ? r.json() : { entries: [] }))
          .catch(() => ({ entries: [] })),
      ]);

      const merged = new Map<string, LeaderboardEntry>();
      const apiRows = Array.isArray(apiRes.entries) ? (apiRes.entries as LeaderboardEntry[]) : [];
      for (const row of [...apiRows, ...cloudRows]) {
        if (!row?.uid || !row?.displayName) continue;
        const prev = merged.get(row.uid);
        if (!prev || row.updatedAt >= prev.updatedAt) {
          merged.set(row.uid, row);
        }
      }

      const sorted = Array.from(merged.values()).sort(
        (a, b) => (b[sortBy] || 0) - (a[sortBy] || 0) || b.zombieKills - a.zombieKills
      );
      setEntries(sorted);
    } finally {
      setLoading(false);
    }
  }, [sortBy]);

  useEffect(() => {
    if (isOpen && tab === 'leaderboard') {
      void loadLeaderboard();
    }
  }, [isOpen, tab, loadLeaderboard]);

  if (!isOpen) return null;

  const claimable = canClaimDailyReward(dailyReward);
  const nextTier = getNextDailyRewardTier(dailyReward);
  const total7DayKpn = DAILY_REWARD_TIERS.reduce((sum, t) => sum + t.currency, 0);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Hadiah Harian & Papan Peringkat Global"
      data-testid="leaderboard-daily-modal"
      className="fixed inset-0 z-50 bg-[#080b09]/98 flex flex-col text-[#e7e5df] pointer-events-auto overflow-hidden"
    >
      <MainMenuTabBar
        activeTab="daily"
        onSelectTab={onSwitchMainTab}
        onBack={onClose}
        title="HADIAH HARIAN & LEADERBOARD"
        subtitle="STREAK 7 HARI · PERINGKAT GLOBAL"
        coins={coins}
        dailyClaimable={claimable}
        squadMemberCount={squadMemberCount}
        pendingSocialCount={pendingSocialCount}
      />

      <div className="px-4 sm:px-6 pt-3 pb-2 bg-[#0c110e] border-b border-[#232e26] flex flex-wrap items-center justify-between gap-2 shrink-0">
        <GameTabs
          active={tab}
          onChange={(id) => setTab(id as 'leaderboard' | 'daily')}
          tabs={[
            {
              id: 'daily',
              label: claimable ? 'Hadiah Harian (SIAP KLAIM!)' : 'Hadiah Harian 7 Hari',
              icon: <Gift className="w-3.5 h-3.5 text-[#4ade80]" />,
            },
            {
              id: 'leaderboard',
              label: 'Leaderboard Global',
              icon: <Trophy className="w-3.5 h-3.5 text-[#fde047]" />,
            },
          ]}
        />

        {tab === 'leaderboard' && (
          <div className="flex items-center gap-1.5">
            <GameButton
              size="sm"
              variant="primary"
              data-testid="sync-my-leaderboard-btn"
              disabled={syncing}
              onClick={() => {
                setConfirmRequest({
                  title: 'Kirim Skor ke Leaderboard?',
                  message: `Skor terbaru akun ${currentDisplayName} akan dipublikasikan ke papan peringkat global AFTERFALL.`,
                  confirmLabel: 'Kirim Sekarang',
                  variant: 'primary',
                  onConfirm: async () => {
                    setSyncing(true);
                    try {
                      await onSyncMyScore();
                      await loadLeaderboard();
                    } finally {
                      setSyncing(false);
                    }
                  },
                });
              }}
              icon={<UploadCloud className="w-3.5 h-3.5" />}
            >
              {syncing ? 'Mengirim...' : 'Kirim Skor Saya'}
            </GameButton>
            <GameButton
              size="sm"
              variant="secondary"
              onClick={() => void loadLeaderboard()}
              icon={<RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />}
            >
              Muat
            </GameButton>
          </div>
        )}
      </div>

      <main className="flex-1 overflow-y-auto p-4 sm:p-6 min-h-0">
        <div className="max-w-5xl mx-auto">
          {tab === 'daily' ? (
            <div className="space-y-4">
              <div className="p-4 sm:p-5 bg-[#111714] border border-[#2d3830] rounded-lg flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-xl">
                <div className="flex items-start gap-3">
                  <div className="w-11 h-11 rounded-lg bg-[#241313] border border-[#b91c1c] flex items-center justify-center shrink-0">
                    <Gift className="w-6 h-6 text-[#fca5a5]" />
                  </div>
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm sm:text-base font-black uppercase font-['Big_Shoulders_Display'] tracking-wider text-white">
                        STREAK LOGIN HARIAN: {dailyReward.streakDays} / 7 HARI
                      </span>
                      <span className="px-2 py-0.5 rounded bg-[#141c17] border border-[#2f3d33] text-[10px] font-mono text-[#cbd5e1] font-bold">
                        Total 7 Hari: {total7DayKpn.toLocaleString('id-ID')} KPN + Senjata &amp; Armor
                      </span>
                    </div>
                    <p className="text-xs font-mono text-[#a3aba5]">
                      {claimable
                        ? `Hadiah Hari ${nextTier.day} siap diklaim: ${nextTier.title} (+${nextTier.currency} KPN langsung masuk saldo Shop & Tas, +${nextTier.xp} XP, +${1 + nextTier.bonusItems.length} Paket Item).`
                        : 'Hadiah hari ini sudah diklaim dan tersimpan. Kembali besok untuk melanjutkan streak menuju Hari 7.'}
                    </p>
                    <div className="flex gap-1 pt-1 max-w-md">
                      {DAILY_REWARD_TIERS.map((t) => (
                        <div
                          key={t.day}
                          className={`h-1.5 flex-1 rounded-full ${
                            t.day <= dailyReward.streakDays
                              ? 'bg-[#22c55e]'
                              : claimable && t.day === nextTier.day
                              ? 'bg-[#dc2626]'
                              : 'bg-[#1f2923]'
                          }`}
                        />
                      ))}
                    </div>
                  </div>
                </div>
                <GameButton
                  size="lg"
                  variant={claimable ? 'primary' : 'secondary'}
                  disabled={!claimable}
                  data-testid="claim-daily-reward-btn"
                  icon={claimable ? <Gift className="w-4 h-4" /> : <CheckCircle2 className="w-4 h-4" />}
                  onClick={() => {
                    if (!claimable) return;
                    const mainItemName = INDONESIAN_ITEMS[nextTier.itemCode]?.name || nextTier.itemCode;
                    const bonusLines = (nextTier.bonusItems || []).map((b) => {
                      const bName = INDONESIAN_ITEMS[b.itemCode]?.name || b.itemCode;
                      return `${b.qty}x ${bName}`;
                    });
                    setConfirmRequest({
                      title: `Klaim Hadiah Hari ${nextTier.day}?`,
                      message: `${nextTier.title}. Hadiah akan langsung disimpan ke profil & akunmu.`,
                      details: [
                        `+${nextTier.currency} KPN ke saldo Shop & Tas`,
                        `+${nextTier.xp} XP Survivor`,
                        `${nextTier.itemQty}x ${mainItemName}`,
                        ...bonusLines,
                      ],
                      confirmLabel: `Klaim +${nextTier.currency} KPN`,
                      variant: 'primary',
                      onConfirm: onClaimDailyReward,
                    });
                  }}
                  className="shrink-0 min-h-[44px]"
                >
                  {claimable ? `Klaim Hari ${nextTier.day} (+${nextTier.currency} KPN)` : 'Sudah Diklaim Hari Ini'}
                </GameButton>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                {DAILY_REWARD_TIERS.map((tier) => {
                  const isClaimed = tier.day <= dailyReward.streakDays;
                  const isNext = claimable && tier.day === nextTier.day;
                  const isJackpot = tier.day === 7;
                  const mainItem = INDONESIAN_ITEMS[tier.itemCode];

                  return (
                    <div
                      key={tier.day}
                      data-testid={`daily-tier-card-${tier.day}`}
                      className={`p-3.5 rounded-lg border font-mono flex flex-col justify-between gap-2.5 transition-colors ${
                        isJackpot ? 'sm:col-span-2 lg:col-span-2' : ''
                      } ${
                        isNext
                          ? 'bg-[#1a1312] border-[#dc2626] ring-1 ring-[#dc2626]/40 shadow-lg'
                          : isClaimed
                          ? 'bg-[#101c14] border-[#22c55e]/60'
                          : isJackpot
                          ? 'bg-[#171512] border-[#a16207]/70'
                          : 'bg-[#121714] border-[#26312a]'
                      }`}
                    >
                      <div className="space-y-2">
                        <div className="flex items-center justify-between gap-1.5">
                          <div className="flex items-center gap-1.5">
                            <span className="px-2 py-0.5 rounded bg-black/50 border border-[#324036] text-[10px] font-bold uppercase text-[#ebe6dc]">
                              Hari {tier.day}
                            </span>
                            {tier.badge && (
                              <span className="px-1.5 py-0.5 rounded bg-[#7f1d1d] text-[#fef2f2] text-[9px] font-bold uppercase">
                                {tier.badge}
                              </span>
                            )}
                          </div>
                          {isClaimed ? (
                            <span className="text-[10px] font-bold text-[#4ade80]">DIKLAIM</span>
                          ) : isNext ? (
                            <span className="text-[10px] font-bold text-[#fca5a5]">SIAP KLAIM</span>
                          ) : null}
                        </div>

                        <div className="text-sm font-black uppercase font-['Big_Shoulders_Display'] tracking-wider text-white">
                          {tier.title}
                        </div>

                        <div className="flex flex-wrap gap-1.5 text-[11px] font-bold">
                          <span className="px-2 py-0.5 rounded bg-[#181611] border border-[#a16207] text-[#fde047] inline-flex items-center gap-1">
                            <Coins className="w-3 h-3" />+{tier.currency} KPN
                          </span>
                          <span className="px-2 py-0.5 rounded bg-[#121a1e] border border-[#2e434d] text-[#cbd5e1] inline-flex items-center gap-1">
                            <Award className="w-3 h-3" />+{tier.xp} XP
                          </span>
                        </div>

                        <div className="space-y-1 pt-1 border-t border-white/10">
                          <div className="flex items-center gap-1.5 text-[11px] text-white font-bold">
                            <Package className="w-3.5 h-3.5 text-[#a3aba5] shrink-0" />
                            <span className="truncate">
                              {tier.itemQty}x {mainItem?.name || tier.itemCode}
                            </span>
                          </div>
                          <div className="flex flex-wrap gap-1">
                            {tier.bonusItems.map((b) => {
                              const bDef = INDONESIAN_ITEMS[b.itemCode];
                              return (
                                <span
                                  key={b.itemCode}
                                  className="px-1.5 py-0.5 rounded bg-black/40 border border-white/10 text-[10px] text-[#cbd5e1]"
                                >
                                  +{b.qty}x {bDef?.name || b.itemCode}
                                </span>
                              );
                            })}
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              <div className="flex flex-wrap gap-1.5">
                {(
                  [
                    { id: 'survivorLevel', label: 'Level Tertinggi' },
                    { id: 'zombieKills', label: 'Total Kill' },
                    { id: 'survivalDays', label: 'Hari Bertahan' },
                    { id: 'stageClearedLevel', label: 'Stage Defense' },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setSortBy(opt.id)}
                    className={`px-3 py-1.5 rounded text-[11px] font-mono font-bold uppercase cursor-pointer border ${
                      sortBy === opt.id
                        ? 'bg-[#d97706] border-[#fde047] text-[#090c0a]'
                        : 'bg-[#171e1a] border-[#2d3a31] text-[#cbd5e1]'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>

              {entries.length === 0 ? (
                <div
                  data-testid="leaderboard-empty-state"
                  className="p-8 text-center bg-[#121714] border border-dashed border-[#2d3a31] rounded-lg space-y-2"
                >
                  <Trophy className="w-8 h-8 text-[#64748b] mx-auto" />
                  <div className="text-sm font-mono font-bold text-[#e2e8f0]">
                    Belum ada catatan peringkat pemain
                  </div>
                  <p className="text-xs text-[#94a3b8]">
                    Klik <strong className="text-[#fde047]">Kirim Skor Saya</strong> atau mainkan AFTERFALL untuk mendaftarkan catatan bertahan hidupmu secara real-time!
                  </p>
                </div>
              ) : (
                <div className="overflow-x-auto border border-[#26322b] rounded-lg bg-[#0f1411]">
                  <table className="w-full text-left font-mono text-xs">
                    <thead className="bg-[#18201c] text-[#94a3b8] uppercase text-[10px] sticky top-0">
                      <tr>
                        <th className="px-4 py-2.5">#</th>
                        <th className="px-4 py-2.5">Penyintas</th>
                        <th className="px-3 py-2.5 text-right">Level</th>
                        <th className="px-3 py-2.5 text-right">Kills</th>
                        <th className="px-3 py-2.5 text-right">Hari</th>
                        <th className="px-3 py-2.5 text-right">Stage</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#1f2923]">
                      {entries.map((row, i) => {
                        const isMe =
                          (currentUid && row.uid === currentUid) ||
                          row.displayName.toLowerCase() === currentDisplayName.toLowerCase();
                        return (
                          <tr
                            key={row.uid}
                            className={isMe ? 'bg-[#422006]/40 text-[#fef3c7]' : 'text-[#e2e8f0]'}
                          >
                            <td className="px-4 py-2.5 font-bold text-[#fde047]">#{i + 1}</td>
                            <td className="px-4 py-2.5">
                              <div className="font-bold flex items-center gap-1.5">
                                <span>{row.displayName}</span>
                                {row.evacuated && (
                                  <span className="px-1.5 py-0.5 rounded bg-[#14532d] text-[#86efac] text-[9px]">
                                    EVAC
                                  </span>
                                )}
                              </div>
                              <div className="text-[10px] text-[#94a3b8]">{row.profession}</div>
                            </td>
                            <td className="px-3 py-2.5 text-right font-bold text-[#fde047]">
                              Lv.{row.survivorLevel}
                            </td>
                            <td className="px-3 py-2.5 text-right text-[#f87171]">{row.zombieKills}</td>
                            <td className="px-3 py-2.5 text-right text-[#38bdf8]">D{row.survivalDays}</td>
                            <td className="px-3 py-2.5 text-right text-[#4ade80]">
                              S{row.stageClearedLevel}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}
        </div>
      </main>

      <ConfirmActionModal request={confirmRequest} onClose={() => setConfirmRequest(null)} />
    </div>
  );
};
