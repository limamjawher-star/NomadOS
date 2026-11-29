import {describe,it,expect} from 'vitest';
import {policies,policyVersion} from './legalContent';
describe('beta policy drafts',()=>{
 it('publishes four distinct draft policies',()=>{expect(policies.map(x=>x.id)).toEqual(['privacy','terms','subscriptions','refunds']);expect(policyVersion).toContain('draft');});
 it('does not claim active payments or immediate erasure',()=>{const text=JSON.stringify(policies);expect(text).toContain('No live payments are accepted');expect(text).toContain('not immediate erasure');expect(text).toContain('non-waivable consumer rights');});
 it('requires approval of operator details and cross-border arrangements',()=>{const text=JSON.stringify(policies);expect(text).toContain('operator’s legal identity');expect(text).toContain('required authorizations');});
});
