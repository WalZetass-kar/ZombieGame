import React, { useState } from 'react';
import { INDONESIAN_ITEMS } from '../game/itemsData';
import { DISTRICT_METADATA } from '../game/questsData';
import { DynamicWorldEvent, QuestDefinition } from '../game/types';

interface JournalModalProps {
  isOpen: boolean;
  onClose: () => void;
  quests: QuestDefinition[];
  dynamicEvents: DynamicWorldEvent[];
  trackedQuestId: string;
  reputation: number;
  npcRescuedCount: number;
  onSelectTrackedQuest: (questId: string) => void;
  onActivateQuest: (questId: string) => void;
  onResolveWorldEvent: (eventId: string) => void;
}

type JournalTab = 'main' | 'side' | 'active' | 'completed' | 'failed' | 'events';

export const JournalModal: React.FC<JournalModalProps> = ({
  isOpen,
  onClose,
  quests,
  dynamicEvents,
  trackedQuestId,
  reputation,
  npcRescuedCount,
  onSelectTrackedQuest,
  onActivateQuest,
  onResolveWorldEvent,
}) => {
  const [activeTab, setActiveTab] = useState<JournalTab>('main');

  if (!isOpen) return null;

  const filteredQuests = quests.filter((q) => {
    if (activeTab === 'main') return q.type === 'main';
    if (activeTab === 'side') return q.type === 'side';
    if (activeTab === 'active') return q.status === 'active';
    if (activeTab === 'completed') return q.status === 'completed';
    if (activeTab === 'failed') return q.status === 'failed';
    return false;
  });

  const completedCount = quests.filter((q) => q.status === 'completed').length;
  const activeCount = quests.filter((q) => q.status === 'active').length;

  return (
    <div
      role="dialog"
      aria-label="Jurnal Misi Hari-Hari Terakhir"
      data-testid="journal-modal"
      className="fixed inset-0 z-40 flex items-center justify-center bg-[#090b0a]/88 p-4 select-none"
    >
      <div className="w-full max-w-5xl bg-[#111512] border border-[#2e3830] rounded-lg shadow-2xl flex flex-col max-h-[88vh] overflow-hidden text-[#e7e5df]">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 bg-[#161c18] border-b border-[#2a332c]">
          <div>
            <div className="flex items-center gap-2.5">
              <span className="px-2 py-0.5 bg-[#991b1b] text-white text-[10px] font-mono font-bold uppercase rounded">
                CERITA UTAMA: HARI-HARI TERAKHIR
              </span>
              <span className="text-xs font-mono text-[#86efac]">
                WILAYAH KARANTINA WANASURYA
              </span>
            </div>
            <h2 className="text-xl font-bold uppercase font-['Big_Shoulders_Display'] tracking-wider text-white mt-0.5">
              JURNAL PENYINTAS, MISI & KEJADIAN DUNIA
            </h2>
          </div>

          <div className="flex items-center gap-4">
            <div className="flex items-center gap-3 text-xs font-mono bg-[#0e120f] border border-[#262f29] px-3 py-1.5 rounded">
              <div>
                <span className="text-[#a8a29e]">AKTIF:</span>{' '}
                <span className="text-[#fde047] font-bold">{activeCount}</span>
              </div>
              <div>
                <span className="text-[#a8a29e]">SELESAI:</span>{' '}
                <span className="text-[#86efac] font-bold">{completedCount}</span>
              </div>
              <div>
                <span className="text-[#a8a29e]">REPUTASI:</span>{' '}
                <span className="text-[#38bdf8] font-bold">{reputation}</span>
              </div>
              <div>
                <span className="text-[#a8a29e]">NPC TERBANTU:</span>{' '}
                <span className="text-[#f472b6] font-bold">{npcRescuedCount}</span>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="px-3 py-1.5 bg-[#1c241e] hover:bg-[#991b1b] border border-[#2e3830] rounded text-xs font-mono font-bold text-white cursor-pointer"
            >
              Tutup [J / Esc]
            </button>
          </div>
        </div>

        {/* 6 Required Journal Tabs */}
        <div className="flex flex-wrap border-b border-[#2a332c] bg-[#0d100e] px-3">
          {(
            [
              { id: 'main', label: `Main Missions (${quests.filter((q) => q.type === 'main').length})` },
              { id: 'side', label: `Side Missions (${quests.filter((q) => q.type === 'side').length})` },
              { id: 'active', label: `Active Missions (${activeCount})` },
              { id: 'completed', label: `Completed (${completedCount})` },
              { id: 'failed', label: `Failed (${quests.filter((q) => q.status === 'failed').length})` },
              { id: 'events', label: `World Events (${dynamicEvents.length})` },
            ] as { id: JournalTab; label: string }[]
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              data-testid={`journal-tab-${tab.id}`}
              onClick={() => setActiveTab(tab.id)}
              className={`px-4 py-2.5 text-xs font-mono uppercase tracking-wider border-b-2 transition-colors cursor-pointer ${
                activeTab === tab.id
                  ? 'border-[#eab308] text-[#fef08a] bg-[#161c18] font-bold'
                  : 'border-transparent text-[#a8a29e] hover:text-white'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-3.5">
          {activeTab === 'events' ? (
            <div className="space-y-3">
              <div className="text-xs font-mono text-[#a8a29e] mb-2">
                Kejadian Dinamis (Dynamic World Events) yang dipicu oleh waktu, suara, radio, dan pergerakan gerombolan zombie di 5 Distrik Wanasurya:
              </div>
              {dynamicEvents.map((ev) => {
                const distMeta = DISTRICT_METADATA[ev.district];
                return (
                  <div
                    key={ev.id}
                    className={`p-4 rounded border ${
                      ev.active && !ev.resolved
                        ? 'bg-[#1a1612] border-[#d97706]'
                        : 'bg-[#141815] border-[#2a332c]'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
                      <div className="flex items-center gap-2">
                        <span
                          className={`px-2 py-0.5 text-[10px] font-mono font-bold uppercase rounded ${
                            ev.active && !ev.resolved
                              ? 'bg-[#d97706] text-black'
                              : 'bg-[#1f2922] text-[#86efac]'
                          }`}
                        >
                          {ev.active && !ev.resolved ? '● EVENT AKTIF' : '✓ TERATASI'}
                        </span>
                        <h3 className="text-sm font-bold text-white">{ev.title}</h3>
                      </div>
                      <span className="text-[11px] font-mono text-[#a8a29e]">
                        {distMeta?.name || ev.district} · ({ev.x}m, {ev.z}m)
                      </span>
                    </div>
                    <p className="text-xs text-[#d6d3cd] mb-2">{ev.description}</p>
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#262f29] text-[11px] font-mono">
                      <span className="text-[#fde047]">Konsekuensi: {ev.consequenceText}</span>
                      {ev.active && !ev.resolved && (
                        <button
                          type="button"
                          onClick={() => onResolveWorldEvent(ev.id)}
                          className="px-3 py-1 bg-[#d97706] hover:bg-[#f59e0b] text-black font-bold rounded cursor-pointer"
                        >
                          Tanggapi & Amankan Lokasi
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          ) : filteredQuests.length === 0 ? (
            <div className="p-8 text-center text-xs font-mono text-[#a8a29e] bg-[#141915] border border-[#262f29] rounded">
              Tidak ada misi pada kategori ini.
            </div>
          ) : (
            filteredQuests.map((q) => {
              const isTracked = q.id === trackedQuestId;
              const doneCount = q.objectives.filter((o) => o.completed).length;
              const pct = Math.round((doneCount / Math.max(1, q.objectives.length)) * 100);
              const distMeta = DISTRICT_METADATA[q.district];

              return (
                <div
                  key={q.id}
                  data-testid={`quest-card-${q.code}`}
                  className={`p-4 rounded border transition-all ${
                    q.status === 'completed'
                      ? 'bg-[#111c14] border-[#15803d]'
                      : q.status === 'active'
                      ? 'bg-[#161c18] border-[#eab308]'
                      : 'bg-[#131714] border-[#2a332c]'
                  }`}
                >
                  <div className="flex flex-wrap items-start justify-between gap-3 mb-2">
                    <div>
                      <div className="flex flex-wrap items-center gap-2 mb-1">
                        <span
                          className={`px-2 py-0.5 text-[10px] font-mono font-bold uppercase rounded ${
                            q.status === 'completed'
                              ? 'bg-[#15803d] text-white'
                              : q.status === 'active'
                              ? 'bg-[#eab308] text-black'
                              : 'bg-[#27272a] text-[#d6d3cd]'
                          }`}
                        >
                          {q.status.toUpperCase()}
                        </span>
                        <span className="px-2 py-0.5 text-[10px] font-mono bg-[#1e2620] border border-[#333f36] rounded text-[#93c5fd]">
                          {q.type === 'main' ? 'MAIN STORY' : 'SIDE QUEST'} · {q.scope.toUpperCase()}
                        </span>
                        <span className="px-2 py-0.5 text-[10px] font-mono bg-[#1e2620] rounded text-[#fca5a5]">
                          Kesulitan: {q.difficulty}
                        </span>
                        <span className="text-[11px] font-mono text-[#a8a29e]">
                          📍 {q.locationLabel} ({distMeta?.name})
                        </span>
                      </div>
                      <h3 className="text-base font-bold text-white font-['Big_Shoulders_Display'] tracking-wide">
                        {q.title}
                      </h3>
                    </div>

                    <div className="flex items-center gap-2">
                      {q.status === 'available' && (
                        <button
                          type="button"
                          onClick={() => onActivateQuest(q.id)}
                          className="px-3 py-1.5 bg-[#166534] hover:bg-[#15803d] border border-[#86efac] text-white text-xs font-mono font-bold rounded cursor-pointer"
                        >
                          Mulai Misi
                        </button>
                      )}
                      {q.status === 'active' && (
                        <button
                          type="button"
                          onClick={() => onSelectTrackedQuest(q.id)}
                          className={`px-3 py-1.5 text-xs font-mono font-bold rounded border cursor-pointer ${
                            isTracked
                              ? 'bg-[#ca8a04] border-[#fef08a] text-black'
                              : 'bg-[#1c241e] border-[#333f36] text-[#e7e5df] hover:bg-[#263028]'
                          }`}
                        >
                          {isTracked ? '★ Dilacak di HUD' : 'Lacak di HUD'}
                        </button>
                      )}
                    </div>
                  </div>

                  <p className="text-xs text-[#d6d3cd] mb-2">{q.description}</p>
                  <div className="text-[11px] font-mono italic text-[#a8a29e] bg-[#0d110e] border-l-2 border-[#ca8a04] px-3 py-1.5 mb-3">
                    {q.loreNote}
                  </div>

                  {/* Objectives Checklist */}
                  <div className="bg-[#0e120f] border border-[#232b25] rounded p-3 mb-3">
                    <div className="flex items-center justify-between text-[11px] font-mono text-[#a8a29e] mb-1.5">
                      <span>OBJECTIVE MISI (REALTIME TRACKER)</span>
                      <span className="text-[#86efac] font-bold">
                        {doneCount}/{q.objectives.length} ({pct}%)
                      </span>
                    </div>
                    <div className="w-full h-1.5 bg-[#1c241e] rounded overflow-hidden mb-2.5">
                      <div className="h-full bg-[#22c55e]" style={{ width: `${pct}%` }} />
                    </div>
                    <div className="space-y-1.5 font-mono text-xs">
                      {q.objectives.map((obj) => (
                        <div
                          key={obj.id}
                          className={`flex items-center justify-between ${
                            obj.completed ? 'text-[#86efac] line-through opacity-85' : 'text-[#f5f5f4]'
                          }`}
                        >
                          <span>
                            {obj.completed ? '[✓]' : '[ ]'} {obj.description}
                          </span>
                          <span className="tabular-nums text-[11px] text-[#a8a29e]">
                            {obj.currentCount}/{obj.requiredCount}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Rewards Footer */}
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono text-[#d6d3cd]">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-[#fde047] font-bold">REWARD:</span>
                      <span className="px-2 py-0.5 bg-[#1a221c] border border-[#2e3830] rounded text-[#86efac]">
                        +{q.reward.xpAmount} Skill {q.reward.xpSkill}
                      </span>
                      <span className="px-2 py-0.5 bg-[#1a221c] border border-[#2e3830] rounded text-[#38bdf8]">
                        +{q.reward.reputationDelta} Reputasi
                      </span>
                      {q.reward.items.map((ri) => {
                        const def = INDONESIAN_ITEMS[ri.itemCode];
                        return (
                          <span
                            key={ri.itemCode}
                            className="px-2 py-0.5 bg-[#1a221c] border border-[#2e3830] rounded text-[#fef08a]"
                          >
                            {def?.icon || '📦'} {def?.name || ri.itemCode} ({ri.quantity}x)
                          </span>
                        );
                      })}
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};
