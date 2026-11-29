import React,{useEffect,useState} from 'react';
import {ShieldCheck,CalendarClock,Trash2} from 'lucide-react';
import type {NomadState} from '../../types';
import {SCHENGEN_COUNTRIES} from '../../utils/schengenCalculator';
import {countRollingDays} from '../../utils/presenceDays';
import {COUNTRY_OPTIONS,RULE_SOURCES,deadlineStatus,daysUntil,localToday,simulateStay,passportCheck,calendarDay,validInterval} from '../../utils/compliance';
export function CompliancePanel({state,onLogStay,onDeleteStay,onOpenReminders}:{onOpenReminders:()=>void;state:NomadState;onLogStay:()=>void;onDeleteStay:(id:string)=>void}){
 const today=localToday();const [entry,setEntry]=useState(today),[exit,setExit]=useState(today),[issue,setIssue]=useState(''),[expiry,setExpiry]=useState(''),[includePlans,setIncludePlans]=useState(true),[confirmed,setConfirmed]=useState(false);
 const codeSet=new Set(SCHENGEN_COUNTRIES.map(c=>c.code));
 const history=state.schengenStays.filter(s=>codeSet.has(s.countryCode));
 const ignored=state.schengenStays.length-history.length;
 const planned=includePlans?state.trips.filter(t=>codeSet.has(t.countryCode)&&t.departureDate>=today).map(t=>({entryDate:t.arrivalDate,exitDate:t.departureDate})):[];
 const result=confirmed&&!ignored?simulateStay(history,planned,entry,exit):null;
 const passport=passportCheck(issue,expiry,entry,exit);
 const used=countRollingDays(history,today);
 const field='block w-full mt-1 rounded-xl border border-stone-200 p-2.5 text-sm';
 return <div className="space-y-4">
 <section className="rounded-2xl bg-white border border-stone-200 p-5 space-y-4">
 <div className="flex items-center gap-2"><ShieldCheck className="text-orange-600" size={22}/><h3 className="font-semibold text-stone-900">Schengen short-stay planner</h3></div>
 <p className="text-xs text-stone-600">For travelers subject to the standard 90 days in any rolling 180 days. Entry and exit count. Record only days subject to the short-stay rule; authorized residence/long-stay periods and special rules require separate assessment.</p>
 <div className="grid grid-cols-2 gap-3"><div className="rounded-xl bg-stone-50 p-3"><span className="text-xs text-stone-500">Recorded days used</span><p className="text-2xl font-bold">{used}/90</p></div><div className="rounded-xl bg-stone-50 p-3"><span className="text-xs text-stone-500">Remaining today</span><p className="text-2xl font-bold">{Math.max(0,90-used)}</p></div></div>
 <div className="h-2 rounded-full bg-stone-100 overflow-hidden"><div className={'h-full '+(used>90?'bg-red-500':'bg-orange-500')} style={{width:Math.min(100,used/90*100)+'%'}}/></div>
 {ignored>0&&<p role="alert" className="text-xs text-red-700">Some records have unrecognized Schengen country codes. Correct the records before relying on results.</p>}
 <div className="flex justify-between items-center"><h4 className="text-sm font-semibold">Stay ledger</h4><button onClick={onLogStay} className="text-sm text-orange-700 font-semibold">+ Log short stay</button></div>
 {!state.schengenStays.length&&<p className="text-xs text-stone-500">No recorded stays. An empty ledger does not establish eligibility.</p>}
 {state.schengenStays.map(s=><div key={s.id} className="flex gap-2 items-center justify-between border-t border-stone-100 pt-2 text-xs"><span><strong>{s.country}</strong> · {s.entryDate} → {s.exitDate}</span><button aria-label={'Delete stay in '+s.country} onClick={()=>onDeleteStay(s.id)}><Trash2 size={15}/></button></div>)}
 </section>
 <section className="rounded-2xl bg-white border border-stone-200 p-5 space-y-3"><h3 className="font-semibold">Simulate a future short stay</h3><div className="grid grid-cols-1 sm:grid-cols-2 gap-2"><label className="text-xs">Entry date<input type="date" value={entry} min={today} onChange={e=>setEntry(e.target.value)} className={field}/></label><label className="text-xs">Exit date<input type="date" value={exit} min={entry} onChange={e=>setExit(e.target.value)} className={field}/></label></div>
 <label className="flex items-start gap-2 text-xs"><input type="checkbox" checked={includePlans} onChange={e=>setIncludePlans(e.target.checked)}/> Include other recorded future Schengen trips</label>
 <label className="flex items-start gap-2 text-xs"><input type="checkbox" checked={confirmed} onChange={e=>setConfirmed(e.target.checked)}/> I am subject to the standard short-stay rule and have entered the relevant travel history.</label>
 {confirmed&&entry>=today&&result?<div role="status" className={'rounded-xl p-3 text-sm '+(result.conflict?'bg-red-50 text-red-800':'bg-orange-50 text-stone-800')}><strong>{result.conflict?'Projected limit breach on '+result.conflict:'No 90/180-day conflict found in supplied dates'}</strong><p className="mt-1 text-xs">{result.tripDays} calendar days · {result.exitUsed} days in rolling window at exit. This is not permission to enter or stay.</p></div>:<p className="text-xs text-stone-500">Confirm the rule applies and supply valid dates and history to simulate.</p>}
 <a className="text-xs underline text-orange-700" href={RULE_SOURCES.calculator} target="_blank" rel="noreferrer">European Commission official calculator</a>
 </section>
 <section className="rounded-2xl bg-white border border-stone-200 p-5 space-y-3"><h3 className="font-semibold">Passport date check</h3><p className="text-xs text-stone-600">Standard non-EU short-stay passport conditions only; uses the simulated entry and exit above. Exceptions and additional entry conditions may apply. Dates are not saved.</p><div className="grid grid-cols-1 sm:grid-cols-2 gap-2"><label className="text-xs">Issue date<input type="date" value={issue} onChange={e=>setIssue(e.target.value)} className={field}/></label><label className="text-xs">Expiry date<input type="date" value={expiry} onChange={e=>setExpiry(e.target.value)} className={field}/></label></div>{passport&&confirmed&&<div className="bg-stone-50 p-3 rounded-xl text-xs space-y-1"><p>Minimum expiry: {passport.minimumExpiry}</p><p>{passport.expiryEnough?'Expiry date meets standard rule':'Expiry date falls short of standard rule'}</p><p>{passport.issuedWithinTenYears?'Issue date within previous ten years':'Issue date requires review'}</p></div>}<a href={RULE_SOURCES.passport} target="_blank" rel="noreferrer" className="text-xs text-orange-700 underline">Official travel document requirements</a></section>
 <section className="nd-card space-y-3"><h3 className="font-semibold">Visa & residency deadlines</h3><p className="text-xs text-stone-600">Manage official expiry dates and renewals in Notifications. Import previous device dates there; original local records remain intact.</p><button className="nd-primary" onClick={onOpenReminders}>Open reminders</button></section>
 <section className="rounded-xl border border-stone-200 p-4 text-xs text-stone-600 space-y-2"><h3 className="font-semibold text-stone-900">Verify before traveling</h3><p>Visa and residency rights depend on nationality, permits, purpose and destination. NomadOS does not determine visa eligibility or guarantee admission. Sources reviewed 29 Nov 2026.</p><div className="flex flex-wrap gap-3">{[['Visa application guidance',RULE_SOURCES.visa],['Immigration portal',RULE_SOURCES.residency],['Schengen Borders Code',RULE_SOURCES.law]].map(([name,url])=><a key={name} href={url} target="_blank" rel="noreferrer" className="text-orange-700 underline">{name}</a>)}</div></section>
 </div>;
}
