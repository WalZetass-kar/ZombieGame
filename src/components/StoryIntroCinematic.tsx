import React, { useEffect, useRef, useState } from 'react';
import { ChevronRight, FastForward, Play, Volume2, VolumeX } from 'lucide-react';
import { drawAnatomicalPixelCharacter } from '../game/pixelCharacterRenderer';
import { soundEngine } from '../game/sound';
import { CharacterAppearance } from '../game/types';

interface StoryIntroCinematicProps {
  isOpen: boolean;
  characterName: string;
  appearance: CharacterAppearance;
  equippedWeaponCode?: string;
  onComplete: () => void;
}

interface IntroSceneSpec {
  id: number;
  eraTag: string;
  title: string;
  narration: string;
  durationMs: number;
  accent: string;
}

const INTRO_SCENES: IntroSceneSpec[] = [
  {
    id: 0,
    eraTag: 'TAHUN 2029 · 22:14 WIB · NUSANTARA',
    title: 'MALAM SEBELUM KEJATUHAN',
    narration:
      'Semua berawal dari satu malam hujan deras. Sirene darurat menyala dari pelabuhan hingga pinggiran kota — patogen misterius "PROTOKOL MERAH" lolos dari fasilitas karantina.',
    durationMs: 6000,
    accent: '#38bdf8',
  },
  {
    id: 1,
    eraTag: 'HARI 0 · 72 JAM KEMUDIAN',
    title: 'KOTA-KOTA RUNTUH',
    narration:
      'Dalam tiga hari, jaringan listrik padam dan barikade militer jebol. Mereka yang terinfeksi memburu setiap suara tembakan, mesin kendaraan, dan cahaya di kegelapan.',
    durationMs: 6000,
    accent: '#ef4444',
  },
  {
    id: 2,
    eraTag: 'HARI 14 · FREKUENSI DARURAT 142.8 MHz',
    title: 'SINYAL TERAKHIR BENTENG GARUDA',
    narration:
      'Evakuasi massal gagal total. Namun dari Pangkalan Militer Benteng Garuda di selatan, Menara Radio masih memancarkan satu harapan: bertahan, perkuat markas, dan capai titik evakuasi.',
    durationMs: 6000,
    accent: '#f59e0b',
  },
  {
    id: 3,
    eraTag: 'HARI INI · SEKTOR WANASURYA',
    title: 'AFTERFALL — BERTAHAN HIDUP ATAU PUNAH',
    narration:
      'Ini rumah terakhirmu. Tebang pohon & tambang batu, upgrade dinding rumahmu dari Kayu hingga Baja Taktis, selamatkan penyintas lain, dan hadapi gelombang malam.',
    durationMs: 6000,
    accent: '#4ade80',
  },
];

const RAEA_ACT_SECONDS = 6;

