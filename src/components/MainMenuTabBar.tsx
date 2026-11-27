import React from 'react';
import {
  Home,
  User,
  Crown,
  Users,
  ShoppingBag,
  Gift,
  Settings,
  Coins,
  ChevronLeft,
} from 'lucide-react';
import { soundEngine } from '../game/sound';

export type MainMenuTabId =
  | 'lobby'
  | 'character'
  | 'campaign'
  | 'squad'
  | 'shop'
  | 'daily'
  | 'settings';

interface MainMenuTabBarProps {
  activeTab: MainMenuTabId;
  onSelectTab?: (tab: MainMenuTabId) => void;
  onBack: () => void;
  title?: string;
  subtitle?: string;
  coins?: number;
  dailyClaimable?: boolean;
  squadMemberCount?: number;
  pendingSocialCount?: number;
  rightSlot?: React.ReactNode;
}

const TABS: Array<{
  id: MainMenuTabId;
  label: string;
  shortLabel: string;
  icon: React.ComponentType<{ className?: string }>;
  accent: string;
}> = [
  { id: 'lobby', label: 'Lobby', shortLabel: 'Lobby', icon: Home, accent: 'text-[#e2e8f0]' },
  { id: 'character', label: 'Karakter', shortLabel: 'Karakter', icon: User, accent: 'text-[#4ade80]' },
  { id: 'campaign', label: 'Kampanye', shortLabel: 'Kampanye', icon: Crown, accent: 'text-[#fde047]' },
  { id: 'squad', label: 'Squad', shortLabel: 'Squad', icon: Users, accent: 'text-[#38bdf8]' },
  { id: 'shop', label: 'Shop', shortLabel: 'Shop', icon: ShoppingBag, accent: 'text-[#f59e0b]' },
  { id: 'daily', label: 'Daily & Rank', shortLabel: 'Daily', icon: Gift, accent: 'text-[#a3e635]' },
  { id: 'settings', label: 'Settings', shortLabel: 'Set', icon: Settings, accent: 'text-[#cbd5e1]' },
];

export const MainMenuTabBar: React.FC<MainMenuTabBarProps> = ({
  activeTab,
  onSelectTab,
  onBack,
  title,
  subtitle,
  coins,
  dailyClaimable = false,
  squadMemberCount,
  pendingSocialCount = 0,
  rightSlot,
}) => {
  return (
    <header
      data-testid={`fullscreen-tab-header-${activeTab}`}
      className="bg-[#0d120f] border-b border-[#253028] shrink-0 select-none"
    >
      {/* Top Row: Back + Brand/Title + Unified Tab Switcher + Coins/Right Action */}
      <div className="px-3 sm:px-4 py-2 flex items-center justify-between gap-2 flex-wrap lg:flex-nowrap">
        <div className="flex items-center gap-2 min-w-0 shrink">
          <button
            type="button"
            data-testid={`tab-back-btn-${activeTab}`}
            onClick={() => {
              soundEngine.playButtonClick();
              onBack();
            }}
            className="h-8 px-2.5 rounded bg-[#161e19] hover:bg-[#222e26] border border-[#2d3b31] text-[#e7e5df] text-xs font-mono font-bold flex items-center gap-1 cursor-pointer shrink-0"
          >
            <ChevronLeft className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Kembali</span>
          </button>

          {(title || subtitle) && (
            <div className="min-w-0 max-w-[185px] xl:max-w-[240px] hidden md:block">
              {subtitle && (
                <div className="text-[9px] font-mono uppercase tracking-[0.14em] text-[#4ade80] truncate leading-none">
                  {subtitle}
                </div>
              )}
              {title && (
                <h1 className="text-base xl:text-lg font-black uppercase font-['Big_Shoulders_Display'] tracking-wider text-white truncate leading-tight">
                  {title}
                </h1>
              )}
            </div>
          )}
        </div>

        {/* Dedicated Full-Screen Tab Strip (Zero Popups — Instant Tab Switching!) */}
        {onSelectTab && (
          <nav
            aria-label="Navigasi Menu Utama"
            className="flex items-center gap-1 overflow-x-auto max-w-full py-0.5 order-3 lg:order-2 w-full lg:w-auto shrink-0"
          >
            {TABS.map((t) => {
              const Icon = t.icon;
              const isActive = t.id === activeTab;
              return (
                <button
                  key={t.id}
                  type="button"
                  data-testid={`nav-tab-${t.id}`}
                  onClick={() => {
                    soundEngine.playButtonClick();
                    onSelectTab(t.id);
                  }}
                  className={`relative h-8 px-2 xl:px-2.5 rounded font-mono text-[10px] xl:text-[11px] font-bold uppercase flex items-center gap-1 transition-colors cursor-pointer shrink-0 border ${
                    isActive
                      ? 'bg-[#2a1f0a] border-[#eab308] text-[#fde047] shadow-inner'
                      : 'bg-[#131915] border-[#253028] text-[#94a3b8] hover:text-white hover:border-[#3c4d40]'
                  }`}
                >
                  <Icon className={`w-3.5 h-3.5 ${isActive ? 'text-[#fde047]' : t.accent}`} />
                  <span className="hidden xl:inline">{t.label}</span>
                  <span className="xl:hidden">{t.shortLabel}</span>
                  {t.id === 'daily' && dailyClaimable && (
                    <span className="w-2 h-2 rounded-full bg-[#4ade80] animate-pulse" />
                  )}
                  {t.id === 'squad' && typeof squadMemberCount === 'number' && squadMemberCount > 1 && (
                    <span className="px-1 rounded bg-[#0c2130] text-[#7dd3fc] text-[9px]">
                      {squadMemberCount}/4
                    </span>
                  )}
                  {t.id === 'squad' && pendingSocialCount > 0 && (
                    <span className="px-1 rounded bg-[#dc2626] text-white text-[9px]">
                      +{pendingSocialCount}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        )}

        <div className="flex items-center gap-2 shrink-0 order-2 lg:order-3">
          {typeof coins === 'number' && (
            <div
              data-testid="tabbar-coins-balance"
              className="h-8 px-2.5 bg-[#261c09] border border-[#d97706] rounded font-mono text-xs font-bold text-[#fde047] flex items-center gap-1.5"
            >
              <Coins className="w-3.5 h-3.5" />
              <span>{coins} KPN</span>
            </div>
          )}
          {rightSlot}
        </div>
      </div>
    </header>
  );
};
