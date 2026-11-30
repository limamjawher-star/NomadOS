import React,{createContext,useContext,useEffect,useRef,useState} from 'react';
import type {User,Session} from '@supabase/supabase-js';
import {supabase,isSupabaseConfigured} from '../../lib/supabase';
import {useNomadStore} from '../../stores/useNomadStore';
import {requiresMfa} from './mfaPolicy';
import {safePreferences} from './profilePreferences';
import {ensureProfileRecord,syncProfileRecord} from './profileSync';
import {sessionIdentity,recoveryKey,confirmedIdentity,isRejectedSession,allowOffline} from './sessionPolicy';
type Scope='local'|'global'|'others';
interface AuthContextType {user:User|null;session:Session|null;isLoading:boolean;recovery:boolean;mfaRequired:boolean;verificationError:string;retryVerification:()=>void;signOut:(scope?:Scope)=>Promise<void>;savePreferences:(patch:unknown)=>Promise<void>}
const AuthContext=createContext<AuthContextType>({user:null,session:null,isLoading:true,recovery:false,mfaRequired:false,verificationError:'',retryVerification:()=>{},signOut:async()=>{throw Error('No session');},savePreferences:async()=>{throw Error('No session');}});
export const AuthProvider:React.FC<{children:React.ReactNode}>=({children})=>{
 const [candidate,setCandidate]=useState<Session|null>(null),[initialized,setInitialized]=useState(!isSupabaseConfigured),[verified,setVerified]=useState<string|null>(null),[error,setError]=useState(''),[recovery,setRecovery]=useState(false),[attempt,setAttempt]=useState(0),[mfaRequired,setMfaRequired]=useState(false);
 const current=useRef<Session|null>(null),verifiedRef=useRef<string|null>(null),recoveryRef=useRef(false),saveLock=useRef(false),authGeneration=useRef(0);
 const identity=candidate?candidate.user.id+':'+(sessionIdentity(candidate.access_token)||candidate.access_token):null;
 const retryVerification=()=>setAttempt(x=>x+1);
 useEffect(()=>{
  if(!isSupabaseConfigured)return;
  let active=true,previous:string|null=null;
  const {data:{subscription}}=supabase.auth.onAuthStateChange((event,next)=>{
   if(!active)return;
   const id=next?next.user.id+':'+(sessionIdentity(next.access_token)||next.access_token):null;
   if(id!==previous){authGeneration.current++;useNomadStore.getState().signOut();verifiedRef.current=null;setVerified(null);setMfaRequired(false);setError('');previous=id;recoveryRef.current=false;}
   if(next){const key=recoveryKey(next.access_token,next.user.id);if(event==='PASSWORD_RECOVERY'){recoveryRef.current=true;try{if(key)localStorage.setItem(key,'1');}catch{}}
    if(key){try{if(localStorage.getItem(key)==='1')recoveryRef.current=true;}catch{}}
   }else recoveryRef.current=false;
   current.current=next;setRecovery(recoveryRef.current);setCandidate(next);setInitialized(true);
  });
  const online=()=>retryVerification();const focus=()=>{if(document.visibilityState==='visible'&&navigator.onLine)retryVerification();};
  window.addEventListener('online',online);document.addEventListener('visibilitychange',focus);
  return()=>{active=false;subscription.unsubscribe();window.removeEventListener('online',online);document.removeEventListener('visibilitychange',focus);};
 },[]);
 useEffect(()=>{
  if(!candidate||!identity)return;
  let active=true;const generation=authGeneration.current;
  const reject=(message:string)=>{if(active&&generation===authGeneration.current){verifiedRef.current=null;setVerified(null);setError(message);}};
  if(allowOffline(verifiedRef.current,identity,navigator.onLine))return;
  if(!navigator.onLine){reject('Connect to the internet to verify this session before opening private records.');return;}
  setError('');
  // Outside the SDK auth-state callback to avoid lock reentrancy.
  const run=async()=>{try{
   const {data,error}=await supabase.auth.getUser();
   if(!active||generation!==authGeneration.current)return;
   if(error||!confirmedIdentity(candidate.user.id,data.user)){reject(isRejectedSession(error?.status)?'Session rejected. Sign out and sign in again.':'Could not verify a confirmed account. Retry online or sign out.');return;}
   const aal=await supabase.auth.mfa.getAuthenticatorAssuranceLevel(candidate.access_token);
   if(!active||generation!==authGeneration.current)return;
   if(aal.error||!aal.data||!aal.data.currentLevel){reject('Could not verify authentication assurance. Retry online.');return;}
   if(requiresMfa(aal.data.currentLevel,aal.data.nextLevel)){verifiedRef.current=null;setVerified(null);setMfaRequired(true);return;}
   setMfaRequired(false);verifiedRef.current=identity;setVerified(identity);
   // Best-effort idempotent sync so public.profiles stays populated without blocking session entry.
   if(data.user&&!recoveryRef.current){void ensureProfileRecord(data.user).catch(()=>{});}
  }catch{reject('Session verification unavailable. Retry online.');}};
  void run();return()=>{active=false;};
 },[identity,candidate?.access_token,attempt]);
 const signOut=async(scope:Scope='local')=>{
  if(!isSupabaseConfigured)return;
  const before=current.current;const {error}=await supabase.auth.signOut({scope});if(error)throw error;
  if(scope!=='others'&&before){const key=recoveryKey(before.access_token,before.user.id);try{if(key)localStorage.removeItem(key);}catch{}}
 };
 const savePreferences=async(patch:unknown)=>{
  if(!candidate||verifiedRef.current!==identity||recoveryRef.current||saveLock.current)throw Error('Verified session required.');
  saveLock.current=true;const generation=authGeneration.current;
  try{const {data,error}=await supabase.auth.getUser();
   if(error||!confirmedIdentity(candidate.user.id,data.user)||generation!==authGeneration.current)throw Error('Sign in again.');
   const clean=safePreferences(patch),existing=safePreferences(data.user!.user_metadata.nomados_preferences);
   const merged={...existing,...clean};
   const result=await supabase.auth.updateUser({data:{nomados_preferences:merged}});
   if(result.error||result.data.user?.id!==candidate.user.id||generation!==authGeneration.current)throw Error('Profile save not confirmed.');
   await syncProfileRecord(result.data.user,merged);
  }finally{saveLock.current=false;}
 };
 const session=identity&&verified===identity?candidate:null;
 return <AuthContext.Provider value={{user:session?.user??null,session,isLoading:!initialized||!!candidate&&!session&&!error&&!mfaRequired,recovery,mfaRequired,verificationError:error,retryVerification,signOut,savePreferences}}>{children}</AuthContext.Provider>;
};
export const useAuth=()=>useContext(AuthContext);
