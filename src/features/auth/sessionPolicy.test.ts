import {describe,it,expect} from 'vitest';
import {recoveryKey,confirmedIdentity,isRejectedSession,allowOffline} from './sessionPolicy';
const token=(id:string)=>'header.'+btoa(JSON.stringify({session_id:id}))+'.signature';
const a='00000000-0000-4000-8000-000000000001',b='00000000-0000-4000-8000-000000000002';
describe('session isolation',()=>{
 it('binds recovery to account and stable session id',()=>{expect(recoveryKey(token(a),'alice')).not.toEqual(recoveryKey(token(b),'alice'));expect(recoveryKey(token(a),'alice')).not.toEqual(recoveryKey(token(a),'bob'));});
 it('rejects malformed recovery identity',()=>expect(recoveryKey('invalid','alice')).toBeNull());
 it('requires confirmed matching nonanonymous identity',()=>{expect(confirmedIdentity('a',{id:'a',email_confirmed_at:'2026-01-01'})).toBe(true);expect(confirmedIdentity('a',{id:'b',email_confirmed_at:'2026-01-01'})).toBe(false);expect(confirmedIdentity('a',{id:'a'})).toBe(false);expect(confirmedIdentity('a',{id:'a',email_confirmed_at:'x',is_anonymous:true})).toBe(false);});
 it('permits offline use only for a previously verified session in this tab',()=>{expect(allowOffline(a,a,false)).toBe(true);expect(allowOffline(null,a,false)).toBe(false);expect(allowOffline(a,b,false)).toBe(false);expect(allowOffline(a,a,true)).toBe(false);});
 it('distinguishes authorization failure from unavailable network',()=>{expect(isRejectedSession(401)).toBe(true);expect(isRejectedSession(403)).toBe(true);expect(isRejectedSession(503)).toBe(false);});
});
