import {MAX_BYTES,parseRequest,guidance} from './contract.ts';
const cors={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Methods':'POST, OPTIONS','Access-Control-Allow-Headers':'authorization, apikey, content-type, x-client-info','Cache-Control':'no-store','Content-Type':'application/json'};
const reply=(status:number,data:unknown)=>new Response(JSON.stringify(data),{status,headers:cors});
async function boundedBody(req:Request){
 const reader=req.body?.getReader();if(!reader)throw Error('Missing body');
 const decoder=new TextDecoder();let text='',size=0;
 try{while(true){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>MAX_BYTES){await reader.cancel();throw Error('Too large');}text+=decoder.decode(value,{stream:true});}return JSON.parse(text+decoder.decode());}finally{reader.releaseLock();}
}
Deno.serve(async req=>{
 if(req.method==='OPTIONS')return new Response(null,{status:204,headers:cors});
 if(req.method!=='POST')return reply(405,{error:'POST required'});
 const token=req.headers.get('authorization')||'';
 if(!/^Bearer [A-Za-z0-9._-]{20,4096}$/.test(token))return reply(401,{error:'Sign in required'});
 const url=Deno.env.get('SUPABASE_URL'),anon=Deno.env.get('SUPABASE_ANON_KEY'),service=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
 if(!url||!anon||!service)return reply(503,{error:'Cloud assistant unavailable'});
 try{
  const auth=await fetch(url+'/auth/v1/user',{headers:{apikey:anon,Authorization:token},signal:AbortSignal.timeout(5000)});
  if(!auth.ok)return reply(401,{error:'Sign in required'});
  const user=await auth.json();
  if(typeof user.id!=='string'||!/^[0-9a-f-]{36}$/i.test(user.id)||user.is_anonymous===true||!user.email_confirmed_at)return reply(403,{error:'Confirmed account required'});
 const mfa=await fetch(url+'/rest/v1/rpc/nomados_mfa_session_allowed',{method:'POST',headers:{apikey:anon,Authorization:token,'Content-Type':'application/json'},body:'{}',signal:AbortSignal.timeout(5000)});
 if(!mfa.ok)return reply(503,{error:'Session security check unavailable'});
 if(await mfa.json()!==true)return reply(403,{error:'Two-step verification required'});
  const key=Deno.env.get('GEMINI_API_KEY'),model=Deno.env.get('NOMADOS_AI_MODEL');
  if(Deno.env.get('NOMADOS_AI_ENABLED')!=='true'||!key||!model||!/^gemini-[a-z0-9.-]{1,60}$/.test(model))return reply(503,{error:'Cloud AI is not enabled. Local planning tools are available.'});
  if(!req.headers.get('content-type')?.startsWith('application/json'))return reply(415,{error:'JSON required'});
  let body;try{body=parseRequest(await boundedBody(req));}catch{return reply(400,{error:'Invalid or oversized request'});}
  if(!body)return reply(400,{error:'Invalid request or missing consent'});
  const entitlement=await fetch(url+'/rest/v1/rpc/has_live_pro',{method:'POST',headers:{apikey:service,Authorization:'Bearer '+service,'Content-Type':'application/json'},body:JSON.stringify({p_user:user.id}),signal:AbortSignal.timeout(5000)});
  if(!entitlement.ok)return reply(503,{error:'Subscription verification unavailable'});
  if(await entitlement.json()!==true)return reply(403,{error:'Active Pro subscription required'});
  const quota=await fetch(url+'/rest/v1/rpc/reserve_pro_ai_request',{method:'POST',headers:{apikey:service,Authorization:'Bearer '+service,'Content-Type':'application/json'},body:JSON.stringify({p_user:user.id}),signal:AbortSignal.timeout(5000)});
  if(!quota.ok)return reply(503,{error:'Usage control unavailable; no AI request sent'});
  if(await quota.json()!==true)return reply(429,{error:'Daily or shared monthly beta limit reached'});
  const result=await fetch('https://generativelanguage.googleapis.com/v1beta/models/'+model+':generateContent',{method:'POST',headers:{'x-goog-api-key':key,'Content-Type':'application/json'},body:JSON.stringify({systemInstruction:{parts:[{text:guidance}]},contents:[{role:'user',parts:[{text:JSON.stringify({topic:body.topic,question:body.question,context:body.context})}]}],generationConfig:{temperature:0.2,maxOutputTokens:600,candidateCount:1}}),signal:AbortSignal.timeout(20000)});
  if(!result.ok)return reply(502,{error:'AI provider unavailable. Attempt counted; no automatic retry.'});
  const data=await result.json();
  const answer=data.candidates?.[0]?.content?.parts?.filter((p:{text?:string;thought?:boolean})=>typeof p.text==='string'&&!p.thought).map((p:{text:string})=>p.text).join('\n').trim();
  if(typeof answer!=='string'||!answer)return reply(502,{error:'No usable AI response. Attempt counted.'});
  return reply(200,{answer:answer.slice(0,4000)});
 }catch{return reply(503,{error:'Cloud assistant unavailable. No automatic retry.'});}
});
