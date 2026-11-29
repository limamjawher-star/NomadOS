import {supabase} from '../../lib/supabase';
import {blankPlan,validatePlan,type Plan} from './relocationModel';
async function verify(owner:string){const {data,error}=await supabase.auth.getUser();if(error||data.user?.id!==owner)throw new Error('Session changed or expired.');}
export async function loadPlan(owner:string){
 await verify(owner);
 const {data,error}=await supabase.from('relocation_plans').select('*').eq('user_id',owner).maybeSingle();
 if(error)throw error;
 if(!data)return {plan:blankPlan(),revision:0};
 if(data.user_id!==owner||!Number.isInteger(data.revision)||data.revision<1)throw new Error('Unexpected plan identity.');
 const p=Object.fromEntries(Object.keys(blankPlan()).map(k=>[k,data[k]])) as Plan;
 if(validatePlan(p))throw new Error('Stored plan needs review.');
 return {plan:p,revision:data.revision as number};
}
export async function savePlan(owner:string,plan:Plan,revision:number){
 const issue=validatePlan(plan);if(issue)throw new Error(issue);await verify(owner);
 const query=revision===0?supabase.from('relocation_plans').insert({...plan,user_id:owner,revision:1}):supabase.from('relocation_plans').update({...plan,revision:revision+1}).eq('user_id',owner).eq('revision',revision);
 const {data,error}=await query.select('user_id,revision').maybeSingle();
 if(error||!data||data.user_id!==owner||data.revision!==revision+1)throw new Error('Save not confirmed. Your draft is retained. Another device may have changed the plan; export your draft before reloading.');
 return data.revision as number;
}
