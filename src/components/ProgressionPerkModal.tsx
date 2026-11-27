import React, { useState } from 'react';
import { Award, BedDouble, Flame, Fuel, Shield, Sprout, Swords, Wrench, Zap } from 'lucide-react';
import {
  MAX_SURVIVOR_LEVEL,
  SURVIVOR_PERKS,
  getXpRequiredForLevel,
} from '../game/progressionSystem';
import {
  ActiveFoodBuff,
  BaseGeneratorState,
  FarmingPlotState,
  SurvivorPerkBranch,
  SurvivorProgressionState,
} from '../game/types';
import { GameButton, GameModal, GameTabs } from './ui/GameUI';

interface ProgressionPerkModalProps {
  isOpen: boolean;
  onClose: () => void;
  progression: SurvivorProgressionState;
  generator: BaseGeneratorState;
  farmingPlots: FarmingPlotState[];
  activeBuffs: ActiveFoodBuff[];
  onUnlockPerk: (perkId: string) => void;
  onSleepAtBase: () => void;
  onToggleGenerator: () => void;
  onRefuelGenerator: () => void;
  onInteractFarmPlot: (plotId: string) => void;
}

export const ProgressionPerkModal: React.FC<ProgressionPerkModalProps> = ({
  isOpen,
  onClose,
  progression,
  generator,
  farmingPlots,
  activeBuffs,
  onUnlockPerk,
  onSleepAtBase,
  onToggleGenerator,
  onRefuelGenerator,
  onInteractFarmPlot,
}) => {
  const [tab, setTab] = useState<'perks' | 'base_life'>('perks');
  const [branchFilter, setBranchFilter] = useState<'ALL' | SurvivorPerkBranch>('ALL');

  const xpReq = getXpRequiredForLevel(progression.level);
  const xpPct = Math.min(100, Math.round((progression.xp / Math.max(1, xpReq)) * 100));

  const filteredPerks =
    branchFilter === 'ALL'
      ? SURVIVOR_PERKS
      : SURVIVOR_PERKS.filter((p) => p.branch === branchFilter);

  return (
    <GameModal
      isOpen={isOpen}
      onClose={onClose}
      title={`Survivor Lv.${progression.level}/${MAX_SURVIVOR_LEVEL} · Perk Tree & Markas`}
      icon={<Award className="w-4 h-4 text-[#fde047]" />}
      maxWidthClass="max-w-4xl"
      testId="progression-perk-modal"
    >
      <div className="p-3.5 sm:p-4 space-y-4 overflow-y-auto">
        {/* Survivor Level & XP Summary Banner */}
        <div className="bg-[#121815] border border-[#2d3a31] rounded p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div
              data-testid="perk-modal-level-badge"
              className="w-12 h-12 rounded bg-gradient-to-br from-[#d97706] to-[#92400e] border border-[#fde047]/60 flex flex-col items-center justify-center shrink-0"
            >
              <span className="text-[9px] font-mono uppercase text-[#fef3c7] leading-none">LV</span>
              <span className="text-xl font-black font-mono text-white leading-tight">
                {progression.level}
              </span>
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 text-xs font-mono font-bold text-[#f4f4f0]">
                <span>SURVIVOR PROGRESSION</span>
                <span className="px-1.5 py-0.5 rounded bg-[#422006] text-[#fde047] text-[10px]">
                  {progression.perkPoints} Poin Perk
                </span>
              </div>
              <div className="mt-1.5 w-52 sm:w-72 h-2 bg-[#1c2520] rounded overflow-hidden border border-[#2d3a31]">
                <div
                  className="h-full bg-gradient-to-r from-[#d97706] to-[#fde047] transition-all"
                  style={{ width: `${xpPct}%` }}
                />
              </div>
              <div className="text-[10px] font-mono text-[#94a3b8] mt-1">
                XP: {progression.xp} / {xpReq} ({xpPct}%) · Total XP: {progression.totalXp}
              </div>
            </div>
          </div>

          <GameTabs
            active={tab}
            onChange={(id) => setTab(id as 'perks' | 'base_life')}
            tabs={[
              { id: 'perks', label: `Perk Tree (${progression.unlockedPerks.length}/12)` },
              { id: 'base_life', label: 'Markas: Generator, Tidur & Kebun' },
            ]}
          />
        </div>

        {tab === 'perks' ? (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-1.5">
              {(['ALL', 'Combat', 'Survival', 'Engineering'] as const).map((br) => (
                <button
                  key={br}
                  type="button"
                  onClick={() => setBranchFilter(br)}
                  className={`px-2.5 py-1 rounded text-[11px] font-mono font-bold uppercase cursor-pointer border transition-colors ${
                    branchFilter === br
                      ? 'bg-[#d97706] border-[#fde047] text-[#090c0a]'
                      : 'bg-[#171e1a] border-[#2d3a31] text-[#cbd5e1] hover:border-[#64748b]'
                  }`}
                >
                  {br === 'ALL' ? 'Semua Cabang' : br}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 max-h-[52vh] overflow-y-auto pr-1">
              {filteredPerks.map((perk) => {
                const unlocked = progression.unlockedPerks.includes(perk.id);
                const levelOk = progression.level >= perk.requiredLevel;
                const canUnlock = !unlocked && levelOk && progression.perkPoints > 0;
                const BranchIcon =
                  perk.branch === 'Combat'
                    ? Swords
                    : perk.branch === 'Survival'
                    ? Shield
                    : Wrench;

                return (
                  <div
                    key={perk.id}
                    data-testid={`perk-card-${perk.id}`}
                    className={`p-3 rounded border flex flex-col justify-between gap-2.5 ${
                      unlocked
                        ? 'bg-[#13261b] border-[#22c55e]/70'
                        : canUnlock
                        ? 'bg-[#191f1b] border-[#d97706]/70'
                        : 'bg-[#121614] border-[#26312a] opacity-80'
                    }`}
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className="text-lg">{perk.icon}</span>
                          <div>
                            <div className="text-xs font-bold text-[#f4f4f0]">{perk.name}</div>
                            <div className="flex items-center gap-1 text-[10px] font-mono text-[#94a3b8]">
                              <BranchIcon className="w-3 h-3" />
                              <span>{perk.branch}</span>
                              <span>·</span>
                              <span className={levelOk ? 'text-[#4ade80]' : 'text-[#f87171]'}>
                                Min Lv.{perk.requiredLevel}
                              </span>
                            </div>
                          </div>
                        </div>
                        {unlocked && (
                          <span className="px-1.5 py-0.5 rounded bg-[#166534] text-[#bbf7d0] text-[9px] font-mono font-bold uppercase">
                            AKTIF
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-[#cbd5e1] mt-2 leading-relaxed">
                        {perk.description}
                      </p>
                    </div>

                    {!unlocked && (
                      <GameButton
                        size="sm"
                        variant={canUnlock ? 'primary' : 'secondary'}
                        disabled={!canUnlock}
                        data-testid={`unlock-perk-${perk.id}`}
                        onClick={() => onUnlockPerk(perk.id)}
                        className="w-full"
                      >
                        {!levelOk
                          ? `Butuh Lv.${perk.requiredLevel}`
                          : progression.perkPoints <= 0
                          ? 'Butuh 1 Poin Perk'
                          : 'Buka Perk (1 Poin)'}
                      </GameButton>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 max-h-[54vh] overflow-y-auto pr-1">
            {/* Generator & Sleep Card */}
            <div className="space-y-3">
              <div className="p-3 bg-[#141a16] border border-[#2d3a31] rounded space-y-2.5">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 text-xs font-mono font-bold text-[#fde047] uppercase">
                    <Zap className="w-4 h-4" />
                    <span>Generator Listrik Markas</span>
                  </div>
                  <span
                    data-testid="generator-status-badge"
                    className={`px-2 py-0.5 rounded text-[10px] font-mono font-bold uppercase ${
                      generator.isRunning
                        ? 'bg-[#14532d] text-[#86efac]'
                        : 'bg-[#3f1d1d] text-[#fca5a5]'
                    }`}
                  >
                    {generator.isRunning ? 'MENYALA' : 'MATI'}
                  </span>
                </div>
                <p className="text-[11px] text-[#94a3b8]">
                  Menyalakan lampu sorot markas di malam hari & meningkatkan damage Auto-Turret +25%.
                </p>
                <div className="space-y-1">
                  <div className="flex justify-between text-[11px] font-mono text-[#e2e8f0]">
                    <span>Bahan Bakar (BBM)</span>
                    <span>{Math.round(generator.fuel)}%</span>
                  </div>
                  <div className="h-2 bg-[#1e2923] rounded overflow-hidden border border-[#334139]">
                    <div
                      className="h-full bg-gradient-to-r from-[#ea580c] to-[#fde047]"
                      style={{ width: `${Math.round(generator.fuel)}%` }}
                    />
                  </div>
                </div>
                <div className="flex gap-2">
                  <GameButton
                    size="sm"
                    variant={generator.isRunning ? 'danger' : 'primary'}
                    data-testid="toggle-generator-btn"
                    onClick={onToggleGenerator}
                    className="flex-1"
                  >
                    {generator.isRunning ? 'Matikan Generator' : 'Nyalakan Generator'}
                  </GameButton>
                  <GameButton
                    size="sm"
                    variant="secondary"
                    data-testid="refuel-generator-btn"
                    onClick={onRefuelGenerator}
                    icon={<Fuel className="w-3.5 h-3.5" />}
                  >
                    Isi BBM
                  </GameButton>
                </div>
              </div>

              <div className="p-3 bg-[#141a16] border border-[#2d3a31] rounded space-y-2.5">
                <div className="flex items-center gap-2 text-xs font-mono font-bold text-[#38bdf8] uppercase">
                  <BedDouble className="w-4 h-4" />
                  <span>Istirahat & Lewati Malam (Markas)</span>
                </div>
                <p className="text-[11px] text-[#94a3b8]">
                  Tidur di kasur markas untuk memulihkan kelelahan (Fatigue → 0%), +38 HP, memajukan pertumbuhan kebun, dan melompat ke pagi hari (06:30).
                </p>
                <GameButton
                  size="sm"
                  variant="primary"
                  data-testid="sleep-at-base-btn"
                  onClick={onSleepAtBase}
                  icon={<BedDouble className="w-3.5 h-3.5" />}
                  className="w-full"
                >
                  Tidur di Kasur Markas
                </GameButton>
              </div>

              {activeBuffs.length > 0 && (
                <div className="p-3 bg-[#141a16] border border-[#2d3a31] rounded space-y-1.5">
                  <div className="flex items-center gap-1.5 text-[11px] font-mono font-bold text-[#4ade80] uppercase">
                    <Flame className="w-3.5 h-3.5" />
                    <span>Buff Masakan Aktif</span>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {activeBuffs.map((b) => (
                      <div
                        key={b.id}
                        className="px-2 py-1 rounded bg-[#11241a] border border-[#22c55e]/50 text-[11px] font-mono text-[#dcfce7]"
                      >
                        {b.icon} {b.label} ({Math.ceil(b.remainingSeconds)}d)
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Interactive Base Farming Plots Card */}
            <div className="p-3 bg-[#141a16] border border-[#2d3a31] rounded space-y-2.5">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 text-xs font-mono font-bold text-[#4ade80] uppercase">
                  <Sprout className="w-4 h-4" />
                  <span>Kebun Markas ({farmingPlots.length} Lahan)</span>
                </div>
                <span className="text-[10px] font-mono text-[#94a3b8]">Tekan [E] di dekat kebun</span>
              </div>
              <div className="space-y-2">
                {farmingPlots.map((plot, idx) => {
                  const isReady = plot.stage >= 4 || plot.growthProgress >= 100;
                  const isEmpty = plot.stage === 0;
                  return (
                    <div
                      key={plot.id}
                      data-testid={`farm-plot-card-${idx}`}
                      className="p-2.5 rounded bg-[#0f1411] border border-[#26322b] flex items-center justify-between gap-2"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="text-xs font-bold text-[#f4f4f0]">
                          Lahan #{idx + 1} · {isEmpty ? 'Kosong' : plot.cropType}
                        </div>
                        <div className="text-[10px] font-mono text-[#94a3b8] mt-0.5">
                          {isEmpty
                            ? 'Siap ditanami bibit sayuran'
                            : isReady
                            ? 'SIAP PANEN! (+Hasil Panen Segar)'
                            : `Tumbuh ${Math.round(plot.growthProgress)}% · Air ${Math.round(plot.waterLevel)}%`}
                        </div>
                      </div>
                      <GameButton
                        size="sm"
                        variant={isReady ? 'primary' : 'secondary'}
                        data-testid={`farm-plot-btn-${idx}`}
                        onClick={() => onInteractFarmPlot(plot.id)}
                      >
                        {isEmpty ? 'Tanam' : isReady ? 'Panen' : 'Siram'}
                      </GameButton>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}
      </div>
    </GameModal>
  );
};
