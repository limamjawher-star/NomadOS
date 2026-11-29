import {createClient} from '@supabase/supabase-js';
const url=(import.meta.env.VITE_SUPABASE_URL||'').trim();
const key=(import.meta.env.VITE_SUPABASE_ANON_KEY||'').trim();
function publicKey(value:string){if(value.startsWith('sb_publishable_'))return true;try{const part=value.split('.')[1];const body=JSON.parse(atob(part.replace(/-/g,'+').replace(/_/g,'/')));return body.role==='anon';}catch{return false;}}
function validUrl(value:string){try{const u=new URL(value);return u.protocol==='https:'&&u.pathname==='/'&&!u.search&&!u.hash&&!u.username&&!u.password;}catch{return false;}}
export const isSupabaseConfigured=validUrl(url)&&publicKey(key)&&!/your-project|your-supabase/i.test(url+key);
export const supabase=isSupabaseConfigured?createClient(url,key):createClient('https://unconfigured.invalid','unconfigured',{auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false},global:{fetch:async()=>{throw new Error('Cloud configuration is unavailable.')}}});
