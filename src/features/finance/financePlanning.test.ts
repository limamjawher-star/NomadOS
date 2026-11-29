import {describe,it,expect} from 'vitest';
import {emptySettings,settingsValid,convertedAmount,monthlyReport,dueInMonth,csvCell} from './financePlanning';
import type {NomadExpense} from '../../types';
describe('finance planning',()=>{
 it('starts without invented values',()=>expect(emptySettings()).toEqual({monthly_budget:0,savings:0,reserve_percent:0,recurring:[]}));
 it('rejects invalid budgets',()=>expect(settingsValid({...emptySettings(),savings:-1})).toBe(false));
 it('validates recurring days',()=>expect(settingsValid({...emptySettings(),recurring:[{id:'x',title:'rent',amount:10,day:32}]})).toBe(false));
 it('uses an explicit rate with cent precision',()=>expect(convertedAmount(12.34,'EUR',1.12)).toBe(13.82));
 it('rejects missing and negative rates',()=>expect(convertedAmount(10,'EUR',0)).toBeNull());
 it('clamps month end in leap and non-leap years',()=>{expect(dueInMonth('2028-02',31)).toBe('2028-02-29');expect(dueInMonth('2027-02',31)).toBe('2027-02-28');});
 it('reports only selected month',()=>{const e:NomadExpense={id:'a',description:'Rent',date:'2026-11-01',category:'Accommodation',currency:'USD',amount:10.12,amountUSD:10.12};expect(monthlyReport([e,{...e,date:'2026-10-01'}],'2026-11').total).toBe(10.12);});
 it('neutralizes CSV formulas and quotes',()=>{expect(csvCell(' =1+1')).toBe('"\' =1+1"');expect(csvCell('a"b')).toBe('"a""b"');});
});
