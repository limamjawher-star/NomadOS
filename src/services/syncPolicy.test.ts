import {describe,it,expect} from 'vitest';
import {canAcknowledge,canPull,payload,sameContent,type Snapshot} from './syncPolicy';
const row=(extra:Partial<Snapshot>={}):Snapshot=>({id:'one',user_id:'alice',created_at:'2026-01-01T00:00:00Z',updated_at:'2026-01-02T00:00:00Z',deleted_at:null,sync_status:'pending_insert',city:'Paris',...extra});
describe('account-scoped synchronization policy',()=>{
 it('never acknowledges another account',()=>expect(canAcknowledge('trips',row({user_id:'bob'}),row(),'alice')).toBe(false));
 it('does not discard an edit made during a write',()=>expect(canAcknowledge('trips',row({city:'Rome'}),row(),'alice')).toBe(false));
 it('acknowledges only the unchanged local snapshot',()=>expect(canAcknowledge('trips',row(),row(),'alice')).toBe(true));
 it('never pulls over a pending local mutation',()=>expect(canPull(row(),row({sync_status:'synced',deleted_at:'2026-01-03'}),'alice')).toBe(false));
 it('never overwrites a different local owner',()=>expect(canPull(row({user_id:'bob',sync_status:'synced'}),row(),'alice')).toBe(false));
 it('rejects a foreign remote row even if absent locally',()=>expect(canPull(undefined,row({user_id:'bob'}),'alice')).toBe(false));
 it('rejects stale microsecond versions within the same millisecond',()=>expect(canPull(row({sync_status:'synced',updated_at:'2026-01-01T00:00:00.123456Z'}),row({updated_at:'2026-01-01T00:00:00.123455Z'}),'alice')).toBe(false));
 it('rejects stale remote versions',()=>expect(canPull(row({sync_status:'synced'}),row({updated_at:'2026-01-01T00:00:00Z'}),'alice')).toBe(false));
 it('allows a newer tombstone for synced data',()=>expect(canPull(row({sync_status:'synced'}),row({updated_at:'2026-01-03T00:00:00Z',deleted_at:'2026-01-03'}),'alice')).toBe(true));
 it('recognizes an already-applied write despite changed server timestamp',()=>expect(sameContent('trips',row(),row({updated_at:'2026-01-03T00:00:00Z'}))).toBe(true));
 it('whitelists payload fields',()=>{const p=payload('trips',row({secret:'no'}));expect(p).not.toHaveProperty('secret');expect(p).not.toHaveProperty('sync_status');});
});
