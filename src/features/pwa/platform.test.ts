import {describe,it,expect} from 'vitest';
import {platformFor,installInstructions,safeShellPath} from './platform';
describe('PWA support',()=>{
 it('identifies iPhone',()=>expect(platformFor('iPhone','iPhone',5)).toBe('ios'));
 it('identifies iPad desktop UA',()=>expect(platformFor('Macintosh','MacIntel',5)).toBe('ios'));
 it('distinguishes Mac',()=>expect(platformFor('Macintosh','MacIntel',0)).toBe('mac'));
 it('identifies Android',()=>expect(platformFor('Android','Linux',5)).toBe('android'));
 it('offers explicit iOS instructions rather than a fake install prompt',()=>expect(installInstructions('ios')).toContain('Add to Home Screen'));
 it('limits offline navigation fallback to root',()=>{expect(safeShellPath('/')).toBe(true);for(const path of ['/reset-password','/?code=secret','/api/health','/auth/callback','/storage/v1/object'])expect(safeShellPath(path)).toBe(false);});
});