export const StoryIntroCinematic: React.FC<StoryIntroCinematicProps> = ({
  isOpen,
  characterName,
  appearance,
  equippedWeaponCode = 'parang_baja',
  onComplete,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;

  const [sceneIndex, setSceneIndex] = useState(0);
  const [typedChars, setTypedChars] = useState(0);
  const typedCharsRef = useRef(0);
  typedCharsRef.current = typedChars;
  const [sceneElapsedMs, setSceneElapsedMs] = useState(0);
  const [muted, setMuted] = useState(false);
  const mutedRef = useRef(muted);
  mutedRef.current = muted;
  const [videoReady, setVideoReady] = useState(false);
  const [videoFailed, setVideoFailed] = useState(false);

  const scene = INTRO_SCENES[sceneIndex] || INTRO_SCENES[0];

  // Reset when opened
  useEffect(() => {
    if (!isOpen) return;
    setSceneIndex(0);
    setTypedChars(0);
    setSceneElapsedMs(0);
    setVideoFailed(false);
    soundEngine.unlockAudio();
    if (!mutedRef.current) {
      soundEngine.playButtonClick();
    }
    const vid = videoRef.current;
    if (vid) {
      vid.currentTime = 0;
      vid.muted = mutedRef.current;
      vid.play().catch(() => {
        // Browser autoplay policy fallback: play muted cleanly instead of stalling
        vid.muted = true;
        setMuted(true);
        vid.play().catch(() => {});
      });
    }
  }, [isOpen]);

  // Keep video muted state synced
  useEffect(() => {
    const vid = videoRef.current;
    if (vid) {
      vid.muted = muted;
    }
  }, [muted]);

  // Keep raea cinematic video chapter synchronized whenever user jumps/advances scene
  useEffect(() => {
    if (!isOpen || videoFailed) return;
    const vid = videoRef.current;
    if (!vid) return;
    const targetSec = sceneIndex * RAEA_ACT_SECONDS;
    if (Math.abs(vid.currentTime - targetSec) > 1.35) {
      try {
        vid.currentTime = targetSec;
      } catch {
        // Ignore seek before metadata is loaded
      }
    }
    if (vid.paused) {
      vid.play().catch(() => {});
    }
  }, [isOpen, sceneIndex, videoFailed]);

  // Stable Typewriter & auto-advance scene timer (uses refs so parent re-renders NEVER reset text!)
  useEffect(() => {
    if (!isOpen) return;
    const activeScene = INTRO_SCENES[sceneIndex] || INTRO_SCENES[0];
    setTypedChars(0);
    setSceneElapsedMs(0);

    const startTime = performance.now();
    const timer = window.setInterval(() => {
      const elapsed = performance.now() - startTime;
      setSceneElapsedMs(elapsed);
      const targetChars = Math.min(activeScene.narration.length, Math.floor(elapsed / 22));
      setTypedChars((prev) => (targetChars > prev ? targetChars : prev));
      if (elapsed >= activeScene.durationMs) {
        if (sceneIndex < INTRO_SCENES.length - 1) {
          setSceneIndex((prev) => prev + 1);
          if (!mutedRef.current) soundEngine.playInventoryClick();
        } else {
          window.clearInterval(timer);
          onCompleteRef.current();
        }
      }
    }, 35);

    return () => window.clearInterval(timer);
  }, [isOpen, sceneIndex]);

  // Keyboard shortcuts (Space/Enter = finish typing or next scene, Escape = skip)
  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      const activeScene = INTRO_SCENES[sceneIndex] || INTRO_SCENES[0];
      if (e.code === 'Escape') {
        e.preventDefault();
        onCompleteRef.current();
      } else if (e.code === 'Space' || e.code === 'Enter') {
        e.preventDefault();
        if (typedCharsRef.current < activeScene.narration.length) {
          setTypedChars(activeScene.narration.length);
        } else if (sceneIndex < INTRO_SCENES.length - 1) {
          setSceneIndex((prev) => prev + 1);
        } else {
          onCompleteRef.current();
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, sceneIndex]);

  // 60FPS 2D Pixel-Art Animated Cinematic Canvas Renderer
  useEffect(() => {
    if (!isOpen) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    const W = 480;
    const H = 240;
    const startTs = performance.now();

    const drawPixelRect = (x: number, y: number, w: number, h: number, col: string) => {
      ctx.fillStyle = col;
      ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
    };

    const render = (now: number) => {
      const t = (now - startTs) / 1000;
      ctx.imageSmoothingEnabled = false;
      ctx.clearRect(0, 0, W, H);

      if (sceneIndex === 0) {
        // SCENE 1: Twilight Nusantara City Skyline, Rain & Emergency Broadcast Flicker
        const sky = ctx.createLinearGradient(0, 0, 0, H);
        sky.addColorStop(0, '#09111f');
        sky.addColorStop(0.65, '#17253d');
        sky.addColorStop(1, '#261e26');
        ctx.fillStyle = sky;
        ctx.fillRect(0, 0, W, H);

        // Distant lightning flash
        if (Math.sin(t * 2.4) > 0.94) {
          ctx.fillStyle = 'rgba(186, 230, 253, 0.22)';
          ctx.fillRect(0, 0, W, H);
        }

        // Parallax scrolling city skyline
        const scrollX = (t * 8) % 60;
        for (let i = -1; i < 12; i++) {
          const bx = i * 48 - scrollX * 0.5;
          const bh = 68 + ((i * 37 + 19) % 62);
          const by = H - 56 - bh;
          drawPixelRect(bx, by, 38, bh, '#0f172a');
          drawPixelRect(bx + 2, by + 2, 34, bh - 4, '#162033');
          // Glowing apartment windows (flickering outage)
          for (let wy = by + 8; wy < H - 64; wy += 10) {
            for (let wx = bx + 6; wx < bx + 32; wx += 8) {
              const hash = (i * 17 + wy * 7 + wx * 3) % 11;
              const flicker = hash === 2 ? Math.sin(t * 14 + i) > 0 : hash < 5;
              if (flicker) {
                drawPixelRect(wx, wy, 4, 5, hash === 0 ? '#f87171' : '#fde68a');
              }
            }
          }
        }

        // Road & passing emergency headlights
        drawPixelRect(0, H - 56, W, 56, '#12161c');
        drawPixelRect(0, H - 30, W, 3, '#475569');
        const carX = ((t * 130) % (W + 120)) - 60;
        drawPixelRect(carX, H - 44, 24, 10, '#1e293b');
        drawPixelRect(carX + 6, H - 48, 12, 5, '#334155');
        // Police/ambulance siren flash
        const redOn = Math.floor(t * 8) % 2 === 0;
        drawPixelRect(carX + 10, H - 50, 4, 2, redOn ? '#ef4444' : '#38bdf8');
        ctx.fillStyle = redOn ? 'rgba(239,68,68,0.22)' : 'rgba(56,189,248,0.22)';
        ctx.beginPath();
        ctx.arc(carX + 12, H - 48, 22, 0, Math.PI * 2);
        ctx.fill();

        // Falling pixel rain
        ctx.fillStyle = 'rgba(148, 197, 255, 0.55)';
        for (let r = 0; r < 65; r++) {
          const rx = (r * 37 + t * 55) % W;
          const ry = (r * 29 + t * 220) % H;
          ctx.fillRect(Math.round(rx), Math.round(ry), 1, 6);
        }
      } else if (sceneIndex === 1) {
        // SCENE 2: Burning Skyline, Embers & Approaching Zombie Horde Silhouettes
        const sky = ctx.createLinearGradient(0, 0, 0, H);
        sky.addColorStop(0, '#18070a');
        sky.addColorStop(0.55, '#450a0a');
        sky.addColorStop(1, '#7c2d12');
        ctx.fillStyle = sky;
        ctx.fillRect(0, 0, W, H);

        // Pulsing red alert wash
        const pulse = 0.08 + 0.08 * Math.sin(t * 5);
        ctx.fillStyle = `rgba(239, 68, 68, ${pulse.toFixed(2)})`;
        ctx.fillRect(0, 0, W, H);

        // Ruined jagged buildings + fire columns
        for (let i = 0; i < 10; i++) {
          const bx = i * 50 - 6;
          const bh = 60 + ((i * 29) % 58);
          const by = H - 58 - bh;
          drawPixelRect(bx, by, 44, bh, '#0d090a');
          // Jagged broken roof notch
          drawPixelRect(bx + 12, by, 14, 12, '#450a0a');
          // Animated flames on rooftops
          if (i % 2 === 0) {
            const fh = 12 + Math.sin(t * 10 + i) * 5;
            drawPixelRect(bx + 14, by + 8 - fh, 10, fh, '#f97316');
            drawPixelRect(bx + 16, by + 10 - fh * 0.65, 6, fh * 0.65, '#fde047');
          }
        }

        // Ground & shambling horde silhouettes marching left-to-right
        drawPixelRect(0, H - 58, W, 58, '#100c0d');
        for (let z = 0; z < 11; z++) {
          const zx = ((z * 48 + t * (16 + (z % 3) * 6)) % (W + 40)) - 20;
          const zy = H - 46 + (z % 3) * 8;
          const bob = Math.round(Math.sin(t * 6 + z) * 2);
          // Silhouette body + outstretched arms + glowing red eyes
          drawPixelRect(zx, zy - 18 + bob, 9, 14, '#070506');
          drawPixelRect(zx + 1, zy - 26 + bob, 7, 7, '#070506');
          drawPixelRect(zx + 8, zy - 16 + bob, 7, 3, '#070506');
          drawPixelRect(zx + 5, zy - 23 + bob, 2, 2, '#ef4444');
        }

        // Rising bright pixel embers
        for (let e = 0; e < 45; e++) {
          const ex = (e * 41 + Math.sin(t * 2 + e) * 18 + W) % W;
          const ey = H - ((e * 19 + t * (35 + (e % 4) * 12)) % H);
          drawPixelRect(ex, ey, 2, 2, e % 3 === 0 ? '#fde047' : '#f97316');
        }
      } else if (sceneIndex === 2) {
        // SCENE 3: Blood Moon, Ruined Suburbs, Helicopter Searchlight & Radio Tower Signal
        const sky = ctx.createLinearGradient(0, 0, 0, H);
        sky.addColorStop(0, '#070912');
        sky.addColorStop(0.65, '#161b2e');
        sky.addColorStop(1, '#1c1917');
        ctx.fillStyle = sky;
        ctx.fillRect(0, 0, W, H);

        // Blood Moon
        ctx.fillStyle = 'rgba(220, 38, 38, 0.22)';
        ctx.beginPath();
        ctx.arc(92, 56, 38, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#dc2626';
        ctx.beginPath();
        ctx.arc(92, 56, 22, 0, Math.PI * 2);
        ctx.fill();

        // Radio Evacuation Tower (Right side) emitting animated expanding waves
        const tx = 365;
        const ty = 78;
        drawPixelRect(tx - 2, ty, 4, 110, '#64748b');
        drawPixelRect(tx - 12, ty + 45, 24, 3, '#475569');
        drawPixelRect(tx - 18, ty + 80, 36, 4, '#334155');
        drawPixelRect(tx - 3, ty - 4, 6, 6, Math.floor(t * 4) % 2 === 0 ? '#38bdf8' : '#ffffff');
        for (let w = 0; w < 3; w++) {
          const r = ((t * 42 + w * 26) % 78) + 8;
          ctx.strokeStyle = `rgba(56, 189, 248, ${Math.max(0, 1 - r / 86).toFixed(2)})`;
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.arc(tx, ty, r, 0, Math.PI * 2);
          ctx.stroke();
        }

        // Flying helicopter silhouette + sweeping volumetric searchlight
        const hx = 140 + Math.sin(t * 0.9) * 80;
        const hy = 52 + Math.cos(t * 1.4) * 8;
        drawPixelRect(hx - 14, hy, 28, 9, '#0f172a');
        drawPixelRect(hx - 26, hy + 2, 14, 3, '#0f172a');
        const rotorW = Math.floor(t * 24) % 2 === 0 ? 40 : 18;
        drawPixelRect(hx - rotorW / 2, hy - 4, rotorW, 2, '#94a3b8');

        const sweepX = hx + Math.sin(t * 1.8) * 75;
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.fillStyle = 'rgba(254, 249, 195, 0.2)';
        ctx.beginPath();
        ctx.moveTo(hx + 6, hy + 9);
        ctx.lineTo(sweepX - 38, H - 36);
        ctx.lineTo(sweepX + 38, H - 36);
        ctx.closePath();
        ctx.fill();
        ctx.restore();

        // Foreground silhouette rooftops
        drawPixelRect(0, H - 48, W, 48, '#0b0e0c');
        for (let i = 0; i < 8; i++) {
          drawPixelRect(i * 64 + 6, H - 68 - (i % 2) * 14, 48, 28, '#131715');
        }
      } else {
        // SCENE 4: Dawn at Wanasurya Base House + Flickering Campfire + Player's Own Survivor!
        const sky = ctx.createLinearGradient(0, 0, 0, H);
        sky.addColorStop(0, '#0c1512');
        sky.addColorStop(0.55, '#1e2c22');
        sky.addColorStop(1, '#292218');
        ctx.fillStyle = sky;
        ctx.fillRect(0, 0, W, H);

        // Rising golden dawn horizon glow
        const dawn = ctx.createRadialGradient(240, H - 65, 10, 240, H - 65, 220);
        dawn.addColorStop(0, 'rgba(251, 191, 36, 0.34)');
        dawn.addColorStop(1, 'rgba(251, 191, 36, 0)');
        ctx.fillStyle = dawn;
        ctx.fillRect(0, 0, W, H);

        // Ground meadow
        drawPixelRect(0, H - 72, W, 72, '#1a2818');
        drawPixelRect(0, H - 72, W, 4, '#2f4526');

        // Player's Wooden Main Base House (left-center)
        const bx = 86;
        const by = H - 146;
        drawPixelRect(bx, by + 22, 124, 62, '#5c3a21');
        drawPixelRect(bx + 4, by + 26, 116, 54, '#784c2a');
        // Sloped pixel roof
        drawPixelRect(bx - 10, by + 10, 144, 16, '#7f1d1d');
        drawPixelRect(bx + 4, by, 116, 12, '#991b1b');
        // Glowing warm window + reinforced door
        drawPixelRect(bx + 18, by + 40, 22, 16, '#fde047');
        drawPixelRect(bx + 28, by + 40, 2, 16, '#451a03');
        drawPixelRect(bx + 54, by + 42, 22, 40, '#3f2412');
        drawPixelRect(bx + 90, by + 40, 20, 16, '#fef08a');

        // Crackling Campfire with warm glow
        const fx = 258;
        const fy = H - 64;
        const fPulse = 0.25 + 0.08 * Math.sin(t * 14);
        const fGlow = ctx.createRadialGradient(fx, fy - 6, 4, fx, fy - 6, 68);
        fGlow.addColorStop(0, `rgba(251, 146, 60, ${fPulse.toFixed(2)})`);
        fGlow.addColorStop(1, 'rgba(251, 146, 60, 0)');
        ctx.fillStyle = fGlow;
        ctx.fillRect(fx - 70, fy - 75, 140, 120);
        drawPixelRect(fx - 10, fy, 20, 5, '#451a03');
        const flameH = 12 + Math.sin(t * 15) * 4;
        drawPixelRect(fx - 6, fy - flameH, 12, flameH, '#f97316');
        drawPixelRect(fx - 3, fy - flameH * 0.65, 6, flameH * 0.65, '#fef08a');

        // Draw Player's OWN Customized Anatomical Pixel Survivor standing heroically!
        drawAnatomicalPixelCharacter(ctx, 326, H - 56, 1.85, {
          ...appearance,
          isZombie: false,
          isPlayer: true,
          animState: 'Idle',
          walkPhase: t * 2.2,
          compassDir: 'SW',
          equippedWeaponCode,
        });

        // Dramatic AFTERFALL Title Stamp
        ctx.fillStyle = 'rgba(0, 0, 0, 0.52)';
        ctx.fillRect(0, 12, W, 38);
        ctx.font = '900 22px "Big Shoulders Display", "JetBrains Mono", monospace';
        ctx.textAlign = 'center';
        ctx.fillStyle = '#090c0a';
        ctx.fillText('A F T E R F A L L', W / 2 + 2, 38 + 2);
        ctx.fillStyle = '#fde047';
        ctx.fillText('A F T E R F A L L', W / 2, 38);
      }

      // Subtle cinematic vignette & scanlines
      ctx.fillStyle = 'rgba(0,0,0,0.08)';
      for (let y = 0; y < H; y += 2) {
        ctx.fillRect(0, y, W, 1);
      }

      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(rafId);
  }, [isOpen, sceneIndex, appearance, equippedWeaponCode]);

  if (!isOpen) return null;

  const progressPct = Math.min(100, Math.round((sceneElapsedMs / scene.durationMs) * 100));
  const shownText = scene.narration.slice(0, typedChars);
  const isLastScene = sceneIndex === INTRO_SCENES.length - 1;

  return (
    <div
      data-testid="story-intro-cinematic"
      data-scene-index={sceneIndex}
      className="fixed inset-0 z-[95] bg-[#050706] flex flex-col items-center justify-center p-2 sm:p-5 select-none text-[#f4f4f0]"
    >
      <div className="w-full max-w-5xl h-full max-h-[96dvh] bg-[#0b0f0d] border border-[#2a362e] rounded-lg overflow-hidden shadow-2xl afterfall-modal-in flex flex-col">
        {/* Top Bar: Scene Progress Bars + Era Tag + Audio & Skip */}
        <div className="px-3 sm:px-4 py-2 bg-[#101613] border-b border-[#222d26] flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2 flex-1 min-w-0">
            <div className="flex items-center gap-1.5 flex-1 max-w-xs">
              {INTRO_SCENES.map((sc, idx) => (
                <button
                  key={sc.id}
                  type="button"
                  aria-label={`Scene ${idx + 1}`}
                  onClick={() => setSceneIndex(idx)}
                  className="flex-1 h-1.5 rounded-full bg-[#1e2822] overflow-hidden cursor-pointer"
                >
                  <div
                    className="h-full transition-all duration-75"
                    style={{
                      backgroundColor: sc.accent,
                      width:
                        idx < sceneIndex ? '100%' : idx === sceneIndex ? `${progressPct}%` : '0%',
                    }}
                  />
                </button>
              ))}
            </div>
            <span
              className="hidden md:inline-block px-2 py-0.5 rounded bg-[#0a0e0c] border border-white/10 text-[10px] font-mono font-bold tracking-wider uppercase truncate"
              style={{ color: scene.accent }}
            >
              {scene.eraTag}
            </span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <span className="text-[10px] font-mono text-[#94a3b8] hidden sm:inline">
              PROLOG {sceneIndex + 1}/{INTRO_SCENES.length}
            </span>
            <button
              type="button"
              onClick={() => setMuted((m) => !m)}
              className="w-8 h-8 rounded bg-[#161e1a] hover:bg-[#222e27] border border-[#2c3a31] flex items-center justify-center text-[#cbd5e1] cursor-pointer"
              title={muted ? 'Aktifkan Suara' : 'Bisukan'}
            >
              {muted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
            </button>
            <button
              type="button"
              data-testid="story-intro-skip-btn"
              onClick={() => onCompleteRef.current()}
              className="h-8 px-3 rounded bg-[#1b221e] hover:bg-[#29352e] border border-[#36463c] flex items-center gap-1.5 text-[11px] font-mono font-bold uppercase text-[#e2e8f0] cursor-pointer"
            >
              <FastForward className="w-3.5 h-3.5 text-[#fde047]" />
              <span>Lewati</span>
            </button>
          </div>
        </div>

        {/* Animated Cinematic Stage: flex-1 min-h-0 guarantees bottom subtitle box NEVER clips on desktop or mobile landscape! */}
        <div className="relative flex-1 min-h-0 bg-black flex items-center justify-center overflow-hidden">
          {!videoFailed && (
            <video
              ref={videoRef}
              data-testid="story-intro-raea-video"
              playsInline
              autoPlay
              muted={muted}
              preload="auto"
              onCanPlay={() => setVideoReady(true)}
              onError={() => setVideoFailed(true)}
              className={`w-full h-full object-contain transition-opacity duration-300 ${
                videoReady ? 'opacity-100' : 'opacity-0 absolute inset-0'
              }`}
            >
              <source src="/assets/video/afterfall_intro.webm" type="video/webm" />
              <source src="/assets/video/afterfall_intro.mp4" type="video/mp4" />
            </video>
          )}
          {(videoFailed || !videoReady) && (
            <canvas
              ref={canvasRef}
              width={480}
              height={240}
              className="w-full h-full object-contain"
              style={{ imageRendering: 'pixelated' }}
            />
          )}
          {(videoFailed || !videoReady) && (
            <div
              className="absolute top-2.5 left-3 px-2.5 py-1 rounded bg-black/75 border border-white/15 text-[10px] font-mono font-bold tracking-widest uppercase"
              style={{ color: scene.accent }}
            >
              {scene.eraTag}
            </div>
          )}
          {isLastScene && (
            <div className="absolute bottom-2 right-3 px-2.5 py-1 rounded bg-black/80 border border-[#4ade80]/50 text-[10px] font-mono text-[#bbf7d0]">
              PENYINTAS: <strong className="text-white">{characterName || 'Survivor'}</strong>
            </div>
          )}
        </div>

        {/* Subtitle / Typewriter Narration + Controls (Guaranteed unclipped, smooth typewriter, tap to reveal) */}
        <div
          onClick={() => {
            if (typedChars < scene.narration.length) {
              setTypedChars(scene.narration.length);
            }
          }}
          className="px-3.5 py-3 sm:px-5 sm:py-4 bg-[#0e1310] border-t border-[#222d26] flex flex-col sm:flex-row sm:items-end justify-between gap-2.5 sm:gap-4 shrink-0"
        >
          <div className="space-y-1 min-w-0 flex-1">
            <div className="flex items-center gap-2 flex-wrap">
              <h2
                data-testid="story-intro-scene-title"
                className="text-base sm:text-2xl font-black uppercase font-['Big_Shoulders_Display'] tracking-wider leading-tight"
                style={{ color: scene.accent }}
              >
                {scene.title}
              </h2>
              <span className="md:hidden text-[9px] font-mono text-[#94a3b8] uppercase">
                {scene.eraTag}
              </span>
            </div>
            <p
              data-testid="story-intro-narration-text"
              className="text-xs sm:text-sm font-mono text-[#e2e8f0] leading-relaxed min-h-[2.8rem] sm:min-h-[3.5rem] break-words whitespace-normal"
            >
              {shownText}
              {typedChars < scene.narration.length && (
                <span className="inline-block w-1.5 h-3.5 ml-0.5 bg-[#fde047] animate-pulse align-middle" />
              )}
            </p>
          </div>

          <button
            type="button"
            data-testid="story-intro-next-btn"
            onClick={(e) => {
              e.stopPropagation();
              if (!isLastScene) {
                setSceneIndex((prev) => prev + 1);
                if (!muted) soundEngine.playButtonClick();
              } else {
                onCompleteRef.current();
              }
            }}
            className="h-9 sm:h-10 px-4 rounded bg-[#d97706] hover:bg-[#f59e0b] text-[#090c0a] font-mono font-black text-xs uppercase flex items-center justify-center gap-1.5 cursor-pointer shrink-0 shadow-lg"
          >
            {isLastScene ? (
              <>
                <Play className="w-4 h-4 fill-current" />
                <span>Mulai Bertahan Hidup</span>
              </>
            ) : (
              <>
                <span>Lanjut</span>
                <ChevronRight className="w-4 h-4" />
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};
