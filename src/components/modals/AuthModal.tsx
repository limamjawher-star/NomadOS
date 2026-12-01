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
 const field='mt-1 block w-full rounded-xl border border-stone-200/90 bg-white/80 p-3 text-sm focus:outline-none focus:ring-2 focus:ring-[#f54900]/30 focus:border-[#f54900]';
 return <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-stone-950/50 backdrop-blur-md"><section ref={dialog} tabIndex={-1} role="dialog" aria-modal="true" aria-labelledby="auth-title" className="nd-glass-modal rounded-3xl w-full max-w-sm max-h-[90vh] overflow-auto p-6 space-y-4">
 <div className="flex justify-between items-start"><div><p className="text-[#f54900] font-bold text-sm">NomadOS</p><h2 id="auth-title" className="text-xl font-bold text-stone-900">{mode==='signin'?'Welcome back':mode==='signup'?'Create your account':'Reset password'}</h2></div><button aria-label="Close" disabled={busy} onClick={onClose} className="p-1.5 rounded-lg text-stone-500 hover:text-stone-900 hover:bg-stone-100/80 transition-colors cursor-pointer"><X size={20}/></button></div>
 <form className="space-y-3" onSubmit={submit}>
 {mode==='signup'&&<label className="block text-sm font-medium text-stone-700">Name<input required maxLength={80} autoComplete="name" value={name} onChange={e=>setName(e.target.value)} className={field}/></label>}
 <label className="block text-sm font-medium text-stone-700">Email<input required type="email" autoComplete="email" value={email} onChange={e=>setEmail(e.target.value)} className={field}/></label>
 {mode!=='recover'&&<label className="block text-sm font-medium text-stone-700">Password<input required type="password" autoComplete={mode==='signup'?'new-password':'current-password'} value={password} onChange={e=>setPassword(e.target.value)} className={field}/></label>}
 {mode==='signup'&&<label className="block text-sm font-medium text-stone-700">Confirm password (min 12 chars)<input required type="password" autoComplete="new-password" value={confirm} onChange={e=>setConfirm(e.target.value)} className={field}/></label>}
 {message&&<p role="status" className="rounded-xl bg-stone-100/90 p-3 text-xs text-stone-700">{message}</p>}
 <button disabled={busy} className="w-full rounded-xl bg-[#f54900] hover:bg-[#d94000] p-3 font-semibold text-white text-sm disabled:opacity-50 transition-colors cursor-pointer">{busy?<Loader2 className="animate-spin mx-auto" size={18}/>:mode==='signin'?'Sign in':mode==='signup'?'Create account':'Send recovery link'}</button>
 </form>
 <div className="flex justify-between flex-wrap gap-3 text-xs font-medium text-[#c23900]">{mode==='signin'?<><button className="hover:underline cursor-pointer" disabled={busy} onClick={()=>changeMode('signup')}>Create account</button><button className="hover:underline cursor-pointer" disabled={busy} onClick={()=>changeMode('recover')}>Forgot password?</button></>:<button className="hover:underline cursor-pointer" disabled={busy} onClick={()=>changeMode('signin')}>Back to sign in</button>}</div>
 <p className="text-xs text-stone-500">Email authentication. <a href="/legal" target="_blank" rel="noreferrer" className="underline text-[#c23900]">Privacy & terms</a>.</p>
 </section></div>;
}
