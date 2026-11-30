import React,{useState,useRef,type CSSProperties,type PointerEvent} from 'react';
import './liquid-glass.css';
import './consumer-workspace.css';
import {LayoutDashboard,Plane,Compass,MessageSquare,User,PanelLeftClose,PanelLeftOpen} from 'lucide-react';
import {Logo} from '../ui/Logo';
import {primaryTabs,primaryFor,contextualTabs,type WorkspaceTab} from './workspaceNavigation';
export type {WorkspaceTab} from './workspaceNavigation';
const icons={home:LayoutDashboard,explore:Compass,social:MessageSquare,travel:Plane,finance:User};
const tabs=primaryTabs.map(t=>({...t,icon:icons[t.id]}));
export function WorkspaceSections({activeTab,onSelectTab}:{activeTab:WorkspaceTab;onSelectTab:(tab:WorkspaceTab)=>void}){
 const sections=contextualTabs(activeTab);
 if(!sections.length)return null;
 return <nav aria-label="Section navigation" className="nd-consumer-sections">{sections.map(t=><button key={t.id} type="button" aria-current={activeTab===t.id?'page':undefined} onClick={()=>onSelectTab(t.id)}>{t.label}</button>)}</nav>;
}
interface Props{activeTab:WorkspaceTab;onSelectTab:(tab:WorkspaceTab)=>void}
export function Navigation({activeTab,onSelectTab}:Props){
 const [collapsed,setCollapsed]=useState(false);
 const [dragSlot,setDragSlot]=useState<number|null>(null);
 const gesture=useRef<{id:number;x:number;y:number;dragging:boolean}|null>(null);
 const suppressClick=useRef(false);
 const primary=primaryFor(activeTab);
 const select=(id:WorkspaceTab)=>onSelectTab(id);
 const currentSlot=tabs.findIndex(t=>t.id===primary);
 const lensSlot=dragSlot??Math.max(0,currentSlot);
 const slotAt=(event:PointerEvent<HTMLElement>)=>{const bounds=event.currentTarget.getBoundingClientRect();return Math.max(0,Math.min(4,Math.floor((event.clientX-bounds.left)/Math.max(1,bounds.width)*5)));};
 const finishDrag=(event:PointerEvent<HTMLElement>,cancel=false)=>{
  const g=gesture.current;if(!g||g.id!==event.pointerId)return;
  gesture.current=null;setDragSlot(null);
  if(!g.dragging)return;
  if(event.currentTarget.hasPointerCapture(event.pointerId))event.currentTarget.releasePointerCapture(event.pointerId);
  if(cancel){suppressClick.current=false;return;}
  suppressClick.current=true;
  const slot=slotAt(event);select(tabs[slot].id);
 };
 const item=(tab:typeof tabs[number],mobile=false)=>{const Icon=tab.icon;return <button key={tab.id} type="button" aria-label={tab.label} title={tab.label} aria-current={primary===tab.id?'page':undefined} onClick={()=>select(tab.id)} className={(mobile?'flex min-h-12 min-w-0 flex-1 flex-col items-center justify-center gap-1 rounded-xl px-1 py-2 text-[11px]':'flex w-full items-center gap-3 rounded-xl px-3 py-3 text-sm text-left')+' nd-glass-nav-item font-medium transition-colors '+(primary===tab.id?'bg-orange-50 text-orange-800':'text-stone-600 hover:bg-stone-100 hover:text-stone-900')}><Icon size={20} strokeWidth={1.8}/><span className="nd-glass-nav-label">{tab.label}</span></button>};
 return <>
 <aside data-collapsed={collapsed} className="nd-glass-sidebar hidden lg:flex fixed inset-y-0 left-0 z-40 w-60 flex-col overflow-y-auto bg-white border-r border-stone-200 px-4 py-6"><div className="nd-glass-brand"><button className="text-left px-2 pb-10 nd-glass-brand-logo" onClick={()=>select('home')} aria-label="NomadOS overview"><Logo showBadge={false}/></button><button type="button" className="nd-glass-collapse" aria-label={collapsed?'Expand sidebar':'Collapse sidebar'} aria-expanded={!collapsed} aria-controls="desktop-workspace-nav" onClick={()=>setCollapsed(v=>!v)}>{collapsed?<PanelLeftOpen size={18}/>:<PanelLeftClose size={18}/>}</button></div><p className="nd-glass-sidebar-heading px-3 mb-3 text-xs font-semibold text-stone-500">Discover & organize</p><nav id="desktop-workspace-nav" aria-label="Desktop workspace" className="space-y-1">{tabs.map(t=>item(t))}</nav><div className="nd-glass-sidebar-footer mt-auto rounded-xl border border-stone-200 bg-stone-50 p-4"><p className="font-semibold text-xs">Make anywhere home.</p><p className="mt-1 text-xs text-stone-600">Explore, connect and travel with confidence.</p></div></aside>
 <div className="nd-glass-mobile lg:hidden fixed inset-x-0 bottom-0 z-40 bg-white border-t border-stone-200 px-2 pb-[max(0.4rem,env(safe-area-inset-bottom))] pt-1">
 <nav aria-label="Mobile workspace" className="nd-glass-tabbar flex items-stretch gap-1 max-w-xl mx-auto" data-dragging={dragSlot!==null} style={{'--nd-lens-slot':lensSlot} as CSSProperties}
 onPointerDown={e=>{if(!e.isPrimary||e.button!==0)return;suppressClick.current=false;gesture.current={id:e.pointerId,x:e.clientX,y:e.clientY,dragging:false};}}
 onPointerMove={e=>{const g=gesture.current;if(!g||g.id!==e.pointerId)return;const dx=Math.abs(e.clientX-g.x),dy=Math.abs(e.clientY-g.y);if(!g.dragging){if(dy>10&&dy>dx){gesture.current=null;return;}if(dx<10||dx<=dy)return;g.dragging=true;e.currentTarget.setPointerCapture(e.pointerId);}setDragSlot(slotAt(e));}}
 onPointerUp={e=>finishDrag(e)} onPointerCancel={e=>finishDrag(e,true)} onLostPointerCapture={e=>finishDrag(e,true)}
 onClickCapture={e=>{if(suppressClick.current&&e.detail!==0){e.preventDefault();e.stopPropagation();suppressClick.current=false;}}}><span className="nd-glass-lens" aria-hidden="true"/>{tabs.map(t=>item(t,true))}</nav>
 </div></>;
}
