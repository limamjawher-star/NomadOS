import {useEffect,useRef,useState} from 'react';
import {supabase} from '../../lib/supabase';
import {loadPlan} from '../life/relocationService';
import {listDocuments} from '../documents/vaultService';
import type {Plan} from '../life/relocationModel';
import type {VaultDocument} from '../documents/vaultModel';
import {defaults,validSettings,type ReminderSettings} from './reminderModel';
export function useReminders(owner?:string){
 const [settings,setSettings]=useState(defaults),[revision,setRevision]=useState(0),[loaded,setLoaded]=useState(!owner),[loading,setLoading]=useState(false),[notice,setNotice]=useState(''),[plan,setPlan]=useState<Plan>(),[docs,setDocs]=useState<VaultDocument[]>([]),[checkedAt,setCheckedAt]=useState(''),[reload,setReload]=useState(0);
 const lock=useRef(false);
 const refresh=()=>{if(!lock.current)setReload(n=>n+1);};
 useEffect(()=>{if(!owner)return;let active=true;setLoading(true);setNotice('');(async()=>{
  const auth=await supabase.auth.getUser();if(auth.error||auth.data.user?.id!==owner)throw Error('Session unavailable');
  const r=await supabase.from('reminder_settings').select('*').eq('user_id',owner).maybeSingle();
  if(r.error)throw r.error;
  const next=r.data?Object.fromEntries(Object.keys(defaults()).map(k=>[k,r.data![k]])) as ReminderSettings:defaults();
  if(!validSettings(next)||r.data&&(r.data.user_id!==owner||!Number.isInteger(r.data.revision)||r.data.revision<1))throw Error('Invalid settings');
  if(active){setSettings(next);setRevision(r.data?.revision||0);setLoaded(true);}
  const [p,d]=await Promise.allSettled([loadPlan(owner),listDocuments(owner)]);
  if(!active)return;
  if(p.status==='fulfilled')setPlan(p.value.revision?p.value.plan:undefined);
  if(d.status==='fulfilled')setDocs(d.value);
  if(p.status==='rejected'||d.status==='rejected')setNotice('Some cloud reminder sources could not be refreshed. Previously loaded values may be stale.');
  else setCheckedAt(new Date().toISOString());
 })().catch(()=>{if(active)setNotice('Cloud reminders unavailable. Previously loaded records may be stale; retry online.');}).finally(()=>{if(active)setLoading(false);});return()=>{active=false;};},[owner,reload]);
 useEffect(()=>{if(!owner)return;const retry=()=>refresh();window.addEventListener('online',retry);return()=>window.removeEventListener('online',retry);},[owner]);
 const save=async(s:ReminderSettings)=>{
  if(!validSettings(s)||!loaded||loading||lock.current)throw Error('Settings invalid or unavailable.');
  if(!owner){setSettings(s);return;}
  lock.current=true;try{const auth=await supabase.auth.getUser();if(auth.error||auth.data.user?.id!==owner)throw Error('Session unavailable.');
   const q=revision===0?supabase.from('reminder_settings').insert({...s,user_id:owner,revision:1}):supabase.from('reminder_settings').update({...s,revision:revision+1}).eq('user_id',owner).eq('revision',revision);
   const r=await q.select('user_id,revision').maybeSingle();if(r.error||r.data?.user_id!==owner||r.data?.revision!==revision+1)throw Error('Save unconfirmed. Draft retained; another device may have changed the settings. Export before reloading.');
   setRevision(r.data.revision);setSettings(s);
  }finally{lock.current=false;}
 };
 return {settings,loaded,loading,notice,plan,docs,checkedAt,refresh,save};
}
export type ReminderController=ReturnType<typeof useReminders>;
