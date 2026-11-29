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
  'Tahan tombol Serang untuk combo melee berkelanjutan atau tembakan beruntun.',
  'Gunakan Dodge Roll ([Q]) untuk menghindari sergapan Runner dan semburan Toxic.',
  'Scroll mouse atau tekan [-]/[+] untuk memperluas jarak pandang taktis isometrik.',
  'Selamatkan penyintas di kota lalu tugaskan sebagai Woodcutter, Miner, Medic, atau Guard.',
  'Hujan meredam radius suara tembakan senjata api sehingga lebih aman menembus kota.',
  'Pilih "Pilih Lokasi" di menu Build untuk melihat preview bayangan hijau/merah sebelum membangun.',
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

  // Animated 32-Bit Isometric Twilight Safehouse & Glowing Campfire Diorama
  useEffect(() => {
    if (!visible) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    const stars = Array.from({ length: 28 }, (_, i) => ({
      x: ((i * 113 + 29) % 460) + 10,
      y: ((i * 59 + 11) % 105) + 8,
      phase: i * 0.7,
    }));
    const embers = Array.from({ length: 18 }, (_, i) => ({
      offset: i * 19,
      drift: ((i % 5) - 2) * 3.5,
    }));

    const renderScene = (now: number) => {
      const W = 480;
      const H = 270;
      if (canvas.width !== W || canvas.height !== H) {
        canvas.width = W;
        canvas.height = H;
      }
      const t = now * 0.001;

      // Rich twilight gradient sky
      const sky = ctx.createLinearGradient(0, 0, 0, H);
      sky.addColorStop(0, '#091119');
      sky.addColorStop(0.5, '#13242c');
      sky.addColorStop(1, '#101813');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, W, H);

      // Subtle moon & twinkling night stars
      ctx.fillStyle = '#e2e8f0';
      ctx.beginPath();
      ctx.arc(388, 52, 16, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#0d1922';
      ctx.beginPath();
      ctx.arc(394, 48, 14, 0, Math.PI * 2);
      ctx.fill();

      for (const st of stars) {
        const alpha = 0.25 + 0.45 * (0.5 + 0.5 * Math.sin(t * 1.8 + st.phase));
        ctx.fillStyle = `rgba(226, 232, 240, ${alpha.toFixed(2)})`;
        ctx.fillRect(st.x, st.y, 2, 2);
      }

      // Layered background pine / tropical canopy hills
      ctx.fillStyle = '#0f1c17';
      ctx.beginPath();
      ctx.moveTo(0, 185);
      for (let x = 0; x <= W; x += 24) {
        const y = 158 - Math.abs(Math.sin(x * 0.021)) * 24 - Math.cos(x * 0.04) * 8;
        ctx.lineTo(x, y);
      }
      ctx.lineTo(W, H);
      ctx.lineTo(0, H);
      ctx.closePath();
      ctx.fill();

      // Organic multi-lobe tropical trees in mid-ground
      const drawCanopyTree = (cx: number, baseY: number, scale: number, swayOffset: number) => {
        const sway = Math.sin(t * 1.4 + swayOffset) * 2.2;
        ctx.fillStyle = '#3b2416';
        ctx.fillRect(cx - 3 * scale, baseY - 22 * scale, 6 * scale, 22 * scale);
        const puffs: Array<[number, number, number, string]> = [
          [-9, -24, 10, '#162b1c'],
          [9, -23, 10, '#162b1c'],
          [0, -31, 13, '#1d3823'],
          [0, -22, 11, '#224229'],
          [-3, -34, 8, '#2b5434'],
        ];
        for (const [ox, oy, r, col] of puffs) {
          ctx.fillStyle = col;
          ctx.beginPath();
          ctx.arc(cx + ox * scale + sway * 0.5, baseY + oy * scale, r * scale, 0, Math.PI * 2);
          ctx.fill();
        }
      };

      drawCanopyTree(62, 212, 1.05, 0.2);
      drawCanopyTree(112, 206, 0.85, 1.1);
      drawCanopyTree(398, 208, 0.95, 2.3);
      drawCanopyTree(442, 216, 1.1, 3.0);

      // Isometric Asphalt Road & Safehouse Ground
      ctx.fillStyle = '#18241b';
      ctx.fillRect(0, 202, W, 68);
      ctx.fillStyle = '#24292e';
      ctx.fillRect(0, 224, W, 38);
      ctx.fillStyle = '#52525b';
      for (let rx = ((now * 0.015) % 44) - 44; rx < W; rx += 44) {
        ctx.fillRect(rx, 241, 20, 2);
      }

      // Wanasurya Safehouse Building (Iso-styled cutaway front)
      ctx.fillStyle = '#2b211a';
      ctx.fillRect(156, 138, 120, 68);
      ctx.fillStyle = '#3b2d22';
      ctx.fillRect(160, 142, 112, 62);
      // Terracotta Roof
      ctx.fillStyle = '#7c2d12';
      ctx.beginPath();
      ctx.moveTo(148, 140);
      ctx.lineTo(216, 110);
      ctx.lineTo(286, 140);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#9a3412';
      ctx.beginPath();
      ctx.moveTo(156, 138);
      ctx.lineTo(216, 114);
      ctx.lineTo(276, 138);
      ctx.closePath();
      ctx.fill();

      // Warm lit barricaded windows inside Safehouse
      const glowPulse = 0.72 + Math.sin(t * 4.5) * 0.14;
      ctx.fillStyle = `rgba(251, 191, 36, ${glowPulse.toFixed(2)})`;
      ctx.fillRect(174, 158, 22, 18);
      ctx.fillRect(238, 158, 22, 18);
      // Wooden window barricade planks
      ctx.fillStyle = '#5c3a21';
      ctx.fillRect(173, 163, 24, 3);
      ctx.fillRect(173, 170, 24, 3);
      ctx.fillRect(237, 163, 24, 3);
      ctx.fillRect(237, 170, 24, 3);
      // Reinforced door
      ctx.fillStyle = '#44403c';
      ctx.fillRect(206, 162, 22, 42);
      ctx.fillStyle = '#fde047';
      ctx.fillRect(223, 182, 3, 3);

      // Campfire beside safehouse with warm radial light
      const fireX = 314;
      const fireY = 204;
      const fireGlow = ctx.createRadialGradient(fireX, fireY - 6, 4, fireX, fireY - 6, 56);
      fireGlow.addColorStop(0, `rgba(251, 146, 60, ${(0.42 + glowPulse * 0.18).toFixed(2)})`);
      fireGlow.addColorStop(0.55, 'rgba(234, 88, 12, 0.14)');
      fireGlow.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = fireGlow;
      ctx.fillRect(fireX - 60, fireY - 64, 120, 120);

      // Campfire logs & flame layers
      ctx.fillStyle = '#451a03';
      ctx.fillRect(fireX - 9, fireY - 2, 18, 4);
      ctx.fillStyle = '#f97316';
      ctx.beginPath();
      ctx.ellipse(fireX, fireY - 6 - Math.sin(t * 9) * 1.2, 6, 9, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fde047';
      ctx.beginPath();
      ctx.ellipse(fireX, fireY - 5, 3, 5, 0, 0, Math.PI * 2);
      ctx.fill();

      // Rising glowing embers
      for (const emb of embers) {
        const age = (t * 28 + emb.offset) % 64;
        const alpha = 1 - age / 64;
        ctx.fillStyle = `rgba(253, 224, 71, ${(alpha * 0.85).toFixed(2)})`;
        ctx.fillRect(fireX + Math.sin(t * 2 + emb.offset) * 4 + emb.drift * (age / 64), fireY - 10 - age, 2, 2);
      }

      // Articulated survivor silhouette standing watch near campfire
      const breath = Math.sin(t * 2.2) * 0.8;
      const sx = 286;
      const sy = 205;
      // Legs
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(sx - 4, sy - 11, 3, 11);
      ctx.fillRect(sx + 1, sy - 11, 3, 11);
      // Torso + Backpack
      ctx.fillStyle = '#78350f';
      ctx.fillRect(sx - 7, sy - 22 + breath, 4, 10);
      ctx.fillStyle = '#3f6212';
      ctx.fillRect(sx - 4, sy - 23 + breath, 9, 13);
      // Head + Hair
      ctx.fillStyle = '#d4a373';
      ctx.beginPath();
      ctx.arc(sx + 0.5, sy - 27 + breath, 4.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#18181b';
      ctx.beginPath();
      ctx.arc(sx + 0.5, sy - 28.5 + breath, 4.1, Math.PI, Math.PI * 2);
      ctx.fill();

      // Distant creeping zombie silhouette in street mist
      const zx = 94 + Math.sin(t * 0.6) * 8;
      const zy = 236;
      ctx.fillStyle = 'rgba(20, 32, 24, 0.85)';
      ctx.fillRect(zx - 3, zy - 24, 6, 13);
      ctx.beginPath();
      ctx.arc(zx, zy - 28, 3.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillRect(zx + 2, zy - 21, 7, 2.5);

      // Gentle low-lying twilight mist band
      const mist = ctx.createLinearGradient(0, 190, 0, 238);
      mist.addColorStop(0, 'rgba(148, 163, 184, 0)');
      mist.addColorStop(0.5, 'rgba(148, 163, 184, 0.08)');
      mist.addColorStop(1, 'rgba(148, 163, 184, 0)');
      ctx.fillStyle = mist;
      ctx.fillRect(0, 190, W, 48);

      rafId = requestAnimationFrame(renderScene);
    };

    rafId = requestAnimationFrame(renderScene);
    return () => cancelAnimationFrame(rafId);
  }, [visible]);

  if (!visible) return null;

  const pct = Math.max(0, Math.min(100, Math.round(progress)));

  return (
    <div
      data-testid="game-loading-screen"
      className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#090c0a] p-6 select-none overflow-hidden"
    >
      {/* Crisp 32-Bit Isometric Camp Diorama Backdrop */}
      <canvas
        ref={canvasRef}
        className="absolute inset-0 w-full h-full object-cover opacity-55 pointer-events-none"
      />
      <div className="absolute inset-0 bg-gradient-to-t from-[#090c0a] via-black/45 to-[#090c0a]/85 pointer-events-none" />

      <div className="relative z-10 w-full max-w-lg bg-[#0d110f]/95 border border-[#2c3830] rounded-lg p-6 shadow-2xl space-y-5">
        <div className="flex items-center justify-between border-b border-[#222c24] pb-4">
          <div>
            <div className="text-[11px] font-mono uppercase tracking-[0.22em] text-[#eab308] font-bold">
              AFTERFALL · SURVIVAL DUNIA TERBUKA
            </div>
            <h2 className="text-3xl font-black tracking-wide text-white uppercase font-['Big_Shoulders_Display']">
              Mempersiapkan Sektor Wanasurya
            </h2>
          </div>
          <span className="px-2.5 py-1 bg-[#161e18] border border-[#2f3c33] rounded text-[11px] font-mono text-[#86efac] font-bold uppercase">
            {difficultyLabel}
          </span>
        </div>

        {/* Progress Bar */}
        <div className="space-y-2">
          <div className="flex items-center justify-between text-xs font-mono">
            <span className="flex items-center gap-2 font-bold text-[#f5f5f4]">
              <Loader2 className="w-3.5 h-3.5 text-[#eab308] animate-spin" />
              {stageLabel}
            </span>
            <span data-testid="loading-progress-pct" className="font-bold text-[#fde047] tabular-nums">
              {pct}%
            </span>
          </div>
          <div className="h-3 w-full bg-[#151b17] border border-[#2c3830] rounded-xs overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-[#ca8a04] to-[#eab308] transition-all duration-150"
              style={{ width: `${pct}%` }}
            />
          </div>
          {detailText && (
            <div className="text-[11px] font-mono text-[#94a3b8] truncate">
              {detailText}
            </div>
          )}
        </div>

        {/* Survival Tip */}
        <div className="p-3 bg-[#131815] border border-[#252e27] rounded flex items-start gap-2.5 text-xs text-[#d6d3cd]">
          <ShieldAlert className="w-4 h-4 text-[#f59e0b] shrink-0 mt-0.5" />
          <div>
            <span className="font-mono font-bold text-[#fde047] mr-1.5">TIPS SURVIVAL:</span>
            <span>{SURVIVAL_TIPS[tipIndex.current % SURVIVAL_TIPS.length]}</span>
          </div>
        </div>
      </div>
    </div>
  );
};
