import React, { useEffect, useRef, useState } from 'react';
import { ShieldAlert } from 'lucide-react';
import { INDONESIAN_ITEMS } from '../game/itemsData';
import { WORLD_LOCATIONS } from '../game/worldEnvironment';
import { TUTORIAL_MODULES } from '../game/tutorialSystem';
import { listWorldSlots } from '../game/worldSaveManager';

export interface SplashBootSummary {
  itemCount: number;
  regionCount: number;
  tutorialCount: number;
  detectedLocalWorlds: number;
  restoredEmail: string | null;
}

interface SplashScreenProps {
  onComplete: (summary: SplashBootSummary) => void;
}

/**
 * Cinematic Post-Apocalyptic Splash Screen backed by real initialization tasks
 * (item/region registries, saved world slot integrity check, and stored session read).
 */
export const SplashScreen: React.FC<SplashScreenProps> = ({ onComplete }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const completedRef = useRef(false);
  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;
  const [progress, setProgress] = useState(8);
  const [statusLabel, setStatusLabel] = useState('Memeriksa sistem inti AFTERFALL...');
  const [detailLabel, setDetailLabel] = useState('Memuat modul grafis & kanvas isometrik');
  const [fadingOut, setFadingOut] = useState(false);

  // Atmospheric pixel-art apocalypse backdrop: drifting fog, distant ruined skyline, rain & ash sparks
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    const rain = Array.from({ length: 72 }, (_, i) => ({
      x: (i * 53) % 640,
      y: (i * 97) % 360,
      speed: 240 + (i % 5) * 45,
      len: 10 + (i % 4) * 5,
    }));
    const ash = Array.from({ length: 34 }, (_, i) => ({
      x: (i * 71) % 640,
      y: (i * 43) % 360,
      vx: 10 + (i % 3) * 8,
      vy: -8 - (i % 4) * 4,
      warm: i % 3 === 0,
    }));

    let last = performance.now();
    const render = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;

      const w = canvas.width;
      const h = canvas.height;
      ctx.imageSmoothingEnabled = false;

      // Sky dusk-ash horizon
      const sky = ctx.createLinearGradient(0, 0, 0, h);
      sky.addColorStop(0, '#070908');
      sky.addColorStop(0.55, '#121614');
      sky.addColorStop(0.85, '#261412');
      sky.addColorStop(1, '#090b0a');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, w, h);

      // Subtle glowing red apocalypse haze at horizon
      const haze = ctx.createRadialGradient(w * 0.5, h * 0.78, 20, w * 0.5, h * 0.78, w * 0.45);
      haze.addColorStop(0, 'rgba(185, 28, 28, 0.24)');
      haze.addColorStop(1, 'rgba(185, 28, 28, 0)');
      ctx.fillStyle = haze;
      ctx.fillRect(0, 0, w, h);

      // Pixel-art ruined city skyline silhouettes
      const buildings = [
        [20, 74, 42],
        [68, 112, 54],
        [130, 66, 38],
        [182, 130, 62],
        [252, 92, 48],
        [314, 144, 58],
        [384, 82, 44],
        [436, 118, 56],
        [504, 72, 40],
        [554, 108, 66],
      ];
      ctx.fillStyle = '#0c0f0e';
      for (const [bx, bh, bw] of buildings) {
        ctx.fillRect(bx, h - bh, bw, bh);
        // Damaged notched top & sparse flickering amber windows
        ctx.fillStyle = '#181c1a';
        ctx.fillRect(bx + 4, h - bh - 6, Math.max(8, bw - 18), 6);
        for (let wy = h - bh + 12; wy < h - 22; wy += 14) {
          for (let wx = bx + 6; wx < bx + bw - 8; wx += 10) {
            const hash = (wx * 13 + wy * 7) % 19;
            if (hash === 0 || (hash === 1 && Math.floor(now / 420 + wx) % 2 === 0)) {
              ctx.fillStyle = hash === 0 ? 'rgba(249, 115, 22, 0.55)' : 'rgba(250, 204, 21, 0.4)';
              ctx.fillRect(wx, wy, 4, 5);
            }
          }
        }
        ctx.fillStyle = '#0c0f0e';
      }

      // Drifting low mist bands
      const fogShift = (now * 0.014) % w;
      ctx.fillStyle = 'rgba(148, 163, 154, 0.06)';
      ctx.fillRect((fogShift - w) % w, h - 76, w * 0.7, 26);
      ctx.fillRect((fogShift * 0.6) % w - 120, h - 44, w * 0.8, 22);

      // Slanted rain streaks
      ctx.strokeStyle = 'rgba(148, 197, 214, 0.24)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (const r of rain) {
        r.y += r.speed * dt;
        r.x -= r.speed * 0.16 * dt;
        if (r.y > h) {
          r.y = -r.len;
          r.x = (r.x + w) % w;
        }
        ctx.moveTo(r.x, r.y);
        ctx.lineTo(r.x - 2, r.y + r.len);
      }
      ctx.stroke();

      // Rising ember & ash dust motes
      for (const a of ash) {
        a.x = (a.x + a.vx * dt + w) % w;
        a.y = (a.y + a.vy * dt + h) % h;
        ctx.fillStyle = a.warm ? 'rgba(249, 115, 22, 0.55)' : 'rgba(203, 213, 225, 0.28)';
        ctx.fillRect(Math.round(a.x), Math.round(a.y), 2, 2);
      }

      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(rafId);
  }, []);

  // Real asynchronous boot initialization stages (never a fake timer-only bar)
  useEffect(() => {
    let cancelled = false;
    let fadeTimerId: number | null = null;
    let finishTimerId: number | null = null;
    const yieldFrame = () =>
      new Promise<void>((resolve) => {
        let settled = false;
        const done = () => {
          if (settled) return;
          settled = true;
          resolve();
        };
        requestAnimationFrame(done);
        window.setTimeout(done, 50);
      });

    const boot = async () => {
      // Stage 1: Validate core game registries (Items, Regions, Tutorial Modules)
      await yieldFrame();
      if (cancelled) return;
      const itemCount = Object.keys(INDONESIAN_ITEMS).length;
      const regionCount = WORLD_LOCATIONS.length;
      const tutorialCount = TUTORIAL_MODULES.length;
      setProgress(34);
      setStatusLabel('Memuat katalog dunia & entitas');
      setDetailLabel(`${itemCount} item survival · ${regionCount} wilayah open-world · ${tutorialCount} modul panduan`);

      // Stage 2: Read persisted authentication session & account namespace
      await yieldFrame();
      await yieldFrame();
      if (cancelled) return;
      let restoredEmail: string | null = null;
      try {
        const rawAuth = window.localStorage.getItem('pz_auth_session');
        if (rawAuth) {
          const parsed = JSON.parse(rawAuth) as { email?: string };
          if (parsed?.email) restoredEmail = parsed.email;
        }
      } catch {
        restoredEmail = null;
      }
      setProgress(68);
      setStatusLabel('Memverifikasi profil & indeks save dunia');
      setDetailLabel(restoredEmail ? `Sesi terdeteksi: ${restoredEmail}` : 'Siap masuk dengan akun atau profil offline');

      // Stage 3: Validate local saved worlds (and run safe v2 -> v3 migration if present)
      await yieldFrame();
      await yieldFrame();
      if (cancelled) return;
      const detectedLocalWorlds = listWorldSlots(restoredEmail || 'offline_local').length;
      setProgress(100);
      setStatusLabel('Sistem AFTERFALL siap dijalankan');
      setDetailLabel(
        detectedLocalWorlds > 0
          ? `${detectedLocalWorlds} dunia tersimpan terverifikasi`
          : 'Tidak ada konflik save — siap membuat dunia baru'
      );

      // Brief smooth fade-out before revealing Auth / Main Menu
      fadeTimerId = window.setTimeout(() => {
        if (cancelled || completedRef.current) return;
        setFadingOut(true);
        finishTimerId = window.setTimeout(() => {
          if (cancelled || completedRef.current) return;
          completedRef.current = true;
          onCompleteRef.current({
            itemCount,
            regionCount,
            tutorialCount,
            detectedLocalWorlds,
            restoredEmail,
          });
        }, 220);
      }, 1050);
    };

    void boot();
    return () => {
      cancelled = true;
      if (fadeTimerId !== null) window.clearTimeout(fadeTimerId);
      if (finishTimerId !== null) window.clearTimeout(finishTimerId);
    };
  }, []);

  return (
    <div
      data-testid="splash-screen"
      className={`fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#070908] select-none transition-opacity duration-200 ${
        fadingOut ? 'opacity-0 pointer-events-none' : 'opacity-100'
      }`}
    >
      <canvas
        ref={canvasRef}
        width={640}
        height={360}
        className="absolute inset-0 w-full h-full object-cover opacity-85"
      />
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            'radial-gradient(circle at center, rgba(10,12,11,0.22) 0%, rgba(7,9,8,0.88) 85%)',
        }}
      />

      <div className="relative z-10 w-full max-w-md px-6 text-center space-y-5">
        <div className="inline-flex items-center gap-2 px-3 py-1 bg-[#1b1010]/90 border border-[#7f1d1d]/80 rounded font-mono text-[10px] uppercase tracking-[0.25em] text-[#fca5a5]">
          <ShieldAlert className="w-3.5 h-3.5 text-[#ef4444]" />
          <span>2D ISOMETRIC ZOMBIE SURVIVAL</span>
        </div>

        <div className="space-y-2">
          <h1 className="text-6xl sm:text-7xl font-black uppercase font-['Big_Shoulders_Display'] tracking-[0.18em] text-white drop-shadow-[0_6px_28px_rgba(185,28,28,0.45)] leading-none">
            AFTERFALL
          </h1>
          <div className="mx-auto h-1 w-36 bg-gradient-to-r from-transparent via-[#dc2626] to-transparent" />
          <p className="text-[11px] font-mono uppercase tracking-[0.24em] text-[#a8a29e]">
            OPEN WORLD · BASE BUILDING · SURVIVAL
          </p>
        </div>

        <div className="pt-4 space-y-2 text-left font-mono">
          <div className="flex items-center justify-between text-[11px]">
            <span data-testid="splash-status-label" className="text-[#e7e5df] font-bold">
              {statusLabel}
            </span>
            <span data-testid="splash-progress-pct" className="text-[#fde047] tabular-nums font-bold">
              {progress}%
            </span>
          </div>
          <div className="w-full h-2 bg-[#161c18] border border-[#2c382f] rounded overflow-hidden">
            <div
              className="h-full bg-[#dc2626] transition-all duration-150"
              style={{ width: `${progress}%` }}
            />
          </div>
          <div className="text-[10px] text-[#8a948c] truncate">{detailLabel}</div>
        </div>
      </div>
    </div>
  );
};
