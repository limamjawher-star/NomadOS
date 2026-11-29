import type {NomadExpense} from '../../types';
export type Recurring={id:string;title:string;amount:number;day:number};
export type FinanceSettings={monthly_budget:number;savings:number;reserve_percent:number;recurring:Recurring[]};
export const emptySettings=():FinanceSettings=>({monthly_budget:0,savings:0,reserve_percent:0,recurring:[]});
export function amountValid(n:number){return Number.isFinite(n)&&n>=0&&n<=100000000;}
export function settingsValid(s:FinanceSettings){
 return amountValid(s.monthly_budget)&&amountValid(s.savings)&&Number.isInteger(s.reserve_percent)&&s.reserve_percent>=0&&s.reserve_percent<=100&&Array.isArray(s.recurring)&&s.recurring.length<=50&&s.recurring.every(r=>r&&typeof r.id==='string'&&r.id.length<=80&&typeof r.title==='string'&&r.title.trim().length>0&&r.title.length<=100&&amountValid(r.amount)&&r.amount>0&&Number.isInteger(r.day)&&r.day>=1&&r.day<=31)&&new Set(s.recurring.map(r=>r.id)).size===s.recurring.length;
}
export function convertedAmount(amount:number,currency:string,rate:number):number|null{
 if(!amountValid(amount)||amount<=0||!Number.isFinite(rate)||rate<=0)return null;
 const result=Math.round(amount*(currency==='USD'?1:rate)*100)/100;
 return amountValid(result)&&result>0?result:null;
}
export function monthlyReport(expenses:NomadExpense[],month:string){
 const rows=expenses.filter(e=>e.date.slice(0,7)===month&&Number.isFinite(e.amountUSD));
 const total=rows.reduce((a,e)=>a+Math.round(e.amountUSD*100),0)/100;
 const categories=Object.entries(rows.reduce<Record<string,number>>((a,e)=>{a[e.category]=(a[e.category]||0)+Math.round(e.amountUSD*100);return a;},{})).map(([k,v])=>[k,v/100] as const).sort((a,b)=>b[1]-a[1]);
 return {rows,total,categories};
}
export function dueInMonth(month:string,day:number){
 const [y,m]=month.split('-').map(Number);const last=new Date(Date.UTC(y,m,0)).getUTCDate();
 return month+'-'+String(Math.min(day,last)).padStart(2,'0');
}
export function csvCell(value:unknown){
 let s=String(value??'');if(/^[\s\u0000-\u001f]*[=+\-@]/.test(s)||/^[\t\r\n]/.test(s))s="'"+s;
 return '"'+s.replaceAll('"','""')+'"';
}
export function expenseCSV(rows:NomadExpense[]){return [['Date','Description','Category','Original amount','Currency','USD amount'],...rows.map(e=>[e.date,e.description,e.category,e.amount,e.currency,e.amountUSD])].map(r=>r.map(csvCell).join(',')).join('\r\n');}
