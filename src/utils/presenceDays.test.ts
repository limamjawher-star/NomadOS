import { describe, expect, it } from 'vitest';
import { countRollingDays, firstProjectedConflict } from './presenceDays';
describe('calendar-day presence', () => {
  it('counts same-day arrivals and departures', () => expect(countRollingDays([{entryDate:'2026-01-01',exitDate:'2026-01-01'}], '2026-01-01')).toBe(1));
  it('counts overlaps once and excludes future days', () => expect(countRollingDays([{entryDate:'2026-01-01',exitDate:'2026-01-10'},{entryDate:'2026-01-05',exitDate:'2026-02-01'}], '2026-01-15')).toBe(15));
  it('detects the first 91st day', () => expect(firstProjectedConflict([], [{entryDate:'2026-01-01',exitDate:'2026-04-01'}], '2026-01-01')).toBe('2026-04-01'));
  it('allows days to roll out before a later trip', () => expect(firstProjectedConflict([{entryDate:'2026-01-01',exitDate:'2026-03-31'}], [{entryDate:'2026-10-01',exitDate:'2026-11-30'}], '2026-04-01')).toBeNull());
  it('ignores invalid calendar dates', () => expect(countRollingDays([{entryDate:'2026-02-30',exitDate:'2026-03-01'}], '2026-03-02')).toBe(0));
});
