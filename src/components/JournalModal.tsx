import React, { useEffect, useState } from 'react';
import {
  ScrollText,
  Trophy,
  BarChart3,
  AlertTriangle,
  Calendar,
  MapPin,
  CheckCircle2,
} from 'lucide-react';
import { INDONESIAN_ITEMS } from '../game/itemsData';
import {
  AchievementDefinition,
  DynamicWorldEvent,
  PlayerStatistics,
  QuestDefinition,
} from '../game/types';
import { GameButton, GameModal, GameTabs, StatBar } from './ui/GameUI';
import { PixelItemIcon } from './ui/PixelItemIcon';

export type JournalTab = 'main' | 'side' | 'daily' | 'history' | 'events' | 'achievements' | 'stats';

interface JournalModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialTab?: JournalTab;
  quests: QuestDefinition[];
  dynamicEvents: DynamicWorldEvent[];
  achievements: AchievementDefinition[];
  statistics: PlayerStatistics;
  trackedQuestId: string;
  reputation: number;
  npcRescuedCount: number;
  onSelectTrackedQuest: (questId: string) => void;
  onActivateQuest: (questId: string) => void;
  onOpenMapAt?: (x: number, z: number) => void;
}

export const JournalModal: React.FC<JournalModalProps> = ({
  isOpen,
  onClose,
  initialTab = 'main',
  quests,
  dynamicEvents,
  achievements,
  statistics,
  trackedQuestId,
  reputation,
  onSelectTrackedQuest,
  onActivateQuest,
  onOpenMapAt,
}) => {
  const [activeTab, setActiveTab] = useState<JournalTab>(initialTab);

  useEffect(() => {
    if (isOpen && initialTab) {
      setActiveTab(initialTab);
    }
  }, [isOpen, initialTab]);

  if (!isOpen) return null;

  const filteredQuests = quests.filter((q) => {
    if (activeTab === 'history') return q.status === 'completed';
    if (activeTab === 'main') return q.type === 'main';
    if (activeTab === 'side') return q.type === 'side';
    if (activeTab === 'daily') return q.type === 'daily';
    return false;
  });

  const completedQuestsCount = quests.filter((q) => q.status === 'completed').length;
  const unlockedAchCount = achievements.filter((a) => a.unlocked).length;
  const activeEventsCount = dynamicEvents.filter((e) => e.active && !e.resolved && !e.failed).length;

  return (
    <GameModal
      isOpen={isOpen}
      onClose={onClose}
      title="Quests, Events & Stats"
      icon={<ScrollText className="w-5 h-5" />}
      testId="journal-modal"
      headerRight={
        <span className="text-xs font-mono text-[#7dd3fc] px-2 py-1 bg-[#0d100e] border border-[#28322a] rounded">
          Rep {reputation}
        </span>
      }
    >
      <GameTabs<JournalTab>
        active={activeTab}
        onChange={setActiveTab}
        tabs={[
          { id: 'main', label: 'Main', badge: quests.filter((q) => q.type === 'main').length },
          { id: 'side', label: 'Side', badge: quests.filter((q) => q.type === 'side').length },
          { id: 'daily', label: 'Daily', icon: <Calendar className="w-3.5 h-3.5" />, badge: quests.filter((q) => q.type === 'daily').length },
          { id: 'history', label: 'History', icon: <CheckCircle2 className="w-3.5 h-3.5" />, badge: completedQuestsCount },
          { id: 'events', label: 'Events', icon: <AlertTriangle className="w-3.5 h-3.5" />, badge: activeEventsCount },
          { id: 'achievements', label: 'Achievements', icon: <Trophy className="w-3.5 h-3.5" />, badge: `${unlockedAchCount}/${achievements.length}` },
          { id: 'stats', label: 'Stats', icon: <BarChart3 className="w-3.5 h-3.5" /> },
        ]}
      />

      <div data-testid="journal-quest-list" className="flex-1 overflow-y-auto p-4 space-y-3">
        {/* WORLD EVENTS */}
        {activeTab === 'events' && (
          <div className="space-y-2.5">
            {dynamicEvents.length === 0 ? (
              <div className="py-10 text-center text-xs font-mono text-[#6e7870]">
                No world events right now.
              </div>
            ) : (
              dynamicEvents.map((ev) => {
                const isLive = ev.active && !ev.resolved && !ev.failed;
                const mins = Math.floor((ev.remainingSeconds || 0) / 60);
                const secs = Math.floor((ev.remainingSeconds || 0) % 60);
                return (
                  <div
                    key={ev.id}
                    data-testid={`event-card-${ev.id}`}
                    className={`p-3.5 rounded border font-mono text-xs space-y-2 ${
                      isLive
                        ? ev.isHarmful
                          ? 'bg-[#1c1313] border-[#ef4444]'
                          : 'bg-[#141b16] border-[#eab308]'
                        : 'bg-[#131714] border-[#252f27] opacity-75'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span
                          className={`px-1.5 py-0.5 text-[10px] font-bold uppercase rounded ${
                            ev.resolved
                              ? 'bg-[#15803d] text-white'
                              : ev.failed
                              ? 'bg-[#7f1d1d] text-[#fecaca]'
                              : 'bg-[#eab308] text-black'
                          }`}
                        >
                          {ev.resolved ? 'Cleared' : ev.failed ? 'Expired' : `${mins}:${String(secs).padStart(2, '0')}`}
                        </span>
                        <span className="text-sm font-bold text-white">{ev.title}</span>
                        {ev.difficulty && (
                          <span className="text-[10px] px-1.5 py-0.5 bg-[#0d100e] border border-[#2c362e] rounded text-[#fca5a5]">
                            {ev.difficulty}
                          </span>
                        )}
                      </div>
                      <span className="text-[11px] text-[#949e95]">
                        ({Math.round(ev.x)}, {Math.round(ev.z)})
                      </span>
                    </div>

                    <div className="text-[#d6d3cd]">{ev.description}</div>

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#242d26] text-[11px]">
                      <span className="text-[#fde047]">Risk: {ev.consequenceText}</span>
                      <div className="flex items-center gap-2">
                        {ev.rewardCurrency && (
                          <span className="text-[#86efac] font-bold">+{ev.rewardCurrency} KPN</span>
                        )}
                        {isLive && onOpenMapAt && (
                          <GameButton
                            size="sm"
                            variant="secondary"
                            icon={<MapPin className="w-3.5 h-3.5" />}
                            onClick={() => onOpenMapAt(ev.x, ev.z)}
                          >
                            Map
                          </GameButton>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        )}

        {/* ACHIEVEMENTS */}
        {activeTab === 'achievements' && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {achievements.map((ach) => {
              const cur = statistics[ach.statKey] ?? 0;
              return (
                <div
                  key={ach.id}
                  data-testid={`ach-card-${ach.id}`}
                  className={`p-3 rounded border font-mono text-xs space-y-2 ${
                    ach.unlocked
                      ? 'bg-[#122016] border-[#22c55e]'
                      : 'bg-[#151a17] border-[#263028]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-white flex items-center gap-1.5">
                      {ach.unlocked && <CheckCircle2 className="w-3.5 h-3.5 text-[#4ade80]" />}
                      {ach.title}
                    </span>
                    <span className="text-[10px] text-[#fde047]">+{ach.rewardCurrency} KPN</span>
                  </div>
                  <div className="text-[11px] text-[#a8a29e]">{ach.description}</div>
                  <StatBar
                    value={Math.min(cur, ach.targetValue)}
                    max={ach.targetValue}
                    valueLabel={`${Math.min(cur, ach.targetValue)}/${ach.targetValue}`}
                    colorClass={ach.unlocked ? 'bg-[#22c55e]' : 'bg-[#eab308]'}
                  />
                </div>
              );
            })}
          </div>
        )}

        {/* STATISTICS */}
        {activeTab === 'stats' && (
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 font-mono text-xs">
            {[
              ['Zombie Kills', statistics.zombieKills],
              ['Bosses Defeated', statistics.bossesDefeated],
              ['Survival Days', statistics.survivalDays],
              ['Resources Collected', statistics.resourcesCollected],
              ['Items Crafted', statistics.itemsCrafted],
              ['Buildings Built', statistics.buildingsConstructed],
              ['Base Upgrades', statistics.baseUpgrades],
              ['Sectors Explored', statistics.chunksExplored],
              ['Survivors Rescued', statistics.npcsRescued],
              ['Trades Completed', statistics.tradesCompleted],
              ['Events Resolved', statistics.eventsResolved],
              ['Vehicles Repaired', statistics.vehiclesRepaired],
              ['Deaths', statistics.deaths],
              ['Revives', statistics.revivesPerformed],
            ].map(([label, val]) => (
              <div
                key={String(label)}
                className="p-3 bg-[#151a17] border border-[#263028] rounded flex flex-col gap-1"
              >
                <span className="text-[10px] uppercase text-[#949e95]">{label}</span>
                <span className="text-lg font-bold text-white tabular-nums">{val}</span>
              </div>
            ))}
          </div>
        )}

        {/* MAIN / SIDE / DAILY / HISTORY QUESTS */}
        {(activeTab === 'main' || activeTab === 'side' || activeTab === 'daily' || activeTab === 'history') && (
          <div className="space-y-2.5">
            {filteredQuests.length === 0 ? (
              <div className="py-10 text-center text-xs font-mono text-[#6e7870]">
                {activeTab === 'history' ? 'Belum ada misi yang diselesaikan.' : 'No quests in this category.'}
              </div>
            ) : (
              filteredQuests.map((q) => {
                const isTracked = q.id === trackedQuestId;
                const done = q.objectives.filter((o) => o.completed).length;
                const kpn = q.reward.currency ?? (q.type === 'main' ? 50 : 30);
                const diffBadge =
                  q.type === 'main' && q.objectives.length >= 2
                    ? 'HARD'
                    : q.type === 'side'
                    ? 'MEDIUM'
                    : 'NORMAL';

                return (
                  <div
                    key={q.id}
                    data-testid={`quest-card-${q.code}`}
                    className={`p-3.5 rounded border font-mono text-xs space-y-2 ${
                      q.status === 'completed'
                        ? 'bg-[#111e15] border-[#22c55e]'
                        : q.status === 'active'
                        ? 'bg-[#161c18] border-[#eab308]/80'
                        : 'bg-[#141815] border-[#252f27]'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className={`px-1.5 py-0.5 text-[10px] font-bold uppercase rounded ${
                            q.status === 'completed'
                              ? 'bg-[#15803d] text-white'
                              : q.status === 'active'
                              ? 'bg-[#eab308] text-black'
                              : 'bg-[#27272a] text-[#d6d3cd]'
                          }`}
                        >
                          {q.status}
                        </span>
                        <span className="px-1.5 py-0.5 text-[9px] font-bold uppercase rounded bg-[#0c100d] border border-[#2c362e] text-[#fde047]">
                          {diffBadge}
                        </span>
                        <span className="text-sm font-bold text-white truncate">{q.title}</span>
                      </div>

                      <div className="flex items-center gap-1.5">
                        {q.status === 'available' && (
                          <GameButton size="sm" variant="success" onClick={() => onActivateQuest(q.id)}>
                            Start
                          </GameButton>
                        )}
                        {q.status === 'active' && (
                          <GameButton
                            size="sm"
                            variant={isTracked ? 'amber' : 'secondary'}
                            onClick={() => onSelectTrackedQuest(q.id)}
                          >
                            {isTracked ? 'Tracked' : 'Track'}
                          </GameButton>
                        )}
                      </div>
                    </div>

                    <div className="text-[#a8a29e]">{q.description}</div>

                    <StatBar
                      value={done}
                      max={q.objectives.length}
                      valueLabel={`${done}/${q.objectives.length}`}
                      colorClass="bg-[#22c55e]"
                    />

                    <div className="space-y-1">
                      {q.objectives.map((obj) => (
                        <div
                          key={obj.id}
                          className={`flex items-center justify-between text-[11px] ${
                            obj.completed ? 'text-[#86efac] line-through opacity-80' : 'text-[#e7e5df]'
                          }`}
                        >
                          <span>
                            {obj.completed ? '[x]' : '[ ]'} {obj.description}
                          </span>
                          <span className="tabular-nums text-[#949e95]">
                            {obj.currentCount}/{obj.requiredCount}
                          </span>
                        </div>
                      ))}
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5 pt-1.5 border-t border-[#242d26] text-[10px]">
                      <span className="px-1.5 py-0.5 bg-[#0e120f] border border-[#2a342c] rounded text-[#fde047]">
                        +{kpn} KPN
                      </span>
                      <span className="px-1.5 py-0.5 bg-[#0e120f] border border-[#2a342c] rounded text-[#86efac]">
                        +{q.reward.xpAmount} {q.reward.xpSkill}
                      </span>
                      {q.reward.items.map((ri) => {
                        const def = INDONESIAN_ITEMS[ri.itemCode];
                        return (
                          <span
                            key={ri.itemCode}
                            className="px-1.5 py-0.5 bg-[#0e120f] border border-[#2a342c] rounded text-[#e7e5df] inline-flex items-center gap-1"
                          >
                            <PixelItemIcon itemCode={ri.itemCode} category={def?.category} size={11} />
                            <span>{def?.name.split(' ')[0]} x{ri.quantity}</span>
                          </span>
                        );
                      })}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        )}
      </div>
    </GameModal>
  );
};
