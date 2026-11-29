import {useSyncExternalStore} from 'react';
import {platformFor,type Platform} from './platform';
interface InstallEvent extends Event{prompt:()=>Promise<void>;userChoice:Promise<{outcome:'accepted'|'dismissed'}>}
type State={platform:Platform;installed:boolean;canPrompt:boolean;offlineReady:boolean;updateReady:boolean;updating:boolean;notice:string};
let state:State={platform:'desktop',installed:false,canPrompt:false,offlineReady:false,updateReady:false,updating:false,notice:''};
const subscribers=new Set<()=>void>();
const patch=(value:Partial<State>)=>{state={...state,...value};subscribers.forEach(fn=>fn());};
const subscribe=(fn:()=>void)=>{subscribers.add(fn);return()=>{subscribers.delete(fn);}};
export const usePwa=()=>useSyncExternalStore(subscribe,()=>state,()=>state);
let prompt:InstallEvent|undefined,registration:ServiceWorkerRegistration|undefined,started=false,requested=false;
const standalone=()=>window.matchMedia('(display-mode: standalone)').matches||(navigator as Navigator&{standalone?:boolean}).standalone===true;
export function startPwa(){
 if(started)return;started=true;
 patch({platform:platformFor(navigator.userAgent,navigator.platform,navigator.maxTouchPoints),installed:standalone()});
 window.addEventListener('beforeinstallprompt',event=>{event.preventDefault();prompt=event as InstallEvent;patch({canPrompt:true});});
 window.addEventListener('appinstalled',()=>{prompt=undefined;patch({installed:true,canPrompt:false,notice:'NomadOS installed.'});});
 window.matchMedia('(display-mode: standalone)').addEventListener?.('change',()=>patch({installed:standalone()}));
 if(!import.meta.env.PROD||!window.isSecureContext||!('serviceWorker' in navigator))return;
 navigator.serviceWorker.addEventListener('controllerchange',()=>{
  if(requested){requested=false;window.location.reload();}
  else if(state.offlineReady)patch({notice:'App version changed in another tab. Save your work before reloading.',updateReady:false});
 });
 const check=()=>{if(registration&&navigator.onLine&&document.visibilityState==='visible')void registration.update().catch(()=>{});};
 window.addEventListener('online',check);document.addEventListener('visibilitychange',check);
 void navigator.serviceWorker.register('/sw.js',{updateViaCache:'none'}).then(r=>{
  registration=r;
  const inspect=()=>{if(r.waiting&&navigator.serviceWorker.controller)patch({updateReady:true});};
  inspect();
  r.addEventListener('updatefound',()=>{const worker=r.installing;if(!worker)return;worker.addEventListener('statechange',()=>{if(worker.state==='installed'&&navigator.serviceWorker.controller)patch({updateReady:true});});});
  return navigator.serviceWorker.ready;
 }).then(()=>patch({offlineReady:true})).catch(()=>patch({notice:'Offline app setup could not be confirmed. Online use is still available.'}));
}
export async function installPwa(){
 const event=prompt;if(!event)return;prompt=undefined;patch({canPrompt:false,notice:''});
 try{await event.prompt();const result=await event.userChoice;patch({notice:result.outcome==='accepted'?'Installation accepted by the browser.':'Installation dismissed. You can install later from the browser menu.'});}
 catch{patch({notice:'Use your browser’s installation menu.'});}
}
export function applyUpdate(){
 const worker=registration?.waiting;if(!worker){patch({updateReady:false,notice:'No waiting update. Reload when your work is saved.'});return;}
 requested=true;patch({updating:true});worker.postMessage({type:'SKIP_WAITING'});
 // Do not claim success or reload until the browser actually changes controller.
 window.setTimeout(()=>{if(requested){requested=false;patch({updating:false,notice:'Update not confirmed. Save your work and reload when ready.'});}},12000);
}
