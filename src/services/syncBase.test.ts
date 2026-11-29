import {describe,it,expect} from 'vitest';
import {baseVersion,canPushUpdate,afterAcknowledgedEdit,type Snapshot} from './syncPolicy';
const remote:Snapshot={id:'x',user_id:'a',created_at:'2026-01-01T00:00:00Z',updated_at:'2026-11-29T00:00:00.123456Z',deleted_at:null,sync_status:'synced',city:'Paris'};
const pending:Snapshot={...remote,city:'Rome',updated_at:'2099-01-01T00:00:00Z',base_updated_at:remote.updated_at,sync_status:'pending_update'};
describe('server version conflict policy',()=>{
 it('uses last confirmed server version',()=>expect(baseVersion(remote)).toBe(remote.updated_at));
 it('retains original base on repeated edits',()=>expect(baseVersion(pending)).toBe(remote.updated_at));
 it('allows matching server base despite fast device clock',()=>expect(canPushUpdate(pending,remote,'a')).toBe(true));
 it('blocks newer cloud version despite fast device clock',()=>expect(canPushUpdate(pending,{...remote,updated_at:'2026-11-29T00:00:00.123457Z'},'a')).toBe(false));
 it('blocks legacy edits without known base',()=>expect(canPushUpdate({...pending,base_updated_at:undefined},remote,'a')).toBe(false));
 it('blocks tombstones and foreign rows',()=>{expect(canPushUpdate(pending,{...remote,deleted_at:'2026-11-29'},'a')).toBe(false);expect(canPushUpdate(pending,{...remote,user_id:'b'},'a')).toBe(false);});
 it('preserves newer local edits after acknowledgment',()=>expect(afterAcknowledgedEdit(pending,remote)).toMatchObject({city:'Rome',base_updated_at:remote.updated_at,sync_status:'pending_update'}));
 it('preserves deletion while an insert is in flight',()=>expect(afterAcknowledgedEdit({...pending,deleted_at:'2026-11-29',sync_status:'pending_insert'},remote).sync_status).toBe('pending_delete'));
});
