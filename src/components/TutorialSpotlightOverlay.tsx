import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Compass,
  Lightbulb,
  Pause,
  Play,
  SkipForward,
  Sparkles,
  X,
} from 'lucide-react';
import { SimulationSharedState } from '../game/IsometricEngine';
import { soundEngine } from '../game/sound';
import {
  CONTEXTUAL_HINTS,
  evaluateBaseUpgradeReadiness,
  getActiveTutorialStep,
  projectWorldEntityToViewportRect,
  TUTORIAL_CHAPTERS,
  TUTORIAL_MODULES,
  TUTORIAL_STEPS,
} from '../game/tutorialSystem';
import { ContextualHintId, TutorialProgressState } from '../game/types';

interface SpotlightRect {
  x: number;
  y: number;
  width: number;
  height: number;
  offScreen?: boolean;
  usingFallback?: boolean;
}

interface TutorialSpotlightOverlayProps {
  sim: SimulationSharedState;
  progress: TutorialProgressState;
  isPlaying: boolean;
  isHiddenByOverlay: boolean;
  activeContextualHint: ContextualHintId | null;
  justCompletedLabel: string | null;
  onNextStep: () => void;
  onBackStep: () => void;
  onPause: () => void;
  onResume: () => void;
  onSkipAll: () => void;
  onContinueNextChapter: () => void;
  onDismissContextualHint: (hintId: ContextualHintId, disableAll?: boolean) => void;
}

function queryFirstVisibleElement(selectorList?: string): DOMRect | null {
  if (!selectorList || typeof document === 'undefined') return null;
  const parts = selectorList
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  for (const sel of parts) {
    const el = document.querySelector(sel) as HTMLElement | null;
    if (!el) continue;
    const style = window.getComputedStyle(el);
    if (style.display === 'none' || style.visibility === 'hidden' || style.opacity === '0') {
      continue;
    }
    const rect = el.getBoundingClientRect();
    if (rect.width >= 6 && rect.height >= 6) {
      // Ignore off-screen translated drawers (like closed sidebar drawer)
      if (rect.right < 0 || rect.left > window.innerWidth || rect.bottom < 0 || rect.top > window.innerHeight) {
        continue;
      }
      return rect;
    }
  }
  return null;
}

function resolveWorldEntityCoords(
  sim: SimulationSharedState,
  entity: 'player' | 'main_base' | 'nearest_container' | 'nearest_tree' | 'tutorial_zombie'
): { x: number; z: number; wy: number; bw: number; bh: number; label: string } | null {
  if (entity === 'player') {
    return { x: sim.playerX, z: sim.playerZ, wy: 0.7, bw: 54, bh: 68, label: 'Karakter' };
  }
  if (entity === 'main_base') {
    const mainBase = sim.buildings.find((b) => b.isMainBase) || sim.buildings[0];
    if (!mainBase) return null;
    return {
      x: mainBase.x,
      z: mainBase.z,
      wy: 0.9,
      bw: 126,
      bh: 96,
      label: 'Markas Utama',
    };
  }
  if (entity === 'nearest_container') {
    let best = sim.containers[0] || null;
    let bestD = Infinity;
    for (const c of sim.containers) {
      const hasItems = c.items && c.items.length > 0;
      const d = Math.hypot(c.x - sim.playerX, c.z - sim.playerZ) + (hasItems ? 0 : 40);
      if (d < bestD) {
        bestD = d;
        best = c;
      }
    }
    if (!best) return null;
    return { x: best.x, z: best.z, wy: 0.35, bw: 54, bh: 52, label: best.name };
  }
  if (entity === 'nearest_tree') {
    const nodes = sim.resourceNodes || [];
    let best = null;
    let bestD = Infinity;
    for (const rn of nodes) {
      if (rn.depleted) continue;
      const preferTree = rn.kind.startsWith('tree_') ? 0 : 12;
      const d = Math.hypot(rn.x - sim.playerX, rn.z - sim.playerZ) + preferTree;
      if (d < bestD) {
        bestD = d;
        best = rn;
      }
    }
    if (!best) return null;
    return { x: best.x, z: best.z, wy: 0.9, bw: 58, bh: 72, label: best.name };
  }
  if (entity === 'tutorial_zombie') {
    const dummy = sim.zombies.find((z) => z.id === 'z_tutorial_dummy' && z.state !== 'Dead');
    if (dummy) {
      return { x: dummy.x, z: dummy.z, wy: 0.75, bw: 52, bh: 64, label: 'Zombie Latihan' };
    }
    let best = null;
    let bestD = Infinity;
    for (const z of sim.zombies) {
      if (z.state === 'Dead') continue;
      const d = Math.hypot(z.x - sim.playerX, z.z - sim.playerZ);
      if (d < bestD) {
        bestD = d;
        best = z;
      }
    }
    if (!best) return null;
    return { x: best.x, z: best.z, wy: 0.75, bw: 52, bh: 64, label: 'Zombie' };
  }
  return null;
}

