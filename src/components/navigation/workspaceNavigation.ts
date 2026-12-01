export type WorkspaceTab = 'home' | 'travel' | 'finance' | 'explore' | 'social' | 'me' | 'ai' | 'life' | 'vault' | 'alerts';
export type PrimaryTab = 'home' | 'explore' | 'social' | 'travel' | 'finance';

export const primaryTabs: ReadonlyArray<{ id: PrimaryTab; label: string }> = [
  { id: 'home', label: 'Home' },
  { id: 'explore', label: 'Explore' },
  { id: 'social', label: 'Community' },
  { id: 'travel', label: 'My Journey' },
  { id: 'finance', label: 'My Life' },
];

export const journeyTabs: ReadonlyArray<{ id: WorkspaceTab; label: string }> = [
  { id: 'travel', label: 'Travel plans' },
  { id: 'life', label: 'Relocation' },
];

export const lifeTabs: ReadonlyArray<{ id: WorkspaceTab; label: string }> = [
  { id: 'finance', label: 'Money' },
  { id: 'vault', label: 'Documents' },
  { id: 'me', label: 'Account' },
  { id: 'ai', label: 'Assistant' },
  { id: 'alerts', label: 'Reminders' },
];

export const sidebarGroups: ReadonlyArray<{
  heading: string;
  items: ReadonlyArray<{ id: WorkspaceTab; label: string }>;
}> = [
  {
    heading: 'Explore & travel',
    items: [
      { id: 'home', label: 'Home' },
      { id: 'explore', label: 'Explore' },
      { id: 'social', label: 'Community' },
      { id: 'travel', label: 'Travel' },
      { id: 'life', label: 'Relocation' },
    ],
  },
  {
    heading: 'Life & tools',
    items: [
      { id: 'finance', label: 'Finance' },
      { id: 'vault', label: 'Documents' },
      { id: 'alerts', label: 'Reminders' },
      { id: 'ai', label: 'Assistant' },
      { id: 'me', label: 'Account' },
    ],
  },
];

export function primaryFor(tab: WorkspaceTab): PrimaryTab {
  if (tab === 'life') return 'travel';
  if (lifeTabs.some((t) => t.id === tab)) return 'finance';
  return tab as PrimaryTab;
}

export function contextualTabs(tab: WorkspaceTab) {
  const group = primaryFor(tab);
  return group === 'travel' ? journeyTabs : group === 'finance' ? lifeTabs : [];
}
