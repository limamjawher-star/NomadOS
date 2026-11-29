import {describe,it,expect} from 'vitest';
import {emailIssue,canRequestDeletion} from './accountLifecycle';
describe('account lifecycle',()=>{
 it('rejects current address and invalid addresses',()=>{expect(emailIssue('a@example.com','A@example.com','A@example.com')).not.toBeNull();expect(emailIssue('a@example.com','invalid','invalid')).not.toBeNull();});
 it('requires matching addresses',()=>expect(emailIssue('a@example.com','b@example.com','c@example.com')).not.toBeNull());
 it('accepts a different confirmed address',()=>expect(emailIssue('a@example.com','b@example.com','b@example.com')).toBeNull());
 it('requires an exact typed deletion request confirmation',()=>{expect(canRequestDeletion('REQUEST DELETION')).toBe(true);expect(canRequestDeletion('delete')).toBe(false);});
});
