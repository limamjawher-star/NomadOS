import {parseOperation,hasAal2,isModerationAction} from './contract.ts';
import {handleCors} from '../_shared/cors.ts';
Deno.serve(async req=>{
 const corsCheck=handleCors(req,Deno.env.get('NOMADOS_ALLOWED_ORIGINS'));
 if(corsCheck.blocked)return corsCheck.blocked;
 if(corsCheck.preflight)return corsCheck.preflight;
 const reply=(status:number,data:unknown)=>new Response(JSON.stringify(data),{status,headers:corsCheck.headers});
 if(req.method!=='POST')return reply(405,{error:'POST required'});
 const token=req.headers.get('authorization')||'',url=Deno.env.get('SUPABASE_URL'),anon=Deno.env.get('SUPABASE_ANON_KEY'),service=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
 if(!/^Bearer [A-Za-z0-9._-]{20,4096}$/.test(token))return reply(401,{error:'Sign in required'});
 if(!url||!anon||!service)return reply(503,{error:'Operations unavailable'});
 try{
 const auth=await fetch(url+'/auth/v1/user',{headers:{apikey:anon,Authorization:token},signal:AbortSignal.timeout(5000)});
 if(!auth.ok)return reply(401,{error:'Sign in required'});
 const user=await auth.json();if(!/^[0-9a-f-]{36}$/i.test(user.id)||!user.email_confirmed_at||user.is_anonymous||!hasAal2(token))return reply(403,{error:'Confirmed administrator MFA required'});
 const reader=req.body?.getReader();if(!reader)return reply(400,{error:'Invalid input'});const chunks:Uint8Array[]=[];let size=0;
 try{while(true){const r=await reader.read();if(r.done)break;size+=r.value.byteLength;if(size>8192){await reader.cancel();return reply(413,{error:'Request too large'});}chunks.push(r.value);}}finally{reader.releaseLock();}
 const bytes=new Uint8Array(size);let pos=0;for(const x of chunks){bytes.set(x,pos);pos+=x.byteLength;}
 const action=parseOperation(JSON.parse(new TextDecoder().decode(bytes)));if(!action)return reply(400,{error:'Invalid action'});
 const r=await fetch(url+'/rest/v1/rpc/'+(isModerationAction(action.p_action)?'community_moderation_console':'operations_console'),{method:'POST',headers:{apikey:service,Authorization:'Bearer '+service,'Content-Type':'application/json'},body:JSON.stringify({...action,p_actor:user.id}),signal:AbortSignal.timeout(10000)});
 if(!r.ok)return reply(503,{error:'Operations unavailable'});const result=await r.json();if(result===null)return reply(403,{error:'Action not permitted or state changed'});
 return reply(200,{result});
 }catch{return reply(503,{error:'Operation not confirmed. Reload before retrying.'});}
});
