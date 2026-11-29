import React from 'react';
import { X } from 'lucide-react';
import { soundEngine } from '../../game/sound';
import { ToastNotification } from '../../game/types';

export type ButtonVariant = 'primary' | 'secondary' | 'success' | 'danger' | 'amber' | 'ghost';

interface GameButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: 'sm' | 'md' | 'lg';
  icon?: React.ReactNode;
  fullWidth?: boolean;
}

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary:
    'bg-[#991b1b] hover:bg-[#b91c1c] active:bg-[#7f1d1d] border-[#ef4444]/50 text-white',
  secondary:
    'bg-[#171d19] hover:bg-[#222b25] active:bg-[#121714] border-[#2e3830] text-[#e7e5df]',
  success:
    'bg-[#15803d] hover:bg-[#16a34a] active:bg-[#166534] border-[#4ade80]/50 text-white',
  danger:
    'bg-[#2b1414] hover:bg-[#451a1a] active:bg-[#220e0e] border-[#7f1d1d] text-[#fca5a5]',
  amber:
    'bg-[#ca8a04] hover:bg-[#eab308] active:bg-[#a16207] border-[#fde047]/60 text-[#090c0a]',
  ghost:
    'bg-transparent hover:bg-[#1a221c] active:bg-[#121714] border-transparent text-[#a8a29e] hover:text-white',
};

const SIZE_CLASSES: Record<'sm' | 'md' | 'lg', string> = {
  sm: 'min-h-8 sm:min-h-8 px-2.5 text-[11px] gap-1.5',
  md: 'min-h-10 sm:min-h-9 px-3.5 text-xs gap-2',
  lg: 'min-h-11 px-4 sm:px-5 text-xs sm:text-sm gap-2',
};

export const GameButton = React.forwardRef<HTMLButtonElement, GameButtonProps>(
  (
    {
      variant = 'secondary',
      size = 'md',
      icon,
      fullWidth = false,
      className = '',
      disabled,
      onClick,
      children,
      ...rest
    },
    ref
  ) => {
    return (
      <button
        ref={ref}
        type={rest.type || 'button'}
        disabled={disabled}
        onClick={(e) => {
          if (!disabled) soundEngine.playButtonClick();
          onClick?.(e);
        }}
        className={`inline-flex items-center justify-center font-mono font-semibold uppercase tracking-wide border rounded transition-colors select-none ${
          SIZE_CLASSES[size]
        } ${
          disabled
            ? 'bg-[#141815] border-[#222924] text-[#575d58] cursor-not-allowed'
            : `${VARIANT_CLASSES[variant]} cursor-pointer`
        } ${fullWidth ? 'w-full' : ''} ${className}`}
        {...rest}
      >
        {icon && <span className="shrink-0 flex items-center">{icon}</span>}
        {children && <span className="truncate">{children}</span>}
      </button>
    );
  }
);
GameButton.displayName = 'GameButton';

interface GameModalProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  icon?: React.ReactNode;
  headerRight?: React.ReactNode;
  maxWidthClass?: string;
  testId?: string;
  children: React.ReactNode;
}

export const GameModal: React.FC<GameModalProps> = ({
  isOpen,
  onClose,
  title,
  icon,
  headerRight,
  maxWidthClass = 'max-w-5xl',
  testId,
  children,
}) => {
  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-label={title}
      data-testid={testId}
      className="fixed inset-0 z-40 flex items-center justify-center bg-[#090b0a]/85 safe-modal-pad sm:p-4 select-none text-[#e7e5df] pointer-events-auto"
    >
      <div
        className={`w-full ${maxWidthClass} bg-[#111512] border border-[#2d372f] rounded flex flex-col max-h-[95dvh] sm:max-h-[92dvh] overflow-hidden afterfall-modal-in`}
      >
        <div className="flex items-center justify-between gap-2 px-3 py-2 sm:px-4 sm:py-2.5 bg-[#161b17] border-b border-[#28312a] shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            {icon && <span className="text-[#eab308] shrink-0">{icon}</span>}
            <h2 className="text-base sm:text-lg font-bold uppercase font-['Big_Shoulders_Display'] tracking-wider text-white truncate">
              {title}
            </h2>
          </div>
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            {headerRight}
            <button
              type="button"
              onClick={onClose}
              title="Close [Esc]"
              aria-label="Close"
              className="w-9 h-9 sm:w-8 sm:h-8 flex items-center justify-center bg-[#1c231e] hover:bg-[#991b1b] active:bg-[#b91c1c] border border-[#2e3830] rounded text-[#a8a29e] hover:text-white transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
        {children}
      </div>
    </div>
  );
};

