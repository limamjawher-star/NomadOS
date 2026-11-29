import {describe,it,expect} from 'vitest';
import {requiresMfa,validTotp} from './mfaPolicy';
describe('MFA gate',()=>{it('requires challenge for opted-in password sessions',()=>expect(requiresMfa('aal1','aal2')).toBe(true));it('allows unenrolled or verified sessions',()=>{expect(requiresMfa('aal1','aal1')).toBe(false);expect(requiresMfa('aal2','aal2')).toBe(false);});it('accepts only six numeric digits including leading zero',()=>{expect(validTotp('012345')).toBe(true);expect(validTotp('12345')).toBe(false);expect(validTotp('abcdef')).toBe(false);});});
