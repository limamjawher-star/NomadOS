import assert from 'node:assert/strict';
import {readFileSync,existsSync,readdirSync,statSync} from 'node:fs';
import {gzipSync} from 'node:zlib';
const manifest=JSON.parse(readFileSync('dist/manifest.webmanifest','utf8'));
assert.equal(manifest.id,'/');assert.equal(manifest.scope,'/');assert.equal(manifest.start_url,'/');assert.equal(manifest.display,'standalone');
for(const icon of manifest.icons){const p='dist'+icon.src;assert.ok(existsSync(p),p);const b=readFileSync(p);assert.equal(b.toString('hex',0,8),'89504e470d0a1a0a');const [w,h]=icon.sizes.split('x').map(Number);assert.equal(b.readUInt32BE(16),w);assert.equal(b.readUInt32BE(20),h);}
const apple=readFileSync('dist/apple-touch-icon.png');assert.equal(apple.readUInt32BE(16),180);assert.equal(apple.readUInt32BE(20),180);
const html=readFileSync('dist/index.html','utf8');assert.ok(!/user-scalable=no|maximum-scale=1(?:\.0)?[" ,]/i.test(html));assert.match(html,/manifest\.webmanifest/);
const sw=readFileSync('dist/sw.js','utf8');assert.match(sw,/SKIP_WAITING/);assert.ok(!sw.includes('supabase.co'));assert.ok(!sw.includes('runtimeCaching'));assert.match(sw,/index\.html/);
const build=JSON.parse(readFileSync('dist/.vite/manifest.json','utf8'));const entry=Object.keys(build).find(k=>build[k].isEntry);assert.ok(entry);
const seen=new Set();const visit=k=>{if(seen.has(k))return;seen.add(k);for(const i of build[k]?.imports||[])visit(i);};visit(entry);
const initial=[...seen].map(k=>build[k].file).filter(x=>x.endsWith('.js'));const initialBytes=initial.reduce((n,p)=>n+gzipSync(readFileSync('dist/'+p)).length,0);
const all=readdirSync('dist/assets').filter(x=>x.endsWith('.js'));const total=all.reduce((n,p)=>n+gzipSync(readFileSync('dist/assets/'+p)).length,0);
assert.ok(Object.values(build).filter(x=>x.isDynamicEntry).length>=5,'Expected independently lazy-loaded feature entries');assert.ok(initialBytes<total,'Initial JS should be smaller than all JS');
assert.ok(initialBytes<=400*1024,'Initial compressed JS exceeds 400 KiB budget');assert.ok(all.every(p=>statSync('dist/assets/'+p).size<2*1024*1024),'JS exceeds shell precache limit');
console.log(JSON.stringify({initialJsGzipBytes:initialBytes,totalJsGzipBytes:total,dynamicEntries:Object.values(build).filter(x=>x.isDynamicEntry).length},null,2));
