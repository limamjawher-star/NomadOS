import { IntelligenceAlert } from '../types';
import { IntelligenceProfile } from '../engine/profileBuilder';
import { SCHENGEN_COUNTRIES } from '../../../utils/schengenCalculator';
import { countRollingDays, firstProjectedConflict } from '../../../utils/presenceDays';
import { format } from 'date-fns';
export function calculateSchengenUsage(profile: IntelligenceProfile, referenceDate = format(new Date(), 'yyyy-MM-dd')): { usedDays: number; remainingDays: number; alerts: IntelligenceAlert[] } {
  const usedDays = countRollingDays(profile.schengenStays, referenceDate);
  const remainingDays = Math.max(0, 90 - usedDays);
  const alerts: IntelligenceAlert[] = [];
  if (usedDays > 90) alerts.push({ id: 'schengen-exceeded', type: 'schengen', priority: 'critical', title: 'Recorded days exceed 90', message: 'Your recorded short-stay days exceed the standard limit. Verify your individual status with the relevant authority.' });
  else if (remainingDays <= 14) alerts.push({ id: 'schengen-warning', type: 'schengen', priority: 'high', title: 'Short-stay limit approaching', message: `${remainingDays} days remaining in the current rolling window. Verify eligibility before travel.` });
  const planned = profile.trips.filter(t => SCHENGEN_COUNTRIES.some(c => c.code === t.countryCode) && t.departureDate.slice(0,10) >= referenceDate).map(t => ({ entryDate: t.arrivalDate, exitDate: t.departureDate }));
  const conflict = firstProjectedConflict(profile.schengenStays, planned, referenceDate);
  if (conflict) alerts.push({ id: 'schengen-conflict', type: 'schengen', priority: 'high', title: 'Potential short-stay conflict', message: `Recorded and planned stays exceed 90 days on ${conflict}. Check official rules and permit-specific exceptions.` });
  return { usedDays, remainingDays, alerts };
}
