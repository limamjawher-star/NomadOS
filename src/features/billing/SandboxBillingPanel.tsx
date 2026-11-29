import React,{useRef,useState} from 'react';
import {supabase} from '../../lib/supabase';
import {useAuth} from '../auth/AuthContext';
import {parseAction,portalLink,isId,type Action,type Plan} from '../../../supabase/functions/nomados-sandbox-billing/contract';
type Intent={plan:Plan;state:'creating'|'ready'|'linked'|'canceled';transactionId:string|null;refundState:string;adjustmentId:string|null};
type Snapshot={intent:Intent|null;subscription?:{status:string;period_end:string|null;cancel_at_end:boolean}|null};
export function SandboxBillingPanel(){
 const {user}=useAuth(),[snapshot,setSnapshot]=useState<Snapshot>(),[busy,setBusy]=useState(false),[notice,setNotice]=useState(''),[txn,setTxn]=useState(''),[adj,setAdj]=useState(''),[confirmation,setConfirmation]=useState('');
 const lock=useRef(false);
 const enabled=import.meta.env.VITE_SANDBOX_BILLING_ENABLED==='true';
 const run=async(action:Action)=>{
  if(!enabled||!user||lock.current||!parseAction(action))return;
  lock.current=true;setBusy(true);setNotice('');
  try{
   const verified=await supabase.auth.getUser();if(verified.error||verified.data.user?.id!==user.id)throw Error();
   const session=await supabase.auth.getSession();if(session.error||session.data.session?.user.id!==user.id)throw Error();
   const r=await supabase.functions.invoke('nomados-sandbox-billing',{body:action,headers:{Authorization:'Bearer '+session.data.session.access_token}});
   if(r.error)throw Error();
   if(action.action==='portal'){const link=portalLink(r.data?.url);if(!link)throw Error();window.location.assign(link);return;}
   if(!r.data||!Object.prototype.hasOwnProperty.call(r.data,'intent'))throw Error();
   setSnapshot({intent:r.data.intent,subscription:r.data.subscription});setConfirmation('');setNotice('Sandbox response received. No real payment was made.');
  }catch{setSnapshot(undefined);setNotice('Sandbox operation not confirmed. Load status and inspect the provider dashboard before retrying.');}finally{setBusy(false);lock.current=false;}
 };
 const i=snapshot?.intent;
 return <section className="nd-card space-y-4"><div className="nd-section-head"><h2>Sandbox billing laboratory</h2><span className="text-xs text-orange-800">Test only</span></div>
 <p className="text-sm text-stone-600">Administrator MFA required. Simulated transactions never grant live Pro access. No real charges.</p>
 {!enabled?<p className="text-xs">Sandbox controls are disabled until the test provider is configured.</p>:<>
 <button className="nd-secondary" disabled={busy} onClick={()=>void run({action:'status'})}>Load sandbox status</button>
 {snapshot&&!i&&<div className="flex flex-wrap gap-2"><button className="nd-secondary" disabled={busy} onClick={()=>void run({action:'create',plan:'monthly'})}>Create monthly test checkout</button><button className="nd-secondary" disabled={busy} onClick={()=>void run({action:'create',plan:'yearly'})}>Create annual test checkout</button></div>}
 {i&&<div className="space-y-3"><p className="text-sm">Plan: {i.plan} · State: {i.state}</p>{i.transactionId&&<p className="text-xs break-all">Sandbox transaction: {i.transactionId}</p>}{snapshot?.subscription&&<p className="text-sm">Subscription: {snapshot.subscription.status}{snapshot.subscription.cancel_at_end?' · scheduled cancellation':''}</p>}
 {i.state==='creating'&&<label className="block text-xs">Recover matching transaction from sandbox dashboard<input className="block w-full border rounded-xl p-2 mt-1" value={txn} onChange={e=>setTxn(e.target.value)}/><button className="nd-secondary mt-2" disabled={busy||!isId(txn,'txn')} onClick={()=>void run({action:'recover',transaction:txn})}>Recover checkout</button></label>}
 {i.transactionId&&<button className="nd-secondary" disabled={busy} onClick={()=>void run({action:'reconcile'})}>Reconcile provider status</button>}
 {i.state==='ready'&&<p className="text-xs">Complete the test checkout through an approved sandbox checkout page using the transaction ID. Checkout page setup remains required.</p>}
 {i.state==='linked'&&<div className="space-y-3"><button className="nd-secondary" disabled={busy} onClick={()=>void run({action:'portal'})}>Open sandbox cancellation portal</button><p className="text-xs">Refund state: {i.refundState}. Refunds do not cancel subscriptions automatically.</p>
 {i.refundState==='none'?<label className="block text-xs">Type REFUND SANDBOX to request a full test refund<input className="block w-full border rounded-xl p-2 mt-1" value={confirmation} onChange={e=>setConfirmation(e.target.value)}/><button className="nd-secondary mt-2" disabled={busy||confirmation!=='REFUND SANDBOX'} onClick={()=>void run({action:'refund',confirmation:'REFUND SANDBOX'})}>Request test refund</button></label>:<label className="block text-xs">Sandbox adjustment ID<input className="block w-full border rounded-xl p-2 mt-1" value={i.adjustmentId||adj} readOnly={!!i.adjustmentId} onChange={e=>setAdj(e.target.value)}/><button className="nd-secondary mt-2" disabled={busy||!isId(i.adjustmentId||adj,'adj')} onClick={()=>void run({action:'refund_status',adjustment:i.adjustmentId||adj})}>Reconcile refund</button></label>}</div>}
 </div>}
 </>}{notice&&<p role="status" className="text-xs">{notice}</p>}</section>;
}
