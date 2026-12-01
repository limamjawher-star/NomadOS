import React, { useState, useRef, type CSSProperties, type PointerEvent } from 'react';
import './liquid-glass.css';
import './consumer-workspace.css';
import {
  LayoutDashboard,
  Plane,
  Compass,
  Users,
  Wallet,
  MapPin,
  FolderLock,
  Bell,
  Sparkles,
  User,
  PanelLeftClose,
  PanelLeftOpen,
  type LucideIcon,
} from 'lucide-react';
import { Logo } from '../ui/Logo';
import {
  primaryTabs,
  primaryFor,
  contextualTabs,
  sidebarGroups,
  type WorkspaceTab,
  type PrimaryTab,
} from './workspaceNavigation';

export type { WorkspaceTab } from './workspaceNavigation';

const tabIcons: Record<WorkspaceTab, LucideIcon> = {
  home: LayoutDashboard,
  explore: Compass,
  social: Users,
  travel: Plane,
  life: MapPin,
  finance: Wallet,
  vault: FolderLock,
  alerts: Bell,
  ai: Sparkles,
  me: User,
};

const mobileIcons: Record<PrimaryTab, LucideIcon> = {
  home: LayoutDashboard,
  explore: Compass,
  social: Users,
  travel: Plane,
  finance: User,
};

const mobileTabs = primaryTabs.map((t) => ({ ...t, icon: mobileIcons[t.id] }));

export function WorkspaceSections({
  activeTab,
  onSelectTab,
}: {
  activeTab: WorkspaceTab;
  onSelectTab: (tab: WorkspaceTab) => void;
}) {
  const sections = contextualTabs(activeTab);
  if (!sections.length) return null;
  return (
    <nav aria-label="Section navigation" className="nd-consumer-sections lg:hidden">
      {sections.map((t) => (
        <button
          key={t.id}
          type="button"
          aria-current={activeTab === t.id ? 'page' : undefined}
          onClick={() => onSelectTab(t.id)}
        >
          {t.label}
        </button>
      ))}
    </nav>
  );
}

interface Props {
  activeTab: WorkspaceTab;
  onSelectTab: (tab: WorkspaceTab) => void;
  reminderCount?: number;
}

