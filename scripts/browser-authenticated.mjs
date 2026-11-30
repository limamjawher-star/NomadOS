// Real browser acceptance against a disposable local Supabase stack only.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {createServer} from 'node:https';
import {request} from 'node:http';
import {spawn,execFileSync} from 'node:child_process';
import {mkdtemp,readFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {setTimeout as delay} from 'node:timers/promises';
const env=process.env;
assert.equal(env.NOMADOS_TEST_ISOLATION,'YES');
assert.equal(env.NOMADOS_TEST_URL,'http://127.0.0.1:54321','Local test stack only');
assert.equal(env.VITE_SUPABASE_URL,'https://127.0.0.1:54322','Test-only HTTPS bridge required');
const {chromium}=createRequire(env.PWA_TEST_PACKAGE+'/package.json')('playwright');
const dir=await mkdtemp(join(tmpdir(),'nomados-browser-'));
const key=join(dir,'key.pem'),cert=join(dir,'cert.pem');
execFileSync('openssl',['req','-x509','-newkey','rsa:2048','-nodes','-days','1','-subj','/CN=127.0.0.1','-addext','subjectAltName=IP:127.0.0.1','-keyout',key,'-out',cert],{stdio:'ignore'});
// Keep the production HTTPS-only configuration unchanged. Bridge TLS to the local test API.
const proxy=createServer({key:await readFile(key),cert:await readFile(cert)},(req,res)=>{
 const upstream=request({hostname:'127.0.0.1',port:54321,path:req.url,method:req.method,headers:{...req.headers,host:'127.0.0.1:54321'}},r=>{res.writeHead(r.statusCode||502,r.headers);r.pipe(res);});
 upstream.on('error',()=>{if(!res.headersSent)res.writeHead(502);res.end();});req.pipe(upstream);
});
await new Promise((resolve,reject)=>{proxy.once('error',reject);proxy.listen(54322,'127.0.0.1',resolve);});
const base='http://127.0.0.1:4174';
const server=spawn(process.execPath,['node_modules/vite/bin/vite.js','preview','--host','127.0.0.1','--port','4174','--strictPort'],{stdio:'inherit'});
let browser;
try{
 for(let i=0;i<60;i++){try{if((await fetch(base)).ok)break;}catch{}if(i===59)throw Error('Preview unavailable');await delay(250);}
 browser=await chromium.launch({headless:true});
 async function login(suffix,width){
  const context=await browser.newContext({viewport:{width,height:844},ignoreHTTPSErrors:true,serviceWorkers:'block'});
  await context.route('**/*',route=>{const u=new URL(route.request().url());return [base,'https://127.0.0.1:54322'].includes(u.origin)?route.continue():route.abort();});
  const page=await context.newPage();page.setDefaultTimeout(40000);
  await page.goto(base,{waitUntil:'domcontentloaded'});
  await page.locator('#landing-launch-app-btn').click();
  await page.getByRole('button',{name:'Sign in',exact:true}).click();
  const dialog=page.getByRole('dialog',{name:'Welcome back'});
  await dialog.getByLabel('Email',{exact:true}).fill(env['NOMADOS_TEST_EMAIL_'+suffix]);
  await dialog.getByLabel('Password',{exact:true}).fill(env['NOMADOS_TEST_PASSWORD_'+suffix]);
  await dialog.getByRole('button',{name:'Sign in',exact:true}).click();
  await dialog.waitFor({state:'hidden'});
  const setup=page.getByRole('dialog',{name:'Make NomadOS yours'});
  await Promise.race([setup.waitFor().catch(()=>{}),page.locator('#social-view').waitFor({timeout:3000}).catch(()=>{})]);
  if(await setup.isVisible()){await setup.getByLabel('Display name',{exact:true}).fill('Browser fixture '+suffix);await setup.getByRole('button',{name:'Save and continue'}).click();await setup.waitFor({state:'hidden'});}
  const nav=page.getByRole('navigation',{name:width>=1024?'Desktop workspace':'Mobile workspace'});
  await nav.getByRole('button',{name:'Community',exact:true}).click();
  await page.getByRole('heading',{name:'Discover meetups',exact:true}).waitFor();
  await page.getByRole('button',{name:'Refresh',exact:true}).waitFor();
  return {context,page,nav};
 }
 const a=await login('A',390), b=await login('B',1440);
 const communityNav=p=>p.getByRole('navigation',{name:'Community sections'});
 await communityNav(a.page).getByRole('button',{name:/My profile/}).click();
 await a.page.getByLabel('Display name',{exact:true}).fill('Browser test member A');
 const opt=a.page.getByRole('checkbox',{name:/Show my profile/});
 await opt.check();await a.page.getByRole('button',{name:'Save community profile'}).click();
 await communityNav(a.page).getByRole('button',{name:/My profile \(Visible\)/}).waitFor();
 await communityNav(b.page).getByRole('button',{name:/People/}).click();
 await b.page.getByRole('button',{name:'Refresh',exact:true}).click();
 await b.page.getByRole('heading',{name:'Browser test member A',exact:true}).waitFor();
 await communityNav(a.page).getByRole('button',{name:/My profile/}).click();
 await opt.uncheck();await a.page.getByRole('button',{name:'Save community profile'}).click();
 await communityNav(a.page).getByRole('button',{name:/My profile \(Private\)/}).waitFor();
 await b.page.getByRole('button',{name:'Refresh',exact:true}).click();
 await b.page.getByRole('heading',{name:'Browser test member A',exact:true}).waitFor({state:'hidden'});
 await communityNav(a.page).getByRole('button',{name:/Meetups/}).click();
 await a.page.getByRole('button',{name:'Host meetup',exact:true}).first().click();
 const form=a.page.locator('form').filter({has:a.page.getByRole('heading',{name:'Host a community meetup'})});
 const title='Disposable browser meetup';
 await form.getByLabel('Event title',{exact:true}).fill(title);
 await form.getByLabel('City',{exact:true}).fill('Tunis');
 await form.getByLabel('Country',{exact:true}).selectOption('TN');
 await form.getByLabel('Venue or neighborhood',{exact:true}).fill('CI test location');
 await form.getByLabel('Date',{exact:true}).fill(new Date(Date.now()+7*86400000).toISOString().slice(0,10));
 await form.getByLabel('Start time (24h)',{exact:true}).fill('12:00');
 await form.getByLabel('Max capacity (optional)',{exact:true}).fill('2');
 await form.getByRole('button',{name:'Publish meetup'}).click();
 const card=p=>p.locator('article').filter({has:p.getByRole('heading',{name:title,exact:true})});
 await card(a.page).getByRole('button',{name:'Going · Leave'}).waitFor();
 await communityNav(b.page).getByRole('button',{name:/Meetups/}).click();await b.page.getByRole('button',{name:'Refresh',exact:true}).click();
 await card(b.page).getByRole('button',{name:'Join meetup'}).click();
 await card(b.page).getByRole('button',{name:'Going · Leave'}).waitFor();
 await card(b.page).getByRole('button',{name:'Report',exact:true}).click();
 await b.page.getByRole('button',{name:'Submit report'}).click();
 await b.page.getByText('Safety report submitted for operator review.',{exact:true}).waitFor();
 await card(b.page).getByRole('button',{name:'Going · Leave'}).click();
 await card(b.page).getByRole('button',{name:'Join meetup'}).waitFor();
 await card(a.page).getByRole('button',{name:'Cancel event'}).click();
 await a.page.getByRole('dialog').getByRole('button',{name:'Cancel meetup',exact:true}).click();
 await card(a.page).waitFor({state:'hidden'});
 await b.page.getByRole('button',{name:'Refresh',exact:true}).click();await card(b.page).waitFor({state:'hidden'});
 await b.page.reload({waitUntil:'domcontentloaded'});
 await b.page.getByRole('navigation',{name:'Desktop workspace'}).getByRole('button',{name:'Community',exact:true}).click();
 await b.page.getByRole('heading',{name:'Discover meetups',exact:true}).waitFor();
 assert.ok(await b.page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2),'Authenticated desktop overflow');
 await a.context.close();await b.context.close();
 console.log('Authenticated browser Community: sign-in, privacy, creation, join/leave, report, cancellation, refresh passed');
}finally{
 await browser?.close();server.kill();proxy.closeAllConnections();await new Promise(resolve=>proxy.close(resolve));await rm(dir,{recursive:true,force:true});
}
