import { describe, it, expect } from 'vitest';
import {
  buildCountrySummary,
  filterCountries,
  isSchengenCode,
  validateQuickTrip,
} from './exploreModel';
import { INITIAL_NOMAD_DATA } from '../../data/defaultData';
import type { NomadState } from '../../types';

const sampleState: NomadState = {
  ...INITIAL_NOMAD_DATA,
  user: {
    ...INITIAL_NOMAD_DATA.user,
    id: 'u1',
    name: 'Alex',
    nationality: 'United States',
    nationalityCode: 'US',
    profession: 'Engineer',
    countriesVisited: ['PT'],
  },
  currentCity: 'Lisbon',
  hasCompletedOnboarding: true,
  monthlyBudgetUSD: 2500,
  savingsTotalUSD: 15000,
  taxBufferPercentage: 25,
  trips: [
    {
      id: 't1',
      city: 'Lisbon',
      country: 'Portugal',
      countryCode: 'PT',
      arrivalDate: '2026-12-10',
      departureDate: '2026-12-20',
      accommodationStatus: 'Booked',
      housingCostUSD: 0,
      visaType: '',
      timezone: 'UTC',
    },
  ],
  schengenStays: [
    {
      id: 's1',
      country: 'Portugal',
      countryCode: 'PT',
      entryDate: '2026-11-01',
      exitDate: '2026-11-10',
    },
  ],
  expenses: [],
  incomes: [],
  financialGoals: [],
  taxPresences: [
    {
      id: 'tp1',
      country: 'Portugal',
      countryCode: 'PT',
      daysSpent: 10,
      year: 2026,
      maxSafeDays: 150,
      maxDaysAllowed: 183,
      taxResidencyRisk: 'low',
    },
  ],
  events: [],
};

describe('exploreModel real-data research helpers', () => {
  it('identifies Schengen vs non-Schengen countries accurately', () => {
    expect(isSchengenCode('PT')).toBe(true);
    expect(isSchengenCode('DE')).toBe(true);
    expect(isSchengenCode('TN')).toBe(false);
    expect(isSchengenCode('JP')).toBe(false);
  });

  it('filters countries by query, Schengen status, and user records', () => {
    expect(filterCountries('port', 'schengen', sampleState).map((c) => c.code)).toEqual(['PT']);
    expect(filterCountries('tunis', 'non-schengen', sampleState).map((c) => c.code)).toEqual(['TN']);
    expect(filterCountries('', 'mine', sampleState).map((c) => c.code)).toEqual(['PT']);
  });

  it('builds accurate real user summary and official links for selected country', () => {
    const pt = buildCountrySummary('PT', '2026-12-01', sampleState);
    expect(pt).not.toBeNull();
    expect(pt!.isSchengen).toBe(true);
    expect(pt!.schengenUsedDays).toBe(10);
    expect(pt!.schengenRemainingDays).toBe(80);
    expect(pt!.plannedTripsCount).toBe(1);
    expect(pt!.recordedStaysCount).toBe(1);
    expect(pt!.taxDaysRecorded).toBe(10);
    expect(pt!.officialLinks.length).toBeGreaterThanOrEqual(3);

    const tn = buildCountrySummary('TN', '2026-12-01', sampleState);
    expect(tn!.isSchengen).toBe(false);
    expect(tn!.plannedTripsCount).toBe(0);
    expect(tn!.taxDaysRecorded).toBeNull();
  });

  it('validates quick trip inputs strictly', () => {
    expect(validateQuickTrip('Lisbon', 'PT', '2026-12-10', '2026-12-20')).toBeNull();
    expect(validateQuickTrip('A', 'PT', '2026-12-10', '2026-12-20')).toMatch(/city/i);
    expect(validateQuickTrip('Lisbon', 'ZZ', '2026-12-10', '2026-12-20')).toMatch(/country/i);
    expect(validateQuickTrip('Lisbon', 'PT', '2026-12-20', '2026-12-10')).toMatch(/departure/i);
  });
});
