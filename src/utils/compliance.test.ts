import {describe,it,expect} from 'vitest';
import {calendarDay,validInterval,simulateStay,deadlineStatus,passportCheck,countryCodeFor} from './compliance';
describe('travel compliance',()=>{
 it('rejects impossible and reversed calendar dates',()=>{expect(calendarDay('2026-02-30')).toBeNull();expect(validInterval('2026-03-02','2026-03-01')).toBe(false);});
 it('handles leap day',()=>expect(validInterval('2028-02-29','2028-02-29')).toBe(true));
 it('reports day 91',()=>expect(simulateStay([],[],'2026-01-01','2026-04-01')?.conflict).toBe('2026-04-01'));
 it('does not double count planned and logged days',()=>expect(simulateStay([{entryDate:'2026-01-01',exitDate:'2026-01-10'}],[],'2026-01-05','2026-01-15')?.exitUsed).toBe(15));
 it('counts overlapping dates across trips',()=>expect(simulateStay([],[{entryDate:'2026-01-01',exitDate:'2026-03-31'}],'2026-04-01','2026-04-02')?.conflict).toBe('2026-04-01'));
 it('rejects incomplete history',()=>expect(simulateStay([{entryDate:'bad',exitDate:'2026-01-10'}],[],'2026-01-05','2026-01-15')).toBeNull());
 it('distinguishes expiry from a deadline today',()=>{expect(deadlineStatus('2026-11-29','2026-11-29')).toBe('due');expect(deadlineStatus('2026-11-28','2026-11-29')).toBe('expired');});
 it('checks three calendar months including month end',()=>expect(passportCheck('2020-01-01','2027-02-28','2026-11-01','2026-11-30')).toEqual({minimumExpiry:'2027-02-28',expiryEnough:true,issuedWithinTenYears:true}));
 it('flags passport issued exactly ten years earlier',()=>expect(passportCheck('2016-11-29','2027-05-01','2026-11-29','2026-12-01')?.issuedWithinTenYears).toBe(false));
 it('does not infer countries from prefixes',()=>{expect(countryCodeFor('Spain')).toBe('ES');expect(countryCodeFor('Bulgaria')).toBe('BG');expect(countryCodeFor('Tunisia')).toBe('TN');expect(countryCodeFor('unknown')).toBe('');});
});
