import {describe,it,expect} from 'vitest';
import {parseOperation,hasAal2,checks} from '../../../supabase/functions/nomados-operations/contract';
const target='00000000-0000-4000-8000-000000000001';
describe('operations validation',()=>{
 it('rejects forged actor and role fields',()=>{expect(parseOperation({action:'access',actor:target})).toBeNull();expect(parseOperation({action:'access',role:'owner'})).toBeNull();});
 it('allows bounded page requests only',()=>{expect(parseOperation({action:'customers',offset:50})).toMatchObject({p_offset:50});expect(parseOperation({action:'customers',offset:-1})).toBeNull();});
 it('requires revision and valid target for mutation',()=>{expect(parseOperation({action:'ticket_reply',target,revision:1,response:' Reply '})).toMatchObject({p_response:'Reply'});expect(parseOperation({action:'ticket_reply',target,response:'Reply'})).toBeNull();});
 it('requires complete boolean checklist',()=>{expect(parseOperation({action:'deletion_review',target,revision:1,checks:{identity_checked:true}})).toBeNull();expect(parseOperation({action:'deletion_review',target,revision:1,checks:Object.fromEntries(checks.map(k=>[k,false]))})).not.toBeNull();});
 it('accepts only explicit moderation decisions and bounded queues',()=>{expect(parseOperation({action:'community_reports',offset:0})).toMatchObject({p_action:'community_reports',p_offset:0});expect(parseOperation({action:'moderation_cancel',target})).toMatchObject({p_action:'moderation_cancel',p_target:target});expect(parseOperation({action:'moderation_private',target,actor:target})).toBeNull();expect(parseOperation({action:'moderation_ban',target})).toBeNull();expect(parseOperation({action:'moderation_review',target:'bad'})).toBeNull();});
 it('does not accept erasure or payment actions',()=>{expect(parseOperation({action:'erase',target})).toBeNull();expect(parseOperation({action:'charge',target})).toBeNull();});
 it('requires AAL2 claim after token verification',()=>{expect(hasAal2('x.'+btoa(JSON.stringify({aal:'aal2'}))+'.y')).toBe(true);expect(hasAal2('x.'+btoa(JSON.stringify({aal:'aal1'}))+'.y')).toBe(false);expect(hasAal2('bad')).toBe(false);});
});
