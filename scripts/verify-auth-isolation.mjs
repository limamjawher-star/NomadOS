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
 const insert=await a.from('expenses').insert({user_id:owner,date:'2026-11-29',description:'Disposable isolation fixture',category:'Other',amount:1,currency:'USD',amount_usd:1}).select('id').single();assert.ok(!insert.error&&insert.data?.id,'Owner insert');id=insert.data.id;
 const request=await a.from('account_deletion_requests').insert({user_id:owner}).select('user_id').single();assert.ok(!request.error&&request.data?.user_id===owner,'Own deletion request');
 const hidden=await b.from('account_deletion_requests').select('user_id').eq('user_id',owner);assert.ok(!hidden.error&&hidden.data?.length===0,'Foreign request hidden');
 const canceled=await a.from('account_deletion_requests').delete().eq('user_id',owner).select('user_id');assert.ok(!canceled.error&&canceled.data?.length===1,'Own cancellation');
 const own=await a.from('expenses').select('id').eq('id',id);assert.equal(own.data?.length,1);
 const foreign=await b.from('expenses').select('id').eq('id',id);assert.ok(foreign.error||foreign.data?.length===0,'Foreign read blocked');
 const edit=await b.from('expenses').update({description:'foreign'}).eq('id',id).select('id');assert.ok(edit.error||edit.data?.length===0,'Foreign write blocked');
 const publicRead=await anon.from('expenses').select('id').eq('id',id);assert.ok(publicRead.error||publicRead.data?.length===0,'Anonymous read blocked');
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
