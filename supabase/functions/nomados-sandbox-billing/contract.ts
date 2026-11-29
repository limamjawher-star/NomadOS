export const SANDBOX_API='https://sandbox-api.paddle.com';
export type Plan='monthly'|'yearly';
export const prices={monthly:'499',yearly:'3999'} as const;
export const isId=(value:unknown,prefix:string):value is string=>typeof value==='string'&&new RegExp('^'+prefix+'_[a-z0-9]{26}$').test(value);
export const isUuid=(v:unknown):v is string=>typeof v==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);
export type Action={action:'status'|'reconcile'|'portal'}|{action:'create';plan:Plan}|{action:'recover';transaction:string}|{action:'refund';confirmation:'REFUND SANDBOX'}|{action:'refund_status';adjustment:string};
export function parseAction(v:unknown):Action|null{
 if(!v||typeof v!=='object'||Array.isArray(v))return null;const d=v as Record<string,unknown>,n=Object.keys(d).length;
 if(n===1&&(d.action==='status'||d.action==='reconcile'||d.action==='portal'))return {action:d.action};
 if(n===2&&d.action==='create'&&(d.plan==='monthly'||d.plan==='yearly'))return {action:'create',plan:d.plan};
 if(n===2&&d.action==='recover'&&isId(d.transaction,'txn'))return {action:'recover',transaction:d.transaction};
 if(n===2&&d.action==='refund'&&d.confirmation==='REFUND SANDBOX')return {action:'refund',confirmation:d.confirmation};
 if(n===2&&d.action==='refund_status'&&isId(d.adjustment,'adj'))return {action:'refund_status',adjustment:d.adjustment};
 return null;
}
export function validPrice(d:any,plan:Plan,id:string){
 return isId(id,'pri')&&d?.id===id&&d.status==='active'&&d.unit_price?.amount===prices[plan]&&d.unit_price?.currency_code==='USD'&&d.billing_cycle?.interval===(plan==='monthly'?'month':'year')&&d.billing_cycle?.frequency===1&&d.trial_period==null&&Array.isArray(d.unit_price_overrides)&&d.unit_price_overrides.length===0;
}
export function transactionMatches(d:any,i:{intent_id:string;price_id:string},id:string){
 return isId(id,'txn')&&d?.id===id&&d.custom_data?.nomados_intent===i.intent_id&&d.collection_mode==='automatic'&&d.currency_code==='USD'&&Array.isArray(d.items)&&d.items.length===1&&d.items[0]?.quantity===1&&d.items[0]?.price?.id===i.price_id;
}
export function subscriptionMatches(s:any,t:any,i:{price_id:string}){
 return isId(t?.subscription_id,'sub')&&s?.id===t.subscription_id&&isId(t.customer_id,'ctm')&&s.customer_id===t.customer_id&&s.currency_code==='USD'&&Array.isArray(s.items)&&s.items.length===1&&s.items[0]?.quantity===1&&s.items[0]?.price?.id===i.price_id&&['active','trialing','past_due','paused','canceled'].includes(s.status)&&typeof s.updated_at==='string'&&Number.isFinite(Date.parse(s.updated_at))&&(s.status!=='active'||Number.isFinite(Date.parse(s.current_billing_period?.ends_at)));
}
export function refundMatches(a:any,txn:string){
 return isId(a?.id,'adj')&&a.transaction_id===txn&&a.action==='refund'&&a.type==='full'&&['pending_approval','approved','rejected'].includes(a.status);
}
export function portalLink(value:unknown){try{if(typeof value!=='string')return null;const u=new URL(value);return u.protocol==='https:'&&u.hostname==='sandbox-customer-portal.paddle.com'&&!u.port&&!u.username&&!u.password?u.href:null;}catch{return null;}}