export function Navigation({ activeTab, onSelectTab, reminderCount = 0 }: Props) {
  const [collapsed, setCollapsed] = useState(false);
  const [dragSlot, setDragSlot] = useState<number | null>(null);
  const gesture = useRef<{ id: number; x: number; y: number; dragging: boolean } | null>(null);
  const suppressClick = useRef(false);

  const primary = primaryFor(activeTab);
  const select = (id: WorkspaceTab) => onSelectTab(id);
  const currentSlot = mobileTabs.findIndex((t) => t.id === primary);
  const lensSlot = dragSlot ?? Math.max(0, currentSlot);

  const slotAt = (event: PointerEvent<HTMLElement>) => {
    const bounds = event.currentTarget.getBoundingClientRect();
    return Math.max(0, Math.min(4, Math.floor(((event.clientX - bounds.left) / Math.max(1, bounds.width)) * 5)));
  };

  const finishDrag = (event: PointerEvent<HTMLElement>, cancel = false) => {
    const g = gesture.current;
    if (!g || g.id !== event.pointerId) return;
    gesture.current = null;
    setDragSlot(null);
    if (!g.dragging) return;
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
    if (cancel) {
      suppressClick.current = false;
      return;
    }
    suppressClick.current = true;
    const slot = slotAt(event);
    select(mobileTabs[slot].id);
  };

  return (
    <>
      <aside
        data-collapsed={collapsed}
        className="nd-glass-sidebar hidden lg:flex fixed inset-y-0 left-0 z-40 w-60 flex-col overflow-y-auto bg-white border-r border-stone-200 px-3.5 py-5"
      >
        <div className="nd-glass-brand">
          <button
            type="button"
            className="text-left px-1 nd-glass-brand-logo cursor-pointer"
            onClick={() => select('home')}
            aria-label="NomadOS overview"
          >
            <Logo showBadge={false} />
          </button>
          <button
            type="button"
            className="nd-glass-collapse cursor-pointer"
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            aria-expanded={!collapsed}
            aria-controls="desktop-workspace-nav"
            onClick={() => setCollapsed((v) => !v)}
          >
            {collapsed ? <PanelLeftOpen size={17} /> : <PanelLeftClose size={17} />}
          </button>
        </div>

        <nav id="desktop-workspace-nav" aria-label="Desktop workspace" className="flex-1">
          {sidebarGroups.map((group) => (
            <div key={group.heading} className="nd-glass-sidebar-group">
              <p className="nd-glass-sidebar-heading px-3 mb-2 text-[11px] font-semibold uppercase tracking-wider text-stone-400">
                {group.heading}
              </p>
              <div className="space-y-1">
                {group.items.map((tab) => {
                  const Icon = tabIcons[tab.id];
                  const isActive = activeTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      aria-label={tab.label}
                      title={tab.label}
                      aria-current={isActive ? 'page' : undefined}
                      onClick={() => select(tab.id)}
                      className={
                        'flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm text-left nd-glass-nav-item font-medium cursor-pointer ' +
                        (isActive
                          ? 'text-[#c23900]'
                          : 'text-stone-600 hover:bg-white/75 hover:text-stone-900')
                      }
                    >
                      <Icon size={19} strokeWidth={isActive ? 2.1 : 1.8} />
                      <span className="nd-glass-nav-label truncate">{tab.label}</span>
                      {tab.id === 'alerts' && reminderCount > 0 && (
                        <span className="nd-glass-nav-badge" aria-hidden="true">
                          {Math.min(reminderCount, 99)}
                          {reminderCount > 99 ? '+' : ''}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>

        <div className="nd-glass-sidebar-footer mt-4 rounded-2xl border border-white/80 bg-white/60 p-3.5 shadow-xs">
          <p className="font-semibold text-xs text-stone-900">Make anywhere home.</p>
          <p className="mt-0.5 text-[11px] text-stone-500">Everything for life abroad, in one place.</p>
        </div>
      </aside>

      <div className="nd-glass-mobile lg:hidden fixed inset-x-0 bottom-0 z-40 bg-white border-t border-stone-200 px-2 pb-[max(0.4rem,env(safe-area-inset-bottom))] pt-1">
        <nav
          aria-label="Mobile workspace"
          className="nd-glass-tabbar flex items-stretch gap-1 max-w-xl mx-auto"
          data-dragging={dragSlot !== null}
          style={{ '--nd-lens-slot': lensSlot } as CSSProperties}
          onPointerDown={(e) => {
            if (!e.isPrimary || e.button !== 0) return;
            suppressClick.current = false;
            gesture.current = { id: e.pointerId, x: e.clientX, y: e.clientY, dragging: false };
          }}
          onPointerMove={(e) => {
            const g = gesture.current;
            if (!g || g.id !== e.pointerId) return;
            const dx = Math.abs(e.clientX - g.x);
            const dy = Math.abs(e.clientY - g.y);
            if (!g.dragging) {
              if (dy > 10 && dy > dx) {
                gesture.current = null;
                return;
              }
              if (dx < 10 || dx <= dy) return;
              g.dragging = true;
              e.currentTarget.setPointerCapture(e.pointerId);
            }
            setDragSlot(slotAt(e));
          }}
          onPointerUp={(e) => finishDrag(e)}
          onPointerCancel={(e) => finishDrag(e, true)}
          onLostPointerCapture={(e) => finishDrag(e, true)}
          onClickCapture={(e) => {
            if (suppressClick.current && e.detail !== 0) {
              e.preventDefault();
              e.stopPropagation();
              suppressClick.current = false;
            }
          }}
        >
          <span className="nd-glass-lens" aria-hidden="true" />
          {mobileTabs.map((tab) => {
            const Icon = tab.icon;
            const isCurrent = primary === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                aria-label={tab.label}
                title={tab.label}
                aria-current={isCurrent ? 'page' : undefined}
                onClick={() => select(tab.id)}
                className={
                  'flex min-h-12 min-w-0 flex-1 flex-col items-center justify-center gap-1 rounded-xl px-1 py-2 text-[11px] nd-glass-nav-item font-medium ' +
                  (isCurrent ? 'text-[#c23900]' : 'text-stone-600 hover:text-stone-900')
                }
              >
                <Icon size={20} strokeWidth={isCurrent ? 2.1 : 1.8} />
                <span className="nd-glass-nav-label truncate max-w-full">{tab.label}</span>
              </button>
            );
          })}
        </nav>
      </div>
    </>
  );
}