interface TabItem<T extends string> {
  id: T;
  label: string;
  icon?: React.ReactNode;
  badge?: number | string;
}

export function GameTabs<T extends string>({
  tabs,
  active,
  onChange,
}: {
  tabs: TabItem<T>[];
  active: T;
  onChange: (id: T) => void;
}) {
  return (
    <div className="flex items-center gap-1 px-2.5 sm:px-3 py-1.5 bg-[#0d100e] border-b border-[#242d26] overflow-x-auto touch-pan-x shrink-0">
      {tabs.map((tab) => {
        const isActive = tab.id === active;
        return (
          <button
            key={tab.id}
            type="button"
            data-testid={`tab-${tab.id}`}
            onClick={() => {
              soundEngine.playButtonClick();
              onChange(tab.id);
            }}
            className={`inline-flex items-center gap-1.5 min-h-9 sm:min-h-8 px-2.5 sm:px-3 py-1.5 text-[11px] sm:text-xs font-mono uppercase rounded border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              isActive
                ? 'bg-[#1c241e] border-[#eab308] text-[#fef08a] font-bold'
                : 'bg-transparent border-transparent text-[#949e95] hover:text-white hover:bg-[#161c18]'
            }`}
          >
            {tab.icon}
            <span>{tab.label}</span>
            {tab.badge !== undefined && (
              <span
                className={`text-[10px] px-1.5 py-0.2 rounded ${
                  isActive ? 'bg-[#090c0a] text-[#fde047]' : 'bg-[#171d19] text-[#949e95]'
                }`}
              >
                {tab.badge}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}

export const StatBar: React.FC<{
  value: number;
  max?: number;
  colorClass?: string;
  heightClass?: string;
  label?: string;
  valueLabel?: string;
}> = ({
  value,
  max = 100,
  colorClass = 'bg-[#22c55e]',
  heightClass = 'h-2',
  label,
  valueLabel,
}) => {
  const pct = Math.max(0, Math.min(100, Math.round((value / Math.max(1, max)) * 100)));
  return (
    <div className="w-full">
      {(label || valueLabel) && (
        <div className="flex items-center justify-between text-[11px] font-mono mb-1">
          {label && <span className="text-[#a8a29e]">{label}</span>}
          {valueLabel && <span className="text-[#e7e5df] font-semibold tabular-nums">{valueLabel}</span>}
        </div>
      )}
      <div className={`w-full ${heightClass} bg-[#090c0a] border border-[#29332b] rounded-xs overflow-hidden`}>
        <div className={`h-full transition-all duration-150 ${colorClass}`} style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
};

export const ToastOverlay: React.FC<{ toasts: ToastNotification[] }> = ({ toasts }) => {
  const now = Date.now();
  const visible = (toasts || [])
    .filter((t) => now - t.createdAt < t.durationMs)
    .slice(0, 3);

  if (visible.length === 0) return null;

  const levelStyles: Record<ToastNotification['level'], string> = {
    info: 'bg-[#111613]/92 border-[#334036] text-[#e7e5df]',
    success: 'bg-[#0f1f14]/95 border-[#22c55e] text-[#bbf7d0]',
    warning: 'bg-[#21190d]/95 border-[#eab308] text-[#fef08a]',
    critical: 'bg-[#2b1010]/95 border-[#ef4444] text-[#fecaca] font-bold',
  };

  return (
    <div
      data-testid="toast-overlay"
      className="fixed top-24 sm:top-14 left-1/2 -translate-x-1/2 z-30 flex flex-col items-center gap-1.5 max-w-[calc(100vw-24px)] pointer-events-none"
    >
      {visible.map((t) => (
        <div
          key={t.id}
          data-testid="toast-item"
          className={`px-3 py-1 rounded border text-[11px] sm:text-xs font-mono tracking-wide truncate max-w-full ${levelStyles[t.level]}`}
        >
          {t.text}
        </div>
      ))}
    </div>
  );
};
