import { describe, it, expect, vi, beforeEach } from 'vitest';

type MemRow = Record<string, any>;

function createMemTable() {
  const map = new Map<string, MemRow>();
  return {
    _map: map,
    put: async (row: MemRow) => {
      map.set(row.id, { ...row });
      return row.id;
    },
    get: async (id: string) => {
      const r = map.get(id);
      return r ? { ...r } : undefined;
    },
    update: async (id: string, patch: MemRow) => {
      const cur = map.get(id);
      if (!cur) return 0;
      map.set(id, { ...cur, ...patch });
      return 1;
    },
    where: (field: string) => ({
      equals: (value: string) => ({
        filter: (fn: (row: MemRow) => boolean) => ({
          toArray: async () => [...map.values()].filter((r) => r[field] === value && fn(r)).map((r) => ({ ...r })),
          count: async () => [...map.values()].filter((r) => r[field] === value && fn(r)).length,
        }),
      }),
    }),
    clear: () => map.clear(),
  };
}

const { memDb, getSessionMock, getUserMock, rpcMock, fromMock } = vi.hoisted(() => {
  const trips = createMemTable();
  const schengenStays = createMemTable();
  const expenses = createMemTable();
  const income = createMemTable();
  const goals = createMemTable();
  const taxPresence = createMemTable();

  // Serialize transactions to match IndexedDB readwrite lock semantics
  let txChain = Promise.resolve();
  const transaction = (_mode: string, _table: unknown, fn: () => Promise<unknown>) => {
    const run = txChain.then(fn, fn);
    txChain = run.then(
      () => undefined,
      () => undefined
    );
    return run;
  };

  return {
    memDb: { trips, schengenStays, expenses, income, goals, taxPresence, transaction },
    getSessionMock: vi.fn(),
    getUserMock: vi.fn(),
    rpcMock: vi.fn(),
    fromMock: vi.fn(),
  };
});

vi.mock('../lib/db', () => ({ db: memDb }));
vi.mock('../lib/supabase', () => ({
  isSupabaseConfigured: true,
  supabase: {
    auth: { getSession: getSessionMock, getUser: getUserMock },
    rpc: rpcMock,
    from: fromMock,
  },
}));

import { SyncService, type SyncState } from './syncService';
import { AppServices } from './appServices';
import { collectCloudExport } from '../features/account/cloudExport';

const ALICE = '00000000-0000-4000-8000-000000000001';
const BOB = '00000000-0000-4000-8000-000000000002';

function setOnline(online: boolean) {
  Object.defineProperty(globalThis.navigator, 'onLine', {
    configurable: true,
    value: online,
  });
}

