import React,{useEffect,useRef,useState} from 'react';
import {Download,LifeBuoy} from 'lucide-react';
import {useAuth} from '../auth/AuthContext';
import {SupportTickets} from './SupportTickets';
import {AdminWorkspace} from './AdminWorkspace';
import {collectCloudExport,downloadJson} from './cloudExport';
const faqs=[
 ['How do I track a visa or permit?','Open Notifications, enter the date from your official document and save the reminder. The Schengen calculator is a planning tool, not entry clearance.'],
 ['Can I work offline?','The installed app can open its cached shell and available local ledger data. Cloud settings, sign-in, vault and billing need a connection. Keep pending changes until sync confirms them.'],
 ['How do I change my subscription?','Checkout is disabled in beta. When the billing provider is enabled, eligible accounts can manage renewal, cancellation and invoices through its customer portal.'],
 ['How do I export or delete my account?','Use the local export in your profile and the cloud workspace export below. Download test files separately. Submit or cancel a deletion request in Account security. A request is not completed erasure.'],
 ['How do I report a problem?','Record the page, approximate time, device and what happened. Do not include tokens, passwords, passport details or private documents. Use the support ticket form below. A staffed support process must be established before public launch.']
];
export function AccountHelp({section}:{section:'data'|'help'|'admin'}){
 const {user}=useAuth(),[busy,setBusy]=useState(false),[notice,setNotice]=useState(''),[progress,setProgress]=useState('');const task=useRef<AbortController>();
 useEffect(()=>()=>task.current?.abort(),[user?.id]);
 const run=async()=>{if(!user||task.current)return;const ctrl=new AbortController();task.current=ctrl;setBusy(true);setNotice('');try{const json=await collectCloudExport(user.id,ctrl.signal,setProgress);if(ctrl.signal.aborted)return;downloadJson(json);setNotice('Download requested. Check your browser downloads.');}catch(e){if(!ctrl.signal.aborted)setNotice(e instanceof Error?e.message:'Export unavailable.');else setNotice('Export canceled. No file created.');}finally{if(task.current===ctrl){task.current=undefined;setBusy(false);setProgress('');}}};
 return <div className="space-y-4">{section==='data'&&<section className="nd-card space-y-3"><h2 className="font-semibold flex gap-2 items-center"><Download size={19} className="text-orange-700"/>Data & privacy</h2><p className="text-sm text-stone-600">Export saved cloud workspace records, preferences and test-file metadata as JSON. Local unsynced records and file contents are separate. The export is not a transactional snapshot or complete legal data-access response.</p>{user?<div className="flex flex-wrap gap-2"><button className="nd-secondary" disabled={busy} onClick={()=>void run()}>Export cloud workspace</button>{busy&&<button className="nd-link" onClick={()=>task.current?.abort()}>Cancel export</button>}</div>:<p className="text-xs text-stone-600">Sign in to export cloud records. Guest changes are temporary.</p>}{busy&&<p role="status" className="text-xs">Reading {progress||'account'}…</p>}{notice&&<p role="status" className="text-xs">{notice}</p>}<p className="text-xs text-stone-500">Downloaded JSON is not encrypted. Store it securely. Beta limit: 5,000 records and 10 MiB per export; no partial download on failure.</p></section>}
 {section==='help'&&<><section className="nd-card space-y-3"><h2 className="font-semibold flex gap-2 items-center"><LifeBuoy size={19} className="text-orange-700"/>Help center</h2>{faqs.map(([q,a])=><details key={q} className="border-t border-stone-100 pt-3"><summary className="cursor-pointer text-sm font-medium py-1">{q}</summary><p className="text-sm text-stone-600 mt-2">{a}</p></details>)}</section>
 {user&&<SupportTickets key={user.id}/>}</>}{section==='admin'&&user&&<AdminWorkspace key={user.id}/>}</div>;
}
