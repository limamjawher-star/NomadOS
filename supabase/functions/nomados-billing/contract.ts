export const prices={monthly:499,yearly:3999} as const;
export type Cycle=keyof typeof prices;
export const statuses=['unverified','active','trialing','past_due','paused','canceled'] as const;
export type Status=typeof statuses[number];
export type BillingState={plan:Cycle|null;status:Status|'free';periodEnd:string|null;cancelAtEnd:boolean;pro:boolean;admin:boolean;portalAvailable:boolean};
export function portalURL(value:unknown,environment:'live'|'sandbox'){
 if(typeof value!=='string')return null;try{const u=new URL(value);return u.protocol==='https:'&&!u.username&&!u.password&&!u.port&&u.hostname===(environment==='live'?'customer-portal.paddle.com':'sandbox-customer-portal.paddle.com')&&u.searchParams.has('token')?u.href:null;}catch{return null;}
}
export function requestAction(raw:unknown):'status'|'portal'|'metrics'|null{
 if(!raw||typeof raw!=='object'||Array.isArray(raw)||Object.keys(raw).length!==1)return null;
 const action=(raw as {action?:unknown}).action;return action==='status'||action==='portal'||action==='metrics'?action:null;
}
export function summarize(row:Record<string,unknown>|null,admin:boolean,portalEnabled:boolean,now=Date.now()):BillingState{
 const plan=row?.plan==='monthly'||row?.plan==='yearly'?row.plan:null;
 const status=statuses.includes(row?.status as Status)?row!.status as Status:'free';
 const periodEnd=typeof row?.period_end==='string'&&Number.isFinite(Date.parse(row.period_end))?row.period_end:null;
 return {plan,status,periodEnd,cancelAtEnd:row?.cancel_at_end===true,pro:!!(row?.environment==='live'&&plan&&status==='active'&&periodEnd&&Date.parse(periodEnd)>now&&row.provider_updated_at),admin,portalAvailable:!!(portalEnabled&&row?.environment==='live'&&row.customer_id&&row.subscription_id&&row.provider_updated_at)};
}
export function parseSnapshot(raw:unknown,monthly:string,yearly:string){
 if(!raw||typeof raw!=='object')return null;
 const e=raw as any,d=e.data;
 if(typeof e.event_id!=='string'||!/^evt_[a-z0-9]{26}$/.test(e.event_id)||typeof e.event_type!=='string'||!e.event_type.startsWith('subscription.')||typeof e.occurred_at!=='string'||!Number.isFinite(Date.parse(e.occurred_at))||!d||!/^ctm_[a-z0-9]{26}$/.test(d.customer_id)||!/^sub_[a-z0-9]{26}$/.test(d.id)||!statuses.includes(d.status)||d.status==='unverified')return null;
 if(!Array.isArray(d.items)||d.items.length!==1||d.items[0]?.quantity!==1||!monthly||!yearly||monthly===yearly)return null;
 const price=d.items[0].price?.id;
 const plan=price===monthly?'monthly':price===yearly?'yearly':null;if(!plan)return null;
 const end=d.current_billing_period?.ends_at??null;
 if(end!==null&&(typeof end!=='string'||!Number.isFinite(Date.parse(end))))return null;
 if(d.status==='active'&&!end)return null;
 return {customer:d.customer_id,subscription:d.id,plan,status:d.status,end,cancel:d.scheduled_change?.action==='cancel',occurred:e.occurred_at};
}
