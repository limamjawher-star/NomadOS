import {supabase} from '../../lib/supabase';
export const EXPORT_SOURCES=[
 ['profiles','id','id'],['trips','user_id','id'],['schengen_stays','user_id','id'],['expenses','user_id','id'],['income_streams','user_id','id'],['financial_goals','user_id','id'],['tax_presence','user_id','id'],['relocation_plans','user_id','user_id'],['finance_settings','user_id','user_id'],['vault_documents','user_id','id'],['reminder_settings','user_id','user_id'],['account_deletion_requests','user_id','user_id'],['support_tickets','user_id','id']
] as const;
export type Row=Record<string,unknown>;
export const PAGE_SIZE=100,MAX_ROWS=5000,MAX_BYTES=10*1024*1024;
export function validatePage(rows:unknown,owner:string,ownerKey:string,idKey:string,previous:string|undefined):Row[]{
 if(!Array.isArray(rows)||rows.length>PAGE_SIZE)throw Error('Invalid export response.');
 let last=previous;
 for(const row of rows){if(!row||typeof row!=='object'||row[ownerKey]!==owner||typeof row[idKey]!=='string'||(last!==undefined&&row[idKey]<=last))throw Error('Export ownership or ordering mismatch.');last=row[idKey];}
 return rows;
}
async function verify(owner:string){
 const a=await supabase.auth.getUser();if(a.error||a.data.user?.id!==owner||!a.data.user.email_confirmed_at||a.data.user.is_anonymous)throw Error('Verified account required.');
 const gate=await supabase.rpc('nomados_mfa_session_allowed');if(gate.error||gate.data!==true)throw Error('Session security verification required.');
 return a.data.user;
}
export async function collectCloudExport(owner:string,signal:AbortSignal,progress:(label:string)=>void){
 const start=new Date().toISOString(),user=await verify(owner),records:Record<string,Row[]>={};let count=0,bytes=0;
 const active=()=>{if(signal.aborted)throw Error('Export canceled.');};
 for(const [table,ownerKey,idKey] of EXPORT_SOURCES){
  active();progress(table.replace(/_/g,' '));const rows:Row[]=[];let cursor:string|undefined;
  while(true){active();let q=supabase.from(table).select('*').eq(ownerKey,owner).order(idKey,{ascending:true}).limit(PAGE_SIZE);if(cursor)q=q.gt(idKey,cursor);
   const r=await q.abortSignal(signal);if(r.error)throw Error('Could not export '+table+'. No partial file was produced.');
   const page=validatePage(r.data,owner,ownerKey,idKey,cursor);if(!page.length)break;
   count+=page.length;bytes+=new TextEncoder().encode(JSON.stringify(page)).length;if(count>MAX_ROWS||bytes>MAX_BYTES)throw Error('Export exceeds the beta safety limit. Use operator-assisted export when available.');
   rows.push(...page);cursor=page[page.length-1][idKey] as string;
   // Continue until empty, even when a server-side row cap is lower than PAGE_SIZE.
  }
  records[table]=rows;
 }
 active();await verify(owner);active();
 const result={version:2,startedAt:start,finishedAt:new Date().toISOString(),account:{id:owner,email:user.email,preferences:user.user_metadata?.nomados_preferences??{}},records,scope:'Cloud workspace rows and document metadata. Not a transactional snapshot. Excludes file contents, pending local edits, provider billing records, security secrets and backups.'};
 const json=JSON.stringify(result,null,2);if(new TextEncoder().encode(json).length>MAX_BYTES)throw Error('Export exceeds the beta file-size limit.');return json;
}
export function downloadJson(json:string){const url=URL.createObjectURL(new Blob([json],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download='nomados-cloud-workspace.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
