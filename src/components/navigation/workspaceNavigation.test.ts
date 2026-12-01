import { describe, it, expect } from 'vitest';
import { primaryFor, primaryTabs, contextualTabs, sidebarGroups, type WorkspaceTab } from './workspaceNavigation';

describe('consumer workspace navigation', () => {
  it('gives Community a primary destination and keeps five mobile destinations', () => {
    expect(primaryTabs.map((t) => t.id)).toEqual(['home', 'explore', 'social', 'travel', 'finance']);
  });

  it('retains all existing routes in primary or contextual navigation', () => {
    const all: WorkspaceTab[] = ['home', 'travel', 'finance', 'explore', 'social', 'me', 'ai', 'life', 'vault', 'alerts'];
    for (const tab of all) {
      const parent = primaryFor(tab);
      expect(primaryTabs.some((t) => t.id === parent)).toBe(true);
      if (tab !== parent) expect(contextualTabs(tab).some((t) => t.id === tab)).toBe(true);
    }
  });

  it('exposes every workspace feature directly in the desktop sidebar', () => {
    const all: WorkspaceTab[] = ['home', 'travel', 'finance', 'explore', 'social', 'me', 'ai', 'life', 'vault', 'alerts'];
    const sidebarIds = sidebarGroups.flatMap((g) => g.items.map((i) => i.id));
    expect(new Set(sidebarIds)).toEqual(new Set(all));
    expect(sidebarIds.length).toBe(all.length);
  });

  it('groups relocation with journey and private tools with life', () => {
    expect(primaryFor('life')).toBe('travel');
    expect(primaryFor('vault')).toBe('finance');
    expect(primaryFor('alerts')).toBe('finance');
    expect(primaryFor('social')).toBe('social');
  });
});
