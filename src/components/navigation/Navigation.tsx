import React,{useEffect,useState,useRef} from 'react';
import {LayoutDashboard,Plane,Wallet,Compass,MessageSquare,Sparkles,User,Ellipsis,X,House,FolderLock,Bell} from 'lucide-react';
import {Logo} from '../ui/Logo';
export type WorkspaceTab='home'|'travel'|'finance'|'explore'|'social'|'me'|'ai'|'life'|'vault'|'alerts';
const tabs=[{id:'home',label:'Overview',icon:LayoutDashboard},{id:'travel',label:'Travel',icon:Plane},{id:'finance',label:'Finance',icon:Wallet},{id:'life',label:'Life abroad',icon:House},{id:'alerts',label:'Notifications',icon:Bell},{id:'vault',label:'Documents',icon:FolderLock},{id:'explore',label:'Explore',icon:Compass},{id:'ai',label:'Intelligence',icon:Sparkles},{id:'social',label:'Community',icon:MessageSquare},{id:'me',label:'Account',icon:User}] as const;
interface Props{activeTab:WorkspaceTab;onSelectTab:(tab:WorkspaceTab)=>void}
export function Navigation({activeTab,onSelectTab}:Props){
 const [more,setMore]=useState(false);const trigger=useRef<HTMLButtonElement>(null);const menu=useRef<HTMLDivElement>(null);
 useEffect(()=>{setMore(false);},[activeTab]);
 useEffect(()=>{if(!more)return;const close=(e:KeyboardEvent)=>{if(e.key==='Escape'){setMore(false);trigger.current?.focus();}};window.addEventListener('keydown',close);return()=>window.removeEventListener('keydown',close);},[more]);
 useEffect(()=>{if(more)menu.current?.querySelector<HTMLButtonElement>('button')?.focus();},[more]);
 const select=(id:WorkspaceTab)=>{setMore(false);onSelectTab(id);};
 const item=(tab:typeof tabs[number],mobile=false)=>{const Icon=tab.icon;return <button key={tab.id} type="button" aria-current={activeTab===tab.id?'page':undefined} onClick={()=>select(tab.id)} className={(mobile?'flex min-h-12 min-w-0 flex-1 flex-col items-center justify-center gap-1 rounded-xl px-1 py-2 text-[11px]':'flex w-full items-center gap-3 rounded-xl px-3 py-3 text-sm text-left')+' font-medium transition-colors '+(activeTab===tab.id?'bg-orange-50 text-orange-800':'text-stone-600 hover:bg-stone-100 hover:text-stone-900')}><Icon size={20} strokeWidth={1.8}/><span>{tab.label}</span></button>};
 return <>
 <aside className="hidden lg:flex fixed inset-y-0 left-0 z-40 w-60 flex-col overflow-y-auto bg-white border-r border-stone-200 px-4 py-6"><button className="text-left px-2 pb-10" onClick={()=>select('home')} aria-label="NomadOS overview"><Logo showBadge={false}/></button><p className="px-3 mb-3 text-xs font-semibold text-stone-500">Workspace</p><nav aria-label="Desktop workspace" className="space-y-1">{tabs.map(t=>item(t))}</nav><div className="mt-auto rounded-xl border border-stone-200 bg-stone-50 p-4"><p className="font-semibold text-xs">Made for life abroad.</p><p className="mt-1 text-xs text-stone-600">Plan, track and stay organized.</p></div></aside>
 <div className="lg:hidden fixed inset-x-0 bottom-0 z-40 bg-white border-t border-stone-200 px-2 pb-[max(0.4rem,env(safe-area-inset-bottom))] pt-1">
 {more&&<div id="workspace-more-tools" ref={menu} className="absolute bottom-full left-2 right-2 mb-2 max-h-[calc(100dvh-7rem)] overflow-y-auto overscroll-contain rounded-2xl border border-stone-200 bg-white p-3 shadow-lg"><div className="flex items-center justify-between px-2 pb-2"><h2 className="text-sm font-semibold">More tools</h2><button aria-label="Close more tools" onClick={()=>{setMore(false);trigger.current?.focus();}} className="p-2"><X size={18}/></button></div>{tabs.slice(4).map(t=>item(t))}</div>}
 <nav aria-label="Mobile workspace" className="flex items-stretch gap-1 max-w-xl mx-auto">{tabs.slice(0,4).map(t=>item(t,true))}<button ref={trigger} type="button" aria-expanded={more} aria-controls="workspace-more-tools" onClick={()=>setMore(v=>!v)} className={'flex flex-1 flex-col items-center justify-center gap-1 rounded-xl px-1 py-2 text-[11px] font-medium '+(more||tabs.slice(4).some(t=>t.id===activeTab)?'bg-orange-50 text-orange-800':'text-stone-600')}><Ellipsis size={20}/><span>More</span></button></nav>
 </div></>;
}
