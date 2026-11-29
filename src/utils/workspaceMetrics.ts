import type {NomadState} from '../types';
import {localToday,validInterval} from './compliance';
export function workspaceMetrics(state:Pick<NomadState,'expenses'|'incomes'|'trips'|'monthlyBudgetUSD'|'taxBufferPercentage'|'user'>,today=localToday()){
 const monthlyExpenses=state.expenses.filter(e=>e.date.slice(0,7)===today.slice(0,7));
 const total=(values:number[])=>values.reduce((a,b)=>a+(Number.isFinite(b)?b:0),0);
 const monthSpend=total(monthlyExpenses.map(e=>e.amountUSD));
 const totalSpend=total(state.expenses.map(e=>e.amountUSD));
 const income=total(state.incomes.map(i=>i.monthlyAmountUSD));
 const budget=Math.max(0,state.monthlyBudgetUSD||0);
 const reserve=income*Math.min(100,Math.max(0,state.taxBufferPercentage||0))/100;
 const categoryTotals=Object.entries(monthlyExpenses.reduce<Record<string,number>>((a,e)=>{a[e.category]=(a[e.category]||0)+(Number.isFinite(e.amountUSD)?e.amountUSD:0);return a;},{})).sort((a,b)=>b[1]-a[1]);
 const upcoming=state.trips.filter(t=>validInterval(t.arrivalDate,t.departureDate)&&t.arrivalDate>=today).sort((a,b)=>a.arrivalDate.localeCompare(b.arrivalDate));
 const active=state.trips.filter(t=>validInterval(t.arrivalDate,t.departureDate)&&t.arrivalDate<today&&t.departureDate>=today);
 const fields=[state.user.name,state.user.tag,state.user.nationalityCode,state.user.profession,state.user.bio];
 const complete=fields.filter(v=>typeof v==='string'&&v.trim()).length;
 return {monthSpend,totalSpend,income,budget,reserve,remaining:budget-monthSpend,projected:income-reserve-budget,categoryTotals,upcoming,active,complete,fieldCount:fields.length};
}
export function usd(value:number){return new Intl.NumberFormat('en-US',{style:'currency',currency:'USD',maximumFractionDigits:0}).format(value);}
