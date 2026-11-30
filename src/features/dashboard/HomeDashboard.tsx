import React from 'react';
import {ArrowUpRight,Plane,Wallet,ShieldCheck,CalendarDays,MapPin,Plus,ArrowRight,UserRound,Users,Compass,Bell,ClipboardList} from 'lucide-react';
import {DestinationPhoto,findDestinationPhoto,communityLifestylePhoto} from '../explore/destinationPhotos';
import {workspaceAdvice} from '../intelligence/assistant/localAssistant';
import type {NomadState} from '../../types';
import {workspaceMetrics,usd} from '../../utils/workspaceMetrics';
import {localToday,daysUntil} from '../../utils/compliance';
import {countRollingDays} from '../../utils/presenceDays';
import {SCHENGEN_COUNTRIES} from '../../utils/schengenCalculator';
import type {WorkspaceTab} from '../../components/navigation/Navigation';
interface Props{reminderCount?:number;state:NomadState;onNavigateTab:(tab:WorkspaceTab)=>void;onOpenPricing:()=>void;onOpenOnboarding:()=>void;onToggleEventRSVP:(eventId:string)=>void;onOpenCreateMeetup:()=>void;onOpenCompliance:()=>void;onOpenNewTrip:()=>void}
export function HomeDashboard({state,onNavigateTab,onOpenOnboarding,onOpenCompliance,onOpenNewTrip,reminderCount=0}:Props){
 const today=localToday(),m=workspaceMetrics(state,today);
 const stays=state.schengenStays.filter(s=>SCHENGEN_COUNTRIES.some(c=>c.code===s.countryCode));
 const used=countRollingDays(stays,today),next=m.active[0]||m.upcoming[0];
 const heroPhoto=next?findDestinationPhoto(next.city,next.countryCode):undefined;
 const name=state.user.name.trim().split(' ')[0];
 const currentDate=new Intl.DateTimeFormat('en',{weekday:'long',month:'long',day:'numeric'}).format(new Date());
 const cities=[...new Set([state.currentCity,...m.upcoming.map(t=>t.city)].filter(Boolean))].slice(0,5);
 const until=next?daysUntil(next.arrivalDate,today):null;
 const actions=[{label:'Plan a trip',icon:Plane,run:onOpenNewTrip},{label:'Find people',icon:Users,run:()=>onNavigateTab('social')},{label:'Track spending',icon:Wallet,run:()=>onNavigateTab('finance')},{label:'Explore places',icon:Compass,run:()=>onNavigateTab('explore')}];
 return <div id="home-dashboard-view" className="nd-consumer-home">
  <header className="nd-consumer-intro"><div><p className="nd-eyebrow">{currentDate}</p><h1 className="nd-page-title">{name&&name!=='Nomad'?'Welcome, '+name+'.':'Make anywhere home.'}</h1><p className="text-sm text-stone-600 mt-2">{state.currentCity?<><MapPin size={15} className="inline mr-1"/>{state.currentCity}</>:''}</p></div><button className="nd-primary" onClick={onOpenNewTrip}><Plus size={18}/> Plan a trip</button></header>
  <div className="nd-home-hero-grid">
   <section className={"nd-journey-hero"+(heroPhoto?" nd-journey-photo":"")}>{heroPhoto&&<DestinationPhoto key={heroPhoto.code} image={heroPhoto.image} label={heroPhoto.city} priority/> }
    <div className="nd-hero-art" aria-hidden="true"><svg viewBox="0 0 240 180" fill="none"><circle cx="175" cy="60" r="50" fill="#ffedd5"/><circle cx="175" cy="60" r="39" stroke="#fdba74" strokeWidth="1.5"/><path d="M0 157Q55 80 112 135T240 105V180H0Z" fill="#fed7aa"/><path d="M0 180Q75 123 128 151T240 133V180Z" fill="#fb923c" opacity=".65"/><path d="M12 135C43 55 130 105 161 44" stroke="#c2410c" strokeWidth="2" strokeDasharray="5 6" strokeLinecap="round"/><path d="m155 45 25-15-10 26-5-10-10-1Z" fill="#c2410c"/></svg></div>
    <div className="nd-hero-copy"><p className="nd-eyebrow text-orange-800">{next?(until!==null&&until<=0?'YOUR CURRENT JOURNEY':'YOUR NEXT DESTINATION'):'YOUR NEXT CHAPTER'}</p><h2>{next?next.city+', '+next.country:'Where to next?'}</h2><p>{next?next.arrivalDate+' – '+next.departureDate:'Plan your first trip.'}</p>{next&&until!==null&&until>0&&<p className="font-medium text-orange-800">In {until} {until===1?'day':'days'}</p>}<button className="nd-primary" onClick={next?()=>onNavigateTab('travel'):onOpenNewTrip}>{next?'Open my journey':'Plan my first trip'} <ArrowRight size={16}/></button></div>
   </section>
   <section className="nd-community-hero nd-community-photo"><DestinationPhoto image={communityLifestylePhoto.image} label="Community"/><div className="nd-community-copy"><h2>Find your people.</h2><p className="text-sm text-stone-600">Meet people along your journey.</p></div>{cities.length>0&&<div className="nd-city-chips">{cities.map(city=><span key={city}>{city}</span>)}</div>}<button className="nd-secondary" onClick={()=>onNavigateTab('social')}>Explore community <ArrowUpRight size={16}/></button></section>
  </div>
  <section aria-label="Quick actions" className="nd-quick-actions">{actions.map(a=><button key={a.label} className="nd-quick-action" onClick={a.run}><span><a.icon size={23} strokeWidth={1.75}/></span><strong>{a.label}</strong><ArrowUpRight size={15} className="nd-action-arrow"/></button>)}</section>
  {!state.hasCompletedOnboarding&&<section className="nd-onboarding-strip"><UserRound size={22}/><div><strong>Make NomadOS yours</strong><p>Add your name and city.</p></div><button className="nd-secondary" onClick={onOpenOnboarding}>Set up profile</button></section>}
  <section><div className="nd-section-head"><h2>Your travel essentials</h2><button className="nd-link" onClick={()=>onNavigateTab('alerts')}>All reminders <ArrowRight size={15}/></button></div><div className="nd-essentials-grid">
   <button className="nd-card text-left" onClick={onOpenCompliance}><div className="nd-metric-label">Recorded short-stay days <ShieldCheck size={19} className="text-orange-700"/></div><p className="nd-metric">{used}<span className="text-base text-stone-500 font-normal"> / 90</span></p><div className="nd-progress"><div style={{width:Math.min(100,used/90*100)+'%'}}/></div><p className="text-xs text-stone-600 mt-2">{stays.length?'Rolling 180 days · not travel clearance':'No stays recorded'}</p></button>
   <button className="nd-card text-left" onClick={()=>onNavigateTab('finance')}><div className="nd-metric-label">Spending this month <Wallet size={19} className="text-orange-700"/></div><p className="nd-metric">{usd(m.monthSpend)}</p><div className="nd-progress"><div style={{width:m.budget?Math.min(100,m.monthSpend/m.budget*100)+'%':'0%'}}/></div><p className="text-xs text-stone-600 mt-2">{m.budget?usd(m.budget)+' budget':'No budget set'}</p></button>
   <button className="nd-card text-left" onClick={()=>onNavigateTab('alerts')}><div className="nd-metric-label">Reminders <Bell size={19} className="text-orange-700"/></div><p className="nd-metric">{reminderCount}</p><p className="text-xs text-stone-600">{reminderCount?'Review your dates':'None recorded'}</p></button>
  </div></section>
  <div className="nd-home-hero-grid"><section className="nd-card"><div className="nd-section-head"><h2>Coming up</h2><button className="nd-link" onClick={()=>onNavigateTab('travel')}>My journey <ArrowRight size={15}/></button></div>{m.upcoming.length?m.upcoming.slice(0,4).map(t=><button key={t.id} className="nd-action-row text-left" onClick={()=>onNavigateTab('travel')}><span className="nd-icon"><CalendarDays size={20}/></span><span className="flex-1"><strong>{t.city}, {t.country}</strong><small>{t.arrivalDate} – {t.departureDate}</small></span><ArrowRight size={16}/></button>):<div className="nd-empty"><CalendarDays size={26}/><h3>No upcoming trips</h3><p>Start with a destination and dates.</p><button className="nd-secondary" onClick={onOpenNewTrip}>Add a trip</button></div>}</section>
  <section className="nd-card"><div className="nd-section-head"><h2>For your journey</h2><button className="nd-link" onClick={()=>onNavigateTab('ai')}>Assistant <ArrowRight size={15}/></button></div>{workspaceAdvice(state,today).slice(0,2).map(a=><button key={a.title} className="nd-action-row text-left" onClick={()=>onNavigateTab(a.tab)}><span className="flex-1"><strong>{a.title}</strong><small>{a.detail}</small></span><ArrowRight size={15}/></button>)}<button className="nd-action-row text-left" onClick={()=>onNavigateTab('life')}><span className="nd-icon"><ClipboardList size={20}/></span><span className="flex-1"><strong>Prepare your next move</strong><small>Housing, tasks, budget</small></span><ArrowRight size={15}/></button></section></div>
 </div>;
}
