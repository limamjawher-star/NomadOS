import type {NomadState} from '../../types';
import type {WorkspaceTab} from '../../components/navigation/Navigation';
import {calendarDay,daysUntil,localToday,validInterval} from '../../utils/compliance';
import {countRollingDays,firstProjectedConflict} from '../../utils/presenceDays';
import {SCHENGEN_COUNTRIES} from '../../utils/schengenCalculator';
import {dueInMonth,type Recurring} from '../finance/financePlanning';
import type {Plan} from '../life/relocationModel';
import type {VaultDocument} from '../documents/vaultModel';
export const kinds=['Passport expiry','Visa expiry','Residence permit expiry','Authorized stay end','Renewal appointment','Registration deadline'] as const;
export type Deadline={id:string;kind:typeof kinds[number];country:string;date:string};
export type ReminderSettings={lead_days:number;travel:boolean;documents:boolean;relocation:boolean;finance:boolean;deadlines:Deadline[]};
export const defaults=():ReminderSettings=>({lead_days:30,travel:true,documents:true,relocation:true,finance:true,deadlines:[]});
export function validDeadline(x:unknown):x is Deadline{
 if(!x||typeof x!=='object')return false;const d=x as Deadline;
 return typeof d.id==='string'&&d.id.length>0&&d.id.length<=80&&kinds.includes(d.kind)&&typeof d.country==='string'&&d.country.length<=100&&typeof d.date==='string'&&calendarDay(d.date)!==null&&d.date>='1900-01-01'&&d.date<='2200-12-31';
}
export function validSettings(s:ReminderSettings){return [7,14,30,60,90].includes(s.lead_days)&&(['travel','documents','relocation','finance'] as const).every(k=>typeof s[k]==='boolean')&&Array.isArray(s.deadlines)&&s.deadlines.length<=100&&s.deadlines.every(validDeadline)&&new Set(s.deadlines.map(d=>d.id)).size===s.deadlines.length;}
export function legacyDeadlines(raw:unknown):Deadline[]{if(!Array.isArray(raw))return [];return raw.filter(validDeadline).filter((d,i,a)=>a.findIndex(x=>x.id===d.id)===i).slice(0,100).map(d=>({id:d.id,kind:d.kind,country:d.country,date:d.date}));}
export type Reminder={id:string;title:string;detail:string;date:string;priority:'overdue'|'review'|'upcoming';tab:WorkspaceTab;category:'travel'|'documents'|'relocation'|'finance'};
export function buildReminders(state:NomadState,s:ReminderSettings,recurring:Recurring[],plan?:Plan,docs:VaultDocument[]=[],today=localToday()):Reminder[]{
 const out:Reminder[]=[];
 const due=(id:string,title:string,detail:string,date:string,category:Reminder['category'],tab:WorkspaceTab,lead=s.lead_days,allowPast=true)=>{
  const n=daysUntil(date,today);if(n===null||n>lead||(!allowPast&&n<0))return;
  out.push({id,title,detail:detail+(n<0?' · past recorded date':n===0?' · due today':' · '+n+' days away'),date,category,tab,priority:n<0?'overdue':'upcoming'});
 };
 if(s.travel){
  for(const d of s.deadlines)due('deadline:'+d.id,d.kind,d.country||'Recorded official date',d.date,'travel','alerts');
  const codes=new Set(SCHENGEN_COUNTRIES.map(c=>c.code)),stays=state.schengenStays.filter(r=>codes.has(r.countryCode)&&validInterval(r.entryDate,r.exitDate));
  const used=countRollingDays(stays,today),plans=state.trips.filter(t=>codes.has(t.countryCode)&&validInterval(t.arrivalDate,t.departureDate)&&t.departureDate>=today).map(t=>({entryDate:t.arrivalDate,exitDate:t.departureDate}));
  const conflict=firstProjectedConflict(stays,plans,today);
  if(stays.length!==state.schengenStays.length)out.push({id:'stay-history',title:'Review stay history',detail:'Some records have invalid dates or country codes.',date:today,priority:'review',tab:'travel',category:'travel'});
  if(used>=80||conflict)out.push({id:'schengen',title:'Review short-stay allowance',detail:used+' recorded days in the rolling window.'+(conflict?' Projected conflict: '+conflict+'.':'')+' Check whether the standard rule applies; this is not entry clearance.',date:conflict||today,priority:'review',tab:'travel',category:'travel'});
  for(const t of state.trips)if(validInterval(t.arrivalDate,t.departureDate))due('trip:'+t.id,'Upcoming trip',t.city+', '+t.country,t.arrivalDate,'travel','travel',s.lead_days,false);
 }
 if(s.documents)for(const d of docs)if(d.status==='ready'&&d.expiry_date)due('vault:'+d.id,'Document expiry',d.label,d.expiry_date,'documents','vault');
 if(s.relocation&&plan)for(const t of plan.tasks)if(!t.done&&t.due)due('relocation:'+t.id,'Relocation task',t.title,t.due,'relocation','life');
 if(s.finance){
  const [y,m]=today.split('-').map(Number),nextDate=new Date(Date.UTC(y,m,1)).toISOString().slice(0,7);
  for(const r of recurring){const date=dueInMonth(today.slice(0,7),r.day),next=date<today?dueInMonth(nextDate,r.day):date;due('recurring:'+r.id,'Planned recurring cost',r.title+' · USD '+r.amount.toFixed(2)+' · forecast, not a payment status',next,'finance','finance',Math.min(s.lead_days,30),false);}
 }
 const priority={overdue:0,review:1,upcoming:2};return out.sort((a,b)=>priority[a.priority]-priority[b.priority]||a.date.localeCompare(b.date)||a.id.localeCompare(b.id));
}
