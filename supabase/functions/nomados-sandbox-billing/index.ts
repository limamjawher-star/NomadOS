// Staged only. No live API base, no live transaction creation.
import {SANDBOX_API,parseAction,isUuid,isId,validPrice,transactionMatches,subscriptionMatches,refundMatches,portalLink} from './contract.ts';
const cors={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Methods':'POST, OPTIONS','Access-Control-Allow-Headers':'authorization, apikey, content-type, x-client-info','Cache-Control':'no-store','Content-Type':'application/json'};
const reply=(status:number,data:unknown)=>new Response(JSON.stringify(data),{status,headers:cors});
Deno.serve(async req=>{
 if(req.method==='OPTIONS')return new Response(null,{status:204,headers:cors});
 if(req.method!=='POST')return reply(405,{error:'POST required'});
 if(Deno.env.get('NOMADOS_SANDBOX_BILLING_ENABLED')!=='true')return reply(503,{error:'Sandbox billing disabled'});
 const url=Deno.env.get('SUPABASE_URL'),anon=Deno.env.get('SUPABASE_ANON_KEY'),service=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY'),key=Deno.env.get('PADDLE_SANDBOX_API_KEY');
 const token=req.headers.get('authorization')||'';
 if(!url||!anon||!service||!key||!/^Bearer [A-Za-z0-9._-]{20,4096}$/.test(token))return reply(503,{error:'Sandbox configuration unavailable'});
 try{
 const auth=await fetch(url+'/auth/v1/user',{headers:{apikey:anon,Authorization:token},signal:AbortSignal.timeout(5000)});
 if(!auth.ok)return reply(401,{error:'Sign in required'});
 const user=await auth.json();if(!isUuid(user.id)||!user.email_confirmed_at||user.is_anonymous)return reply(403,{error:'Confirmed account required'});
 // JWT was validated by Auth; require AAL2 even for administrators without enrolled factors.
 const claims=JSON.parse(atob(token.split('.')[1].replace(/-/g,'+').replace(/_/g,'/')));
 if(claims.aal!=='aal2')return reply(403,{error:'Administrator MFA required'});
 const headers={apikey:service,Authorization:'Bearer '+service,'Content-Type':'application/json',Prefer:'return=representation'};
 const rest=async(path:string,method='GET',body?:unknown)=>{const r=await fetch(url+'/rest/v1/'+path,{method,headers,body:body===undefined?undefined:JSON.stringify(body),signal:AbortSignal.timeout(5000)});if(!r.ok)throw Error('Database request failed');return r.json();};
 const admin=await rest('billing_admins?select=user_id&user_id=eq.'+user.id);if(admin.length!==1)return reply(403,{error:'Administrator required'});
 const raw=await req.text();if(raw.length>512)return reply(400,{error:'Invalid input'});const a=parseAction(JSON.parse(raw));if(!a)return reply(400,{error:'Invalid action'});
 const paddle=async(path:string,method='GET',body?:unknown)=>{const r=await fetch(SANDBOX_API+path,{method,headers:{Authorization:'Bearer '+key,'Content-Type':'application/json'},body:body===undefined?undefined:JSON.stringify(body),signal:AbortSignal.timeout(10000)});if(!r.ok)throw Error('Sandbox provider request not confirmed');return (await r.json()).data;};
 const filter='sandbox_checkout_intents?user_id=eq.'+user.id;
 const rows=await rest(filter);let i=rows[0];
 const patch=async(extra:string,body:unknown)=>{const r=await rest(filter+extra,'PATCH',body);if(r.length!==1)throw Error('Concurrent state change');return r[0];};
 const publicState=(x:any)=>x?{plan:x.plan,state:x.state,transactionId:x.transaction_id,refundState:x.refund_state,adjustmentId:x.adjustment_id}:null;
 if(a.action==='status'){const subs=await rest('billing_subscriptions?select=plan,status,period_end,cancel_at_end&environment=eq.sandbox&user_id=eq.'+user.id);return reply(200,{intent:publicState(i),subscription:subs[0]||null});}
 if(a.action==='create'){
  if(i)return reply(409,{error:'Existing checkout: reconcile or recover it; no automatic duplicate checkout'});
  const priceId=Deno.env.get(a.plan==='monthly'?'PADDLE_SANDBOX_MONTHLY_PRICE_ID':'PADDLE_SANDBOX_YEARLY_PRICE_ID');
  if(!isId(priceId,'pri')||!validPrice(await paddle('/prices/'+priceId),a.plan,priceId))return reply(422,{error:'Sandbox catalog mismatch'});
  // Unique owner row is committed before contacting provider. Failed network response leaves a recoverable creating state.
  i=(await rest('sandbox_checkout_intents','POST',{user_id:user.id,plan:a.plan,price_id:priceId}))[0];
  if(!i||!isUuid(i.intent_id))throw Error('Intent not confirmed');
  const txn=await paddle('/transactions','POST',{items:[{price_id:priceId,quantity:1}],collection_mode:'automatic',currency_code:'USD',custom_data:{nomados_intent:i.intent_id}});
  if(!transactionMatches(txn,i,txn?.id))throw Error('Provider response mismatch');
  i=await patch('&state=eq.creating&intent_id=eq.'+i.intent_id,{state:'ready',transaction_id:txn.id});
  return reply(200,{intent:publicState(i)});
 }
 if(!i)return reply(404,{error:'No sandbox checkout'});
 if(a.action==='recover'){
  if(i.state!=='creating'||i.transaction_id)return reply(409,{error:'No ambiguous checkout to recover'});
  const txn=await paddle('/transactions/'+a.transaction);
  if(!transactionMatches(txn,i,a.transaction))return reply(422,{error:'Transaction does not match stored intent'});
  i=await patch('&state=eq.creating&intent_id=eq.'+i.intent_id,{state:'ready',transaction_id:txn.id});return reply(200,{intent:publicState(i)});
 }
 if(!isId(i.transaction_id,'txn'))return reply(409,{error:'Recover checkout before continuing'});
 const txn=await paddle('/transactions/'+i.transaction_id);
 if(!transactionMatches(txn,i,i.transaction_id))return reply(422,{error:'Stored transaction mismatch'});
 if(a.action==='reconcile'){
  if(txn.status==='canceled'&&i.state==='ready'){i=await patch('&state=eq.ready',{state:'canceled'});return reply(200,{intent:publicState(i)});}
  if(txn.status!=='completed'||!isId(txn.subscription_id,'sub'))return reply(409,{error:'Checkout completion not confirmed'});
  const sub=await paddle('/subscriptions/'+txn.subscription_id);
  if(!subscriptionMatches(sub,txn,i))return reply(422,{error:'Subscription mismatch'});
  const ok=await rest('rpc/provision_sandbox_subscription','POST',{p_user:user.id,p_intent:i.intent_id,p_transaction:txn.id,p_customer:sub.customer_id,p_subscription:sub.id,p_plan:i.plan,p_status:sub.status,p_end:sub.current_billing_period?.ends_at??null,p_cancel:sub.scheduled_change?.action==='cancel',p_updated:sub.updated_at});
  if(ok!==true)return reply(409,{error:'Provisioning not confirmed; review existing mapping'});
  return reply(200,{intent:publicState({...i,state:'linked'}),subscription:{status:sub.status,period_end:sub.current_billing_period?.ends_at,cancel_at_end:sub.scheduled_change?.action==='cancel'}});
 }
 if(i.state!=='linked'||txn.status!=='completed'||!isId(txn.customer_id,'ctm')||!isId(txn.subscription_id,'sub'))return reply(409,{error:'Reconcile completed checkout first'});
 const linked=await rest('billing_subscriptions?environment=eq.sandbox&user_id=eq.'+user.id+'&customer_id=eq.'+txn.customer_id+'&subscription_id=eq.'+txn.subscription_id);
 if(linked.length!==1)return reply(409,{error:'Subscription not linked'});
 if(a.action==='portal'){const d=await paddle('/customers/'+txn.customer_id+'/portal-sessions','POST',{subscription_ids:[txn.subscription_id]});const link=d?.customer_id===txn.customer_id?portalLink(d.urls?.general?.overview):null;return link?reply(200,{url:link}):reply(502,{error:'Sandbox portal response invalid'});}
 if(a.action==='refund'){
  if(i.refund_state!=='none')return reply(409,{error:'Refund already requested; reconcile instead'});
  i=await patch('&refund_state=eq.none',{refund_state:'requesting'});
  const d=await paddle('/adjustments','POST',{action:'refund',type:'full',transaction_id:txn.id,reason:'NomadOS sandbox test refund'});
  if(!refundMatches(d,txn.id))throw Error('Refund response mismatch');
  i=await patch('&refund_state=eq.requesting',{refund_state:d.status,adjustment_id:d.id});return reply(200,{intent:publicState(i)});
 }
 if(a.action==='refund_status'){
  if(i.refund_state==='none'||(i.adjustment_id&&i.adjustment_id!==a.adjustment))return reply(409,{error:'Adjustment not bound to request'});
  const d=await paddle('/adjustments/'+a.adjustment);if(!refundMatches(d,txn.id)||d.id!==a.adjustment)return reply(422,{error:'Refund mismatch'});
  i=await patch('&refund_state=eq.'+i.refund_state,{refund_state:d.status,adjustment_id:d.id});return reply(200,{intent:publicState(i)});
 }
 return reply(400,{error:'Unsupported action'});
 }catch{return reply(503,{error:'Operation not confirmed. Check status and provider dashboard before retrying.'});}
});
