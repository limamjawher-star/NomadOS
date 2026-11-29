import {describe,it,expect} from 'vitest';
import {blankPlan,addTemplates,validatePlan,planStats,legacyTasks} from './relocationModel';
const plan=()=>({...blankPlan(),country_code:'DE',city:'Berlin',move_date:'2027-01-01'});
describe('relocation model',()=>{
 it('requires a destination and valid date',()=>{expect(validatePlan(blankPlan())).not.toBeNull();expect(validatePlan(plan())).toBeNull();});
 it('adds country and purpose prompts without duplicate tasks',()=>{const p=plan();const tasks=addTemplates(p);expect(tasks.some(t=>t.source==='deHousing')).toBe(true);expect(addTemplates({...p,tasks})).toEqual(tasks);});
 it('uses generic tasks for destinations without reviewed guidance',()=>expect(addTemplates({...plan(),country_code:'TN'}).some(t=>t.source)).toBe(false));
 it('keeps completion when templates are reapplied',()=>{const p=plan();const tasks=addTemplates(p);tasks[0].done=true;expect(addTemplates({...p,tasks})[0].done).toBe(true);});
 it('rejects negative and nonfinite costs',()=>{expect(validatePlan({...plan(),deposit:-1})).not.toBeNull();expect(validatePlan({...plan(),budget:Infinity})).not.toBeNull();});
 it('estimates first month and moving costs without guessing',()=>expect(planStats({...plan(),monthly_rent:500,deposit:1000,moving_cost:200,other_cost:100,budget:2000},'2026-11-29')).toMatchObject({total:1800,remaining:200}));
 it('identifies overdue and upcoming unfinished tasks',()=>{const tasks=addTemplates(plan());tasks[0].due='2026-11-28';tasks[1].due='2026-11-29';tasks[2].due='2026-11-28';tasks[2].done=true;expect(planStats({...plan(),tasks},'2026-11-29')).toMatchObject({overdue:1,upcoming:1,done:1});});
 it('rejects arbitrary source identifiers',()=>{const tasks=addTemplates(plan());tasks[0].source='https://unknown.example';expect(validatePlan({...plan(),tasks})).not.toBeNull();});
 it('imports legacy tasks explicitly and safely',()=>expect(legacyTasks([{id:'x',title:'Insurance',due:'bad',done:true},{title:'',done:false}])).toEqual([{id:'legacy-x',title:'Insurance',due:'',done:true,stage:'Prepare'}]));
});
