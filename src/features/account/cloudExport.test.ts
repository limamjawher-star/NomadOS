import {describe,it,expect} from 'vitest';
import {validatePage,EXPORT_SOURCES,MAX_ROWS} from './cloudExport';
describe('cloud export validation',()=>{
 it('includes all 13 owner-facing tables, not privileged billing or auth tables',()=>{expect(EXPORT_SOURCES.length).toBe(13);expect(EXPORT_SOURCES.some(x=>x[0]==='vault_documents')).toBe(true);expect(EXPORT_SOURCES.map(x=>String(x[0]))).not.toContain('billing_subscriptions');});
 it('accepts ordered owner records',()=>expect(validatePage([{id:'b',user_id:'a'},{id:'c',user_id:'a'}],'a','user_id','id','a')).toHaveLength(2));
 it('rejects foreign and duplicate rows',()=>{expect(()=>validatePage([{id:'b',user_id:'other'}],'a','user_id','id',undefined)).toThrow();expect(()=>validatePage([{id:'b',user_id:'a'}],'a','user_id','id','b')).toThrow();});
 it('rejects invalid responses and overlarge pages',()=>{expect(()=>validatePage(null,'a','user_id','id',undefined)).toThrow();expect(()=>validatePage(Array(101).fill({id:'b',user_id:'a'}),'a','user_id','id',undefined)).toThrow();expect(MAX_ROWS).toBe(5000);});
});
