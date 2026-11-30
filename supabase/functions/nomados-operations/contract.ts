export const roles=['owner','support','privacy','billing'] as const;
export type Role=typeof roles[number];
export const checks=['identity_checked','export_offered','billing_checked','retention_checked','storage_plan_checked','session_plan_checked'] as const;
export type Checks=Record<typeof checks[number],boolean>;
const uuid=(v:unknown):v is string=>typeof v==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);
const read=['overview','customers','billing','tickets','privacy','audit','community_reports'];
export const moderationActions=['moderation_review','moderation_dismiss','moderation_cancel','moderation_private'] as const;
export function isModerationAction(action:string){return action==='community_reports'||(moderationActions as readonly string[]).includes(action);}
export function parseOperation(raw:unknown){
 if(!raw||typeof raw!=='object'||Array.isArray(raw))return null;
 const d=raw as Record<string,unknown>,a=d.action,n=Object.keys(d).length;
 if(a==='access'&&n===1)return {p_action:a};
 if(typeof a!=='string')return null;
 if(read.includes(a)&&n===2&&typeof d.offset==='number'&&Number.isInteger(d.offset)&&d.offset>=0&&d.offset<=10000)return {p_action:a,p_offset:d.offset};
 if(!uuid(d.target))return null;
 if((moderationActions as readonly string[]).includes(a)&&n===2)return {p_action:a,p_target:d.target};
 if(a==='deletion_claim'&&n===2)return {p_action:a,p_target:d.target};
 if(typeof d.revision!=='number'||!Number.isInteger(d.revision)||d.revision<1||d.revision>2147483646)return null;
 if(a==='deletion_release'&&n===3)return {p_action:a,p_target:d.target,p_revision:d.revision};
 if((a==='ticket_reply'||a==='ticket_close')&&n===4&&typeof d.response==='string'&&d.response.trim().length>=1&&d.response.trim().length<=2000)return {p_action:a,p_target:d.target,p_revision:d.revision,p_response:d.response.trim()};
 if(a==='deletion_review'&&n===4&&d.checks&&typeof d.checks==='object'&&!Array.isArray(d.checks)&&Object.keys(d.checks).length===6&&checks.every(k=>typeof (d.checks as Record<string,unknown>)[k]==='boolean'))return {p_action:a,p_target:d.target,p_revision:d.revision,p_checks:d.checks};
 return null;
}
export function hasAal2(token:string){try{const p=token.split('.')[1].replace(/-/g,'+').replace(/_/g,'/');return JSON.parse(atob(p)).aal==='aal2';}catch{return false;}}
