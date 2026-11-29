import {supabase} from '../../lib/supabase';
import {validateFile,validMetadata,vaultPath,type VaultDocument} from './vaultModel';
async function ownerCheck(owner:string){const r=await supabase.auth.getUser();if(r.error||r.data.user?.id!==owner)throw Error('Sign in again.');}
const bucket=()=>supabase.storage.from('documents');
export async function listDocuments(owner:string){
 await ownerCheck(owner);const all:VaultDocument[]=[];
 for(let offset=0;;offset+=100){const r=await supabase.from('vault_documents').select('*').eq('user_id',owner).order('created_at',{ascending:false}).order('id').range(offset,offset+99);if(r.error)throw r.error;const rows=r.data as VaultDocument[];if(rows.some(d=>d.user_id!==owner))throw Error('Unexpected owner.');all.push(...rows);if(rows.length<100)return all;}
}
export async function uploadDocument(owner:string,file:File,label:string,category:VaultDocument['category'],expiry:string){
 if(!validMetadata(label,category,expiry))throw Error('Enter valid document details.');
 const mime=await validateFile(file),id=crypto.randomUUID(),path=vaultPath(owner,id,mime);
 await ownerCheck(owner);
 const row=await supabase.from('vault_documents').insert({id,user_id:owner,label:label.trim(),category,expiry_date:expiry||null,mime_type:mime,size_bytes:file.size}).select('id').single();
 if(row.error||row.data?.id!==id)throw Error('Document record not confirmed. Reload before retrying.');
 await ownerCheck(owner);
 const upload=await bucket().upload(path,file,{contentType:mime,cacheControl:'0',upsert:false});
 if(upload.error)throw Error('Upload not confirmed. A pending record may remain; reload to review.');
 await ownerCheck(owner);
 const ready=await supabase.from('vault_documents').update({status:'ready'}).eq('user_id',owner).eq('id',id).eq('status','pending').select('id').single();
 if(ready.error||ready.data?.id!==id)throw Error('File may exist but status was not confirmed. Reload to review pending records.');
}
export async function downloadDocument(owner:string,d:VaultDocument){
 if(d.user_id!==owner||d.status!=='ready')throw Error('File not ready.');
 await ownerCheck(owner);const r=await bucket().download(vaultPath(owner,d.id,d.mime_type));if(r.error||!r.data)throw Error('Download failed.');
 await ownerCheck(owner);const u=URL.createObjectURL(new Blob([r.data],{type:'application/octet-stream'}));const a=document.createElement('a');a.href=u;a.download='nomados-'+d.id+'.'+d.mime_type.split('/')[1].replace('jpeg','jpg');a.click();setTimeout(()=>URL.revokeObjectURL(u),1000);
}
export async function removeDocument(owner:string,d:VaultDocument){
 if(d.user_id!==owner)throw Error('Unexpected owner.');
 if(d.status==='pending'&&Date.now()-Date.parse(d.created_at)<15*60*1000)throw Error('Pending upload may still be running. Try again after 15 minutes.');
 await ownerCheck(owner);const path=vaultPath(owner,d.id,d.mime_type);const r=await bucket().remove([path]);if(r.error)throw Error('File deletion was not confirmed. Metadata retained.');
 const list=await bucket().list(owner+'/vault',{search:path.split('/').pop()!,limit:100});if(list.error||list.data?.some(x=>x.name===path.split('/').pop()))throw Error('Could not confirm file removal. Metadata retained.');
 await ownerCheck(owner);const gone=await supabase.from('vault_documents').delete().eq('user_id',owner).eq('id',d.id).select('id').maybeSingle();if(gone.error||gone.data?.id!==d.id)throw Error('File removed but record deletion not confirmed. Reload to review.');
}
