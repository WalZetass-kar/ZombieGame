import React, { useCallback, useEffect, useState } from 'react';
import { Maximize2, RotateCcw } from 'lucide-react';

function checkMobilePortrait(): { isMobile: boolean; isPortrait: boolean } {
  if (typeof window === 'undefined') {
    return { isMobile: false, isPortrait: false };
  }
  const hasCoarsePointer =
    typeof window.matchMedia === 'function' && window.matchMedia('(pointer: coarse)').matches;
  const maxTouch = typeof navigator !== 'undefined' ? navigator.maxTouchPoints || 0 : 0;
  const minDim = Math.min(window.innerWidth, window.innerHeight);
  // Strictly target touch/mobile devices so Desktop viewports never get falsely blocked
  const isMobile = (hasCoarsePointer || maxTouch > 0) && minDim <= 920;
  const isPortrait = window.innerHeight > window.innerWidth;
  return { isMobile, isPortrait };
}

async function requestLandscapeAndFullscreen(): Promise<void> {
  if (typeof document === 'undefined') return;
  try {
    const docEl = document.documentElement as HTMLElement & {
      webkitRequestFullscreen?: () => Promise<void> | void;
    };
    if (!document.fullscreenElement) {
      if (typeof docEl.requestFullscreen === 'function') {
        await docEl.requestFullscreen();
      } else if (typeof docEl.webkitRequestFullscreen === 'function') {
        await docEl.webkitRequestFullscreen();
      }
    }
  } catch {
    // Ignore browser autoplay/gesture fullscreen restriction silently
  }

  try {
    const orientation = window.screen?.orientation as ScreenOrientation & {
      lock?: (orientation: string) => Promise<void>;
    };
    if (orientation && typeof orientation.lock === 'function') {
      await orientation.lock('landscape');
    }
  } catch {
    // iOS Safari or non-fullscreen desktop browsers disallow orientation.lock safely
  }
}

export const MobileLandscapeGuard: React.FC = () => {
  const [state, setState] = useState(checkMobilePortrait);

  useEffect(() => {
    const update = () => setState(checkMobilePortrait());
    update();
    window.addEventListener('resize', update);
    window.addEventListener('orientationchange', update);
    return () => {
      window.removeEventListener('resize', update);
      window.removeEventListener('orientationchange', update);
    };
  }, []);

  // Automatically request landscape lock + fullscreen on first touch gesture on mobile devices
  useEffect(() => {
    if (!state.isMobile) return;
    let tried = false;
    const onFirstTouch = () => {
      if (tried) return;
      tried = true;
      void requestLandscapeAndFullscreen();
    };
    window.addEventListener('pointerdown', onFirstTouch, { passive: true, once: true });
    window.addEventListener('touchstart', onFirstTouch, { passive: true, once: true });
    return () => {
      window.removeEventListener('pointerdown', onFirstTouch);
      window.removeEventListener('touchstart', onFirstTouch);
    };
  }, [state.isMobile]);

  const handleActivateLandscape = useCallback(() => {
    void requestLandscapeAndFullscreen().finally(() => {
      setState(checkMobilePortrait());
    });
  }, []);

  if (!state.isMobile || !state.isPortrait) {
    return null;
  }

  return (
    <div
      data-testid="mobile-landscape-guard"
      className="fixed inset-0 z-[9999] h-[100dvh] w-[100dvw] overflow-hidden bg-[#080b0a] text-[#ebe7df] flex flex-col items-center justify-center p-6 select-none"
    >
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 opacity-45"
        style={{
          background:
            'radial-gradient(circle at 50% 42%, rgba(185, 28, 28, 0.28) 0%, rgba(12, 16, 14, 0.85) 55%, #060807 100%)',
        }}
      />

      <div className="relative z-10 max-w-sm w-full bg-[#111613]/95 border border-[#2d3831] rounded-xl p-6 text-center shadow-2xl space-y-4">
        <div className="mx-auto w-20 h-20 rounded-full bg-[#1a221d] border border-[#dc2626]/50 flex items-center justify-center relative">
          <div className="w-9 h-14 rounded-md border-2 border-[#f8fafc] bg-[#0b100d] flex items-center justify-center animate-[pulse_2.2s_ease-in-out_infinite] rotate-[-90deg] transition-transform">
            <span className="text-[8px] font-mono font-bold tracking-wider text-[#f87171]">AF</span>
          </div>
          <RotateCcw className="w-5 h-5 text-[#facc15] absolute -top-1 -right-1" />
        </div>

        <div className="space-y-1.5">
          <div className="text-[10px] font-mono tracking-[0.26em] uppercase text-[#ef4444]">
            AFTERFALL · MOBILE LANDSCAPE
          </div>
          <h2 className="text-lg font-black tracking-wide uppercase text-white">
            PUTAR PERANGKAT KE LANDSCAPE
          </h2>
          <p className="text-xs text-[#a3b0a6] leading-relaxed">
            AFTERFALL langsung berjalan dalam orientasi horizontal agar kontrol joystick, aim, tas, dan layar lobby pas 1 layar penuh.
          </p>
        </div>

        <button
          type="button"
          data-testid="mobile-enter-landscape-btn"
          onClick={handleActivateLandscape}
          className="w-full py-3 px-4 rounded-lg bg-[#b91c1c] hover:bg-[#991b1b] active:scale-[0.98] transition text-white font-mono text-xs font-bold uppercase tracking-wider flex items-center justify-center gap-2 border border-[#f87171]/40 shadow-lg"
        >
          <Maximize2 className="w-4 h-4" />
          Aktifkan Layar Penuh Landscape
        </button>
      </div>
    </div>
  );
};
