import type { NomadState } from '../types';
export function exportWorkspace(state: Pick<NomadState,'trips'|'schengenStays'|'expenses'|'incomes'|'taxPresences'|'financialGoals'>) {
 const {trips,schengenStays,expenses,incomes,taxPresences,financialGoals}=state;
 const url=URL.createObjectURL(new Blob([JSON.stringify({version:1,exportedAt:new Date().toISOString(),trips,schengenStays,expenses,incomes,taxPresences,financialGoals},null,2)],{type:'application/json'}));
 const a=document.createElement('a');a.href=url;a.download='nomados-workspace.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
}
