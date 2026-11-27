import React, { useEffect, useRef } from 'react';
import { Loader2, ShieldAlert } from 'lucide-react';

interface GameLoadingScreenProps {
  visible: boolean;
  progress: number; // 0..100
  stageLabel: string;
  detailText?: string;
  difficultyLabel?: string;
}

const SURVIVAL_TIPS = [
  'Hold Attack to perform continuous combos without clicking each zombie.',
  'Use Dodge Roll (Q / Roll) to evade lunging runners and avoid bites.',
  'Scroll mouse wheel or use Zoom -/+ to widen your tactical view distance.',
  'Rescue stranded survivors and assign them to Woodcutter, Miner, Medic, or Guard.',
  'Rain dampens gunfire sound radius, letting you move more safely through towns.',
];

export const GameLoadingScreen: React.FC<GameLoadingScreenProps> = ({
  visible,
  progress,
  stageLabel,
  detailText,
  difficultyLabel = 'Normal',
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const tipIndex = useRef(Math.floor(Math.random() * SURVIVAL_TIPS.length));

  // Lightweight animated 2D Pixel Art Indonesian Zombie Apocalypse Backdrop
  useEffect(() => {
    if (!visible) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const W = 320;
    const H = 180;
    canvas.width = W;
    canvas.height = H;
    ctx.imageSmoothingEnabled = false;

    const embers = Array.from({ length: 28 }, (_, i) => ({
      x: (i * 41) % W,
      y: H - ((i * 23) % 90),
      vy: 8 + (i % 5) * 4,
      vx: ((i % 3) - 1) * 4,
      size: i % 4 === 0 ? 2 : 1,
    }));

    const zombies = [
      { x: 42, speed: 5.5, scale: 1 },
      { x: 118, speed: 4.2, scale: 1 },
      { x: 254, speed: -5.0, scale: 1 },
    ];

    let raf = 0;
    let last = performance.now();

    const draw = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;

      // Deep night apocalyptic sky bands (crisp pixel bands)
      ctx.fillStyle = '#090b0c';
      ctx.fillRect(0, 0, W, 62);
      ctx.fillStyle = '#141114';
      ctx.fillRect(0, 62, W, 38);
      ctx.fillStyle = '#241415';
      ctx.fillRect(0, 100, W, 28);
      ctx.fillStyle = '#181414';
      ctx.fillRect(0, 128, W, 52);

      // Blood Moon
      ctx.fillStyle = '#7f1d1d';
      ctx.fillRect(242, 22, 22, 22);
      ctx.fillStyle = '#b91c1c';
      ctx.fillRect(244, 24, 18, 18);
      ctx.fillStyle = '#dc2626';
      ctx.fillRect(247, 26, 12, 12);

      // Distant Indonesian village & radio tower skyline silhouettes
      ctx.fillStyle = '#0d1010';
      // Roof houses (genteng silhouette)
      ctx.fillRect(14, 96, 46, 36);
      ctx.fillRect(20, 90, 34, 6);
      ctx.fillRect(28, 86, 18, 4);
      // Warm safe-house window glow
      ctx.fillStyle = '#ca8a04';
      ctx.fillRect(26, 106, 6, 5);
      ctx.fillRect(42, 106, 6, 5);

      // Town hall / Puskesmas silhouette
      ctx.fillStyle = '#0d1010';
      ctx.fillRect(82, 88, 68, 44);
      ctx.fillRect(92, 82, 48, 6);
      // Radio mast blinking red beacon
      ctx.fillRect(198, 52, 3, 80);
      ctx.fillRect(193, 66, 13, 2);
      ctx.fillRect(195, 82, 9, 2);
      if (Math.sin(now * 0.006) > 0) {
        ctx.fillStyle = '#ef4444';
        ctx.fillRect(198, 49, 3, 3);
      }

      // Ruined shophouse right
      ctx.fillStyle = '#0d1010';
      ctx.fillRect(228, 92, 74, 40);
      ctx.fillRect(234, 86, 28, 6);

      // Ground asphalt & grass strip
      ctx.fillStyle = '#111612';
      ctx.fillRect(0, 132, W, 48);
      ctx.fillStyle = '#1b2024';
      ctx.fillRect(0, 144, W, 20);
      // Dashed yellow road markers
      ctx.fillStyle = '#854d0e';
      for (let rx = 8; rx < W; rx += 26) {
        ctx.fillRect(rx, 153, 12, 2);
      }

      // Flickering campfire in foreground left-center
      const flameH = 6 + Math.round(Math.sin(now * 0.018) * 2);
      ctx.fillStyle = 'rgba(234, 88, 12, 0.2)';
      ctx.fillRect(142, 128, 36, 22);
      ctx.fillStyle = '#78350f';
      ctx.fillRect(154, 142, 12, 4);
      ctx.fillStyle = '#ea580c';
      ctx.fillRect(156, 142 - flameH, 8, flameH);
      ctx.fillStyle = '#fef08a';
      ctx.fillRect(158, 142 - Math.floor(flameH * 0.65), 4, Math.floor(flameH * 0.65));

      // Shambling zombie silhouettes
      for (const z of zombies) {
        z.x += z.speed * dt;
        if (z.x > W + 16) z.x = -12;
        if (z.x < -16) z.x = W + 12;
        const zx = Math.round(z.x);
        const bob = Math.abs(Math.round(Math.sin(now * 0.008 + zx * 0.1)));
        ctx.fillStyle = '#070909';
        ctx.fillRect(zx, 128 - bob, 6, 14);
        ctx.fillRect(zx + 1, 123 - bob, 4, 5);
        // Reaching arms
        const armX = z.speed > 0 ? zx + 5 : zx - 4;
        ctx.fillRect(armX, 130 - bob, 4, 2);
        // Glowing infected eye
        ctx.fillStyle = '#ef4444';
        ctx.fillRect(z.speed > 0 ? zx + 4 : zx + 1, 125 - bob, 1, 1);
      }

      // Rising ember particles
      for (const e of embers) {
        e.y -= e.vy * dt;
        e.x += e.vx * dt;
        if (e.y < 10) {
          e.y = H - 15;
          e.x = (e.x + 73) % W;
        }
        ctx.fillStyle = e.y < 85 ? '#fb923c' : '#fde047';
        ctx.fillRect(Math.round(e.x), Math.round(e.y), e.size, e.size);
      }

      // Subtle scanlines
      ctx.fillStyle = 'rgba(0,0,0,0.14)';
      for (let sy = 0; sy < H; sy += 2) {
        ctx.fillRect(0, sy, W, 1);
      }

      raf = requestAnimationFrame(draw);
    };

    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, [visible]);

  if (!visible) return null;

  const pct = Math.max(0, Math.min(100, Math.round(progress)));

  return (
    <div
      data-testid="game-loading-screen"
      className="fixed inset-0 z-50 bg-[#080a09] flex flex-col items-center justify-center p-4 select-none overflow-hidden"
    >
      {/* Animated Pixel-Art Zombie Apocalypse Canvas Background */}
      <canvas
        ref={canvasRef}
        className="absolute inset-0 w-full h-full object-cover opacity-55"
        style={{ imageRendering: 'pixelated' }}
      />
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            'radial-gradient(circle at center, rgba(9,12,10,0.35) 0%, rgba(7,9,8,0.92) 82%)',
        }}
      />

      {/* Centered Loading Card */}
      <div className="relative z-10 w-full max-w-md flex flex-col items-center text-center px-2">
        <h1 className="text-[clamp(2.5rem,9vw,4.25rem)] font-black uppercase font-['Big_Shoulders_Display'] tracking-[0.14em] text-white leading-none">
          AFTERFALL
        </h1>
        <div className="h-1 w-32 sm:w-36 bg-[#b91c1c] mt-2 mb-1.5" />
        <div className="inline-flex items-center gap-1.5 text-[10px] font-mono uppercase tracking-[0.22em] text-[#a8a29e] mb-4 sm:mb-6">
          <ShieldAlert className="w-3.5 h-3.5 text-[#dc2626]" />
          <span>Post-Apocalyptic Survival · {difficultyLabel}</span>
        </div>

        {/* Real Progress Panel */}
        <div className="w-full bg-[#0f1310]/92 border border-[#2b362d] rounded p-3 sm:p-4 space-y-2">
          <div className="flex items-center justify-between text-xs font-mono">
            <div className="flex items-center gap-2 text-[#fde047] font-bold">
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
              <span data-testid="loading-stage-label">{stageLabel}</span>
            </div>
            <span data-testid="loading-percent" className="text-white font-bold tabular-nums">
              {pct}%
            </span>
          </div>

          <div className="w-full h-3 bg-[#090c0a] border border-[#2d3830] rounded-xs overflow-hidden p-0.5">
            <div
              className="h-full bg-[#dc2626] transition-all duration-150"
              style={{ width: `${pct}%` }}
            />
          </div>

          {detailText && (
            <div className="text-[11px] font-mono text-[#949e95] text-left truncate">
              {detailText}
            </div>
          )}
        </div>

        <div className="mt-4 text-[11px] font-mono text-[#a8a29e] max-w-sm">
          Tip: {SURVIVAL_TIPS[tipIndex.current]}
        </div>
      </div>
    </div>
  );
};
