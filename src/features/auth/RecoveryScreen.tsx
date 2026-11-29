import React,{useRef,useState} from 'react';
import {supabase} from '../../lib/supabase';
import {passwordIssue} from './profilePreferences';
import {useAuth} from './AuthContext';
export function RecoveryScreen(){
 const {recovery,user,signOut}=useAuth();
 const [password,setPassword]=useState(''),[confirm,setConfirm]=useState(''),[notice,setNotice]=useState(''),[busy,setBusy]=useState(false),[changed,setChanged]=useState(false);
 const lock=useRef(false);
 const finish=async()=>{try{await signOut('global');window.location.replace('/');}catch{setNotice('Sign-out failed. Retry before continuing.');}};
 const submit=async(e:React.FormEvent)=>{e.preventDefault();if(lock.current||!recovery||!user)return;const issue=passwordIssue(password,confirm);if(issue){setNotice(issue);return;}lock.current=true;setBusy(true);setNotice('');try{
  const {data,error}=await supabase.auth.getUser();if(error||data.user?.id!==user.id)throw new Error('Recovery session expired.');
  const result=await supabase.auth.updateUser({password});if(result.error)throw result.error;
  setPassword('');setConfirm('');setChanged(true);setNotice('Password updated. Sign out and sign in with your new password.');
 }catch{setNotice('Could not update the password. Request a fresh recovery link and try again.');}finally{lock.current=false;setBusy(false);}};
 return <main className="min-h-screen bg-stone-50 grid place-items-center p-4"><section className="w-full max-w-sm rounded-2xl bg-white border border-stone-200 p-6 space-y-4"><p className="font-bold text-orange-600">NomadOS</p><h1 className="text-xl font-bold">Reset your password</h1>
 {changed?<button className="w-full rounded-xl bg-orange-600 text-white p-3" onClick={()=>void finish()}>Sign in again</button>:recovery&&user?<form className="space-y-3" onSubmit={submit}><label className="block text-sm">New password<input required type="password" autoComplete="new-password" minLength={12} maxLength={72} value={password} onChange={e=>setPassword(e.target.value)} className="block w-full border rounded-xl p-3 mt-1"/></label><label className="block text-sm">Confirm password<input required type="password" autoComplete="new-password" value={confirm} onChange={e=>setConfirm(e.target.value)} className="block w-full border rounded-xl p-3 mt-1"/></label><button disabled={busy} className="w-full rounded-xl bg-orange-600 text-white p-3 disabled:opacity-50">{busy?'Saving…':'Update password'}</button></form>:<p className="text-sm text-stone-600">This recovery link is invalid or expired. Return to sign-in and request a new link.</p>}
 {notice&&<p role="status" className="text-sm text-stone-700">{notice}</p>}
 {!changed&&<button disabled={busy} className="text-sm font-medium text-orange-700" onClick={()=>void finish()}>Return to sign-in</button>}</section></main>;
}
