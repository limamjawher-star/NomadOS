import React from 'react';
export function PageLoading(){return <div role="status" className="nd-card flex items-center gap-3 text-sm text-stone-600"><span className="w-4 h-4 border-2 border-orange-600 border-r-transparent rounded-full animate-spin"/>Opening page…</div>;}
export class PageBoundary extends React.Component<{children:React.ReactNode},{failed:boolean}>{
 state={failed:false};
 static getDerivedStateFromError(){return {failed:true};}
 render(){if(this.state.failed)return <section role="alert" className="nd-card space-y-3"><h2 className="font-semibold">This page could not open</h2><p className="text-sm text-stone-600">A connection or application update may be required. Save or export drafts in other pages before reloading.</p><button className="nd-secondary" onClick={()=>{if(window.confirm('Reload NomadOS? Unsaved drafts may be lost.'))window.location.reload();}}>Reload app</button></section>;return this.props.children;}
}
