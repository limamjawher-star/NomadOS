import React,{createContext,useContext,useEffect,useState} from 'react';
import type {User,Session} from '@supabase/supabase-js';
import {supabase,isSupabaseConfigured} from '../../lib/supabase';
import {useNomadStore} from '../../stores/useNomadStore';
import {safePreferences} from './profilePreferences';
interface AuthContextType {user:User|null;session:Session|null;isLoading:boolean;recovery:boolean;signOut:()=>Promise<void>;savePreferences:(patch:unknown)=>Promise<void>}
const AuthContext=createContext<AuthContextType>({user:null,session:null,isLoading:true,recovery:false,signOut:async()=>{},savePreferences:async()=>{throw new Error('No session');}});
export const AuthProvider:React.FC<{children:React.ReactNode}>=({children})=>{
 const [session,setSession]=useState<Session|null>(null);
 const [isLoading,setIsLoading]=useState(isSupabaseConfigured);
 const [recovery,setRecovery]=useState(false);
 useEffect(()=>{
  if(!isSupabaseConfigured)return;
  let active=true,identity:string|null=null;
  const {data:{subscription}}=supabase.auth.onAuthStateChange((event,next)=>{
   if(!active)return;
   const id=next?.user.id??null;
   if(id!==identity){useNomadStore.getState().signOut();identity=id;}
   if(event==='PASSWORD_RECOVERY')setRecovery(true);
   if(event==='SIGNED_OUT')setRecovery(false);
   setSession(next);setIsLoading(false);
  });
  return()=>{active=false;subscription.unsubscribe();};
 },[]);
 const signOut=async()=>{if(!isSupabaseConfigured)return;const {error}=await supabase.auth.signOut();if(error)throw error;};
 const savePreferences=async(patch:unknown)=>{
  const {data,error}=await supabase.auth.getUser();
  if(error||!session||data.user?.id!==session.user.id)throw new Error('Sign in again to save your profile.');
  const clean=safePreferences(patch);
  const existing=safePreferences(data.user.user_metadata.nomados_preferences);
  const result=await supabase.auth.updateUser({data:{nomados_preferences:{...existing,...clean}}});
  if(result.error)throw result.error;
 };
 return <AuthContext.Provider value={{user:session?.user??null,session,isLoading,recovery,signOut,savePreferences}}>{children}</AuthContext.Provider>;
};
export const useAuth=()=>useContext(AuthContext);
