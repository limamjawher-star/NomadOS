import { describe, it, expect, vi, beforeEach } from 'vitest';

const mockState = vi.hoisted(() => ({
  userId: 'user-a',
  events: [] as Array<Record<string, unknown>>,
  rsvps: [] as Array<{ event_id: string; user_id: string; status: string }>,
  profiles: [] as Array<Record<string, unknown>>,
  reports: [] as Array<Record<string, unknown>>,
  serverRowCap: 2,
  capacityError: false,
}));

vi.mock('../../lib/supabase', () => {
  const makeQuery = (table: string) => {
    const filters: Array<[string, string, unknown]> = [];
    const orderCols: string[] = [];
    let offset=0;
    let payload: Record<string, unknown> | null = null;
    let mode: 'select' | 'insert' | 'upsert' | 'update' | 'delete' = 'select';

    const runSelect = () => {
      let rows: Array<Record<string, unknown>> = [];
      if (table === 'community_events') rows = [...mockState.events];
      if (table === 'community_rsvps') rows = [...mockState.rsvps];
      if (table === 'community_profiles') rows = [...mockState.profiles];

      for (const [op, col, val] of filters) {
        if (op === 'eq') rows = rows.filter((r) => r[col] === val);
        if (op === 'gt') rows = rows.filter((r) => String(r[col]) > String(val));
        if (op === 'in') rows = rows.filter((r) => (val as unknown[]).includes(r[col]));
      }
      rows.sort((a,b)=>{for(const col of orderCols.length?orderCols:['id']){const cmp=String(a[col]??'').localeCompare(String(b[col]??''));if(cmp)return cmp;}return 0;});
      return rows.slice(offset,offset+mockState.serverRowCap);
    };

    const q: Record<string, unknown> = {
      select: () => q,
      eq: (col: string, val: unknown) => {
        filters.push(['eq', col, val]);
        return q;
      },
      gt: (col: string, val: unknown) => {
        filters.push(['gt', col, val]);
        return q;
      },
      in: (col: string, val: unknown) => {
        filters.push(['in', col, val]);
        return q;
      },
      order: (col: string) => {
        orderCols.push(col);
        return q;
      },
      limit: () => q,
      range: (from:number) => {offset=from;return q;},
      insert: (data: Record<string, unknown>) => {
        mode = 'insert';
        payload = data;
        return q;
      },
      upsert: (data: Record<string, unknown>) => {
        mode = 'upsert';
        payload = data;
        return q;
      },
      update: (data: Record<string, unknown>) => {
        mode = 'update';
        payload = data;
        return q;
      },
      delete: () => {
        mode = 'delete';
        return q;
      },
      single: async () => {
        if (mode === 'insert' && table === 'community_events' && payload) {
          const row = {
            id: `ev-${mockState.events.length + 1}`,
            created_at: '2026-12-01T00:00:00Z',
            updated_at: '2026-12-01T00:00:00Z',
            ...payload,
          };
          mockState.events.push(row);
          return { data: row, error: null };
        }
        if (mode === 'upsert' && table === 'community_profiles' && payload) {
          mockState.profiles = mockState.profiles.filter((p) => p.user_id !== payload!.user_id);
          const row = {
            created_at: '2026-12-01T00:00:00Z',
            updated_at: '2026-12-01T00:00:00Z',
            ...payload,
          };
          mockState.profiles.push(row);
          return { data: row, error: null };
        }
        return { data: null, error: { message: 'not found' } };
      },
      maybeSingle: async () => {
        if (mode === 'update' && table === 'community_events' && payload) {
          const id = filters.find(([op, col]) => op === 'eq' && col === 'id')?.[2];
          const hostId = filters.find(([op, col]) => op === 'eq' && col === 'host_id')?.[2];
          const match = mockState.events.find((e) => e.id === id && e.host_id === hostId);
          if (!match) return { data: null, error: null };
          Object.assign(match, payload);
          return { data: { id: match.id }, error: null };
        }
        const rows = runSelect();
        return { data: rows[0] || null, error: null };
      },
      then: (resolve: (val: unknown) => void) => {
        if (mode === 'select') {
          resolve({ data: runSelect(), error: null });
          return;
        }
        if (mode === 'upsert' && table === 'community_rsvps' && payload) {
          if (mockState.capacityError) {
            resolve({ data: null, error: { message: 'Event capacity reached' } });
            return;
          }
          mockState.rsvps = mockState.rsvps.filter(
            (r) => !(r.event_id === payload!.event_id && r.user_id === payload!.user_id)
          );
          mockState.rsvps.push(payload as { event_id: string; user_id: string; status: string });
          resolve({ data: payload, error: null });
          return;
        }
        if (mode === 'delete' && table === 'community_rsvps') {
          const eventId = filters.find(([op, col]) => op === 'eq' && col === 'event_id')?.[2];
          const userId = filters.find(([op, col]) => op === 'eq' && col === 'user_id')?.[2];
          mockState.rsvps = mockState.rsvps.filter((r) => !(r.event_id === eventId && r.user_id === userId));
          resolve({ data: null, error: null });
          return;
        }
        if (mode === 'insert' && table === 'community_reports' && payload) {
          const dup = mockState.reports.some(
            (r) =>
              r.reporter_id === payload!.reporter_id &&
              r.target_type === payload!.target_type &&
              r.target_id === payload!.target_id
          );
          if (dup) {
            resolve({ data: null, error: { code: '23505', message: 'duplicate' } });
            return;
          }
          mockState.reports.push(payload);
          resolve({ data: payload, error: null });
          return;
        }
        resolve({ data: null, error: null });
      },
    };
    return q;
  };

  return {
    isSupabaseConfigured: true,
    supabase: {
      auth: {
        getUser: async () => ({
          data: { user: { id: mockState.userId, is_anonymous: false } },
          error: null,
        }),
      },
      from: (table: string) => makeQuery(table),
    },
  };
});

