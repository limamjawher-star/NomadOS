import React,{useEffect,useState} from 'react';
import {SyncService,type SyncState} from '../../services/syncService';
export function SyncStatus({userId}:{userId:string}) {
 const [state,setState]=useState<SyncState>({phase:'idle',pending:0});
 useEffect(()=>SyncService.subscribe(userId,setState),[userId]);
 const message=state.phase==='synced'?'Cloud sync up to date':state.phase==='syncing'?'Syncing…':state.phase==='offline'?'Offline · changes stay on this device':state.phase==='attention'?'Sync needs attention · local records retained':'Checking sync…';
 return <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2 text-xs text-stone-600 border-b border-stone-100 bg-white" role="status"><span>{message}{state.pending>0?' · '+state.pending+' pending':''}</span><button type="button" disabled={state.phase==='syncing'} className="font-medium text-orange-700 disabled:opacity-50" onClick={()=>void SyncService.syncAll(userId)}>Retry sync</button></div>;
}