export const TutorialSpotlightOverlay: React.FC<TutorialSpotlightOverlayProps> = ({
  sim,
  progress,
  isPlaying,
  isHiddenByOverlay,
  activeContextualHint,
  justCompletedLabel,
  onNextStep,
  onBackStep,
  onPause,
  onResume,
  onSkipAll,
  onContinueNextChapter,
  onDismissContextualHint,
}) => {
  const [spotlight, setSpotlight] = useState<SpotlightRect | null>(null);
  const [confirmSkip, setConfirmSkip] = useState(false);
  const [rotateGuardBlocking, setRotateGuardBlocking] = useState(false);
  const [vp, setVp] = useState({ w: 1280, h: 800 });
  const [measuredCardH, setMeasuredCardH] = useState(216);
  const cardRef = useRef<HTMLDivElement>(null);
  const simRef = useRef(sim);
  simRef.current = sim;

  const activeStep = isPlaying && !isHiddenByOverlay ? getActiveTutorialStep(progress) : null;

  useLayoutEffect(() => {
    const h = cardRef.current?.offsetHeight;
    if (h && h > 40 && Math.abs(h - measuredCardH) > 2) {
      setMeasuredCardH(Math.ceil(h));
    }
  });

  // Reset skip confirmation whenever step changes or closes
  useEffect(() => {
    setConfirmSkip(false);
  }, [activeStep?.id, progress.active, progress.paused]);

  // Clear world camera focus / beacon whenever no active spotlight step
  useEffect(() => {
    if (!activeStep) {
      simRef.current.tutorialFocusWorld = null;
      simRef.current.tutorialSpotlightWorld = null;
      setSpotlight(null);
    }
  }, [activeStep]);

  // Real-time 60fps-throttled rect tracker for DOM & 2D Isometric World targets
  useEffect(() => {
    if (!activeStep) return;
    let rafId = 0;
    let lastMeasure = 0;

    const measure = (now: number) => {
      if (now - lastMeasure >= 55) {
        lastMeasure = now;
        const guardVisible = Boolean(document.querySelector('[data-testid="mobile-rotate-overlay"]'));
        setRotateGuardBlocking((prev) => (prev === guardVisible ? prev : guardVisible));
        if (guardVisible) {
          rafId = requestAnimationFrame(measure);
          return;
        }
        const vw = window.innerWidth;
        const vh = window.innerHeight;
        setVp((prev) => (prev.w === vw && prev.h === vh ? prev : { w: vw, h: vh }));

        const liveSim = simRef.current;
        const isTouch = Boolean(liveSim.isTouchDevice || (vw <= 920 && vh <= 520));
        const pad = activeStep.target.padPx ?? 8;

        // World beacon & smooth camera pan target if defined
        const worldEntity = activeStep.target.worldEntity
          ? resolveWorldEntityCoords(liveSim, activeStep.target.worldEntity)
          : null;

        if (worldEntity && activeStep.highlightWorldBeacon) {
          liveSim.tutorialSpotlightWorld = {
            x: worldEntity.x,
            z: worldEntity.z,
            label: worldEntity.label,
          };
        } else {
          liveSim.tutorialSpotlightWorld = null;
        }

        if (worldEntity && activeStep.cameraPanToWorld) {
          liveSim.tutorialFocusWorld = { x: worldEntity.x, z: worldEntity.z };
        } else {
          liveSim.tutorialFocusWorld = null;
        }

        let resolved: SpotlightRect | null = null;

        // 1. Mobile-specific UI selector overrides world entity on Movement/Camera steps
        const primaryUiSelector = isTouch
          ? activeStep.target.mobileSelector
          : activeStep.target.desktopSelector;

        const shouldPreferInteractButton =
          activeStep.target.kind === 'world' &&
          Boolean(primaryUiSelector) &&
          (activeStep.id === 'step_movement' ||
            activeStep.id === 'step_camera' ||
            Boolean(liveSim.interactionPrompt));

        if (activeStep.target.kind === 'ui' || shouldPreferInteractButton) {
          const domRect = queryFirstVisibleElement(primaryUiSelector);
          if (domRect) {
            resolved = {
              x: Math.max(4, Math.round(domRect.left - pad)),
              y: Math.max(4, Math.round(domRect.top - pad)),
              width: Math.min(vw - 8, Math.round(domRect.width + pad * 2)),
              height: Math.min(vh - 8, Math.round(domRect.height + pad * 2)),
            };
          }
        }

        // 2. World projection spotlight (buildings, trees, crates, character, zombie)
        if (!resolved && worldEntity && liveSim.cameraView) {
          const canvasEl = document.querySelector('[data-testid="pixel-2d-canvas"]') as HTMLElement | null;
          const canvasRect = canvasEl
            ? canvasEl.getBoundingClientRect()
            : { left: 0, top: 0, width: vw, height: vh };
          const proj = projectWorldEntityToViewportRect(
            worldEntity.x,
            worldEntity.z,
            worldEntity.wy,
            worldEntity.bw,
            worldEntity.bh,
            liveSim.cameraView,
            canvasRect
          );
          resolved = {
            x: proj.x,
            y: proj.y,
            width: proj.width,
            height: proj.height,
            offScreen: proj.offScreen,
          };
        }

        // 3. Fallback opener button if required modal isn't open yet (zero softlock!)
        if (!resolved) {
          const fbSel = isTouch
            ? activeStep.fallbackOpenerMobile
            : activeStep.fallbackOpenerDesktop;
          const fbRect = queryFirstVisibleElement(fbSel);
          if (fbRect) {
            resolved = {
              x: Math.max(4, Math.round(fbRect.left - 8)),
              y: Math.max(4, Math.round(fbRect.top - 8)),
              width: Math.min(vw - 8, Math.round(fbRect.width + 16)),
              height: Math.min(vh - 8, Math.round(fbRect.height + 16)),
              usingFallback: true,
            };
          }
        }

        setSpotlight((prev) => {
          if (!prev && !resolved) return prev;
          if (
            prev &&
            resolved &&
            Math.abs(prev.x - resolved.x) <= 1 &&
            Math.abs(prev.y - resolved.y) <= 1 &&
            Math.abs(prev.width - resolved.width) <= 1 &&
            Math.abs(prev.height - resolved.height) <= 1 &&
            prev.offScreen === resolved.offScreen &&
            prev.usingFallback === resolved.usingFallback
          ) {
            return prev;
          }
          return resolved;
        });
      }
      rafId = requestAnimationFrame(measure);
    };

    rafId = requestAnimationFrame(measure);
    return () => cancelAnimationFrame(rafId);
  }, [activeStep]);

  const isRotateGuardLive =
    rotateGuardBlocking ||
    (typeof document !== 'undefined' &&
      Boolean(document.querySelector('[data-testid="mobile-rotate-overlay"]')));
  if (!isPlaying || isHiddenByOverlay || isRotateGuardLive) return null;

  const isTouch = Boolean(sim.isTouchDevice || (vp.w <= 920 && vp.h <= 520));
  const isCompact = vp.h <= 440 || vp.w <= 640;

  // 1. PAUSED STATE: Unobtrusive Resume Tutorial Pill (Zero dark overlay!)
  if (progress.active && progress.paused && !progress.chapterBreakPending) {
    const stepMeta = TUTORIAL_STEPS[progress.currentStepIndex];
    return (
      <div
        data-testid="tutorial-resume-pill"
        className="fixed top-12 sm:top-3 left-1/2 -translate-x-1/2 z-[46] pointer-events-auto flex items-center gap-1.5 px-2.5 py-1 bg-[#101512]/95 border border-[#d97706]/80 rounded shadow-lg font-mono text-[11px] text-[#fef08a]"
      >
        <button
          type="button"
          data-testid="tutorial-resume-btn"
          onClick={() => {
            soundEngine.playButtonClick();
            onResume();
          }}
          className="flex items-center gap-1.5 hover:text-white cursor-pointer"
        >
          <Play className="w-3.5 h-3.5 text-[#4ade80]" />
          <span className="font-bold">
            Resume Tutorial ({stepMeta?.moduleNumber || 1}/12)
          </span>
        </button>
        <button
          type="button"
          aria-label="Skip tutorial"
          onClick={() => {
            soundEngine.playButtonClick();
            onSkipAll();
          }}
          className="ml-1 p-0.5 text-[#949e95] hover:text-[#fca5a5] cursor-pointer"
          title="Lewati Tutorial"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>
    );
  }

  // 2. CHAPTER BREAK CHECKPOINT (Bite-sized progression between chapters!)
  if (progress.active && progress.chapterBreakPending) {
    const doneChapter = progress.chapterBreakPending as 1 | 2 | 3 | 4;
    const nextChapter = Math.min(4, doneChapter + 1) as 1 | 2 | 3 | 4;
    const doneMeta = TUTORIAL_CHAPTERS[doneChapter];
    const nextMeta = TUTORIAL_CHAPTERS[nextChapter];
    return (
      <div
        data-testid="tutorial-chapter-break"
        className="fixed top-16 sm:top-20 left-1/2 -translate-x-1/2 z-[48] w-[min(92vw,360px)] bg-[#0f1411]/96 border border-[#22c55e]/80 rounded-md p-3.5 shadow-2xl pointer-events-auto font-mono text-xs text-[#ebe7df] space-y-2.5"
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-[#4ade80] font-bold">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span className="uppercase tracking-wide">{doneMeta.title} Selesai!</span>
          </div>
          <span className="text-[10px] text-[#949e95]">
            {progress.completedModules.length}/12
          </span>
        </div>
        <p className="text-[11px] text-[#cbd5e1] leading-relaxed">
          Berikutnya: <strong className="text-[#fde047]">{nextMeta.title}</strong> ({nextMeta.subtitle}). Kamu bisa lanjut sekarang atau bermain bebas dulu.
        </p>
        <div className="flex items-center gap-2 pt-1">
          <button
            type="button"
            data-testid="tutorial-chapter-continue-btn"
            onClick={() => {
              soundEngine.playButtonClick();
              onContinueNextChapter();
            }}
            className="flex-1 h-8 px-2.5 bg-[#15803d] hover:bg-[#16a34a] border border-[#4ade80]/60 rounded text-[11px] font-bold text-white cursor-pointer"
          >
            Lanjut Bab {nextChapter}
          </button>
          <button
            type="button"
            data-testid="tutorial-chapter-pause-btn"
            onClick={() => {
              soundEngine.playButtonClick();
              onPause();
            }}
            className="h-8 px-2.5 bg-[#171d19] hover:bg-[#232c26] border border-[#2f3b32] rounded text-[11px] text-[#d6d3cd] cursor-pointer"
          >
            Main Bebas Dulu
          </button>
        </div>
      </div>
    );
  }

  // 3. ONE-TIME CONTEXTUAL HINT (When main tutorial isn't actively spotlighting)
  if (!activeStep && activeContextualHint && progress.contextualEnabled) {
    const hint = CONTEXTUAL_HINTS[activeContextualHint];
    if (!hint) return null;
    return (
      <div
        data-testid="contextual-tutorial-card"
        className="fixed bottom-16 sm:bottom-20 right-3 z-[47] w-[min(92vw,310px)] bg-[#0f1411]/96 border border-[#eab308]/80 rounded-md p-3 shadow-2xl pointer-events-auto font-mono text-xs text-[#ebe7df] space-y-2"
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 text-[#fde047] font-bold">
            <Lightbulb className="w-3.5 h-3.5 shrink-0" />
            <span>{hint.title}</span>
          </div>
          <button
            type="button"
            aria-label="Close hint"
            onClick={() => onDismissContextualHint(activeContextualHint, false)}
            className="text-[#949e95] hover:text-white cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
        <p className="text-[11px] text-[#d6d3cd] leading-snug">
          {isTouch ? hint.textMobile : hint.textDesktop}
        </p>
        <div className="flex items-center justify-between gap-2 pt-0.5">
          <button
            type="button"
            onClick={() => {
              soundEngine.playButtonClick();
              onDismissContextualHint(activeContextualHint, true);
            }}
            className="text-[10px] text-[#949e95] hover:text-[#fca5a5] underline cursor-pointer"
          >
            Matikan Tips
          </button>
          <button
            type="button"
            data-testid="contextual-hint-ok-btn"
            onClick={() => {
              soundEngine.playButtonClick();
              onDismissContextualHint(activeContextualHint, false);
            }}
            className="h-7 px-3 bg-[#ca8a04] hover:bg-[#eab308] text-[#090c0a] font-bold rounded text-[11px] cursor-pointer"
          >
            Mengerti
          </button>
        </div>
      </div>
    );
  }

  if (!activeStep) return null;

  // 4. ACTIVE INTERACTIVE SPOTLIGHT + SMART NON-COVERING INSTRUCTION CARD
  const totalModules = TUTORIAL_MODULES.length;
  const pct = Math.round(((progress.currentStepIndex + 1) / TUTORIAL_STEPS.length) * 100);
  const mainBase = sim.buildings.find((b) => b.isMainBase) || sim.buildings[0];
  const upgradeReadiness =
    activeStep.id === 'step_upgrade_execute'
      ? evaluateBaseUpgradeReadiness(mainBase, sim.inventory)
      : null;

  // Compute smart non-overlapping card position & pointer direction using real measured height
  const cardW = isCompact ? Math.min(266, vp.w - 16) : Math.min(316, vp.w - 20);
  const estCardH = Math.min(vp.h - 56, Math.max(measuredCardH, upgradeReadiness ? 236 : 190));
  const margin = 10;
  const topSafe = isCompact ? 46 : 52;
  const gap = 14;

  let cardLeft = Math.round((vp.w - cardW) / 2);
  let cardTop = isCompact ? 50 : 72;
  let arrowDir: 'up' | 'down' | 'left' | 'right' | null = null;

  if (spotlight) {
    const sp = spotlight;
    const spCx = sp.x + sp.width / 2;
    const spCy = sp.y + sp.height / 2;
    const maxTop = Math.max(topSafe, vp.h - estCardH - margin);

    const candidates: Array<{
      side: 'bottom' | 'top' | 'right' | 'left';
      left: number;
      top: number;
      arrow: 'up' | 'down' | 'left' | 'right';
      fits: boolean;
      clearance: number;
    }> = [
      {
        side: 'right',
        left: sp.x + sp.width + gap,
        top: Math.max(topSafe, Math.min(maxTop, spCy - estCardH / 2)),
        arrow: 'left',
        fits: sp.x + sp.width + gap + cardW + margin <= vp.w,
        clearance: vp.w - (sp.x + sp.width + gap + cardW),
      },
      {
        side: 'left',
        left: sp.x - gap - cardW,
        top: Math.max(topSafe, Math.min(maxTop, spCy - estCardH / 2)),
        arrow: 'right',
        fits: sp.x - gap - cardW >= margin,
        clearance: sp.x - gap - cardW,
      },
      {
        side: 'bottom',
        left: Math.max(margin, Math.min(vp.w - cardW - margin, spCx - cardW / 2)),
        top: sp.y + sp.height + gap,
        arrow: 'up',
        fits: sp.y + sp.height + gap + estCardH + margin <= vp.h,
        clearance: vp.h - (sp.y + sp.height + gap + estCardH),
      },
      {
        side: 'top',
        left: Math.max(margin, Math.min(vp.w - cardW - margin, spCx - cardW / 2)),
        top: sp.y - gap - estCardH,
        arrow: 'down',
        fits: sp.y - gap - estCardH >= topSafe,
        clearance: sp.y - gap - estCardH - topSafe,
      },
    ];

    const best =
      candidates
        .filter((c) => c.fits)
        .sort((a, b) => b.clearance - a.clearance)[0] ||
      candidates.sort((a, b) => b.clearance - a.clearance)[0];

    cardLeft = Math.max(margin, Math.min(vp.w - cardW - margin, Math.round(best.left)));
    cardTop = Math.max(topSafe, Math.min(maxTop, Math.round(best.top)));
    arrowDir = best.arrow;
  }

  const instructionText = spotlight?.usingFallback
    ? (isTouch ? activeStep.fallbackPromptMobile : activeStep.fallbackPromptDesktop) ||
      (isTouch ? activeStep.instructionMobile : activeStep.instructionDesktop)
    : isTouch
    ? activeStep.instructionMobile
    : activeStep.instructionDesktop;

  const actionGoalText = isTouch ? activeStep.actionGoalMobile : activeStep.actionGoalDesktop;
  const isLastStep = progress.currentStepIndex >= TUTORIAL_STEPS.length - 1;

  return (
    <div
      data-testid="tutorial-spotlight-overlay"
      data-step-id={activeStep.id}
      data-module-id={activeStep.moduleId}
      className="fixed inset-0 z-[48] pointer-events-none select-none"
    >
      {/* 1. NON-BLOCKING DARK TRANSLUCENT SPOTLIGHT BACKDROP (SVG Cutout Mask) */}
      <svg
        width={vp.w}
        height={vp.h}
        className="fixed inset-0 w-full h-full pointer-events-none transition-opacity duration-200"
        aria-hidden="true"
      >
        <defs>
          <mask id="afterfall-tutorial-spotlight-mask">
            <rect x="0" y="0" width={vp.w} height={vp.h} fill="white" />
            {spotlight && (
              <rect
                x={spotlight.x}
                y={spotlight.y}
                width={spotlight.width}
                height={spotlight.height}
                rx="8"
                ry="8"
                fill="black"
              />
            )}
          </mask>
        </defs>
        <rect
          x="0"
          y="0"
          width={vp.w}
          height={vp.h}
          fill="rgba(5, 8, 6, 0.54)"
          mask="url(#afterfall-tutorial-spotlight-mask)"
        />
      </svg>

      {/* 2. GLOWING SPOTLIGHT HIGHLIGHT RING & TACTICAL CORNERS */}
      {spotlight && (
        <div
          data-testid="tutorial-spotlight-ring"
          style={{
            left: spotlight.x,
            top: spotlight.y,
            width: spotlight.width,
            height: spotlight.height,
          }}
          className="fixed rounded-lg border-2 border-[#f59e0b] pointer-events-none transition-all duration-100"
        >
          <div
            className="absolute inset-0 rounded-lg animate-pulse"
            style={{
              boxShadow: '0 0 0 2px rgba(250, 204, 21, 0.35), 0 0 22px rgba(245, 158, 11, 0.55)',
            }}
          />
          <span className="absolute -top-1 -left-1 w-3 h-3 border-t-2 border-l-2 border-[#fef08a]" />
          <span className="absolute -top-1 -right-1 w-3 h-3 border-t-2 border-r-2 border-[#fef08a]" />
          <span className="absolute -bottom-1 -left-1 w-3 h-3 border-b-2 border-l-2 border-[#fef08a]" />
          <span className="absolute -bottom-1 -right-1 w-3 h-3 border-b-2 border-r-2 border-[#fef08a]" />
          {spotlight.offScreen && (
            <div className="absolute -top-6 left-1/2 -translate-x-1/2 px-2 py-0.5 bg-[#991b1b] border border-[#fca5a5] rounded text-[9px] font-mono font-bold text-white whitespace-nowrap flex items-center gap-1">
              <Compass className="w-3 h-3" />
              <span>Arah Target</span>
            </div>
          )}
        </div>
      )}

      {/* 3. COMPACT AFTERFALL INSTRUCTION CARD (Only interactive area of overlay!) */}
      <div
        ref={cardRef}
        data-testid="tutorial-instruction-card"
        style={{ left: cardLeft, top: cardTop, width: cardW }}
        className="fixed max-h-[calc(100dvh-56px)] overflow-y-auto bg-[#0d120f]/96 border border-[#d97706]/85 rounded-md p-2.5 sm:p-3 shadow-2xl pointer-events-auto font-mono text-[#ebe7df] transition-all duration-150"
      >
        {/* Top Row: Step Progress & Pause */}
        <div className="flex items-center justify-between gap-2 pb-1.5 border-b border-[#232d25]">
          <div className="flex items-center gap-1.5 min-w-0">
            <span className="px-1.5 py-0.5 bg-[#991b1b] text-white text-[9px] font-bold uppercase rounded shrink-0">
              {activeStep.moduleNumber}/{totalModules}
            </span>
            <span className="text-xs sm:text-sm font-black uppercase font-['Big_Shoulders_Display'] tracking-wider text-white truncate">
              {activeStep.title}
            </span>
          </div>
          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              data-testid="tutorial-pause-btn"
              title="Pause Tutorial"
              onClick={() => {
                soundEngine.playButtonClick();
                onPause();
              }}
              className="w-6 h-6 flex items-center justify-center rounded bg-[#161d18] hover:bg-[#243027] border border-[#2d3830] text-[#cbd5e1] cursor-pointer"
            >
              <Pause className="w-3 h-3" />
            </button>
          </div>
        </div>

        {/* Thin Progress Bar */}
        <div className="w-full h-1 bg-[#18201a] rounded-full overflow-hidden my-1.5">
          <div
            className="h-full bg-[#eab308] transition-all duration-200"
            style={{ width: `${pct}%` }}
          />
        </div>

        {/* Concise Instruction + Direction Arrow Indicator */}
        <div className="flex items-start gap-1.5 text-[11px] text-[#e7e5df] leading-snug">
          {arrowDir && (
            <span className="mt-0.5 text-[#facc15] shrink-0">
              {arrowDir === 'up' && <ArrowUp className="w-3.5 h-3.5 animate-bounce" />}
              {arrowDir === 'down' && <ArrowDown className="w-3.5 h-3.5 animate-bounce" />}
              {arrowDir === 'left' && <ArrowLeft className="w-3.5 h-3.5" />}
              {arrowDir === 'right' && <ArrowRight className="w-3.5 h-3.5" />}
            </span>
          )}
          <p>{instructionText}</p>
        </div>

        {/* Desktop Keycap Hints */}
        {!isTouch && activeStep.keycapsDesktop && activeStep.keycapsDesktop.length > 0 && (
          <div className="flex flex-wrap items-center gap-1 mt-1.5">
            {activeStep.keycapsDesktop.map((k) => (
              <kbd
                key={k}
                className="px-1.5 py-0.5 bg-[#171f1a] border border-[#3a483d] rounded text-[10px] font-bold text-[#fde047]"
              >
                {k}
              </kbd>
            ))}
          </div>
        )}

        {/* Dynamic House Upgrade Resource Readiness Box (Section 4) */}
        {upgradeReadiness && (
          <div
            data-testid="tutorial-upgrade-readiness"
            className={`mt-2 px-2 py-1.5 rounded border text-[10px] leading-snug ${
              upgradeReadiness.canUpgrade
                ? 'bg-[#0f2416] border-[#22c55e]/60 text-[#bbf7d0]'
                : 'bg-[#251a0d] border-[#eab308]/60 text-[#fef08a]'
            }`}
          >
            {upgradeReadiness.hintText}
          </div>
        )}

        {/* Live Action Status / Completion Flash */}
        <div className="mt-2 px-2 py-1 rounded bg-[#141a16] border border-[#253028] flex items-center gap-1.5 text-[10px]">
          {justCompletedLabel ? (
            <>
              <Sparkles className="w-3.5 h-3.5 text-[#4ade80] shrink-0" />
              <span className="text-[#4ade80] font-bold truncate">✓ {justCompletedLabel}</span>
            </>
          ) : (
            <>
              <span className="w-2 h-2 rounded-full bg-[#f59e0b] animate-pulse shrink-0" />
              <span className="text-[#cbd5e1] truncate">{actionGoalText}</span>
            </>
          )}
        </div>

        {/* Skip Confirmation vs Navigation Controls */}
        {confirmSkip ? (
          <div
            data-testid="tutorial-skip-confirm"
            className="mt-2 pt-2 border-t border-[#263028] space-y-1.5 text-[10px]"
          >
            <div className="text-[#fecaca]">
              Lewati semua tutorial? Semua fitur tetap aktif & bisa diulang di Settings.
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                data-testid="tutorial-skip-confirm-yes"
                onClick={() => {
                  soundEngine.playButtonClick();
                  onSkipAll();
                }}
                className="flex-1 h-7 px-2 bg-[#991b1b] hover:bg-[#b91c1c] border border-[#ef4444]/60 rounded text-white font-bold cursor-pointer"
              >
                Ya, Lewati
              </button>
              <button
                type="button"
                data-testid="tutorial-skip-confirm-no"
                onClick={() => {
                  soundEngine.playButtonClick();
                  setConfirmSkip(false);
                }}
                className="flex-1 h-7 px-2 bg-[#171d19] hover:bg-[#232d26] border border-[#2f3c33] rounded text-[#d6d3cd] cursor-pointer"
              >
                Batal
              </button>
            </div>
          </div>
        ) : (
          <div className="mt-2 pt-2 border-t border-[#232d25] flex items-center justify-between gap-1.5 text-[10px]">
            <button
              type="button"
              data-testid="tutorial-back-btn"
              disabled={progress.currentStepIndex === 0}
              onClick={() => {
                soundEngine.playButtonClick();
                onBackStep();
              }}
              className="h-7 px-2 flex items-center gap-0.5 rounded border border-[#2d3830] bg-[#151b17] hover:bg-[#1f2822] text-[#cbd5e1] disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
            >
              <ChevronLeft className="w-3 h-3" />
              <span>Back</span>
            </button>

            <button
              type="button"
              data-testid="tutorial-skip-btn"
              onClick={() => {
                soundEngine.playButtonClick();
                setConfirmSkip(true);
              }}
              className="h-7 px-2 flex items-center gap-1 rounded border border-[#3a2626] bg-[#1c1313] hover:bg-[#2b1818] text-[#fca5a5] cursor-pointer"
            >
              <SkipForward className="w-3 h-3" />
              <span>Skip</span>
            </button>

            <button
              type="button"
              data-testid="tutorial-next-btn"
              onClick={() => {
                soundEngine.playButtonClick();
                onNextStep();
              }}
              className="h-7 px-2.5 flex items-center gap-0.5 rounded border border-[#fde047]/60 bg-[#ca8a04] hover:bg-[#eab308] text-[#090c0a] font-bold cursor-pointer"
            >
              <span>
                {isLastStep
                  ? 'Selesai'
                  : upgradeReadiness && !upgradeReadiness.canUpgrade
                  ? 'Mengerti'
                  : 'Next'}
              </span>
              <ChevronRight className="w-3 h-3" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
