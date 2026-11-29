import {describe,it,expect} from 'vitest';
import {vaultPath,validMetadata,signatureMatches} from './vaultModel';
const owner='00000000-0000-4000-8000-000000000001',id='00000000-0000-4000-8000-000000000002';
describe('vault validation',()=>{
 it('generates an owner-bound opaque path',()=>expect(vaultPath(owner,id,'application/pdf')).toBe(owner+'/vault/'+id+'.pdf'));
 it('rejects path traversal',()=>expect(()=>vaultPath(owner,'../other','application/pdf')).toThrow());
 it('checks file signatures',()=>{expect(signatureMatches('application/pdf',new Uint8Array([37,80,68,70,45]))).toBe(true);expect(signatureMatches('image/png',new Uint8Array([37,80,68,70,45]))).toBe(false);});
 it('validates metadata and real expiry dates',()=>{expect(validMetadata('Test','visa','2026-02-30')).toBe(false);expect(validMetadata('Test','visa','')).toBe(true);});
});
