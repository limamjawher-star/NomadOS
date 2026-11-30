import { describe, it, expect, vi, beforeEach } from 'vitest';
import type { User } from '@supabase/supabase-js';

const { fromMock } = vi.hoisted(() => ({ fromMock: vi.fn() }));

vi.mock('../../lib/supabase', () => ({
  supabase: {
    from: fromMock,
  },
}));

import {
  splitDisplayName,
  safeCurrency,
  safeTimezone,
  isEligibleProfileUser,
  ensureProfileRecord,
  syncProfileRecord,
} from './profileSync';

const USER_ID = '00000000-0000-4000-8000-000000000001';

function makeUser(overrides: Partial<User> = {}): User {
  return {
    id: USER_ID,
    aud: 'authenticated',
    created_at: '2026-01-01T00:00:00Z',
    app_metadata: {},
    user_metadata: { nomados_preferences: { name: 'Nadia Ben Ali' } },
    email: 'nadia@example.test',
    email_confirmed_at: '2026-01-01T00:01:00Z',
    ...overrides,
  } as User;
}

describe('profileSync', () => {
  beforeEach(() => {
    fromMock.mockReset();
  });

  it('splits display names cleanly and bounds lengths', () => {
    expect(splitDisplayName('Nadia Ben Ali')).toEqual({ first_name: 'Nadia', last_name: 'Ben Ali' });
    expect(splitDisplayName('  SingleName  ')).toEqual({ first_name: 'SingleName', last_name: null });
    expect(splitDisplayName('   ')).toEqual({ first_name: null, last_name: null });
  });

  it('validates currencies and timezones safely', () => {
    expect(safeCurrency('eur')).toBe('EUR');
    expect(safeCurrency('invalid')).toBe('USD');
    expect(safeTimezone('Europe/Paris')).toBe('Europe/Paris');
    expect(safeTimezone('Not/A_Zone')).not.toBe('Not/A_Zone');
  });

  it('rejects unconfirmed or anonymous accounts', () => {
    expect(isEligibleProfileUser(makeUser())).toBe(true);
    expect(isEligibleProfileUser(makeUser({ email_confirmed_at: undefined }))).toBe(false);
    expect(isEligibleProfileUser(makeUser({ is_anonymous: true } as Partial<User>))).toBe(false);
    expect(isEligibleProfileUser(makeUser({ id: 'user-new' }))).toBe(false);
  });

  it('creates a missing profile row idempotently with ignoreDuplicates', async () => {
    const maybeSingle = vi.fn().mockResolvedValue({ data: null, error: null });
    const eq = vi.fn().mockReturnValue({ maybeSingle });
    const select = vi.fn().mockReturnValue({ eq });
    const upsert = vi.fn().mockResolvedValue({ error: null });

    fromMock
      .mockReturnValueOnce({ select })
      .mockReturnValueOnce({ upsert });

    const outcome = await ensureProfileRecord(makeUser());
    expect(outcome).toBe('created');
    expect(upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        id: USER_ID,
        first_name: 'Nadia',
        last_name: 'Ben Ali',
        home_currency: 'USD',
      }),
      { onConflict: 'id', ignoreDuplicates: true }
    );
  });

  it('preserves existing profile fields without overwriting them on login', async () => {
    const maybeSingle = vi.fn().mockResolvedValue({
      data: { id: USER_ID, first_name: 'Existing', last_name: 'Name', home_currency: 'EUR', timezone: 'Europe/Lisbon' },
      error: null,
    });
    const eq = vi.fn().mockReturnValue({ maybeSingle });
    const select = vi.fn().mockReturnValue({ eq });

    fromMock.mockReturnValueOnce({ select });

    const outcome = await ensureProfileRecord(makeUser());
    expect(outcome).toBe('existing');
    expect(fromMock).toHaveBeenCalledTimes(1);
  });

  it('backfills missing display name on existing blank profile without clobbering currency', async () => {
    const maybeSingle = vi.fn().mockResolvedValue({
      data: { id: USER_ID, first_name: null, last_name: null, home_currency: 'EUR', timezone: 'Europe/Lisbon' },
      error: null,
    });
    const eqSelect = vi.fn().mockReturnValue({ maybeSingle });
    const select = vi.fn().mockReturnValue({ eq: eqSelect });

    const eqUpdate = vi.fn().mockResolvedValue({ error: null });
    const update = vi.fn().mockReturnValue({ eq: eqUpdate });

    fromMock
      .mockReturnValueOnce({ select })
      .mockReturnValueOnce({ update });

    const outcome = await ensureProfileRecord(makeUser());
    expect(outcome).toBe('updated');
    expect(update).toHaveBeenCalledWith({ first_name: 'Nadia', last_name: 'Ben Ali' });
    expect(eqUpdate).toHaveBeenCalledWith('id', USER_ID);
  });

  it('syncs updated preferences into public.profiles while preserving home_currency and timezone', async () => {
    const maybeSingle = vi.fn().mockResolvedValue({
      data: { id: USER_ID, first_name: 'Old', last_name: null, home_currency: 'GBP', timezone: 'Europe/London' },
      error: null,
    });
    const eq = vi.fn().mockReturnValue({ maybeSingle });
    const select = vi.fn().mockReturnValue({ eq });
    const upsert = vi.fn().mockResolvedValue({ error: null });

    fromMock
      .mockReturnValueOnce({ select })
      .mockReturnValueOnce({ upsert });

    await syncProfileRecord(makeUser(), { name: 'Updated Nomad' });
    expect(upsert).toHaveBeenCalledWith(
      {
        id: USER_ID,
        first_name: 'Updated',
        last_name: 'Nomad',
        home_currency: 'GBP',
        timezone: 'Europe/London',
      },
      { onConflict: 'id' }
    );
  });
});
