import {describe,it,expect} from 'vitest';
import {workspaceMetrics} from './workspaceMetrics';
import {INITIAL_NOMAD_DATA} from '../data/defaultData';
import type {NomadState} from '../types';
const sample=(overrides:Partial<NomadState>={})=>({...INITIAL_NOMAD_DATA,...overrides});
describe('workspace metrics',()=>{
 it('does not invent savings or spending for empty records',()=>{const m=workspaceMetrics(sample(),'2026-11-29');expect(m.monthSpend).toBe(0);expect(m.income).toBe(0);expect(m.upcoming).toEqual([]);});
 it('counts only current month in monthly spend',()=>{const s=sample({expenses:[{id:'a',date:'2026-10-01',amountUSD:100,amount:100,currency:'USD',category:'Accommodation',description:'Rent'},{id:'b',date:'2026-11-01',amountUSD:20,amount:20,currency:'USD',category:'Food & Groceries',description:'Food'}]});const m=workspaceMetrics(s,'2026-11-29');expect(m.monthSpend).toBe(20);expect(m.totalSpend).toBe(120);expect(m.categoryTotals).toEqual([['Food & Groceries',20]]);});
 it('respects a zero reserve and budget',()=>{const m=workspaceMetrics(sample({monthlyBudgetUSD:0,taxBufferPercentage:0}),'2026-11-29');expect(m.budget).toBe(0);expect(m.reserve).toBe(0);});
 it('calculates profile completion from real fields',()=>expect(workspaceMetrics(sample({user:{...INITIAL_NOMAD_DATA.user,name:'Alex',tag:'',nationalityCode:'',profession:'',bio:''}})).complete).toBe(1));
 it('includes today arrivals and excludes completed trips',()=>{const trip={id:'a',city:'Paris',country:'France',countryCode:'FR',arrivalDate:'2026-11-29',departureDate:'2026-12-01',housingCostUSD:0,accommodationStatus:'Searching' as const,visaType:'Unverified',timezone:'UTC'};const m=workspaceMetrics(sample({trips:[trip,{...trip,id:'b',arrivalDate:'2026-10-01',departureDate:'2026-10-02'}]}),'2026-11-29');expect(m.upcoming.map(t=>t.id)).toEqual(['a']);});
});
