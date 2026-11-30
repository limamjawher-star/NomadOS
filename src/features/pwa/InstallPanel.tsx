import React,{useState} from 'react';
import {Download,Smartphone,RefreshCw} from 'lucide-react';
import {ConfirmDialog} from '../../components/modals/ConfirmDialog';
import {applyUpdate,installPwa,usePwa} from './pwaStore';
import {installInstructions} from './platform';
export function InstallPanel({compact=false}:{compact?:boolean}){
 const p=usePwa(),[expanded,setExpanded]=useState(false);
 return <section className={compact?'flex flex-wrap gap-2 items-center justify-between':'nd-card space-y-3'} aria-label="Install NomadOS"><div className="flex gap-2 items-center min-w-0"><Smartphone size={20} className="text-orange-700 shrink-0"/><div><h2 className="text-sm font-semibold">{p.installed?'NomadOS app':'Install NomadOS'}</h2><p className="text-xs text-stone-600">{p.installed?'Running as an installed web app.':'Open from your phone or computer without an app store.'}</p></div></div>
 {!p.installed&&<button className="nd-secondary" onClick={()=>{if(p.canPrompt)void installPwa();else setExpanded(x=>!x);}} aria-expanded={p.canPrompt?undefined:expanded}><Download size={16}/>{p.canPrompt?'Install app':expanded?'Hide instructions':'How to install'}</button>}
 {expanded&&!p.installed&&<p className="text-sm text-stone-700 w-full">{installInstructions(p.platform)}</p>}
 {!compact&&<p className="text-xs text-stone-600">{p.offlineReady?'App shell cached. Cloud tools and authentication still need connectivity. Local records depend on your session and device storage.':'Offline app shell has not yet been confirmed.'}</p>}{p.notice&&<p role="status" className="text-xs text-stone-700 w-full">{p.notice}</p>}</section>;
}
export function UpdateBanner(){
 const p=usePwa();const [later,setLater]=useState(false);const [confirmUpdate,setConfirmUpdate]=useState(false);
 if(!p.updateReady||later)return null;
 return <><aside role="status" className="px-4 py-3 bg-orange-50 border-b border-orange-200 text-stone-800 flex flex-wrap gap-2 items-center justify-between"><div className="text-xs"><strong>NomadOS update ready</strong><p>Save or export unsaved drafts before updating. Updating may affect other open tabs.</p></div><div className="flex gap-2"><button type="button" className="nd-secondary" disabled={p.updating} onClick={()=>setLater(true)}>Later</button><button type="button" className="nd-primary" disabled={p.updating} onClick={()=>setConfirmUpdate(true)}><RefreshCw size={16}/>{p.updating?'Updating…':'Update now'}</button></div></aside><ConfirmDialog open={confirmUpdate} title="Update NomadOS now?" message="Save or export unsaved work in all NomadOS tabs before updating. Reloading now will apply the new version." confirmLabel="Update and reload" busy={p.updating} onCancel={()=>setConfirmUpdate(false)} onConfirm={()=>{setConfirmUpdate(false);applyUpdate();}}/></>;
}

