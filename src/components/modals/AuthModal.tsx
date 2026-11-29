import React,{useEffect,useRef,useState} from 'react';
import {X,Loader2} from 'lucide-react';
import {supabase,isSupabaseConfigured} from '../../lib/supabase';
import type {NomadUser} from '../../types';
import {useDialogFocus} from './useDialogFocus';
import {passwordIssue} from '../../features/auth/profilePreferences';
type Mode='signin'|'signup'|'recover';
interface Props {isOpen:boolean;onClose:()=>void;currentUser?:NomadUser|null;onSignIn:(data:unknown)=>void}
export function AuthModal({isOpen,onClose,onSignIn}:Props){
 const [mode,setMode]=useState<Mode>('signin'),[email,setEmail]=useState(''),[password,setPassword]=useState(''),[name,setName]=useState(''),[confirm,setConfirm]=useState(''),[busy,setBusy]=useState(false),[message,setMessage]=useState('');
 const lock=useRef(false);
 const dialog=useDialogFocus(isOpen,onClose,busy);
 useEffect(()=>{if(!isOpen){setPassword('');setConfirm('');setMessage('');setMode('signin');}},[isOpen]);
 if(!isOpen)return null;
 const changeMode=(next:Mode)=>{if(lock.current)return;setMode(next);setMessage('');setPassword('');setConfirm('');};
 const submit=async(e:React.FormEvent)=>{e.preventDefault();if(lock.current)return;
 if(!isSupabaseConfigured){setMessage('Cloud sign-in is not configured. Guest preview is available.');return;}
 if(mode==='signup'){const issue=passwordIssue(password,confirm);if(issue||!name.trim()){setMessage(issue||'Enter your name.');return;}}
 lock.current=true;setBusy(true);setMessage('');
 try{
  const address=email.trim();
  if(mode==='recover'){
   const {error}=await supabase.auth.resetPasswordForEmail(address,{redirectTo:window.location.origin+'/reset-password'});
   if(error)throw error;
   setMessage('If an account exists and email delivery is enabled, a recovery link will be sent.');
  }else if(mode==='signup'){
   const {data,error}=await supabase.auth.signUp({email:address,password,options:{emailRedirectTo:window.location.origin+'/',data:{first_name:name.trim().slice(0,80)}}});
   if(error)throw error;
   setPassword('');setConfirm('');
   if(data.session)onSignIn(data.user);else setMessage('Check your inbox for a confirmation link if one was sent. Then sign in.');
  }else{
   const {data,error}=await supabase.auth.signInWithPassword({email:address,password});if(error)throw error;setPassword('');onSignIn(data.user);
  }
 }catch{setMessage(mode==='recover'?'Recovery request could not be completed. Try again later.':mode==='signup'?'Could not complete sign-up. Check your details or try signing in.':'Sign-in failed. Check your email and password or request a reset.');}
 finally{lock.current=false;setBusy(false);}
 };
 const field='mt-1 block w-full rounded-xl border border-stone-200 p-3 text-sm';
 return <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-stone-900/60 backdrop-blur-sm"><section ref={dialog} tabIndex={-1} role="dialog" aria-modal="true" aria-labelledby="auth-title" className="bg-white rounded-3xl w-full max-w-sm max-h-[90vh] overflow-auto shadow-xl p-6 space-y-4">
 <div className="flex justify-between items-start"><div><p className="text-orange-600 font-bold text-sm">NomadOS</p><h2 id="auth-title" className="text-xl font-bold">{mode==='signin'?'Welcome back':mode==='signup'?'Create your account':'Forgot your password?'}</h2></div><button aria-label="Close" disabled={busy} onClick={onClose}><X size={20}/></button></div>
 <form className="space-y-3" onSubmit={submit}>
 {mode==='signup'&&<label className="block text-sm">Name<input required maxLength={80} autoComplete="name" value={name} onChange={e=>setName(e.target.value)} className={field}/></label>}
 <label className="block text-sm">Email<input required type="email" autoComplete="email" value={email} onChange={e=>setEmail(e.target.value)} className={field}/></label>
 {mode!=='recover'&&<label className="block text-sm">Password<input required type="password" autoComplete={mode==='signup'?'new-password':'current-password'} value={password} onChange={e=>setPassword(e.target.value)} className={field}/></label>}
 {mode==='signup'&&<label className="block text-sm">Confirm password (minimum 12 characters)<input required type="password" autoComplete="new-password" value={confirm} onChange={e=>setConfirm(e.target.value)} className={field}/></label>}
 {message&&<p role="status" className="rounded-xl bg-stone-100 p-3 text-xs text-stone-700">{message}</p>}
 <button disabled={busy} className="w-full rounded-xl bg-orange-600 hover:bg-orange-700 p-3 font-semibold text-white text-sm disabled:opacity-50">{busy?<Loader2 className="animate-spin mx-auto" size={18}/>:mode==='signin'?'Sign in':mode==='signup'?'Create account':'Send recovery link'}</button>
 </form>
 <div className="flex justify-between flex-wrap gap-3 text-xs font-medium text-orange-700">{mode==='signin'?<><button disabled={busy} onClick={()=>changeMode('signup')}>Create account</button><button disabled={busy} onClick={()=>changeMode('recover')}>Forgot password?</button></>:<button disabled={busy} onClick={()=>changeMode('signin')}>Back to sign in</button>}</div>
 <p className="text-xs text-stone-500">Email authentication. Social sign-in is unavailable until provider configuration is verified. <a href="/legal" target="_blank" rel="noreferrer" className="underline text-orange-800">Privacy and terms (beta drafts)</a>.</p>
 </section></div>;
}
