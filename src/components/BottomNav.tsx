import React from 'react';
import { Bell, Handshake, Home, TrendingDown, type LucideIcon } from 'lucide-react';
import { NavTab } from '../types';
import { GullakIcon } from './BrandIcons';

interface BottomNavProps {
  activeTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
  alertCount?: number;
  overdueLoanCount?: number;
}

export function BottomNav({
  activeTab,
  onSelectTab,
  alertCount = 0,
  overdueLoanCount = 0,
}: BottomNavProps) {
  return (
    <nav
      aria-label="Primary navigation"
      className="fixed bottom-0 left-1/2 -translate-x-1/2 w-full max-w-[460px] z-40 px-2 pb-[max(0.55rem,env(safe-area-inset-bottom))] pt-1.5 bg-white/95 backdrop-blur-md border-t border-[#ECE3D8] shadow-[0_-6px_24px_-12px_rgba(45,28,18,0.1)]"
    >
      <div className="grid grid-cols-5 items-end relative">
        <NavItem
          label="HOME"
          active={activeTab === 'home'}
          onClick={() => onSelectTab('home')}
          Icon={Home}
        />
        <NavItem
          label="LEAKS"
          active={activeTab === 'leaks'}
          onClick={() => onSelectTab('leaks')}
          Icon={TrendingDown}
        />

        {/* Central Elevated Traditional Terracotta Gullak Button */}
        <div className="flex flex-col items-center justify-end pb-1">
          <button
            type="button"
            onClick={() => onSelectTab('gullak')}
            aria-label="Gullak savings"
            aria-current={activeTab === 'gullak' ? 'page' : undefined}
            className={`-mt-7 w-[58px] h-[58px] rounded-full flex items-center justify-center transition-all duration-200 border-[4px] border-[#F8FAFC] cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#C85A32]/50 ${
              activeTab === 'gullak'
                ? 'bg-gradient-to-br from-[#DF734B] via-[#C85A32] to-[#9A3B1E] scale-105 shadow-[0_12px_24px_-6px_rgba(200,90,50,0.6)]'
                : 'bg-gradient-to-br from-[#E07A52] to-[#B44A26] hover:scale-[1.04] shadow-[0_8px_18px_-6px_rgba(154,59,30,0.48)]'
            }`}
          >
            <GullakIcon variant="cream" className="w-7 h-7" />
          </button>
          <span
            className={`text-[10px] font-bold tracking-[0.04em] mt-1 leading-none whitespace-nowrap ${
              activeTab === 'gullak' ? 'text-[#9A3B1E]' : 'text-[#64748B]'
            }`}
          >
            GULLAK
          </span>
        </div>

        <NavItem
          label="ALERTS"
          active={activeTab === 'alerts'}
          onClick={() => onSelectTab('alerts')}
          Icon={Bell}
          badge={alertCount}
        />
        <NavItem
          label="LEND & LOAN"
          active={activeTab === 'lend'}
          onClick={() => onSelectTab('lend')}
          Icon={Handshake}
          badge={overdueLoanCount}
          compact
        />
      </div>
    </nav>
  );
}

function NavItem({
  label,
  active,
  onClick,
  Icon,
  badge = 0,
  compact = false,
}: {
  label: string;
  active: boolean;
  onClick: () => void;
  Icon: LucideIcon;
  badge?: number;
  compact?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-current={active ? 'page' : undefined}
      className={`relative flex flex-col items-center justify-center py-1.5 rounded-xl transition-colors cursor-pointer min-w-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#C85A32]/40 ${
        active ? 'text-[#9A3B1E]' : 'text-[#6C625A] hover:text-[#1F1B18]'
      }`}
    >
      <div
        className={`relative flex items-center justify-center w-9 h-7 rounded-full transition-colors ${
          active ? 'bg-[#FFF0E6]' : 'bg-transparent'
        }`}
      >
        <Icon className="w-[19px] h-[19px]" strokeWidth={active ? 2.3 : 1.8} />
        {badge > 0 && (
          <span className="absolute -top-0.5 right-0 min-w-[15px] h-[15px] px-1 rounded-full bg-[#E11D48] text-white text-[9px] font-bold flex items-center justify-center leading-none border border-white">
            {badge > 9 ? '9+' : badge}
          </span>
        )}
      </div>
      <span
        className={`${
          compact ? 'text-[9px] tracking-[0.01em]' : 'text-[10px] tracking-[0.04em]'
        } mt-1 leading-none whitespace-nowrap ${active ? 'font-bold' : 'font-medium'}`}
      >
        {label}
      </span>
    </button>
  );
}
