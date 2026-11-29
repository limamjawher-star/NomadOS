import {describe,it,expect} from 'vitest';
import {safePreferences,passwordIssue} from './profilePreferences';
describe('safe profile preferences',()=>{
 it('excludes identity, role, plan and arbitrary metadata',()=>expect(safePreferences({name:'  Alex ',id:'other',isPro:true,subscriptionPlan:'yearly',role:'admin'})).toEqual({name:'Alex'}));
 it('normalizes codes and deduplicates countries',()=>expect(safePreferences({nationalityCode:'fr',countriesVisited:['FR','FR','TN','bad',2]})).toEqual({countriesVisited:['FR','TN']}));
 it('limits text length and rejects data URLs',()=>expect(safePreferences({bio:'x'.repeat(900),avatarUrl:'data:image/png;base64,abc'})).toEqual({bio:'x'.repeat(500)}));
 it('rejects nonobjects',()=>expect(safePreferences(null)).toEqual({}));
 it('rejects passwords exceeding the byte limit',()=>expect(passwordIssue('é'.repeat(40),'é'.repeat(40))).not.toBeNull());
 it('validates recovery passwords',()=>{expect(passwordIssue('short','short')).not.toBeNull();expect(passwordIssue('longpassword123','different123')).not.toBeNull();expect(passwordIssue('longpassword123','longpassword123')).toBeNull();});
});
