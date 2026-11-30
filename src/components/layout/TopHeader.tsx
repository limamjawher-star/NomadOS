import React from 'react';
import {User,Bell,Sparkles} from 'lucide-react';
import type {NomadState} from '../../types';
import {Logo} from '../ui/Logo';
import {TopSearchBar} from '../../features/explore/TopSearchBar';
import type {WorkspaceTab} from '../navigation/Navigation';
interface Props{state:NomadState;onNavigateTab:(tab:WorkspaceTab)=>void;onOpenPricing:()=>void;onOpenAddExpense?:()=>void;activeTab?:WorkspaceTab;reminderCount?:number}
const labels={home:'Home',life:'Life abroad',vault:'Documents',alerts:'Notifications',travel:'My Journey',finance:'My Life',explore:'Explore',ai:'Intelligence',social:'Community',me:'Account'};
export function TopHeader({state,onNavigateTab,onOpenPricing,onOpenAddExpense,activeTab='home',reminderCount=0}:Props){
 return <header id="nomados-top-header" className="sticky top-0 z-30 bg-white border-b border-stone-200 px-3 sm:px-6 pt-[max(0.75rem,env(safe-area-inset-top))] pb-3"><div className="max-w-[1440px] mx-auto flex items-center gap-3 sm:gap-6">
 <button className="lg:hidden shrink-0" aria-label="Go to overview" onClick={()=>onNavigateTab('home')}><Logo size="sm" showBadge={false}/></button>
 <p className="hidden lg:block font-semibold text-sm text-stone-700">{labels[activeTab]}</p>
 <div className="flex-1 min-w-0 max-w-lg ml-auto"><TopSearchBar state={state} onNavigateTab={onNavigateTab} onOpenAddExpense={onOpenAddExpense} onOpenPricing={onOpenPricing}/></div>
 <button type="button" className="nd-header-assistant shrink-0 rounded-xl p-2 hover:bg-orange-50" aria-label="Open assistant" onClick={()=>onNavigateTab('ai')}><Sparkles size={20}/></button>
 <button type="button" className="relative shrink-0 p-2 rounded-xl hover:bg-orange-50" aria-label={'Notifications: '+reminderCount+' reminders'} onClick={()=>onNavigateTab('alerts')}><Bell size={21}/>{reminderCount>0&&<span className="absolute -top-1 -right-1 rounded-full bg-orange-700 text-white text-[10px] min-w-4 px-1">{Math.min(reminderCount,99)}{reminderCount>99?'+':''}</span>}</button>
 <button id="top-header-profile-btn" onClick={()=>onNavigateTab('me')} aria-label="Open account" className="shrink-0 flex items-center gap-2 rounded-full border border-stone-200 p-1.5 pr-2 sm:pr-3"><span className="grid place-items-center rounded-full bg-orange-50 text-orange-800 w-8 h-8 text-sm font-semibold overflow-hidden">{state.user.avatarUrl?<img src={state.user.avatarUrl} alt="" className="w-full h-full object-cover" referrerPolicy="no-referrer"/>:state.user.name?state.user.name.charAt(0).toUpperCase():<User size={17}/>}</span><span className="hidden sm:inline text-xs text-stone-700 max-w-28 truncate">{state.user.name||'Account'}</span></button>
 </div></header>;
}
