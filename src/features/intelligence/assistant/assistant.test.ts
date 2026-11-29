import {describe,it,expect} from 'vitest';
import {parseRequest} from '../../../../supabase/functions/nomados-assistant/contract';
import {INITIAL_NOMAD_DATA} from '../../../data/defaultData';
import {selectedMetrics,workspaceAdvice,localPlan} from './localAssistant';
import {blankPlan} from '../../life/relocationModel';
const state={...INITIAL_NOMAD_DATA,monthlyBudgetUSD:0,savingsTotalUSD:0};
describe('assistant privacy and deterministic advice',()=>{
 it('requires explicit consent',()=>expect(parseRequest({topic:'travel',question:'Plan',context:{}})).toBeNull());
 it('rejects extra context and arbitrary top-level fields',()=>{expect(parseRequest({topic:'travel',question:'Plan',context:{passport:'x'},consent:true})).toBeNull();expect(parseRequest({topic:'travel',question:'Plan',context:{},consent:true,user_id:'x'})).toBeNull();});
 it('rejects oversized or nonfinite requests',()=>{expect(parseRequest({topic:'travel',question:'x'.repeat(1001),context:{},consent:true})).toBeNull();expect(parseRequest({topic:'finance',question:'Plan',context:{budgetUSD:Infinity},consent:true})).toBeNull();});
 it('allows only explicitly selected aggregates',()=>expect(selectedMetrics(state,{finance:false,travel:false,relocation:false})).toEqual({}));
 it('does not include names, notes or full records',()=>{const metrics=selectedMetrics({...state,user:{...state.user,name:'PRIVATE'},currentCity:'PRIVATE'},{finance:true,travel:true,relocation:true});expect(JSON.stringify(metrics)).not.toContain('PRIVATE');expect(metrics).toMatchObject({budgetUSD:0,upcomingTrips:0});});
 it('omits invalid stay history from shared count',()=>expect(selectedMetrics({...state,schengenStays:[{id:'x',country:'Unknown',countryCode:'XX',entryDate:'bad',exitDate:'bad'}]},{finance:false,travel:true,relocation:false}).schengenDays).toBeUndefined());
 it('does not imply empty history means eligibility',()=>expect(workspaceAdvice(state).some(a=>a.detail.includes('does not establish'))).toBe(true));
 it('flags a recorded budget overrun',()=>expect(workspaceAdvice({...state,monthlyBudgetUSD:10,expenses:[{id:'e',date:'2026-11-01',description:'Lunch',category:'Food & Groceries',amount:20,amountUSD:20,currency:'USD'}]},'2026-11-29').some(a=>a.title==='Review monthly spending')).toBe(true));
 it('uses actual saved relocation tasks',()=>{const p={...blankPlan(),tasks:[{id:'x',title:'Register address',stage:'Arrive' as const,due:'2026-11-01',done:false}]};expect(localPlan('relocation',state,p,'2026-11-29').steps).toEqual(['Register address · 2026-11-01']);});
});
