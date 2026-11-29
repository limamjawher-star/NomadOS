import {describe,it,expect} from 'vitest';
import {buildReminders,defaults,legacyDeadlines,validSettings} from './reminderModel';
import {INITIAL_NOMAD_DATA} from '../../data/defaultData';
import {blankPlan} from '../life/relocationModel';
const day='2026-11-29',state=INITIAL_NOMAD_DATA;
describe('reminder rules',()=>{
 it('starts with no invented alerts',()=>expect(buildReminders(state,defaults(),[],undefined,[],day)).toEqual([]));
 it('distinguishes past, today and future dates',()=>{const s=defaults();s.deadlines=[{id:'a',kind:'Visa expiry',country:'France',date:'2026-11-28'},{id:'b',kind:'Passport expiry',country:'',date:day},{id:'c',kind:'Passport expiry',country:'',date:'2027-02-01'}];expect(buildReminders(state,s,[],undefined,[],day).map(x=>[x.id,x.priority])).toEqual([['deadline:a','overdue'],['deadline:b','upcoming']]);});
 it('honors category preferences',()=>{const s={...defaults(),finance:false};expect(buildReminders(state,s,[{id:'a',title:'Rent',amount:10,day:30}],undefined,[],day)).toEqual([]);});
 it('moves a past recurring day to next month without inventing overdue payments',()=>expect(buildReminders(state,defaults(),[{id:'a',title:'Rent',amount:10,day:1}],undefined,[],day)[0].date).toBe('2026-12-01'));
 it('ignores completed tasks',()=>{const p={...blankPlan(),tasks:[{id:'a',title:'Done',stage:'Arrive' as const,done:true,due:day}]};expect(buildReminders(state,defaults(),[],p,[],day)).toEqual([]);});
 it('excludes pending vault records',()=>expect(buildReminders(state,defaults(),[],undefined,[{id:'a',user_id:'u',label:'Test',category:'visa',expiry_date:day,mime_type:'application/pdf',size_bytes:1,status:'pending',created_at:day}],day)).toEqual([]));
 it('imports legacy dates without duplicates or impossible dates',()=>expect(legacyDeadlines([{id:'a',kind:'Visa expiry',country:'',date:day},{id:'a',kind:'Visa expiry',country:'',date:day},{id:'b',kind:'Visa expiry',country:'',date:'2026-02-30'}]).length).toBe(1));
 it('rejects invalid preferences',()=>expect(validSettings({...defaults(),lead_days:3})).toBe(false));
});
