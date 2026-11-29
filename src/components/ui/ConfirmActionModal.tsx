import React, { useEffect, useRef } from 'react';
import { AlertTriangle, CheckCircle2, ShieldAlert, X } from 'lucide-react';
import { soundEngine } from '../../game/sound';
import { GameButton } from './GameUI';

export interface ConfirmActionRequest {
  title: string;
  message: string;
  details?: string[];
  confirmLabel?: string;
  cancelLabel?: string;
  variant?: 'primary' | 'danger' | 'amber';
  onConfirm: () => void | Promise<void>;
}

interface ConfirmActionModalProps {
  request: ConfirmActionRequest | null;
  onClose: () => void;
}

/**
 * Reusable matte confirmation dialog for consequential actions across
 * Main Menu, Shop, Daily Reward, Settings, World Flow, NPC Trade, and Lobby.
 */
export const ConfirmActionModal: React.FC<ConfirmActionModalProps> = ({ request, onClose }) => {
  const acceptBtnRef = useRef<HTMLButtonElement | null>(null);
  const cancelBtnRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (!request) return;
    const focusTimer = window.setTimeout(() => {
      acceptBtnRef.current?.focus();
    }, 10);

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        soundEngine.playButtonClick();
        onClose();
      } else if (e.key === 'Enter') {
        if (document.activeElement === cancelBtnRef.current) return;
        e.preventDefault();
        e.stopPropagation();
        const fn = request.onConfirm;
        onClose();
        void fn();
      }
    };

    window.addEventListener('keydown', onKeyDown, true);
    return () => {
      window.clearTimeout(focusTimer);
      window.removeEventListener('keydown', onKeyDown, true);
    };
  }, [request, onClose]);

  if (!request) return null;

  const variant = request.variant || 'primary';
  const Icon =
    variant === 'danger' ? ShieldAlert : variant === 'amber' ? AlertTriangle : CheckCircle2;
  const iconTone =
    variant === 'danger'
      ? 'text-[#f87171] border-[#7f1d1d] bg-[#2a1212]'
      : variant === 'amber'
      ? 'text-[#fbbf24] border-[#854d0e] bg-[#271c0a]'
      : 'text-[#f87171] border-[#991b1b] bg-[#241010]';

  return (
    <div
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="confirm-action-title"
      aria-describedby="confirm-action-message"
      data-testid="confirm-action-modal"
      onClick={() => {
        soundEngine.playButtonClick();
        onClose();
      }}
      className="fixed inset-0 z-[95] flex items-center justify-center bg-black/78 backdrop-blur-[2px] safe-modal-pad p-4 pointer-events-auto"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md bg-[#101512] border border-[#2d3830] rounded-lg p-4 sm:p-5 text-[#ebe6dc] shadow-2xl afterfall-modal-in space-y-4"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-3 min-w-0">
            <div
              className={`w-10 h-10 rounded border flex items-center justify-center shrink-0 ${iconTone}`}
            >
              <Icon className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h3
                id="confirm-action-title"
                className="text-lg sm:text-xl font-black uppercase font-['Big_Shoulders_Display'] tracking-wider text-[#ebe6dc] leading-tight"
              >
                {request.title}
              </h3>
              <p
                id="confirm-action-message"
                className="text-xs font-mono text-[#a3aba5] mt-1 leading-relaxed"
              >
                {request.message}
              </p>
            </div>
          </div>

          <button
            type="button"
            aria-label="Tutup konfirmasi"
            onClick={() => {
              soundEngine.playButtonClick();
              onClose();
            }}
            className="w-9 h-9 min-h-[36px] flex items-center justify-center rounded bg-[#161c18] hover:bg-[#232c26] border border-[#2c372f] text-[#a3aba5] hover:text-white cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#dc2626]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {request.details && request.details.length > 0 && (
          <ul className="p-3 rounded bg-[#0a0d0b] border border-[#242e27] space-y-1 text-[11px] font-mono text-[#cbd5e1]">
            {request.details.map((line, i) => (
              <li key={i} className="flex items-start gap-2">
                <span className="text-[#dc2626] font-bold shrink-0">·</span>
                <span>{line}</span>
              </li>
            ))}
          </ul>
        )}

        <div className="flex items-center justify-end gap-2 pt-1">
          <GameButton
            ref={cancelBtnRef}
            type="button"
            variant="secondary"
            size="md"
            data-testid="confirm-action-cancel"
            onClick={() => onClose()}
            className="min-h-[44px] flex-1 sm:flex-none sm:min-w-[112px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#dc2626]"
          >
            {request.cancelLabel || 'Batal'}
          </GameButton>
          <GameButton
            ref={acceptBtnRef}
            type="button"
            variant={variant}
            size="md"
            data-testid="confirm-action-accept"
            onClick={() => {
              const fn = request.onConfirm;
              onClose();
              void fn();
            }}
            className="min-h-[44px] flex-1 sm:flex-none sm:min-w-[132px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#dc2626]"
          >
            {request.confirmLabel || 'Konfirmasi'}
          </GameButton>
        </div>
      </div>
    </div>
  );
};
