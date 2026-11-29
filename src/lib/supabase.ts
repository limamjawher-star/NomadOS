import { createClient } from '@supabase/supabase-js';
const url=(import.meta.env.VITE_SUPABASE_URL||'').trim();
const key=(import.meta.env.VITE_SUPABASE_ANON_KEY||'').trim();
export const isSupabaseConfigured=/^https:\/\/[^\s/]+\/?$/.test(url)&&!!key&&!/your-project|your-supabase/i.test(url+key)&&!key.startsWith('sb_secret_');
export const supabase=isSupabaseConfigured?createClient(url,key):createClient('https://unconfigured.invalid','unconfigured',{auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false},global:{fetch:async()=>{throw new Error('Cloud configuration is unavailable.')}}});
