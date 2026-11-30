import { db, type SyncRecord } from '../lib/db';
import type { Table } from 'dexie';
import { supabase, isSupabaseConfigured } from '../lib/supabase';
import { canAcknowledge, canPull, owned, payload, sameContent, canPushUpdate, afterAcknowledgedEdit, type Snapshot, type SyncTable } from './syncPolicy';

export type SyncState = { phase: 'idle'|'syncing'|'offline'|'synced'|'attention'; pending: number };
const tables = [
  { name: 'trips', local: db.trips },
  { name: 'schengen_stays', local: db.schengenStays },
  { name: 'expenses', local: db.expenses },
  { name: 'income_streams', local: db.income },
  { name: 'financial_goals', local: db.goals },
  { name: 'tax_presence', local: db.taxPresence },
] as const;
type Local = Table<SyncRecord, string>;
// Every network operation is bound to the current authenticated owner.
async function active(userId: string) {
  if (!isSupabaseConfigured || !navigator.onLine) return false;
  const {data,error} = await supabase.auth.getSession();
  return !error && data.session?.user.id===userId;
}
async function acknowledge(name: SyncTable, local: Local, sent: Snapshot, remote: Snapshot, userId: string) {
  if (!owned(remote,userId) || remote.id!==sent.id) throw new Error('Unconfirmed write');
  await db.transaction('rw',local,async()=>{
    const current = await local.get(sent.id) as unknown as Snapshot | undefined;
    if (canAcknowledge(name,current,sent,userId)) {
      await (local as any).put({...payload(name,remote),sync_status:'synced'});
    } else if (current && owned(current,userId) && current.sync_status!=='synced' && (current.base_updated_at===sent.base_updated_at || sent.sync_status==='pending_insert'&&current.sync_status==='pending_insert')) {
      await (local as any).put(afterAcknowledgedEdit(current,remote));
    }
  });
}
async function push(name: SyncTable, local: Local, userId: string) {
  let failed=false;
  const pending=await local.where('user_id').equals(userId).filter(row=>row.sync_status!=='synced').toArray() as unknown as Snapshot[];
  for (const sent of pending) {
    if (!await active(userId)) return true;
    try {
      const existing=await supabase.from(name).select('*').eq('id',sent.id).eq('user_id',userId).maybeSingle();
      if (existing.error) throw existing.error;
      const remote=existing.data as Snapshot|null;
      if (remote && !owned(remote,userId)) throw new Error('Owner mismatch');
      // Retry a write that was already applied but not acknowledged locally.
      if (remote && sameContent(name,remote,sent)) { await acknowledge(name,local,sent,remote,userId); continue; }
      if (remote && !canPushUpdate(sent,remote,userId)) throw new Error('Remote conflict or unknown base version');
      if (!await active(userId)) return true;
      let result;
      if (sent.sync_status==='pending_insert' && !remote) {
        result=await supabase.from(name).insert(payload(name,sent)).select('*').single();
      } else if (remote) {
        if (sent.sync_status==='pending_insert') throw new Error('Insert collision');
        const {id,user_id,created_at,...fields}=payload(name,sent);
        result=await supabase.from(name).update(fields).eq('id',id).eq('user_id',userId).eq('updated_at',remote.updated_at).select('*').single();
      } else {
        // A hidden/deleted/missing row is not a confirmed deletion. Keep the outbox.
        throw new Error('Remote row unavailable');
      }
      if (result.error || !result.data) throw new Error('Write not acknowledged');
      if (!await active(userId)) return true;
      await acknowledge(name,local,sent,result.data as Snapshot,userId);
    } catch { failed=true; }
  }
  return failed;
}
async function pull(name: SyncTable, local: Local, userId: string) {
  const pageSize=100;
  let cursor: string|undefined;
  for (;;) {
    if (!await active(userId)) return true;
    let query=supabase.from(name).select('*').eq('user_id',userId).order('id',{ascending:true}).limit(pageSize);
    if(cursor) query=query.gt('id',cursor);
    const {data,error}=await query;
    if(error || !data) return true;
    if(!await active(userId))return true;
    if(data.length===0)return false; // Server row caps may be below the requested page size.
    let lastId=cursor;
    for(const remote of data as Snapshot[]){
      if(typeof remote.id!=='string'||(lastId!==undefined&&remote.id<=lastId))return true;
      lastId=remote.id;
    }
    await db.transaction('rw',local,async()=>{
      for(const remote of data as Snapshot[]){
        const current=await local.get(remote.id) as unknown as Snapshot|undefined;
        if(canPull(current,remote,userId))await (local as any).put({...payload(name,remote),sync_status:'synced'});
      }
    });
    cursor=lastId;
  }
}
async function pendingCount(userId:string) {
  const counts=await Promise.all(tables.map(({local})=>(local as unknown as Local).where('user_id').equals(userId).filter(row=>row.sync_status!=='synced').count()));
  return counts.reduce((a,b)=>a+b,0);
}
export class SyncService {
  private static jobs=new Map<string,Promise<void>>();
  private static requested=new Set<string>();
  private static states=new Map<string,SyncState>();
  private static listeners=new Map<string,Set<(s:SyncState)=>void>>();
  static subscribe(userId:string,listener:(s:SyncState)=>void) {
    const set=this.listeners.get(userId)??new Set();set.add(listener);this.listeners.set(userId,set);
    listener(this.states.get(userId)??{phase:'idle',pending:0});
    return ()=>{set.delete(listener);if(!set.size)this.listeners.delete(userId);};
  }
  private static publish(userId:string,state:SyncState) {
    this.states.set(userId,state);
    this.listeners.get(userId)?.forEach(fn=>fn(state));
  }
  static async pendingRows(userId:string){
    const result=await Promise.all(tables.map(async ({name,local})=>({name,rows:await (local as unknown as Local).where('user_id').equals(userId).filter(r=>r.sync_status!=='synced').toArray() as unknown as Snapshot[]})));
    return result.flatMap(({name,rows})=>rows.map(row=>({name,row})));
  }
  static async reviewRemote(userId:string,name:SyncTable,id:string){
    if(!await active(userId))throw Error('Connect and sign in to review cloud records.');
    const r=await supabase.from(name).select('*').eq('id',id).eq('user_id',userId).maybeSingle();
    if(r.error||!await active(userId))throw Error('Cloud record unavailable.');
    if(r.data&&!owned(r.data as Snapshot,userId))throw Error('Owner mismatch');
    return r.data as Snapshot|null;
  }
  static async acceptCloud(userId:string,name:SyncTable,sent:Snapshot,reviewed:Snapshot){
    const table=tables.find(t=>t.name===name);if(!table||!owned(sent,userId)||!owned(reviewed,userId)||sent.id!==reviewed.id)throw Error('Record mismatch');
    if(this.jobs.has(userId))throw Error('Sync is running. Retry when idle.');
    const remote=await this.reviewRemote(userId,name,sent.id);
    if(!remote||remote.updated_at!==reviewed.updated_at||!sameContent(name,remote,reviewed))throw Error('Cloud record changed. Review again.');
    const local=table.local as unknown as Local;
    await db.transaction('rw',local,async()=>{
      const current=await local.get(sent.id) as unknown as Snapshot|undefined;
      if(!canAcknowledge(name,current,sent,userId)||current?.base_updated_at!==sent.base_updated_at)throw Error('Local record changed. Review again.');
      await (local as any).put({...payload(name,remote),sync_status:'synced'});
    });
    void this.syncAll(userId);
  }
  static syncAll(userId:string):Promise<void> {
    const current=this.jobs.get(userId);
    if(current){this.requested.add(userId);return current;}
    const job=this.run(userId).finally(()=>{this.jobs.delete(userId);this.requested.delete(userId);});
    this.jobs.set(userId,job);return job;
  }
  private static async run(userId:string) {
    try {
      do {
        this.requested.delete(userId);
        const pending=await pendingCount(userId);
        if(!navigator.onLine){this.publish(userId,{phase:'offline',pending});return;}
        if(!await active(userId)){this.publish(userId,{phase:'attention',pending});return;}
        this.publish(userId,{phase:'syncing',pending});
        let failed=false;
        for(const {name,local} of tables) {
          if(!await active(userId)){
            const remaining=await pendingCount(userId);
            this.publish(userId,{phase:navigator.onLine?'attention':'offline',pending:remaining});
            return;
          }
          if(await push(name,local as unknown as Local,userId))failed=true;
          if(await pull(name,local as unknown as Local,userId))failed=true;
        }
        const remaining=await pendingCount(userId);
        this.publish(userId,{phase:failed||remaining?'attention':'synced',pending:remaining});
      }while(this.requested.has(userId));
    }catch{
      let pending=0;try{pending=await pendingCount(userId);}catch{}
      this.publish(userId,{phase:'attention',pending});
    }
  }
}
