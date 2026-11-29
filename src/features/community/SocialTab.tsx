import React from 'react';
import {Users,ArrowRight} from 'lucide-react';
import type {NomadState} from '../../types';
interface Props{state:NomadState;onToggleEventRSVP:(id:string)=>void;onAddEvent:(title:string,date:string,city:string)=>void;onSetCity:(city:string)=>void;onNavigateTab?:(tab:'home'|'travel'|'finance'|'explore'|'social'|'me')=>void}
export function SocialTab({onNavigateTab}:Props){return <div id="social-view" className="max-w-4xl mx-auto space-y-5"><header><p className="nd-eyebrow">Community</p><h1 className="nd-page-title mt-2">Community</h1></header><section className="nd-card nd-empty"><Users size={32}/><h3>Community is not available during beta</h3><p>Live locations, member discovery, event sharing and messaging require a real backend, consent and moderation. No messages or locations are shared from this page.</p><button className="nd-primary" onClick={()=>onNavigateTab?.('home')}>Back to overview <ArrowRight size={16}/></button></section></div>;}