describe('SyncService, AppServices & CloudExport verification', () => {
  beforeEach(() => {
    memDb.trips.clear();
    memDb.schengenStays.clear();
    memDb.expenses.clear();
    memDb.income.clear();
    memDb.goals.clear();
    memDb.taxPresence.clear();
    getSessionMock.mockReset();
    getUserMock.mockReset();
    rpcMock.mockReset();
    fromMock.mockReset();
    setOnline(true);
  });

  it('queues offline mutations, isolates owners, and pushes/pulls cleanly upon reconnect', async () => {
    await AppServices.addTrip(ALICE, {
      id: 'ignored-local-id',
      city: 'Lisbon',
      country: 'Portugal',
      countryCode: 'PT',
      arrivalDate: '2026-05-01',
      departureDate: '2026-05-15',
      accommodationStatus: 'Booked',
      housingCostUSD: 1400,
      visaType: 'Schengen',
      timezone: 'Europe/Lisbon',
    });

    // Offline sync reports offline phase with 1 pending row
    setOnline(false);
    const states: SyncState[] = [];
    const unsub = SyncService.subscribe(ALICE, (s) => states.push(s));
    await SyncService.syncAll(ALICE);
    expect(states[states.length - 1]).toEqual({ phase: 'offline', pending: 1 });

    // Reconnect: mock server returning empty existing row, accepting insert, and returning empty pull pages
    setOnline(true);
    getSessionMock.mockResolvedValue({ data: { session: { user: { id: ALICE } } }, error: null });

    const remoteStore: Record<string, MemRow[]> = {
      trips: [],
      schengen_stays: [],
      expenses: [],
      income_streams: [],
      financial_goals: [],
      tax_presence: [],
    };

    fromMock.mockImplementation((table: string) => {
      const builder: any = {
        _filters: [] as Array<[string, string, unknown]>,
        select: () => builder,
        eq: (col: string, val: unknown) => {
          builder._filters.push(['eq', col, val]);
          return builder;
        },
        gt: (col: string, val: unknown) => {
          builder._filters.push(['gt', col, val]);
          return builder;
        },
        order: () => builder,
        limit: () => builder,
        maybeSingle: async () => {
          const rows = (remoteStore[table] || []).filter((r) =>
            (builder._filters as Array<[string, string, unknown]>).every(([op, col, val]) =>
              op === 'eq' ? r[col] === val : true
            )
          );
          return { data: rows[0] ?? null, error: null };
        },
        insert: (row: MemRow) => ({
          select: () => ({
            single: async () => {
              const saved = { ...row, created_at: '2026-05-01T10:00:00.000001Z', updated_at: '2026-05-01T10:00:00.000001Z' };
              remoteStore[table].push(saved);
              return { data: saved, error: null };
            },
          }),
        }),
        then: (resolve: (v: unknown) => void) => {
          const rows = (remoteStore[table] || [])
            .filter((r) =>
              (builder._filters as Array<[string, string, unknown]>).every(([op, col, val]) => {
                if (op === 'eq') return r[col] === val;
                if (op === 'gt') return String(r[col]) > String(val);
                return true;
              })
            )
            .sort((a, b) => String(a.id).localeCompare(String(b.id)));
          resolve({ data: rows, error: null });
        },
      };
      return builder;
    });

    await SyncService.syncAll(ALICE);
    expect(states[states.length - 1]).toEqual({ phase: 'synced', pending: 0 });
    expect(remoteStore.trips).toHaveLength(1);

    // Bob cannot see Alice's pending or synced records, nor delete them
    expect(await SyncService.pendingRows(BOB)).toHaveLength(0);
    await expect(AppServices.deleteTrip(BOB, remoteStore.trips[0].id)).rejects.toThrow(/not found/i);
    unsub();
  });

  it('publishes attention instead of stalling in syncing if session switches or expires mid-sync', async () => {
    let checks = 0;
    getSessionMock.mockImplementation(async () => {
      checks++;
      // Active for initial check, then expires mid-loop
      if (checks <= 1) return { data: { session: { user: { id: ALICE } } }, error: null };
      return { data: { session: null }, error: null };
    });

    const states: SyncState[] = [];
    const unsub = SyncService.subscribe(ALICE, (s) => states.push(s));
    await SyncService.syncAll(ALICE);
    expect(states[states.length - 1].phase).toBe('attention');
    unsub();
  });

  it('flags stale-write conflict on concurrent device update and resolves cleanly via acceptCloud', async () => {
    const tripId = '00000000-0000-4000-8000-000000000555';
    const localPending = {
      id: tripId,
      user_id: ALICE,
      city: 'Porto',
      country: 'Portugal',
      country_code: 'PT',
      arrival_date: '2026-06-01',
      departure_date: '2026-06-10',
      accommodation_status: 'Booked',
      housing_cost_usd: 900,
      visa_type: 'Schengen',
      timezone: 'Europe/Lisbon',
      cover_url: null,
      notes: 'local edit',
      created_at: '2026-05-01T00:00:00Z',
      updated_at: '2026-05-03T00:00:00Z',
      base_updated_at: '2026-05-01T00:00:00Z',
      deleted_at: null,
      sync_status: 'pending_update',
    };
    await memDb.trips.put(localPending);

    const cloudNewer = {
      ...localPending,
      city: 'Faro',
      notes: 'other device edit',
      updated_at: '2026-05-02T00:00:00.000005Z',
      sync_status: 'synced',
    };

    getSessionMock.mockResolvedValue({ data: { session: { user: { id: ALICE } } }, error: null });
    fromMock.mockImplementation((table: string) => {
      const builder: any = {
        _filters: [] as Array<[string, string, unknown]>,
        select: () => builder,
        eq: (col: string, val: unknown) => {
          builder._filters.push(['eq', col, val]);
          return builder;
        },
        gt: (col: string, val: unknown) => {
          builder._filters.push(['gt', col, val]);
          return builder;
        },
        order: () => builder,
        limit: () => builder,
        maybeSingle: async () => ({ data: table === 'trips' ? cloudNewer : null, error: null }),
        then: (resolve: (v: unknown) => void) => {
          const rows =
            table === 'trips' && !(builder._filters as Array<[string, string, unknown]>).some(([op]) => op === 'gt')
              ? [cloudNewer]
              : [];
          resolve({ data: rows, error: null });
        },
      };
      return builder;
    });

    const states: SyncState[] = [];
    const unsub = SyncService.subscribe(ALICE, (s) => states.push(s));
    await SyncService.syncAll(ALICE);
    expect(states[states.length - 1]).toEqual({ phase: 'attention', pending: 1 });
    // Local conflict row preserved, not clobbered by pull
    expect((await memDb.trips.get(tripId))?.city).toBe('Porto');

    // Explicit conflict resolution accepts verified cloud snapshot
    await SyncService.acceptCloud(ALICE, 'trips', localPending as any, cloudNewer as any);
    const resolved = await memDb.trips.get(tripId);
    expect(resolved?.city).toBe('Faro');
    expect(resolved?.sync_status).toBe('synced');
    unsub();
  });

  it('serializes concurrent goal contributions transactionally without losing updates', async () => {
    const goalId = '00000000-0000-4000-8000-000000000777';
    await memDb.goals.put({
      id: goalId,
      user_id: ALICE,
      title: 'Emergency Fund',
      target_usd: 1000,
      current_usd: 100,
      deadline: '2027-01-01',
      category: 'emergency',
      sync_status: 'synced',
      created_at: '2026-01-01T00:00:00Z',
      updated_at: '2026-01-01T00:00:00Z',
      deleted_at: null,
    });

    await Promise.all([
      AppServices.updateGoal(ALICE, goalId, 125.5),
      AppServices.updateGoal(ALICE, goalId, 74.5),
      AppServices.updateGoal(ALICE, goalId, 50),
    ]);

    const updated = await memDb.goals.get(goalId);
    expect(updated?.current_usd).toBe(350);
    expect(updated?.base_updated_at).toBe('2026-01-01T00:00:00Z');
    expect(updated?.sync_status).toBe('pending_update');
  });

  it('collects complete cloud export across small server pagination caps for all 13 tables', async () => {
    getUserMock.mockResolvedValue({
      data: {
        user: {
          id: ALICE,
          email: 'alice@example.test',
          email_confirmed_at: '2026-01-01T00:00:00Z',
          user_metadata: { nomados_preferences: { name: 'Alice' } },
        },
      },
      error: null,
    });
    rpcMock.mockResolvedValue({ data: true, error: null });

    // Simulate server cap of 1 row per page on trips (2 total rows)
    const tripPages = [
      [{ id: '00000000-0000-4000-8000-000000000010', user_id: ALICE, city: 'Lisbon' }],
      [{ id: '00000000-0000-4000-8000-000000000020', user_id: ALICE, city: 'Madrid' }],
      [],
    ];
    let tripIdx = 0;

    fromMock.mockImplementation((table: string) => {
      const builder: any = {
        select: () => builder,
        eq: () => builder,
        order: () => builder,
        limit: () => builder,
        gt: () => builder,
        abortSignal: async () => ({
          data: table === 'trips' ? tripPages[tripIdx++] : [],
          error: null,
        }),
      };
      return builder;
    });

    const controller = new AbortController();
    const json = await collectCloudExport(ALICE, controller.signal, () => {});
    const parsed = JSON.parse(json);
    expect(parsed.version).toBe(2);
    expect(Object.keys(parsed.records)).toHaveLength(13);
    expect(parsed.records.trips).toHaveLength(2);
    expect(parsed.account.id).toBe(ALICE);
  });
});
