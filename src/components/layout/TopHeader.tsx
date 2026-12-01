import React from 'react';
import { User, Bell, Sparkles } from 'lucide-react';
import type { NomadState } from '../../types';
import { Logo } from '../ui/Logo';
import { TopSearchBar } from '../../features/explore/TopSearchBar';
import type { WorkspaceTab } from '../navigation/Navigation';

interface Props {
  state: NomadState;
  onNavigateTab: (tab: WorkspaceTab) => void;
  onOpenPricing: () => void;
  onOpenAddExpense?: () => void;
  activeTab?: WorkspaceTab;
  reminderCount?: number;
}

const labels: Record<WorkspaceTab, string> = {
  home: 'Home',
  life: 'Relocation',
  vault: 'Documents',
  alerts: 'Reminders',
  travel: 'Travel',
  finance: 'Finance',
  explore: 'Explore',
  ai: 'Assistant',
  social: 'Community',
  me: 'Account',
};

export function TopHeader({
  state,
  onNavigateTab,
  onOpenPricing,
  onOpenAddExpense,
  activeTab = 'home',
  reminderCount = 0,
}: Props) {
  return (
    <header
      id="nomados-top-header"
      className="sticky top-0 z-30 bg-white border-b border-stone-200 px-3 sm:px-6 pt-[max(0.75rem,env(safe-area-inset-top))] pb-3"
    >
      <div className="max-w-[1440px] mx-auto flex items-center gap-3 sm:gap-5">
        <button
          type="button"
          className="lg:hidden shrink-0 cursor-pointer"
          aria-label="Go to overview"
          onClick={() => onNavigateTab('home')}
        >
          <Logo size="sm" showBadge={false} />
        </button>
        <p className="hidden lg:block font-semibold text-sm text-stone-800 tracking-tight">
          {labels[activeTab]}
        </p>
        <div className="flex-1 min-w-0 max-w-lg ml-auto">
          <TopSearchBar
            state={state}
            onNavigateTab={onNavigateTab}
            onOpenAddExpense={onOpenAddExpense}
            onOpenPricing={onOpenPricing}
          />
        </div>
        <button
          type="button"
          className="nd-header-assistant shrink-0 rounded-xl p-2 hover:bg-[#fff3ed] transition-colors cursor-pointer"
          aria-label="Open assistant"
          onClick={() => onNavigateTab('ai')}
        >
          <Sparkles size={19} />
        </button>
        <button
          type="button"
          className="relative shrink-0 p-2 rounded-xl text-stone-700 hover:bg-[#fff3ed] hover:text-[#c23900] transition-colors cursor-pointer"
          aria-label={'Notifications: ' + reminderCount + ' reminders'}
          onClick={() => onNavigateTab('alerts')}
        >
          <Bell size={20} />
          {reminderCount > 0 && (
            <span className="absolute -top-0.5 -right-0.5 rounded-full bg-[#f54900] text-white text-[10px] font-semibold min-w-4 h-4 px-1 grid place-items-center tabular-nums shadow-xs">
              {Math.min(reminderCount, 99)}
              {reminderCount > 99 ? '+' : ''}
            </span>
          )}
        </button>
        <button
          type="button"
          id="top-header-profile-btn"
          onClick={() => onNavigateTab('me')}
          aria-label="Open account"
          className="shrink-0 flex items-center gap-2 rounded-full border border-white/90 bg-white/75 shadow-xs p-1 pr-2 sm:pr-3 hover:border-[#f54900]/35 transition-colors cursor-pointer"
        >
          <span className="grid place-items-center rounded-full bg-[#fff3ed] text-[#c23900] w-8 h-8 text-sm font-semibold overflow-hidden">
            {state.user.avatarUrl ? (
              <img
                src={state.user.avatarUrl}
                alt=""
                className="w-full h-full object-cover"
                referrerPolicy="no-referrer"
              />
            ) : state.user.name ? (
              state.user.name.charAt(0).toUpperCase()
            ) : (
              <User size={16} />
            )}
          </span>
          <span className="hidden sm:inline text-xs font-medium text-stone-700 max-w-28 truncate">
            {state.user.name || 'Account'}
          </span>
        </button>
      </div>
    </header>
  );
}
