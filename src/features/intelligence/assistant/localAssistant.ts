import type {NomadState} from '../../../types';
import type {WorkspaceTab} from '../../../components/navigation/Navigation';
import {localToday,validInterval,RULE_SOURCES} from '../../../utils/compliance';
import {countRollingDays,firstProjectedConflict} from '../../../utils/presenceDays';
import {SCHENGEN_COUNTRIES} from '../../../utils/schengenCalculator';
import {workspaceMetrics,usd} from '../../../utils/workspaceMetrics';
import {planStats,sources, type Plan} from '../../life/relocationModel';
import type {Metrics,Topic} from '../../../../supabase/functions/nomados-assistant/contract';
export type Advice={title:string;detail:string;tab:WorkspaceTab;priority:'review'|'plan'};
export function workspaceAdvice(state:NomadState,today=localToday()):Advice[]{
 const m=workspaceMetrics(state,today),codes=new Set(SCHENGEN_COUNTRIES.map(c=>c.code));
 const stays=state.schengenStays.filter(s=>codes.has(s.countryCode)&&validInterval(s.entryDate,s.exitDate));
 const used=countRollingDays(stays,today),plans=[...m.upcoming,...m.active].filter(t=>codes.has(t.countryCode)).map(t=>({entryDate:t.arrivalDate,exitDate:t.departureDate}));
 const conflict=firstProjectedConflict(stays,plans,today);const out:Advice[]=[];
 if(stays.length!==state.schengenStays.length)out.push({title:'Review stay history',detail:'Some recorded stays have invalid dates or country codes.',tab:'travel',priority:'review'});
 if(used>=80||conflict)out.push({title:'Review short-stay dates',detail:conflict?'A recorded future trip projects a breach on '+conflict+' if the standard rule applies.':used+' recorded days in the current rolling window. Check whether the standard rule applies.',tab:'travel',priority:'review'});
 if(m.budget>0&&m.monthSpend>m.budget)out.push({title:'Review monthly spending',detail:usd(m.monthSpend-m.budget)+' above your chosen budget, based on recorded transactions.',tab:'finance',priority:'review'});
 if(m.budget>0&&state.savingsTotalUSD>0&&state.savingsTotalUSD/m.budget<3)out.push({title:'Review emergency savings',detail:'Recorded savings cover less than three months at your planned spending. This is a planning threshold, not financial advice.',tab:'finance',priority:'review'});
 if(!m.budget)out.push({title:'Set a monthly budget',detail:'Add your own estimate before assessing affordability.',tab:'finance',priority:'plan'});
 if(!stays.length)out.push({title:'Complete your travel history',detail:'An empty stay ledger does not establish entry eligibility.',tab:'travel',priority:'plan'});
 if(m.upcoming[0])out.push({title:'Prepare for your next trip',detail:m.upcoming[0].arrivalDate+' · review permits, insurance and accommodation.',tab:'travel',priority:'plan'});
 if(!out.length)out.push({title:'Review relocation tasks',detail:'Confirm your upcoming administrative dates and keep records current.',tab:'life',priority:'plan'});
 return out;
}
export function localPlan(topic:Topic,state:NomadState,relocation?:Plan,today=localToday()){
 const m=workspaceMetrics(state,today), advice=workspaceAdvice(state,today);
 const codes=new Set(SCHENGEN_COUNTRIES.map(c=>c.code));const stays=state.schengenStays.filter(s=>codes.has(s.countryCode)&&validInterval(s.entryDate,s.exitDate));
 const sourcesForPlan=relocation?.tasks.filter(t=>!t.done&&t.source&&sources[t.source]).map(t=>sources[t.source!])||[];
 if(topic==='relocation'||topic==='administration'){
  const p=relocation?planStats(relocation,today):null;
  const tasks=relocation?.tasks.filter(t=>!t.done).sort((a,b)=>(a.due||'9999').localeCompare(b.due||'9999')).slice(0,5);
  return {summary:p?p.done+' of '+relocation!.tasks.length+' tasks completed; '+p.overdue+' overdue. Based on your saved plan.':'No saved relocation plan loaded. Start with your destination, purpose and move date.',steps:tasks?.length?tasks.map(t=>t.title+(t.due?' · '+t.due:'')):['Confirm your entry and residence route with the relevant authority.','Arrange accommodation, health coverage and arrival registration if applicable.','Record official renewal dates and set a realistic budget.'],links:[{label:'EU immigration portal',url:RULE_SOURCES.residency},...sourcesForPlan.filter((s,i,a)=>a.findIndex(x=>x.url===s.url)===i).slice(0,4)],tab:'life' as WorkspaceTab};
 }
 if(topic==='finance')return {summary:'Recorded spending this month: '+usd(m.monthSpend)+'. '+(m.budget?'Chosen budget: '+usd(m.budget)+'.':'No budget recorded.'),steps:[...advice.filter(a=>a.tab==='finance').map(a=>a.detail),'Compare recurring cost forecasts with actual transactions.','Check conversion rates and keep an emergency buffer appropriate to your circumstances.'],links:[],tab:'finance' as WorkspaceTab};
 return {summary:countRollingDays(stays,today)+' recorded short-stay days in the current rolling 180-day window. '+(m.upcoming.length?m.upcoming.length+' upcoming recorded trips.':'No upcoming trips recorded.'),steps:[...advice.filter(a=>a.tab==='travel').map(a=>a.detail),'Use the date-based planner with complete applicable stays; check passport and permit conditions.','Verify destination requirements with the official authority.'],links:[{label:'European Commission short-stay calculator',url:RULE_SOURCES.calculator},{label:'Official visa information',url:RULE_SOURCES.visa},{label:'EU immigration portal',url:RULE_SOURCES.residency}],tab:'travel' as WorkspaceTab};
}
export function selectedMetrics(state:NomadState,selection:{finance:boolean;travel:boolean;relocation:boolean},plan?:Plan,today=localToday()):Metrics{
 const m=workspaceMetrics(state,today),out:Metrics={};
 const add=(key:keyof Metrics,n:number)=>{if(Number.isFinite(n)&&n>=0&&n<=100000000)out[key]=Math.round(n*100)/100;};
 if(selection.finance){add('budgetUSD',m.budget);add('spendingUSD',m.monthSpend);add('incomeUSD',m.income);add('savingsUSD',state.savingsTotalUSD);}
 if(selection.travel){const stays=state.schengenStays.filter(s=>SCHENGEN_COUNTRIES.some(c=>c.code===s.countryCode)&&validInterval(s.entryDate,s.exitDate));if(stays.length===state.schengenStays.length)add('schengenDays',countRollingDays(stays,today));add('upcomingTrips',m.upcoming.length);}
 if(selection.relocation&&plan){const p=planStats(plan,today);add('relocationOpen',plan.tasks.length-p.done);add('relocationOverdue',p.overdue);}
 return out;
}
