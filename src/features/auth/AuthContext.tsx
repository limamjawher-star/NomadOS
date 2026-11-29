import React, { createContext, useContext, useEffect, useState } from 'react';
import type { User, Session } from '@supabase/supabase-js';
import { supabase, isSupabaseConfigured } from '../../lib/supabase';
import { useNomadStore } from '../../stores/useNomadStore';
interface AuthContextType { user: User | null; session: Session | null; isLoading: boolean; signOut: () => Promise<void> }
const AuthContext = createContext<AuthContextType>({ user:null,session:null,isLoading:true,signOut:async()=>{} });
export const AuthProvider: React.FC<{children:React.ReactNode}> = ({children}) => {
 const [session,setSession]=useState<Session|null>(null);
 const [isLoading,setIsLoading]=useState(isSupabaseConfigured);
 useEffect(()=>{
   if(!isSupabaseConfigured)return;
   let active=true, identity:string|null=null;
   const {data:{subscription}}=supabase.auth.onAuthStateChange((_event,next)=>{
     if(!active)return;
     const id=next?.user.id??null;
     if(id!==identity){useNomadStore.getState().signOut();identity=id;}
     setSession(next);setIsLoading(false);
   });
   return ()=>{active=false;subscription.unsubscribe();};
 },[]);
 const signOut=async()=>{if(!isSupabaseConfigured)return;const {error}=await supabase.auth.signOut();if(error)throw error;};
 return <AuthContext.Provider value={{user:session?.user??null,session,isLoading,signOut}}>{children}</AuthContext.Provider>;
};
export const useAuth=()=>useContext(AuthContext);
