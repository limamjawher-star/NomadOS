// These are UI isolation helpers, not JWT verification or server authorization.
export function sessionIdentity(token:string):string|null{
 try{const segment=token.split('.')[1].replace(/-/g,'+').replace(/_/g,'/');const x=JSON.parse(atob(segment));return typeof x.session_id==='string'&&/^[0-9a-f-]{36}$/i.test(x.session_id)?x.session_id:null;}catch{return null;}
}
export function recoveryKey(token:string,user:string):string|null{const id=sessionIdentity(token);return id?'nomados-recovery-v1:'+user+':'+id:null;}
export function confirmedIdentity(expected:string,actual:{id:string;email_confirmed_at?:string;is_anonymous?:boolean}|null|undefined){return !!actual&&actual.id===expected&&!!actual.email_confirmed_at&&actual.is_anonymous!==true;}
export function isRejectedSession(status:unknown){return status===401||status===403;}
export function allowOffline(verified:string|null,current:string|null,online:boolean){return !online&&!!verified&&verified===current;}
