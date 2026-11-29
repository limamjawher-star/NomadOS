import React from 'react';
import {ArrowUpRight,Plane,Wallet,ShieldCheck,CalendarDays,MapPin,Plus,ArrowRight,UserRound,ClipboardList} from 'lucide-react';
import {workspaceAdvice} from '../intelligence/assistant/localAssistant';
import type {NomadState} from '../../types';
import {workspaceMetrics,usd} from '../../utils/workspaceMetrics';
import {localToday} from '../../utils/compliance';
import {countRollingDays} from '../../utils/presenceDays';
import {SCHENGEN_COUNTRIES} from '../../utils/schengenCalculator';
import type {WorkspaceTab} from '../../components/navigation/Navigation';
interface Props{state:NomadState;onNavigateTab:(tab:WorkspaceTab)=>void;onOpenPricing:()=>void;onOpenOnboarding:()=>void;onToggleEventRSVP:(eventId:string)=>void;onOpenCreateMeetup:()=>void;onOpenCompliance:()=>void;onOpenNewTrip:()=>void}
export function HomeDashboard({state,onNavigateTab,onOpenOnboarding,onOpenCompliance,onOpenNewTrip}:Props){
 const today=localToday(),m=workspaceMetrics(state,today);
 const stays=state.schengenStays.filter(s=>SCHENGEN_COUNTRIES.some(c=>c.code===s.countryCode));
 const used=countRollingDays(stays,today),next=m.upcoming[0]||m.active[0];
 const name=state.user.name.trim().split(' ')[0];
 const month=new Intl.DateTimeFormat('en',{month:'long',year:'numeric'}).format(new Date());
 const currentDate=new Intl.DateTimeFormat('en',{weekday:'long',month:'long',day:'numeric'}).format(new Date());
 return <div id="home-dashboard-view" className="space-y-6">
 <header className="flex flex-wrap justify-between items-end gap-4"><div><p className="nd-eyebrow">{currentDate}</p><h1 className="nd-page-title mt-2">{name?'Welcome, '+name:'Your life abroad.'}</h1><p className="mt-2 text-sm text-stone-600">{state.currentCity?<><MapPin size={15} className="inline mr-1"/>{state.currentCity}</>:'Your travel, money and everyday plans in one place.'}</p></div><button className="nd-primary" onClick={onOpenNewTrip}><Plus size={18}/> Plan a trip</button></header>
 <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4">
 <button className="nd-card text-left hover:border-orange-300" onClick={onOpenCompliance}><div className="nd-metric-label"><span>Short-stay days recorded</span><ShieldCheck size={19} className="text-orange-700"/></div><p className="nd-metric">{used}<span className="text-base text-stone-500 font-normal"> / 90</span></p><div className="nd-progress"><div style={{width:Math.min(100,used/90*100)+'%'}}/></div><p className="text-xs text-stone-600 mt-2">{stays.length?'Rolling 180 days · not travel clearance':'No stays recorded'}</p></button>
 <button className="nd-card text-left hover:border-orange-300" onClick={()=>onNavigateTab('finance')}><div className="nd-metric-label"><span>Spending this month</span><Wallet size={19} className="text-orange-700"/></div><p className="nd-metric">{usd(m.monthSpend)}</p><div className="nd-progress"><div style={{width:m.budget?Math.min(100,m.monthSpend/m.budget*100)+'%':'0%'}}/></div><p className="text-xs text-stone-600 mt-2">{m.budget?usd(m.budget)+' budget · '+month:'No budget set'}</p></button>
 <button className="nd-card text-left hover:border-orange-300" onClick={()=>onNavigateTab('travel')}><div className="nd-metric-label"><span>Upcoming trips</span><Plane size={19} className="text-orange-700"/></div><p className="nd-metric">{m.upcoming.length}</p><p className="text-xs text-stone-600 mt-3">{next?next.city+' · '+next.arrivalDate:'Your next destination awaits'}</p></button>
 </div>
 <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)] gap-5 items-start">
 <div className="space-y-5 min-w-0"><section className="nd-card"><div className="nd-section-head"><h2>Next steps</h2><span className="nd-eyebrow">Your workspace</span></div>
 <div className="divide-y divide-stone-100">
 {!state.hasCompletedOnboarding&&<button className="nd-action-row" onClick={onOpenOnboarding}><span className="nd-icon"><UserRound size={20}/></span><span className="flex-1 text-left"><strong>Personalize your workspace</strong><small>Add your profile and current city</small></span><ArrowRight size={17}/></button>}
 <button className="nd-action-row" onClick={onOpenCompliance}><span className="nd-icon"><ShieldCheck size={20}/></span><span className="flex-1 text-left"><strong>Review travel compliance</strong><small>{used>90?'Recorded short-stay count above 90 · review dates':'Log stays, check passport dates and track permit renewals'}</small></span><ArrowRight size={17}/></button>
 <button className="nd-action-row" onClick={()=>onNavigateTab('finance')}><span className="nd-icon"><Wallet size={20}/></span><span className="flex-1 text-left"><strong>Manage your finances</strong><small>Record expenses and review your monthly budget</small></span><ArrowRight size={17}/></button>
 </div></section>
 <section className="nd-card"><div className="nd-section-head"><h2>Smart recommendations</h2><button className="nd-link" onClick={()=>onNavigateTab('ai')}>Intelligence <ArrowRight size={15}/></button></div><p className="text-xs text-stone-600 mb-2">Based on available records · calculated locally.</p>{workspaceAdvice(state,today).slice(0,2).map(a=><button key={a.title} className="nd-action-row border-t border-stone-100" onClick={()=>onNavigateTab(a.tab)}><span className="flex-1 text-left"><strong>{a.title}</strong><small>{a.detail}</small></span><ArrowRight size={17}/></button>)}</section>
 <section className="nd-card"><div className="nd-section-head"><h2>Life abroad</h2><ClipboardList size={20} className="text-orange-700"/></div><p className="text-sm text-stone-600 mb-4">Organize your next move, housing, budget and arrival deadlines.</p><button className="nd-primary" onClick={()=>onNavigateTab('life')}>Open relocation planner <ArrowRight size={17}/></button></section>
 </div>
 <div className="space-y-5 min-w-0"><section className="nd-card"><div className="nd-section-head"><h2>Upcoming travel</h2><button onClick={()=>onNavigateTab('travel')} className="nd-link">View trips <ArrowUpRight size={15}/></button></div>
 {m.upcoming.length?<div className="divide-y divide-stone-100">{m.upcoming.slice(0,4).map(t=><div key={t.id} className="flex gap-3 py-3 items-center"><span className="nd-icon"><CalendarDays size={20}/></span><div className="min-w-0 flex-1"><p className="font-semibold text-sm truncate">{t.city}, {t.country}</p><p className="text-xs text-stone-600">{t.arrivalDate} – {t.departureDate}</p></div></div>)}</div>:<div className="nd-empty"><CalendarDays size={28}/><h3>No upcoming trips</h3><p>Start with a destination and dates.</p><button className="nd-secondary" onClick={onOpenNewTrip}>Add a trip</button></div>}</section>
 <section className="nd-card"><div className="nd-section-head"><h2>Monthly budget</h2><button className="nd-link" onClick={()=>onNavigateTab('finance')}>Review <ArrowUpRight size={15}/></button></div><div className="flex items-baseline justify-between gap-2"><p className="text-2xl font-semibold tabular-nums">{usd(m.monthSpend)}</p><p className="text-xs text-stone-500">of {usd(m.budget)}</p></div><div className="nd-progress mt-3"><div style={{width:m.budget?Math.min(100,m.monthSpend/m.budget*100)+'%':'0%'}}/></div><p className="mt-3 text-sm text-stone-600">{m.remaining>=0?usd(m.remaining)+' remaining in your budget':usd(-m.remaining)+' above budget'}</p><div className="mt-4 border-t border-stone-100 pt-3 space-y-2">{m.categoryTotals.length?m.categoryTotals.slice(0,4).map(([category,value])=><div className="flex justify-between gap-3 text-xs" key={category}><span>{category}</span><span className="font-medium">{usd(value)}</span></div>):<p className="text-xs text-stone-500">No expenses recorded this month.</p>}</div></section></div></div>
 </div>;
}
