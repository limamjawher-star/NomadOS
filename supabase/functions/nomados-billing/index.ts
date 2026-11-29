import {requestAction,summarize,portalURL} from './contract.ts';
const cors={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Methods':'POST, OPTIONS','Access-Control-Allow-Headers':'authorization, apikey, content-type, x-client-info','Cache-Control':'no-store','Content-Type':'application/json'};
const reply=(status:number,data:unknown)=>new Response(JSON.stringify(data),{status,headers:cors});
Deno.serve(async req=>{
 if(req.method==='OPTIONS')return new Response(null,{status:204,headers:cors});
 if(req.method!=='POST')return reply(405,{error:'POST required'});
 const token=req.headers.get('authorization')||'';
 if(!/^Bearer [A-Za-z0-9._-]{20,4096}$/.test(token))return reply(401,{error:'Sign in required'});
 const url=Deno.env.get('SUPABASE_URL'),anon=Deno.env.get('SUPABASE_ANON_KEY'),service=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
 if(!url||!anon||!service)return reply(503,{error:'Billing unavailable'});
 try{
 const auth=await fetch(url+'/auth/v1/user',{headers:{apikey:anon,Authorization:token},signal:AbortSignal.timeout(5000)});
 if(!auth.ok)return reply(401,{error:'Sign in required'});
 const user=await auth.json();if(!/^[0-9a-f-]{36}$/i.test(user.id)||user.is_anonymous===true||!user.email_confirmed_at)return reply(403,{error:'Confirmed account required'});
 const mfa=await fetch(url+'/rest/v1/rpc/nomados_mfa_session_allowed',{method:'POST',headers:{apikey:anon,Authorization:token,'Content-Type':'application/json'},body:'{}',signal:AbortSignal.timeout(5000)});
 if(!mfa.ok)return reply(503,{error:'Session security check unavailable'});
 if(await mfa.json()!==true)return reply(403,{error:'Two-step verification required'});
 const text=await req.text();if(text.length>256)return reply(400,{error:'Invalid request'});
 const action=requestAction(JSON.parse(text));if(!action)return reply(400,{error:'Invalid action'});
 const headers={apikey:service,Authorization:'Bearer '+service,'Content-Type':'application/json'};
 const rest=async(path:string,body?:unknown)=>{const r=await fetch(url+'/rest/v1/'+path,{headers,method:body===undefined?'GET':'POST',body:body===undefined?undefined:JSON.stringify(body),signal:AbortSignal.timeout(5000)});if(!r.ok)throw Error('Billing store unavailable');return r.json();};
 if(action==='metrics'){const metrics=await rest('rpc/billing_metrics',{p_admin:user.id});return metrics===null?reply(403,{error:'Administrator access required'}):reply(200,{metrics});}
 const [rows,admins]=await Promise.all([rest('billing_subscriptions?select=environment,customer_id,subscription_id,plan,status,period_end,cancel_at_end,provider_updated_at&user_id=eq.'+user.id+'&environment=eq.live'),rest('billing_admins?select=user_id&user_id=eq.'+user.id)]);
 if(!Array.isArray(rows)||rows.length>1||!Array.isArray(admins))throw Error('Invalid billing state');
 const row=rows[0]||null,key=Deno.env.get('PADDLE_API_KEY');
 const enabled=Deno.env.get('NOMADOS_BILLING_ENABLED')==='true'&&Deno.env.get('PADDLE_ENVIRONMENT')==='live'&&!!key;
 const status=summarize(row,admins.length===1,enabled);
 if(action==='status')return reply(200,{status,checkoutAvailable:false});
 if(!status.portalAvailable||!row||!/^ctm_[a-z0-9]{26}$/.test(row.customer_id)||!/^sub_[a-z0-9]{26}$/.test(row.subscription_id))return reply(503,{error:'Billing portal is not available for this account'});
 const result=await fetch('https://api.paddle.com/customers/'+row.customer_id+'/portal-sessions',{method:'POST',headers:{Authorization:'Bearer '+key,'Content-Type':'application/json'},body:JSON.stringify({subscription_ids:[row.subscription_id]}),signal:AbortSignal.timeout(10000)});
 if(!result.ok)return reply(502,{error:'Billing provider unavailable'});
 const data=await result.json();const link=data.data?.customer_id===row.customer_id?portalURL(data.data?.urls?.general?.overview,'live'):null;
 return link?reply(200,{url:link}):reply(502,{error:'Invalid portal response'});
 }catch{return reply(503,{error:'Billing unavailable. No charge was requested.'});}
});
