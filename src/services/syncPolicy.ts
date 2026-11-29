import type { SyncRecord } from '../lib/db';

export type Snapshot = SyncRecord & Record<string, unknown>;
export const payloadFields = {
  trips: ['city','country','country_code','arrival_date','departure_date','accommodation_status','housing_cost_usd','visa_type','timezone','cover_url','notes'],
  schengen_stays: ['country','country_code','entry_date','exit_date','notes'],
  expenses: ['date','description','category','amount','currency','amount_usd','is_deductible','notes','receipt_url'],
  income_streams: ['source','type','monthly_amount_usd','currency','original_amount','client_country','taxable','notes'],
  financial_goals: ['title','target_usd','current_usd','deadline','category','image_url'],
  tax_presence: ['country','country_code','days_spent','year','max_safe_days','max_days_allowed','tax_residency_risk','notes'],
} as const;
export type SyncTable = keyof typeof payloadFields;
export function owned(row: Pick<SyncRecord,'user_id'> | undefined, userId: string): boolean {
  return !!row && row.user_id === userId;
}
export function payload(table: SyncTable, row: Snapshot) {
  return Object.fromEntries(['id','user_id','created_at','updated_at','deleted_at',...payloadFields[table]].map(key=>[key,row[key]??null]));
}
export function sameContent(table: SyncTable, a: Snapshot, b: Snapshot): boolean {
  return a.id===b.id && a.user_id===b.user_id && (a.deleted_at===b.deleted_at || (!!a.deleted_at && !!b.deleted_at)) &&
    payloadFields[table].every(key => (a[key]??null)===(b[key]??null));
}
export function canAcknowledge(table: SyncTable, current: Snapshot | undefined, sent: Snapshot, userId: string): boolean {
  return !!current && owned(current,userId) && owned(sent,userId) && current.updated_at===sent.updated_at && current.sync_status===sent.sync_status && sameContent(table,current,sent);
}
export function canPull(current: Snapshot | undefined, incoming: Snapshot, userId: string): boolean {
  if (!owned(incoming,userId)) return false;
  if (!current) return true;
  if (!owned(current,userId) || current.sync_status!=='synced') return false;
  return compareServerVersions(incoming.updated_at,current.updated_at)>=0;
}

// Compare exact server timestamp, never a device wall clock. Older queued edits without a base need review.
export function baseVersion(row:SyncRecord){return row.sync_status==='synced'?row.updated_at:row.base_updated_at;}
export function canPushUpdate(sent:Snapshot,remote:Snapshot,userId:string){
 return owned(sent,userId)&&owned(remote,userId)&&sent.id===remote.id&&sent.sync_status!=='pending_insert'&&!!sent.base_updated_at&&sent.base_updated_at===remote.updated_at&&!remote.deleted_at;
}
export function afterAcknowledgedEdit(current:Snapshot,remote:Snapshot){
 return {...current,created_at:remote.created_at,base_updated_at:remote.updated_at,sync_status:current.deleted_at?'pending_delete':'pending_update'} as Snapshot;
}

// PostgreSQL timestamps may contain microseconds; Date.parse truncates them.
export function compareServerVersions(a:string,b:string){
 const x=Date.parse(a),y=Date.parse(b);if(!Number.isFinite(x)||!Number.isFinite(y))return -1;
 if(x!==y)return x-y;
 const fraction=(v:string)=>Number((v.match(/:\d{2}\.(\d+)(?:Z|[+-]\d{2}:\d{2})$/)?.[1]||'').padEnd(6,'0').slice(0,6));
 return fraction(a)-fraction(b);
}
