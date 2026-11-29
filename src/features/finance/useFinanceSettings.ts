import {useEffect,useRef,useState} from 'react';
import {supabase} from '../../lib/supabase';
import {emptySettings,settingsValid,type FinanceSettings} from './financePlanning';
export function useFinanceSettings(owner?:string){
 const [settings,setSettings]=useState(emptySettings),[revision,setRevision]=useState(0),[loaded,setLoaded]=useState(!owner),[error,setError]=useState(''),[reload,setReload]=useState(0);
 const lock=useRef(false);
 useEffect(()=>{if(!owner)return;let active=true;setLoaded(false);setError('');(async()=>{
  const auth=await supabase.auth.getUser();if(auth.error||auth.data.user?.id!==owner)throw Error('Session unavailable.');
  const r=await supabase.from('finance_settings').select('*').eq('user_id',owner).maybeSingle();if(r.error)throw r.error;
  const s=r.data?Object.fromEntries(Object.keys(emptySettings()).map(k=>[k,r.data![k]])) as FinanceSettings:emptySettings();
  if(!settingsValid(s)||r.data&&(r.data.user_id!==owner||!Number.isInteger(r.data.revision)||r.data.revision<1))throw Error('Invalid saved settings.');
  if(active){setSettings(s);setRevision(r.data?.revision||0);setLoaded(true);}
 })().catch(()=>{if(active)setError('Could not load cloud finance settings. Retry before editing.');});return()=>{active=false;};},[owner,reload]);
 const save=async(s:FinanceSettings)=>{
  if(!loaded||lock.current||!settingsValid(s))throw Error('Settings are invalid or unavailable.');
  if(!owner){setSettings(s);return;}
  lock.current=true;try{
   const auth=await supabase.auth.getUser();if(auth.error||auth.data.user?.id!==owner)throw Error('Session unavailable.');
   const q=revision===0?supabase.from('finance_settings').insert({...s,user_id:owner,revision:1}):supabase.from('finance_settings').update({...s,revision:revision+1}).eq('user_id',owner).eq('revision',revision);
   const r=await q.select('user_id,revision').maybeSingle();
   if(r.error||r.data?.user_id!==owner||r.data?.revision!==revision+1)throw Error('Save unconfirmed. Draft retained. A newer cloud version may exist; reload after saving a copy of your values.');
   setRevision(r.data.revision);setSettings(s);
  }finally{lock.current=false;}
 };
 return {settings,loaded,error,save,reload:()=>setReload(n=>n+1)};
}
export type FinanceController=ReturnType<typeof useFinanceSettings>;
