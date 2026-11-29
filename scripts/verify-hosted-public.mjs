// Non-destructive public smoke test. No credentials, no real account, no external writes.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {createRequire} from 'node:module';
const origin='https://nomad-os-pi.vercel.app';
const get=async(path)=>{
 const r=await fetch(origin+path,{redirect:'manual',signal:AbortSignal.timeout(20000)});
 assert.equal(r.status,200,'Expected public HTTP 200 for '+path+'; actual '+r.status);
 return r;
};
const root=await get('/');
const headers=root.headers;
for(const [key,value] of [['x-content-type-options','nosniff'],['x-frame-options','DENY'],['referrer-policy','no-referrer']])assert.equal(headers.get(key)?.toLowerCase(),value.toLowerCase(),key);
const csp=headers.get('content-security-policy')||'';
for(const directive of ["base-uri 'self'","object-src 'none'","frame-ancestors 'none'","form-action 'self'","script-src 'self'","worker-src 'self'"])assert.ok(csp.split(';').map(s=>s.trim()).includes(directive),'Missing CSP directive '+directive);
assert.ok(headers.get('permissions-policy')?.includes('camera=()'),'Missing device policy');
const html=await root.text();
assert.ok(html.includes('id="root"'),'SPA shell missing');
const assets=[...html.matchAll(/<script[^>]+src="([^"]+)"/g)].map(m=>new URL(m[1],origin)).filter(u=>u.origin===origin);
assert.ok(assets.length>0,'No same-origin entry script');
for(const asset of assets){const r=await get(asset.pathname+asset.search);assert.match(r.headers.get('content-type')||'',/javascript|ecmascript/i);const bytes=Buffer.from(await r.arrayBuffer());console.log('Hosted asset evidence',asset.pathname,createHash('sha256').update(bytes).digest('hex'));}
const manifest=await get('/manifest.webmanifest');const m=await manifest.json();assert.equal(m.short_name,'NomadOS');assert.equal(m.start_url,'/');
const worker=await get('/sw.js');assert.match(worker.headers.get('content-type')||'',/javascript|ecmascript/i);assert.match(worker.headers.get('cache-control')||'',/no-cache|no-store/);
const legal=await get('/legal');assert.match(legal.headers.get('content-type')||'',/text\/html/);
console.log('Hosted public shell, headers, assets, manifest, service worker and legal route: PASS. Asset hash is not Git commit proof.');
const require=createRequire(process.env.PWA_TEST_PACKAGE+'/package.json');
const {chromium}=require('playwright');
const browser=await chromium.launch({headless:true});
try{
 for(const width of [390,1440]){
  const context=await browser.newContext({viewport:{width,height:844},isMobile:width===390,hasTouch:width===390,serviceWorkers:'block'});
  // Prevent network writes and third-party calls. This deliberately tests only the public and guest UI.
  await context.route('**/*',route=>{const req=route.request(),u=new URL(req.url());return u.origin===origin&&['GET','HEAD'].includes(req.method())?route.continue():route.abort();});
  try{
   const page=await context.newPage();
   await page.goto(origin+'/legal',{waitUntil:'domcontentloaded',timeout:30000});
   await page.getByRole('heading',{name:'Privacy, terms & payments'}).waitFor({timeout:20000});
   await page.goto(origin+'/',{waitUntil:'domcontentloaded',timeout:30000});
   await page.getByRole('heading',{level:1,name:/One app.*Every country.*Every visa.*Every adventure/}).waitFor({timeout:20000});
   await page.getByTestId('landing-preview-notice').waitFor();
   await page.locator('#landing-launch-app-btn').click();
   await page.locator('#home-dashboard-view').waitFor({timeout:20000});
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2),'Hosted guest overflow');
   const nav=page.getByRole('navigation',{name:width>=1024?'Desktop workspace':'Mobile workspace'});
   await nav.getByRole('button',{name:'Travel',exact:true}).click();
   await page.getByRole('heading',{name:'Travel',exact:true}).waitFor();
   await page.getByRole('button',{name:'Day Plan',exact:true}).click();
   await page.getByRole('heading',{name:'Day planner',exact:true}).waitFor();
   await nav.getByRole('button',{name:'Finance',exact:true}).click();
   await page.getByRole('heading',{name:'Monthly expense report',exact:true}).waitFor();
   console.log('Hosted public and guest browser smoke PASS at '+width+'px');
  }finally{await context.close();}
 }
}finally{await browser.close();}
