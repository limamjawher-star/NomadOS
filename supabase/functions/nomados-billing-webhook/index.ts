// Staged adapter: deploy only after sandbox setup and merchant verification.
import {parseSnapshot} from '../nomados-billing/contract.ts';
const reply=(s:number)=>new Response(null,{status:s,headers:{'Cache-Control':'no-store'}});
async function raw(req:Request){const reader=req.body?.getReader();if(!reader)throw Error();const chunks:Uint8Array[]=[];let size=0;try{while(true){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>262144){await reader.cancel();throw Error();}chunks.push(value);}const result=new Uint8Array(size);let offset=0;for(const c of chunks){result.set(c,offset);offset+=c.length;}return result;}finally{reader.releaseLock();}}
async function verified(bytes:Uint8Array,header:string,secret:string){
 const values=header.split(';').map(x=>x.split('='));const timestamps=values.filter(x=>x[0]==='ts');const hashes=values.filter(x=>x[0]==='h1').map(x=>x[1]);
 const ts=timestamps[0]?.[1];if(timestamps.length!==1||!/^\d{10}$/.test(ts)||Math.abs(Date.now()/1000-Number(ts))>5||!hashes.length||hashes.length>5)return false;
 const prefix=new TextEncoder().encode(ts+':'),message=new Uint8Array(prefix.length+bytes.length);message.set(prefix);message.set(bytes,prefix.length);
 const key=await crypto.subtle.importKey('raw',new TextEncoder().encode(secret),{name:'HMAC',hash:'SHA-256'},false,['verify']);
 for(const h of hashes){if(!/^[0-9a-f]{64}$/i.test(h))continue;const sig=new Uint8Array(h.match(/../g)!.map(x=>parseInt(x,16)));if(await crypto.subtle.verify('HMAC',key,sig,message))return true;}return false;
}
Deno.serve(async req=>{
 if(req.method!=='POST')return reply(405);
 const environment=Deno.env.get('PADDLE_ENVIRONMENT'),secret=Deno.env.get('PADDLE_WEBHOOK_SECRET'),monthly=Deno.env.get('PADDLE_MONTHLY_PRICE_ID'),yearly=Deno.env.get('PADDLE_YEARLY_PRICE_ID'),url=Deno.env.get('SUPABASE_URL'),service=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
 if(Deno.env.get('NOMADOS_BILLING_ENABLED')!=='true'||(environment!=='sandbox'&&environment!=='live')||!secret||!monthly||!yearly||!url||!service)return reply(503);
 try{const bytes=await raw(req);if(!await verified(bytes,req.headers.get('Paddle-Signature')||'',secret))return reply(401);const data=JSON.parse(new TextDecoder().decode(bytes));if(typeof data.event_type!=='string'||!data.event_type.startsWith('subscription.'))return reply(204);
 const snapshot=parseSnapshot(data,monthly,yearly);if(!snapshot)return reply(422);
 const fingerprint=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),b=>b.toString(16).padStart(2,'0')).join('');
 const r=await fetch(url+'/rest/v1/rpc/record_billing_event',{method:'POST',headers:{apikey:service,Authorization:'Bearer '+service,'Content-Type':'application/json'},body:JSON.stringify({p_environment:environment,p_event:data.event_id,p_fingerprint:fingerprint,p_customer:snapshot.customer,p_subscription:snapshot.subscription,p_plan:snapshot.plan,p_status:snapshot.status,p_end:snapshot.end,p_cancel:snapshot.cancel,p_occurred:snapshot.occurred}),signal:AbortSignal.timeout(5000)});
 // A false response may be an unlinked or stale event. Require operator reconciliation.
 if(!r.ok)return reply(503);const outcome=await r.json();return ['applied','stale','duplicate'].includes(outcome)?reply(200):outcome==='unlinked'?reply(409):reply(422);
 }catch{return reply(400);}
});