import {
  listCommunityEvents,
  createCommunityEvent,
  cancelCommunityEvent,
  toggleCommunityRsvp,
  listDiscoverableMembers,
  upsertMyCommunityProfile,
  submitCommunityReport,
} from './communityService';

describe('communityService reliability', () => {
  beforeEach(() => {
    mockState.userId = 'user-a';
    mockState.events = [];
    mockState.rsvps = [];
    mockState.profiles = [];
    mockState.reports = [];
    mockState.serverRowCap = 2;
    mockState.capacityError = false;
  });

  it('paginates events across small server row caps and computes exact real RSVP counts', async () => {
    mockState.events = [
      { id: 'ev-1', host_id: 'user-a', host_name: 'Alice', title: 'One', description: '', city: 'Lisbon', country_code: 'PT', venue: 'Hub', event_date: '2026-12-10', event_time: '10:00', category: 'Coworking', max_attendees: 5, status: 'active', created_at: '', updated_at: '' },
      { id: 'ev-2', host_id: 'user-b', host_name: 'Bob', title: 'Two', description: '', city: 'Berlin', country_code: 'DE', venue: 'Cafe', event_date: '2026-12-11', event_time: '18:00', category: 'Drinks', max_attendees: null, status: 'active', created_at: '', updated_at: '' },
      { id: 'ev-3', host_id: 'user-b', host_name: 'Bob', title: 'Three', description: '', city: 'Paris', country_code: 'FR', venue: 'Studio', event_date: '2026-12-12', event_time: '19:00', category: 'Dinner', max_attendees: 2, status: 'active', created_at: '', updated_at: '' },
    ];
    mockState.rsvps = [
      { event_id: 'ev-1', user_id: 'user-a', status: 'going' },
      { event_id: 'ev-1', user_id: 'user-b', status: 'going' },
      { event_id: 'ev-1', user_id: 'user-c', status: 'going' },
      { event_id: 'ev-2', user_id: 'user-a', status: 'going' },
      { event_id: 'ev-2', user_id: 'user-d', status: 'interested' },
    ];

    const list = await listCommunityEvents('user-a');
    expect(list.map((e) => e.id)).toEqual(['ev-1', 'ev-2', 'ev-3']);
    expect(list[0].goingCount).toBe(3);
    expect(list[0].spotsLeft).toBe(2);
    expect(list[0].isGoing).toBe(true);
    expect(list[0].isHost).toBe(true);
    expect(list[1].goingCount).toBe(1);
    expect(list[1].isGoing).toBe(true);
    expect(list[2].goingCount).toBe(0);
  });

  it('creates a real event, auto-RSVPs the host, and blocks host cancellation by non-host', async () => {
    const created = await createCommunityEvent(
      'user-a',
      'Alice',
      {
        title: 'Tunis Founders Coffee',
        description: 'Weekly founders sync.',
        city: 'Tunis',
        countryCode: 'TN',
        venue: 'Lac 2 Cowork',
        eventDate: '2026-12-20',
        eventTime: '09:00',
        category: 'Networking',
        maxAttendees: '15',
      },
      '2026-12-01'
    );
    expect(created.goingCount).toBe(1);
    expect(created.spotsLeft).toBe(14);
    expect(created.isGoing).toBe(true);

    mockState.userId = 'user-b';
    await expect(cancelCommunityEvent('user-b', created.id)).rejects.toThrow(/Only the host/i);

    mockState.userId = 'user-a';
    await cancelCommunityEvent('user-a', created.id);
    expect(mockState.events[0].status).toBe('cancelled');
  });

  it('handles RSVP toggle and surfaces atomic server capacity errors cleanly', async () => {
    expect(await toggleCommunityRsvp('user-a', 'ev-1', false)).toBe('going');
    expect(mockState.rsvps).toHaveLength(1);
    expect(await toggleCommunityRsvp('user-a', 'ev-1', true)).toBe('removed');
    expect(mockState.rsvps).toHaveLength(0);

    mockState.capacityError = true;
    await expect(toggleCommunityRsvp('user-a', 'ev-1', false)).rejects.toThrow(/capacity/i);
  });

  it('paginates only opted-in discoverable members and prevents duplicate moderation reports', async () => {
    await upsertMyCommunityProfile('user-a', {
      displayName: 'Alice',
      homeCity: 'Lisbon',
      countryCode: 'PT',
      bio: 'Remote designer',
      skillsText: 'Design, UX',
      isDiscoverable: true,
    });
    mockState.profiles.push(
      { user_id: 'user-b', display_name: 'Bob', home_city: 'Berlin', country_code: 'DE', bio: '', skills: [], is_discoverable: false },
      { user_id: 'user-c', display_name: 'Clara', home_city: 'Madrid', country_code: 'ES', bio: '', skills: ['AI'], is_discoverable: true },
      { user_id: 'user-d', display_name: 'Dali', home_city: 'Tunis', country_code: 'TN', bio: '', skills: ['SaaS'], is_discoverable: true }
    );

    const members = await listDiscoverableMembers('user-a');
    expect(members.map((m) => m.user_id)).toEqual(['user-a', 'user-c', 'user-d']);

    await submitCommunityReport('user-a', 'event', 'ev-1', 'spam', 'Repeated ad');
    await expect(submitCommunityReport('user-a', 'event', 'ev-1', 'spam', 'Repeated ad')).rejects.toThrow(/already submitted/i);
  });
});
