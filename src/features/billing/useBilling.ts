import {useEffect,useState} from 'react';
import {supabase} from '../../lib/supabase';
import type {BillingState} from '../../../supabase/functions/nomados-billing/contract';
async function invoke(owner:string,action:'status'|'portal'|'metrics'){
 const auth=await supabase.auth.getUser();if(auth.error||auth.data.user?.id!==owner)throw Error('Sign in again.');
 const session=await supabase.auth.getSession();if(session.error||session.data.session?.user.id!==owner)throw Error('Session unavailable.');
 const r=await supabase.functions.invoke('nomados-billing',{body:{action},headers:{Authorization:'Bearer '+session.data.session.access_token}});
 if(r.error)throw Error('Billing service unavailable. Try again online.');
 return r.data;
}
export function useBilling(owner?:string){
 const [status,setStatus]=useState<BillingState>(),[notice,setNotice]=useState(''),[loading,setLoading]=useState(false),[reload,setReload]=useState(0);
 useEffect(()=>{if(!owner)return;let active=true;setLoading(true);setStatus(undefined);setNotice('');invoke(owner,'status').then(r=>{if(active)setStatus(r.status);}).catch(()=>{if(active)setNotice('Could not verify subscription. No premium access assumed.');}).finally(()=>{if(active)setLoading(false);});return()=>{active=false;};},[owner,reload]);
 const portal=async()=>{if(!owner||!status?.portalAvailable)throw Error('Billing portal not available.');return (await invoke(owner,'portal')).url as string;};
 const metrics=async()=>{if(!owner||!status?.admin)throw Error('Administrator access required.');return (await invoke(owner,'metrics')).metrics as {monthly:number;yearly:number;scheduled_cancellations:number;gross_mrr_usd:number;past_due?:number;unlinked_events?:number;deletion_pending?:number;deletion_reviewing?:number};};
 return {status,notice,loading,refresh:()=>setReload(n=>n+1),portal,metrics};
}
export type BillingController=ReturnType<typeof useBilling>;
