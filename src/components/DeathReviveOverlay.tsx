import React from 'react';
import { Skull, RotateCcw, HeartPulse, Home } from 'lucide-react';
import { DeathDropMarker, GameDifficulty, PlayerVitalLifecycle } from '../game/types';
import { GameButton, StatBar } from './ui/GameUI';

interface DeathReviveOverlayProps {
  lifecycle: PlayerVitalLifecycle;
  difficulty: GameDifficulty;
  squadWiped: boolean;
  latestDeathBag: DeathDropMarker | null;
  survivalSeconds: number;
  zombieKills: number;
  isGameOver: boolean;
  onRespawnAtBase: () => void;
  onSquadRespawn: () => void;
  onStartNewRun: () => void;
  onBackToTitle: () => void;
}

export const DeathReviveOverlay: React.FC<DeathReviveOverlayProps> = ({
  lifecycle,
  difficulty,
  squadWiped,
  latestDeathBag,
  survivalSeconds,
  zombieKills,
  isGameOver,
  onRespawnAtBase,
  onSquadRespawn,
  onStartNewRun,
  onBackToTitle,
}) => {
  // 1. MULTIPLAYER SQUAD WIPE
  if (squadWiped) {
    return (
      <div
        role="dialog"
        aria-label="Squad Wiped"
        data-testid="squad-wiped-overlay"
        className="fixed inset-0 z-50 flex items-center justify-center bg-[#090505]/92 p-4"
      >
        <div className="w-full max-w-md bg-[#141010] border-2 border-[#991b1b] rounded p-6 text-center space-y-4">
          <Skull className="w-10 h-10 text-[#ef4444] mx-auto" />
          <h2 className="text-3xl font-black uppercase font-['Big_Shoulders_Display'] tracking-wider text-white">
            Squad Down
          </h2>
          <p className="text-xs font-mono text-[#a8a29e]">
            All survivors in the room fell. Regroup at Main Base.
          </p>
          <div className="flex gap-2 justify-center pt-2">
            <GameButton variant="primary" icon={<Home className="w-4 h-4" />} onClick={onSquadRespawn}>
              Respawn Squad
            </GameButton>
            <GameButton variant="secondary" onClick={onBackToTitle}>
              Main Menu
            </GameButton>
          </div>
        </div>
      </div>
    );
  }

  // 2. MULTIPLAYER DOWNED BLEEDOUT BANNER (Non-blocking center-bottom so player sees rescuers)
  if (lifecycle.status === 'downed') {
    return (
      <div
        data-testid="mp-downed-overlay"
        className="fixed bottom-20 left-1/2 -translate-x-1/2 z-40 w-80 bg-[#1a0d0d]/95 border-2 border-[#ef4444] rounded p-4 text-center space-y-2.5"
      >
        <div className="flex items-center justify-center gap-2 text-[#fca5a5] font-mono text-xs font-bold uppercase">
          <HeartPulse className="w-4 h-4 animate-pulse" />
          <span>Downed — Bleedout {Math.ceil(lifecycle.bleedoutSeconds)}s</span>
        </div>
        <StatBar
          value={lifecycle.bleedoutSeconds}
          max={lifecycle.maxBleedoutSeconds}
          colorClass="bg-[#ef4444]"
          heightClass="h-2.5"
        />
        <div className="text-[11px] font-mono text-[#d6d3cd]">
          {lifecycle.reviverName
            ? `Reviving (${lifecycle.reviverName})... ${Math.round(lifecycle.reviveProgress)}%`
            : 'Wait for a teammate to press [E] near you'}
        </div>
      </div>
    );
  }

  // 3. GAMEOVER / DEATH SCREEN (Respawn vs Hardcore Permadeath)
  if (!isGameOver) return null;

  const isPermadeath = lifecycle.permadeathTriggered || difficulty === 'Hardcore';

  return (
    <div
      role="dialog"
      aria-label="You Died"
      data-testid="death-overlay"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#090505]/92 p-4"
    >
      <div className="w-full max-w-md bg-[#141010] border-2 border-[#991b1b] rounded p-6 text-center space-y-4">
        <div className="text-[11px] font-mono uppercase tracking-widest text-[#ef4444]">
          {difficulty} Mode · {isPermadeath ? 'Permadeath' : 'Death Recovery'}
        </div>
        <h2 className="text-4xl font-black uppercase font-['Big_Shoulders_Display'] tracking-wider text-white">
          You Died
        </h2>

        <div className="grid grid-cols-2 gap-2.5 text-left font-mono text-xs">
          <div className="p-2.5 bg-[#1c1616] border border-[#3a2323] rounded">
            <div className="text-[10px] text-[#a8a29e]">Survived</div>
            <div className="text-base font-bold text-white">{Math.max(1, Math.round(survivalSeconds))}s</div>
          </div>
          <div className="p-2.5 bg-[#1c1616] border border-[#3a2323] rounded">
            <div className="text-[10px] text-[#a8a29e]">Kills</div>
            <div className="text-base font-bold text-[#ef4444]">{zombieKills}</div>
          </div>
        </div>

        {latestDeathBag && !isPermadeath && (
          <div className="p-2.5 bg-[#1a1510] border border-[#ca8a04] rounded text-xs font-mono text-[#fef08a]">
            Death Bag dropped at ({Math.round(latestDeathBag.x)}, {Math.round(latestDeathBag.z)}) ·{' '}
            {latestDeathBag.items.length} slots
          </div>
        )}

        <div className="flex flex-wrap justify-center gap-2 pt-1">
          {!isPermadeath ? (
            <GameButton
              variant="primary"
              icon={<Home className="w-4 h-4" />}
              data-testid="respawn-base-btn"
              onClick={onRespawnAtBase}
            >
              Respawn at Base
            </GameButton>
          ) : (
            <GameButton
              variant="primary"
              icon={<RotateCcw className="w-4 h-4" />}
              data-start="true"
              data-testid="new-run-btn"
              onClick={onStartNewRun}
            >
              New Game
            </GameButton>
          )}
          <GameButton variant="secondary" onClick={onBackToTitle}>
            Main Menu
          </GameButton>
        </div>
      </div>
    </div>
  );
};
