import React from 'react';
import { Award, CheckCircle2, Home, Play, Skull, Trophy } from 'lucide-react';
import { calculateVictoryRank } from '../game/bossAndEndingSystem';
import { GameButton } from './ui/GameUI';

interface VictoryModalProps {
  isOpen: boolean;
  characterName: string;
  survivorLevel: number;
  dayCount: number;
  zombieKills: number;
  bossesDefeated: number;
  stageClearedLevel: number;
  deaths: number;
  onContinueEndless: () => void;
  onReturnMainMenu: () => void;
}

export const VictoryModal: React.FC<VictoryModalProps> = ({
  isOpen,
  characterName,
  survivorLevel,
  dayCount,
  zombieKills,
  bossesDefeated,
  stageClearedLevel,
  deaths,
  onContinueEndless,
  onReturnMainMenu,
}) => {
  if (!isOpen) return null;
  const rank = calculateVictoryRank({
    survivorLevel,
    zombieKills,
    bossesDefeated,
    deaths,
  });

  return (
    <div
      data-testid="afterfall-victory-modal"
      className="fixed inset-0 z-[85] bg-black/82 backdrop-blur-sm flex items-center justify-center p-4"
    >
      <div className="w-full max-w-lg bg-[#101613] border-2 border-[#fde047] rounded-lg p-5 shadow-2xl space-y-4 text-center">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#14532d] border border-[#4ade80]/60 text-[#bbf7d0] text-[11px] font-mono font-bold uppercase">
          <CheckCircle2 className="w-3.5 h-3.5" />
          <span>HELIKOPTER EVAKUASI TIBA — MISI SELESAI</span>
        </div>

        <h2 className="text-2xl sm:text-3xl font-black font-mono tracking-wider text-[#fde047]">
          AFTERFALL — VICTORY
        </h2>
        <p className="text-xs text-[#cbd5e1]">
          Selamat, <strong className="text-white">{characterName}</strong>! Kamu berhasil mengaktifkan Menara Radio Benteng Garuda dan bertahan hidup melewati wabah Nusantara.
        </p>

        <div className="flex items-center justify-center gap-4 py-2">
          <div className="w-20 h-20 rounded-lg bg-gradient-to-br from-[#d97706] to-[#7c2d12] border-2 border-[#fde047] flex flex-col items-center justify-center">
            <span className="text-[10px] font-mono uppercase text-[#fef3c7]">RANK</span>
            <span className="text-4xl font-black font-mono text-white leading-none">{rank}</span>
          </div>
          <div className="grid grid-cols-2 gap-2 text-left font-mono text-xs">
            <div className="px-3 py-1.5 rounded bg-[#18211c] border border-[#2c3a31]">
              <div className="text-[9px] text-[#94a3b8]">LEVEL</div>
              <div className="font-bold text-[#fde047] flex items-center gap-1">
                <Award className="w-3.5 h-3.5" /> Lv.{survivorLevel}
              </div>
            </div>
            <div className="px-3 py-1.5 rounded bg-[#18211c] border border-[#2c3a31]">
              <div className="text-[9px] text-[#94a3b8]">HARI BERTAHAN</div>
              <div className="font-bold text-[#38bdf8]">Hari {dayCount}</div>
            </div>
            <div className="px-3 py-1.5 rounded bg-[#18211c] border border-[#2c3a31]">
              <div className="text-[9px] text-[#94a3b8]">ZOMBIE / BOSS</div>
              <div className="font-bold text-[#f87171] flex items-center gap-1">
                <Skull className="w-3.5 h-3.5" /> {zombieKills} / {bossesDefeated}
              </div>
            </div>
            <div className="px-3 py-1.5 rounded bg-[#18211c] border border-[#2c3a31]">
              <div className="text-[9px] text-[#94a3b8]">STAGE DEFENSE</div>
              <div className="font-bold text-[#4ade80] flex items-center gap-1">
                <Trophy className="w-3.5 h-3.5" /> Lv.{stageClearedLevel}
              </div>
            </div>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row gap-2 pt-2">
          <GameButton
            variant="primary"
            data-testid="victory-continue-endless-btn"
            onClick={onContinueEndless}
            icon={<Play className="w-4 h-4" />}
            className="flex-1"
          >
            Lanjut Endless Mode
          </GameButton>
          <GameButton
            variant="secondary"
            data-testid="victory-main-menu-btn"
            onClick={onReturnMainMenu}
            icon={<Home className="w-4 h-4" />}
            className="flex-1"
          >
            Main Menu
          </GameButton>
        </div>
      </div>
    </div>
  );
};
