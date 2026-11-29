import {useEffect,useRef} from 'react';
export function useDialogFocus(open:boolean,onClose:()=>void,locked=false){
 const ref=useRef<HTMLElement>(null),close=useRef(onClose),busy=useRef(locked);
 close.current=onClose;busy.current=locked;
 useEffect(()=>{
  if(!open||!ref.current)return;
  const dialog=ref.current,prior=document.activeElement as HTMLElement|null;
  const focusable=()=>Array.from(dialog.querySelectorAll<HTMLElement>('button:not([disabled]),a[href],input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex="0"]')).filter(x=>x.getClientRects().length>0&&x.tabIndex>=0);
  const focusFirst=()=>{(focusable()[0]||dialog).focus();};focusFirst();
  const key=(e:KeyboardEvent)=>{if(e.key==='Escape'&&!busy.current){e.preventDefault();close.current();return;}if(e.key!=='Tab')return;const items=focusable(),first=items[0],last=items[items.length-1];if(!first){e.preventDefault();dialog.focus();return;}if(!dialog.contains(document.activeElement)||(e.shiftKey&&document.activeElement===first)||(!e.shiftKey&&document.activeElement===last)){e.preventDefault();(e.shiftKey?last:first).focus();}};
  const contain=(e:FocusEvent)=>{if(e.target instanceof Node&&!dialog.contains(e.target))focusFirst();};
  document.addEventListener('keydown',key);document.addEventListener('focusin',contain);
  return()=>{document.removeEventListener('keydown',key);document.removeEventListener('focusin',contain);if(prior?.isConnected)prior.focus();};
 },[open]);
 return ref;
}
