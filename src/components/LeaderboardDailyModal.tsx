import React, { useCallback, useEffect, useState } from 'react';
import { Gift, RefreshCw, Trophy, UploadCloud } from 'lucide-react';
import { INDONESIAN_ITEMS } from '../game/itemsData';
import {
  DAILY_REWARD_TIERS,
  canClaimDailyReward,
  getNextDailyRewardTier,
} from '../game/progressionSystem';
import { DailyRewardState, LeaderboardEntry } from '../game/types';
import { getApiUrl } from '../lib/endpoints';
import { fetchGlobalLeaderboardFromCloud } from '../lib/firebaseSync';
import { GameButton, GameModal, GameTabs } from './ui/GameUI';

interface LeaderboardDailyModalProps {
  isOpen: boolean;
  initialTab?: 'leaderboard' | 'daily';
  onClose: () => void;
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

  const claimable = canClaimDailyReward(dailyReward);
  const nextTier = getNextDailyRewardTier(dailyReward);

  return (
    <GameModal
      isOpen={isOpen}
      onClose={onClose}
      title="Papan Peringkat Global & Hadiah Harian"
      icon={<Trophy className="w-4 h-4 text-[#fde047]" />}
      maxWidthClass="max-w-3xl"
      testId="leaderboard-daily-modal"
    >
      <div className="p-3.5 sm:p-4 space-y-4 overflow-y-auto">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <GameTabs
            active={tab}
            onChange={(id) => setTab(id as 'leaderboard' | 'daily')}
            tabs={[
              { id: 'leaderboard', label: 'Leaderboard Global' },
              {
                id: 'daily',
                label: claimable ? 'Hadiah Harian (SIAP KLAIM!)' : 'Hadiah Harian',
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
                onClick={async () => {
                  setSyncing(true);
                  try {
                    await onSyncMyScore();
                    await loadLeaderboard();
                  } finally {
                    setSyncing(false);
                  }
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

        {tab === 'leaderboard' ? (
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
                  className={`px-2.5 py-1 rounded text-[11px] font-mono font-bold uppercase cursor-pointer border ${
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
                className="p-6 text-center bg-[#121714] border border-dashed border-[#2d3a31] rounded space-y-2"
              >
                <Trophy className="w-7 h-7 text-[#64748b] mx-auto" />
                <div className="text-xs font-mono font-bold text-[#e2e8f0]">
                  Belum ada catatan peringkat pemain
                </div>
                <p className="text-[11px] text-[#94a3b8]">
                  Klik <strong className="text-[#fde047]">Kirim Skor Saya</strong> atau mainkan AFTERFALL untuk mendaftarkan catatan bertahan hidupmu secara real-time!
                </p>
              </div>
            ) : (
              <div className="max-h-[46vh] overflow-y-auto border border-[#26322b] rounded bg-[#0f1411]">
                <table className="w-full text-left font-mono text-[11px]">
                  <thead className="bg-[#18201c] text-[#94a3b8] uppercase text-[10px] sticky top-0">
                    <tr>
                      <th className="px-3 py-2">#</th>
                      <th className="px-3 py-2">Penyintas</th>
                      <th className="px-2 py-2 text-right">Level</th>
                      <th className="px-2 py-2 text-right">Kills</th>
                      <th className="px-2 py-2 text-right">Hari</th>
                      <th className="px-2 py-2 text-right">Stage</th>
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
                          <td className="px-3 py-2 font-bold text-[#fde047]">#{i + 1}</td>
                          <td className="px-3 py-2">
                            <div className="font-bold flex items-center gap-1.5">
                              <span>{row.displayName}</span>
                              {row.evacuated && (
                                <span className="px-1 py-0.5 rounded bg-[#14532d] text-[#86efac] text-[9px]">
                                  EVAC
                                </span>
                              )}
                            </div>
                            <div className="text-[9px] text-[#94a3b8]">{row.profession}</div>
                          </td>
                          <td className="px-2 py-2 text-right font-bold text-[#fde047]">
                            Lv.{row.survivorLevel}
                          </td>
                          <td className="px-2 py-2 text-right text-[#f87171]">{row.zombieKills}</td>
                          <td className="px-2 py-2 text-right text-[#38bdf8]">D{row.survivalDays}</td>
                          <td className="px-2 py-2 text-right text-[#4ade80]">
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
        ) : (
          <div className="space-y-3">
            <div className="p-3 bg-[#141a16] border border-[#2d3a31] rounded flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <Gift className="w-5 h-5 text-[#fde047]" />
                <div>
                  <div className="text-xs font-mono font-bold text-[#f4f4f0]">
                    STREAK LOGIN HARIAN: {dailyReward.streakDays} / 7 HARI
                  </div>
                  <div className="text-[11px] text-[#94a3b8]">
                    {claimable
                      ? `Hadiah berikutnya siap diklaim: ${nextTier.title} (+${nextTier.currency} KPN, +${nextTier.xp} XP)`
                      : 'Hadiah hari ini sudah diklaim. Kembali besok untuk lanjut streak!'}
                  </div>
                </div>
              </div>
              <GameButton
                size="sm"
                variant={claimable ? 'primary' : 'secondary'}
                disabled={!claimable}
                data-testid="claim-daily-reward-btn"
                onClick={onClaimDailyReward}
              >
                {claimable ? `Klaim Hari ${nextTier.day}` : 'Sudah Diklaim'}
              </GameButton>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {DAILY_REWARD_TIERS.map((tier) => {
                const isClaimed = tier.day <= dailyReward.streakDays;
                const isNext = claimable && tier.day === nextTier.day;
                const itemDef = INDONESIAN_ITEMS[tier.itemCode];
                return (
                  <div
                    key={tier.day}
                    className={`p-2.5 rounded border font-mono ${
                      isNext
                        ? 'bg-[#2a1f0a] border-[#fde047] ring-1 ring-[#fde047]/40'
                        : isClaimed
                        ? 'bg-[#102016] border-[#22c55e]/60'
                        : 'bg-[#121614] border-[#26312a]'
                    }`}
                  >
                    <div className="flex items-center justify-between text-[10px] font-bold uppercase">
                      <span className="text-[#fde047]">Hari {tier.day}</span>
                      {isClaimed && <span className="text-[#4ade80]">✓</span>}
                    </div>
                    <div className="text-lg my-1">{itemDef?.icon || '📦'}</div>
                    <div className="text-[11px] font-bold text-[#f4f4f0] truncate">
                      {tier.itemQty}x {itemDef?.name || tier.itemCode}
                    </div>
                    <div className="text-[10px] text-[#94a3b8] mt-1">
                      +{tier.currency} KPN · +{tier.xp} XP
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </GameModal>
  );
};
