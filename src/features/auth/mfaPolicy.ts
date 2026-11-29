export function requiresMfa(current:unknown,next:unknown){return next==='aal2'&&current!=='aal2';}
export function validTotp(value:string){return /^\d{6}$/.test(value);}
