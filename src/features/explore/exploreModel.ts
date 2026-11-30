import type { NomadState } from '../../types';
import { COUNTRY_OPTIONS, RULE_SOURCES, validInterval } from '../../utils/compliance';
import { countRollingDays } from '../../utils/presenceDays';
import { SCHENGEN_COUNTRIES } from '../../utils/schengenCalculator';
import { sources } from '../life/relocationModel';

const SCHENGEN_CODE_SET = new Set(SCHENGEN_COUNTRIES.map((c) => c.code));

export const COUNTRY_GUIDES: Record<string, string[]> = {
  DE: ['deArrival', 'deHousing', 'deBank'],
  FR: ['frVisa', 'frHealth'],
  PT: ['ptIDs', 'ptHealth', 'ptRenew'],
};

export interface CountryResearchSummary {
  code: string;
  name: string;
  isSchengen: boolean;
  schengenUsedDays: number;
  schengenRemainingDays: number;
  plannedTripsCount: number;
  recordedStaysCount: number;
  taxDaysRecorded: number | null;
  officialLinks: Array<{ label: string; url: string }>;
}

export function isSchengenCode(code: string): boolean {
  return SCHENGEN_CODE_SET.has(code);
}

export function filterCountries(
  query: string,
  filter: 'all' | 'schengen' | 'non-schengen' | 'mine',
  state?: NomadState
) {
  const q = query.trim().toLowerCase();
  const mine = new Set<string>();
  if (state) {
    state.trips.forEach((t) => mine.add(t.countryCode));
    state.schengenStays.forEach((s) => mine.add(s.countryCode));
    state.taxPresences.forEach((tp) => mine.add(tp.countryCode));
    state.user.countriesVisited.forEach((c) => mine.add(c));
  }

  return COUNTRY_OPTIONS.filter((c) => {
    if (filter === 'schengen' && !SCHENGEN_CODE_SET.has(c.code)) return false;
    if (filter === 'non-schengen' && SCHENGEN_CODE_SET.has(c.code)) return false;
    if (filter === 'mine' && !mine.has(c.code)) return false;
    if (!q) return true;
    return c.name.toLowerCase().includes(q) || c.code.toLowerCase() === q;
  });
}

export function buildCountrySummary(
  code: string,
  today: string,
  state?: NomadState
): CountryResearchSummary | null {
  const match = COUNTRY_OPTIONS.find((c) => c.code === code);
  if (!match) return null;

  const isSchengen = SCHENGEN_CODE_SET.has(code);
  const allSchengenStays = (state?.schengenStays || []).filter((s) => SCHENGEN_CODE_SET.has(s.countryCode));
  const schengenUsedDays = countRollingDays(allSchengenStays, today);
  const schengenRemainingDays = Math.max(0, 90 - schengenUsedDays);

  const plannedTripsCount = (state?.trips || []).filter((t) => t.countryCode === code).length;
  const recordedStaysCount = (state?.schengenStays || []).filter((s) => s.countryCode === code).length;
  const taxMatch = (state?.taxPresences || []).find((t) => t.countryCode === code);

  const guideKeys = COUNTRY_GUIDES[code] || [];
  const officialLinks = guideKeys
    .map((k) => sources[k])
    .filter(Boolean)
    .map((s) => ({ label: s.label, url: s.url }));

  if (isSchengen) {
    officialLinks.push(
      { label: 'EU Schengen short-stay calculator', url: RULE_SOURCES.calculator },
      { label: 'Applying for a Schengen visa', url: RULE_SOURCES.visa }
    );
  }

  return {
    code: match.code,
    name: match.name,
    isSchengen,
    schengenUsedDays,
    schengenRemainingDays,
    plannedTripsCount,
    recordedStaysCount,
    taxDaysRecorded: taxMatch ? taxMatch.daysSpent : null,
    officialLinks,
  };
}

export function validateQuickTrip(
  city: string,
  countryCode: string,
  arrivalDate: string,
  departureDate: string
): string | null {
  if (!COUNTRY_OPTIONS.some((c) => c.code === countryCode)) {
    return 'Select a valid destination country.';
  }
  const trimmed = city.trim();
  if (trimmed.length < 2 || trimmed.length > 80) {
    return 'Enter a destination city (2–80 characters).';
  }
  if (!validInterval(arrivalDate, departureDate)) {
    return 'Departure date must be on or after the arrival date.';
  }
  return null;
}
