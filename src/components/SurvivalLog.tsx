import React, { useState } from 'react';
import { SurvivalLogCategory, SurvivalLogEntry } from '../game/types';

interface SurvivalLogProps {
  entries: SurvivalLogEntry[];
  embedded?: boolean;
}

function getCategoryStyle(category: SurvivalLogCategory | string): {
  tag: string;
  textColor: string;
  borderColor: string;
  badgeBg: string;
} {
  switch (category) {
    case 'loot':
      return {
        tag: 'LOOT',
        textColor: '#fde047',
        borderColor: '#ca8a04',
        badgeBg: 'rgba(161, 98, 7, 0.28)',
      };
    case 'combat':
      return {
        tag: 'COMBAT',
        textColor: '#fca5a5',
        borderColor: '#b91c1c',
        badgeBg: 'rgba(153, 27, 27, 0.35)',
      };
    case 'cooking':
    case 'cook':
    case 'farm':
      return {
        tag: 'COOK',
        textColor: '#86efac',
        borderColor: '#15803d',
        badgeBg: 'rgba(21, 128, 61, 0.3)',
      };
    case 'crafting':
    case 'craft':
    case 'build':
      return {
        tag: 'CRAFT',
        textColor: '#fdba74',
        borderColor: '#c2410c',
        badgeBg: 'rgba(154, 52, 18, 0.3)',
      };
    case 'weather':
      return {
        tag: 'CUACA',
        textColor: '#7dd3fc',
        borderColor: '#0284c7',
        badgeBg: 'rgba(3, 105, 161, 0.3)',
      };
    case 'quest':
      return {
        tag: 'MISI',
        textColor: '#facc15',
        borderColor: '#eab308',
        badgeBg: 'rgba(161, 98, 7, 0.35)',
      };
    case 'npc':
      return {
        tag: 'NPC',
        textColor: '#5eead4',
        borderColor: '#0d9488',
        badgeBg: 'rgba(15, 118, 110, 0.3)',
      };
    case 'skill':
      return {
        tag: 'SKILL',
        textColor: '#a5b4fc',
        borderColor: '#4f46e5',
        badgeBg: 'rgba(67, 56, 202, 0.3)',
      };
    case 'exploration':
    case 'explore':
    default:
      return {
        tag: 'SEKTOR',
        textColor: '#d8b4fe',
        borderColor: '#7e22ce',
        badgeBg: 'rgba(107, 33, 168, 0.3)',
      };
  }
}

export const SurvivalLog: React.FC<SurvivalLogProps> = ({ entries, embedded = false }) => {
  // Default to expanded list when embedded inside the Hamburger Sidebar, or single-line ticker otherwise
  const [expanded, setExpanded] = useState(embedded);
  const safeEntries = entries || [];
  const latest = safeEntries[0];
  const latestStyle = latest ? getCategoryStyle(latest.category) : null;

  return (
    <div
      data-testid="survival-log"
      className={
        embedded
          ? 'w-full bg-[#131815] border border-[#263028] rounded overflow-hidden font-mono'
          : 'fixed left-2.5 bottom-2 z-20 pointer-events-auto max-w-[185px] bg-[#0d110e]/88 border border-[#263028] rounded shadow-md overflow-hidden font-mono'
      }
    >
      {/* Expanded Multi-Line History Drawer (only when user clicks to expand) */}
      {expanded && (
        <div
          data-testid="survival-log-list"
          className="max-h-28 overflow-y-auto divide-y divide-[#1e2620] px-2 py-1 space-y-1 text-[10px] border-b border-[#263028]"
        >
          {safeEntries.map((item) => {
            const style = getCategoryStyle(item.category);
            return (
              <div
                key={item.id}
                data-testid="survival-log-entry"
                className="pt-1 first:pt-0 flex items-start gap-1.5 leading-tight"
              >
                <span className="text-[9px] text-[#78716c] shrink-0 tabular-nums">
                  {item.gameTime}
                </span>
                <span
                  className="text-[8px] font-bold px-1 rounded shrink-0"
                  style={{
                    color: style.textColor,
                    backgroundColor: style.badgeBg,
                    border: `1px solid ${style.borderColor}`,
                  }}
                >
                  {style.tag}
                </span>
                <span className="text-[#e7e5df] break-words">{item.text}</span>
              </div>
            );
          })}
        </div>
      )}

      {/* Ultra-Slim Single-Line Ticker Bar */}
      <div className="flex items-center justify-between gap-1.5 px-2 py-1 text-[10px]">
        {!expanded && latest && latestStyle ? (
          <div
            data-testid="survival-log-entry"
            className="flex items-center gap-1.5 min-w-0 truncate"
            title={latest.text}
          >
            <span
              className="text-[8px] font-bold px-1 rounded shrink-0"
              style={{
                color: latestStyle.textColor,
                backgroundColor: latestStyle.badgeBg,
                border: `1px solid ${latestStyle.borderColor}`,
              }}
            >
              {latestStyle.tag}
            </span>
            <span className="text-[#d6d3cd] truncate">{latest.text}</span>
          </div>
        ) : (
          <span className="text-[10px] font-bold text-[#86efac] uppercase tracking-wider">
            LOG PENYINTAS ({safeEntries.length})
          </span>
        )}

        <button
          type="button"
          tabIndex={-1}
          onClick={(e) => {
            e.currentTarget.blur();
            setExpanded((prev) => !prev);
          }}
          className="text-[9px] text-[#a8a29e] hover:text-white px-1 py-0.2 rounded bg-[#171d19] border border-[#2a332c] shrink-0 cursor-pointer"
          title={expanded ? 'Ciutkan Log' : 'Buka Riwayat Log'}
        >
          {expanded ? '▾' : `▴ ${safeEntries.length}`}
        </button>
      </div>
    </div>
  );
};
