import {countRollingDays,firstProjectedConflict,type StayDates} from './presenceDays';
export const RULE_SOURCES={calculator:'https://home-affairs.ec.europa.eu/policies/schengen/border-crossing/short-stay-calculator_en',passport:'https://europa.eu/youreurope/citizens/travel/entry-exit/non-eu-nationals/',law:'https://eur-lex.europa.eu/eli/reg/2016/399',visa:'https://home-affairs.ec.europa.eu/policies/schengen/schengen-visas/applying-schengen-visa_en',residency:'https://home-affairs.ec.europa.eu/policies/migration-and-asylum/eu-immigration-portal_en'};
const DAY=86400000;
export function calendarDay(v:string):number|null {
 if(!/^\d{4}-\d{2}-\d{2}$/.test(v))return null;
 const n=Date.parse(v+'T00:00:00Z');return Number.isFinite(n)&&new Date(n).toISOString().slice(0,10)===v?n/DAY:null;
}
export function validInterval(a:string,b:string){const x=calendarDay(a),y=calendarDay(b);return x!==null&&y!==null&&y>=x;}
export const isoDay=(n:number)=>new Date(n*DAY).toISOString().slice(0,10);
export function localToday(){const d=new Date();return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');}
export function simulateStay(history:StayDates[],planned:StayDates[],entry:string,exit:string){
 if(!validInterval(entry,exit)||[...history,...planned].some(s=>!validInterval(s.entryDate,s.exitDate)))return null;
 const trip={entryDate:entry,exitDate:exit};
 const all=[...history,...planned,trip];const conflict=firstProjectedConflict([...history,...planned],[trip],entry);
 return {tripDays:calendarDay(exit)!-calendarDay(entry)!+1,entryUsed:countRollingDays(all,entry),exitUsed:countRollingDays(all,exit),conflict};
}
export function daysUntil(date:string,today:string):number|null{const a=calendarDay(date),b=calendarDay(today);return a===null||b===null?null:a-b;}
export function deadlineStatus(date:string,today:string){const n=daysUntil(date,today);return n===null?'unknown':n<0?'expired':n<=30?'due':'recorded';}
function addMonths(date:string,months:number):string|null{
 if(calendarDay(date)===null)return null;const [y,m,d]=date.split('-').map(Number);const target=new Date(Date.UTC(y,m-1+months,1));const last=new Date(Date.UTC(target.getUTCFullYear(),target.getUTCMonth()+1,0)).getUTCDate();target.setUTCDate(Math.min(d,last));return target.toISOString().slice(0,10);
}
export function passportCheck(issue:string,expiry:string,entry:string,exit:string){
 if(!validInterval(entry,exit)||!validInterval(issue,expiry)||issue>entry)return null;
 const minimumExpiry=addMonths(exit,3)!,tenYears=addMonths(entry,-120)!;
 return {minimumExpiry,expiryEnough:expiry>=minimumExpiry,issuedWithinTenYears:issue>tenYears};
}
// ISO 3166-1 alpha-2 list; use the browser's English region labels, not name prefixes.
const codes='AD AE AF AG AI AL AM AO AQ AR AS AT AU AW AX AZ BA BB BD BE BF BG BH BI BJ BL BM BN BO BQ BR BS BT BV BW BY BZ CA CC CD CF CG CH CI CK CL CM CN CO CR CU CV CW CX CY CZ DE DJ DK DM DO DZ EC EE EG EH ER ES ET FI FJ FK FM FO FR GA GB GD GE GF GG GH GI GL GM GN GP GQ GR GS GT GU GW GY HK HM HN HR HT HU ID IE IL IM IN IO IQ IR IS IT JE JM JO JP KE KG KH KI KM KN KP KR KW KY KZ LA LB LC LI LK LR LS LT LU LV LY MA MC MD ME MF MG MH MK ML MM MN MO MP MQ MR MS MT MU MV MW MX MY MZ NA NC NE NF NG NI NL NO NP NR NU NZ OM PA PE PF PG PH PK PL PM PN PR PS PT PW PY QA RE RO RS RU RW SA SB SC SD SE SG SH SI SJ SK SL SM SN SO SR SS ST SV SX SY SZ TC TD TF TG TH TJ TK TL TM TN TO TR TT TV TW TZ UA UG UM US UY UZ VA VC VE VG VI VN VU WF WS YE YT ZA ZM ZW'.split(' ');
const names=new Intl.DisplayNames(['en'],{type:'region'});
export const COUNTRY_OPTIONS=codes.map(code=>({code,name:names.of(code)||code})).sort((a,b)=>a.name.localeCompare(b.name));
export function countryCodeFor(name:string){return COUNTRY_OPTIONS.find(c=>c.name.toLowerCase()===name.trim().toLowerCase())?.code||'';}
