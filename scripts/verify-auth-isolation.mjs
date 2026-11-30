// Explicit opt-in, dedicated confirmed disposable accounts in a TEST project only.
import assert from 'node:assert/strict';
import {createHmac} from 'node:crypto';
import {createClient} from '@supabase/supabase-js';
const env=process.env;
assert.equal(env.NOMADOS_TEST_ISOLATION,'YES','Use an isolated test project and disposable accounts only.');
const url=env.NOMADOS_TEST_URL,key=env.NOMADOS_TEST_PUBLIC_KEY;
assert.ok(url&&key,'Public key required');
const origin=new URL(url);const local=origin.origin==='http://127.0.0.1:54321';
let legacyAnon=false;try{legacyAnon=JSON.parse(Buffer.from(key.split('.')[1],'base64url')).role==='anon';}catch{}
assert.ok(key.startsWith('sb_publishable_')||(local&&legacyAnon),'Public key only');
assert.notEqual(new URL(url).hostname,'xsqvfymsajjudbncezbn.supabase.co','Do not run against production');
const make=()=>createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false}});
const a=make(),b=make(),anon=make();let owner,id,path;
if(local&&env.NOMADOS_LOCAL_SERVICE_KEY){
 const admin=createClient(url,env.NOMADOS_LOCAL_SERVICE_KEY,{auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false}});
 for(const suffix of ['A','B']){const r=await admin.auth.admin.createUser({email:env['NOMADOS_TEST_EMAIL_'+suffix],password:env['NOMADOS_TEST_PASSWORD_'+suffix],email_confirm:true});assert.ok(!r.error&&r.data.user,'Local fixture creation failed');}
}
try{
 for(const [client,suffix] of [[a,'A'],[b,'B']]){
  const r=await client.auth.signInWithPassword({email:env['NOMADOS_TEST_EMAIL_'+suffix],password:env['NOMADOS_TEST_PASSWORD_'+suffix]});
  assert.ok(!r.error&&r.data.user?.email_confirmed_at,'Confirmed test account required');
 }
 const ar=await a.auth.getUser(),br=await b.auth.getUser();
 owner=ar.data.user?.id;assert.ok(owner&&br.data.user?.id&&owner!==br.data.user.id,'Distinct accounts required');
 const ownProfile=await a.from('profiles').select('id').eq('id',owner);assert.equal(ownProfile.data?.length,1,'Owner profile auto-synced');
 const foreignProfile=await b.from('profiles').select('id').eq('id',owner);assert.ok(foreignProfile.error||foreignProfile.data?.length===0,'Foreign profile hidden');
 const insert=await a.from('expenses').insert({user_id:owner,date:'2026-11-29',description:'Disposable isolation fixture',category:'Other',amount:1,currency:'USD',amount_usd:1}).select('id').single();assert.ok(!insert.error&&insert.data?.id,'Owner insert');id=insert.data.id;
 const request=await a.from('account_deletion_requests').insert({user_id:owner}).select('user_id').single();assert.ok(!request.error&&request.data?.user_id===owner,'Own deletion request');
 const hidden=await b.from('account_deletion_requests').select('user_id').eq('user_id',owner);assert.ok(!hidden.error&&hidden.data?.length===0,'Foreign request hidden');
 const canceled=await a.from('account_deletion_requests').delete().eq('user_id',owner).select('user_id');assert.ok(!canceled.error&&canceled.data?.length===1,'Own cancellation');
 const own=await a.from('expenses').select('id').eq('id',id);assert.equal(own.data?.length,1);
 const foreign=await b.from('expenses').select('id').eq('id',id);assert.ok(foreign.error||foreign.data?.length===0,'Foreign read blocked');
 const edit=await b.from('expenses').update({description:'foreign'}).eq('id',id).select('id');assert.ok(edit.error||edit.data?.length===0,'Foreign write blocked');
 const publicRead=await anon.from('expenses').select('id').eq('id',id);assert.ok(publicRead.error||publicRead.data?.length===0,'Anonymous read blocked');
 if(local&&env.NOMADOS_TEST_EXTENDED==='YES'){
  // Actual PostgREST calls with two confirmed disposable accounts. Never run on production.
  const otherId=br.data.user.id;
  const cp=await a.from('community_profiles').upsert({user_id:owner,display_name:'CI fixture A',home_city:'Tunis',country_code:'TN'}).select('is_discoverable').single();
  assert.ok(!cp.error&&cp.data?.is_discoverable===false,'Private profile default');
  const hiddenCommunity=await b.from('community_profiles').select('user_id').eq('user_id',owner);
  assert.ok(!hiddenCommunity.error&&hiddenCommunity.data.length===0,'Private profile hidden');
  const opt=await a.from('community_profiles').upsert({user_id:owner,display_name:'CI fixture A',is_discoverable:true}).select('user_id').single();
  assert.ok(!opt.error&&opt.data?.user_id===owner,'Profile upsert opt-in');
  const visible=await b.from('community_profiles').select('user_id').eq('user_id',owner);
  assert.ok(!visible.error&&visible.data.length===1,'Opted-in profile visible');
  const eventDate=new Date(Date.now()+86400000*7).toISOString().slice(0,10);
  const event=await a.from('community_events').insert({host_id:owner,host_name:'CI fixture A',title:'Disposable CI meetup',city:'Tunis',country_code:'TN',venue:'Test location only',event_date:eventDate,event_time:'12:00',category:'Coworking',max_attendees:2}).select('id').single();
  assert.ok(!event.error&&event.data?.id,'Host event creation');
  const eventId=event.data.id;
  const publicEvents=await anon.from('community_events').select('id').eq('id',eventId);
  assert.ok(publicEvents.error||publicEvents.data?.length===0,'Guest access denied');
  const hostJoin=await a.from('community_rsvps').upsert({event_id:eventId,user_id:owner,status:'going'},{onConflict:'event_id,user_id'});
  assert.ok(!hostJoin.error,'Host RSVP');
  const guestJoin=await b.from('community_rsvps').upsert({event_id:eventId,user_id:otherId,status:'going'},{onConflict:'event_id,user_id'});
  assert.ok(!guestJoin.error,'Member RSVP');
  const repeat=await b.from('community_rsvps').upsert({event_id:eventId,user_id:otherId,status:'going'},{onConflict:'event_id,user_id'});
  assert.ok(!repeat.error,'Repeat RSVP idempotent');
  const attendance=await a.from('community_rsvps').select('user_id').eq('event_id',eventId);
  assert.ok(!attendance.error&&attendance.data.length===2,'Two RSVPs');
  const foreignCancel=await b.from('community_events').update({status:'cancelled'}).eq('id',eventId).select('id');
  assert.ok(!foreignCancel.error&&foreignCancel.data.length===0,'Host-only cancellation');
  const report=await b.from('community_reports').insert({reporter_id:otherId,target_type:'event',target_id:eventId,reason:'other',details:'CI fixture report'}).select('id').single();
  assert.ok(!report.error&&report.data?.id,'Report submission');
  const hiddenReport=await a.from('community_reports').select('id').eq('id',report.data.id);
  assert.ok(!hiddenReport.error&&hiddenReport.data.length===0,'Report isolation');
  const leave=await b.from('community_rsvps').delete().eq('event_id',eventId).eq('user_id',otherId).select('user_id');
  assert.ok(!leave.error&&leave.data.length===1,'Leave meetup');
  const cancel=await a.from('community_events').update({status:'cancelled'}).eq('id',eventId).select('id').single();
  assert.ok(!cancel.error&&cancel.data?.id===eventId,'Host cancellation');
  const rejoin=await b.from('community_rsvps').upsert({event_id:eventId,user_id:otherId,status:'going'},{onConflict:'event_id,user_id'});
  assert.ok(rejoin.error,'Cancelled meetup rejects RSVP');
  const optOut=await a.from('community_profiles').update({is_discoverable:false}).eq('user_id',owner).select('user_id').single();
  assert.ok(!optOut.error,'Opt-out');
  const hiddenAgain=await b.from('community_profiles').select('user_id').eq('user_id',owner);
  assert.ok(!hiddenAgain.error&&hiddenAgain.data.length===0,'Opt-out removes directory visibility');
  const forbiddenModeration=await b.rpc('community_moderation_console',{p_actor:owner,p_action:'community_reports',p_offset:0});
  assert.ok(forbiddenModeration.error,'Client moderation RPC denied');
  console.log('Real local Community API: profile privacy, meetup, RSVP, reporting and cancellation passed');
  const second=make();try{
   const session=await second.auth.signInWithPassword({email:env.NOMADOS_TEST_EMAIL_A,password:env.NOMADOS_TEST_PASSWORD_A});assert.ok(!session.error,'Second session login');
   const base=await a.from('expenses').select('id,updated_at').eq('id',id).single();assert.ok(!base.error&&base.data,'Read original revision');
   const remote=await second.from('expenses').update({description:'Second device fixture'}).eq('id',id).eq('updated_at',base.data.updated_at).select('updated_at').single();assert.ok(!remote.error&&remote.data,'Second session conditional write');
   assert.notEqual(remote.data.updated_at,base.data.updated_at,'Server revision advanced');
   const stale=await a.from('expenses').update({description:'Stale device fixture'}).eq('id',id).eq('updated_at',base.data.updated_at).select('id');assert.ok(!stale.error&&stale.data.length===0,'Stale write rejected by conditional filter');
   const latest=await a.from('expenses').select('description').eq('id',id).single();assert.equal(latest.data?.description,'Second device fixture','Remote change preserved');
   const settings=await a.from('finance_settings').insert({user_id:owner,monthly_budget:100}).select('revision').single();assert.ok(!settings.error&&settings.data?.revision===1,'Create settings revision');
   const revise=await second.from('finance_settings').update({monthly_budget:120,revision:2}).eq('user_id',owner).eq('revision',1).select('revision').single();assert.ok(!revise.error&&revise.data?.revision===2,'Second session updated settings');
   const oldSettings=await a.from('finance_settings').update({monthly_budget:500,revision:2}).eq('user_id',owner).eq('revision',1).select('revision');assert.ok(!oldSettings.error&&oldSettings.data.length===0,'Stale settings rejected');
   const badRevision=await a.from('finance_settings').update({monthly_budget:500,revision:2}).eq('user_id',owner).select('revision');assert.ok(badRevision.error,'Invalid revision rejected by trigger');
   const actual=await a.from('finance_settings').select('monthly_budget').eq('user_id',owner).single();assert.equal(actual.data?.monthly_budget,120,'Settings preserved');
   const ticket=await a.from('support_tickets').insert({user_id:owner,category:'technical',subject:'Disposable fixture ticket',message:'Harmless integration test request'}).select('id').single();assert.ok(!ticket.error&&ticket.data?.id,'Owner support creation');
   const foreignTicket=await b.from('support_tickets').select('id').eq('id',ticket.data.id);assert.ok(!foreignTicket.error&&foreignTicket.data.length===0,'Foreign ticket hidden');
   const foreignSettings=await b.from('finance_settings').select('user_id').eq('user_id',owner);assert.ok(!foreignSettings.error&&foreignSettings.data.length===0,'Foreign finance settings hidden');
   const ticketClose=await a.from('support_tickets').update({status:'closed'}).eq('id',ticket.data.id).select('id');assert.ok(ticketClose.error,'Customer cannot close via privileged write');
   const duplicate=await a.from('support_tickets').insert({user_id:owner,category:'technical',subject:'Duplicate fixture ticket',message:'Harmless duplicate test request'});assert.equal(duplicate.error?.code,'23505','Ticket daily quota enforced');
   for(const table of ['operations_admins','operations_audit','deletion_reviews','billing_subscriptions','sandbox_checkout_intents','billing_event_receipts']){
    const r=await a.from(table).select('*').limit(1);assert.ok(r.error||r.data.length===0,'Privileged table denied: '+table);
   }
   const rpc=await a.rpc('operations_console',{p_actor:owner,p_action:'overview'});assert.ok(rpc.error,'Direct operations RPC denied');
   console.log('Real local two-session stale-write, revision, support and privileged API isolation: passed');
  }finally{await second.auth.signOut({scope:'local'});}
 }
 path=owner+'/vault/'+crypto.randomUUID()+'.pdf';const bytes=new TextEncoder().encode('%PDF-1.4\n% harmless isolation fixture\n%%EOF');
 const upload=await a.storage.from('documents').upload(path,bytes,{contentType:'application/pdf',upsert:false});assert.ok(!upload.error,'Owner upload');
 const download=await a.storage.from('documents').download(path);assert.ok(!download.error&&download.data,'Owner download');
 const denied=await b.storage.from('documents').download(path);assert.ok(denied.error&&!denied.data,'Foreign download blocked');
 const publicFile=await anon.storage.from('documents').download(path);assert.ok(publicFile.error&&!publicFile.data,'Anonymous download blocked');
 await b.storage.from('documents').remove([path]);
 const still=await a.storage.from('documents').download(path);assert.ok(!still.error&&still.data,'Foreign delete did not remove file');
 const gone=await a.storage.from('documents').remove([path]);assert.ok(!gone.error,'Owner removal');const check=await a.storage.from('documents').download(path);assert.ok(check.error&&!check.data,'Removal verified');path=undefined;
 if(local&&env.NOMADOS_TEST_MFA==='YES'){
  const enrollment=await a.auth.mfa.enroll({factorType:'totp',friendlyName:'CI fixture'});assert.ok(!enrollment.error&&enrollment.data,'TOTP enrollment');
  const factorId=enrollment.data.id,secret=enrollment.data.totp.secret;
  const totp=()=>{let bits=0,value=0;const bytes=[];for(const char of secret.toUpperCase().replace(/=+$/,'')){const n='ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'.indexOf(char);assert.ok(n>=0);value=(value<<5)|n;bits+=5;if(bits>=8){bytes.push((value>>>(bits-8))&255);bits-=8;}}const count=Buffer.alloc(8);count.writeBigUInt64BE(BigInt(Math.floor(Date.now()/30000)));const hash=createHmac('sha1',Buffer.from(bytes)).update(count).digest();return String((hash.readUInt32BE(hash[19]&15)&0x7fffffff)%1000000).padStart(6,'0');};
  const verify=await a.auth.mfa.challengeAndVerify({factorId,code:totp()});assert.ok(!verify.error,'TOTP verify');
  const gate=await a.rpc('nomados_mfa_session_allowed');assert.equal(gate.data,true,'AAL2 allowed');
  const read=await a.from('expenses').select('id').eq('id',id);assert.equal(read.data?.length,1,'AAL2 owner read');
  const low=make();try{
   const login=await low.auth.signInWithPassword({email:env.NOMADOS_TEST_EMAIL_A,password:env.NOMADOS_TEST_PASSWORD_A});assert.ok(!login.error,'Password-only login');
   const blocked=await low.rpc('nomados_mfa_session_allowed');assert.equal(blocked.data,false,'Password-only enrolled session blocked');
   const deniedRow=await low.from('expenses').select('id').eq('id',id);assert.ok(deniedRow.error||deniedRow.data?.length===0,'AAL1 row denied');
   const protectedPath=owner+'/vault/'+crypto.randomUUID()+'.pdf';
   const deniedUpload=await low.storage.from('documents').upload(protectedPath,bytes,{contentType:'application/pdf'});assert.ok(deniedUpload.error,'AAL1 upload denied');
   const highUpload=await a.storage.from('documents').upload(protectedPath,bytes,{contentType:'application/pdf'});assert.ok(!highUpload.error,'AAL2 upload');path=protectedPath;
   const deniedDownload=await low.storage.from('documents').download(path);assert.ok(deniedDownload.error&&!deniedDownload.data,'AAL1 download denied');
   const highDelete=await a.storage.from('documents').remove([path]);assert.ok(!highDelete.error,'AAL2 cleanup');path=undefined;
   const other=await b.rpc('nomados_mfa_session_allowed');assert.equal(other.data,true,'Unenrolled account allowed');
  }finally{await low.auth.signOut({scope:'local'});}
  const removed=await a.auth.mfa.unenroll({factorId});assert.ok(!removed.error,'TOTP removal');await a.auth.refreshSession();
  console.log('Real local TOTP and AAL access protection: passed');
 }
 console.log('Disposable account isolation: passed');
}finally{
 if(path)await a.storage.from('documents').remove([path]);
 if(id){const r=await a.from('expenses').update({deleted_at:new Date().toISOString()}).eq('id',id).eq('user_id',owner).select('id');if(r.error||r.data?.length!==1)console.warn('Test expense cleanup unconfirmed.');}
 await Promise.allSettled([a.auth.signOut({scope:'local'}),b.auth.signOut({scope:'local'})]);
}
