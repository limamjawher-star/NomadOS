import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
import {createRequire} from 'node:module';
import {spawn} from 'node:child_process';
import {setTimeout as delay} from 'node:timers/promises';
const require=createRequire(process.env.PWA_TEST_PACKAGE+'/package.json');
const {chromium}=require('playwright');
const port=4173,base='http://127.0.0.1:'+port;
const server=spawn(process.execPath,['node_modules/vite/bin/vite.js','preview','--host','127.0.0.1','--port',String(port),'--strictPort'],{stdio:'inherit'});
let browser;
try{
 for(let i=0;i<60;i++){try{if((await fetch(base)).ok)break;}catch{}if(i===59)throw Error('Preview unavailable');await delay(250);}
 browser=await chromium.launch({headless:true});
 for(const width of [390,768,1440]){
  const context=await browser.newContext({viewport:{width,height:844},isMobile:width===390,hasTouch:width===390,serviceWorkers:'allow'});
  // No external network needed in a guest smoke test.
  await context.route('**/*',route=>route.request().url().startsWith(base)?route.continue():route.abort());
  const page=await context.newPage();const shots='artifacts/guest-review/'+width;await mkdir(shots,{recursive:true});
  const shot=async name=>{await page.screenshot({path:shots+'/'+name+'.png',animations:'disabled'});};
  await page.goto(base+'/legal',{waitUntil:'domcontentloaded'});
  await page.getByRole('heading',{name:'Privacy, terms & payments'}).waitFor();
  for(const name of ['Privacy policy','Terms of service','Subscription conditions','Refund & cancellation policy'])await page.getByRole('heading',{name,exact:true}).waitFor();
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2),'Legal page overflow '+width);
  await shot('public-legal');await page.goto(base,{waitUntil:'domcontentloaded'});
  await page.locator('#landing-launch-app-btn').waitFor({timeout:30000});
  await page.getByRole('region',{name:'Install NomadOS'}).getByRole('button',{name:/How to install|Install app/}).waitFor();
  await page.getByRole('heading',{level:1,name:/One app.*Every country.*Every visa.*Every adventure/}).waitFor();
  await page.getByTestId('landing-preview-notice').waitFor();
  for(const id of ['command','visas','trips','daily','expenses','community','alerts','how-it-works']){
   const section=page.locator('#section-'+id);await section.scrollIntoViewIfNeeded();assert.ok(await section.isVisible(),'Missing landing section: '+id);
  }
  await page.getByRole('navigation',{name:'Public navigation'}).getByRole('button',{name:'Features',exact:true}).click();
  for(const name of ['2. Visa Tracking','3. Trip Planning','4. Day-by-Day AI','5. Expenses','6. Meetups','1. Command Center']){
   await page.getByRole('button',{name,exact:true}).click();
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2),'Landing overflow: '+name+' at '+width);
  }
  await page.locator('#landing-launch-app-btn').click();
  await page.locator('#home-dashboard-view').waitFor({timeout:30000});
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2),'Workspace overflow at '+width);
  await page.getByRole('heading',{name:'Find your people.',exact:true}).waitFor();
  await shot('overview');
  const nav=page.getByRole('navigation',{name:width>=1024?'Desktop workspace':'Mobile workspace'});
  if(width>=1024){
   await page.getByRole('button',{name:'Collapse sidebar'}).click();
   await page.locator('.nd-glass-sidebar[data-collapsed=true]').waitFor();
   await nav.getByRole('button',{name:'Travel',exact:true}).waitFor();
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2),'Collapsed sidebar overflow');
   await shot('glass-sidebar-collapsed');
   await page.getByRole('button',{name:'Expand sidebar'}).click();
   await page.locator('.nd-glass-sidebar[data-collapsed=false]').waitFor();
  }else{
   await nav.locator('.nd-glass-lens').waitFor();
   const bounds=await nav.boundingBox();assert.ok(bounds,'Mobile glass bar missing');
   await page.mouse.move(bounds.x+bounds.width*.1,bounds.y+bounds.height/2);
   await page.mouse.down();
   await page.mouse.move(bounds.x+bounds.width*.5,bounds.y+bounds.height/2,{steps:8});
   await page.mouse.up();
   await page.getByRole('heading',{name:'Community',exact:true}).waitFor();
   assert.equal(await nav.getByRole('button',{name:'Community',exact:true}).getAttribute('aria-current'),'page');
   await shot('glass-mobile-drag');
   await nav.getByRole('button',{name:'Home',exact:true}).click();
  }
  const selectTab=async(name)=>{
   if(width>=1024){
    const desktopMap={Overview:'Home',Travel:'Travel',Finance:'Finance',Explore:'Explore',Community:'Community','Life abroad':'Relocation',Notifications:'Reminders',Documents:'Documents',Intelligence:'Assistant',Account:'Account'};
    await nav.getByRole('button',{name:desktopMap[name],exact:true}).click();
    return;
   }
   const direct={Overview:'Home',Travel:'My Journey',Finance:'My Life',Explore:'Explore',Community:'Community'};
   if(direct[name]){await nav.getByRole('button',{name:direct[name],exact:true}).click();return;}
   const contextual={'Life abroad':'Relocation',Notifications:'Reminders',Documents:'Documents',Intelligence:'Assistant',Account:'Account'};
   await nav.getByRole('button',{name:name==='Life abroad'?'My Journey':'My Life',exact:true}).click();
   await page.getByRole('navigation',{name:'Section navigation'}).getByRole('button',{name:contextual[name],exact:true}).click();
  };
  await selectTab('Travel');await page.getByRole('heading',{name:'Travel',exact:true}).waitFor();await shot('travel');
  await page.getByRole('button',{name:'Day Plan',exact:true}).click();
  const planner=page.getByRole('heading',{name:'Day planner',exact:true});await planner.waitFor();
  await page.getByLabel('Activity',{exact:true}).fill('Guest review activity');
  await page.getByRole('button',{name:'Add activity',exact:true}).click();
  await page.getByText('Guest review activity',{exact:true}).waitFor();
  await page.getByRole('button',{name:'Remove Guest review activity'}).click();
  await page.getByText('No activities on this date.',{exact:true}).waitFor();
  await page.getByRole('button',{name:'Trips',exact:true}).click();
  console.log('Guest manual day plan create/remove passed at '+width+'px');
  await selectTab('Finance');await page.getByRole('heading',{name:'Finance',exact:true}).waitFor();await shot('finance');
  for(const [tab,heading] of [['Life abroad','Relocation'],['Notifications','Reminders'],['Documents','Documents'],['Explore','Explore'],['Intelligence','Assistant'],['Community','Community'],['Account','Your account']]){
   await selectTab(tab);await page.getByRole('heading',{name:heading,exact:true}).first().waitFor();
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2),'Overflow: '+tab+' at '+width);
   assert.equal(await page.getByText('This page could not open',{exact:true}).count(),0);await shot(tab.toLowerCase().replaceAll(' ','-'));
  }
  await selectTab('Explore');
  const photoRail=page.locator('.nd-photo-rail');
  await photoRail.waitFor();
  assert.equal(await photoRail.getByRole('button').count(),6,'Six featured destinations');
  await photoRail.locator('img').first().waitFor();
  await page.getByRole('button',{name:'Barcelona Spain',exact:false}).click();
  await page.getByRole('heading',{name:'Plan a trip to Spain',exact:true}).waitFor();
  await page.getByRole('button',{name:'Lisbon Portugal',exact:false}).click();
  await page.getByRole('heading',{name:'Plan a trip to Portugal',exact:true}).waitFor();
  await page.getByRole('searchbox',{name:'Search destinations'}).fill('Japan');
  await page.getByRole('button',{name:'Japan Country guide',exact:false}).click();
  await page.getByRole('heading',{name:'Plan a trip to Japan',exact:true}).waitFor();
  await selectTab('Account');
  const account=page.getByRole('tablist',{name:'Account sections'});
  await account.getByRole('tab',{name:'Profile',exact:true}).waitFor();
  assert.equal(await account.getByRole('tab',{name:'Administration',exact:true}).count(),0);
  const pricing=page.getByRole('tabpanel',{name:'Profile'}).getByRole('button',{name:'Compare plans',exact:true}).first();
  await pricing.click();const dialog=page.getByRole('dialog');await dialog.waitFor();
  await page.keyboard.press('Shift+Tab');assert.ok(await dialog.evaluate(el=>el.contains(document.activeElement)));
  await page.keyboard.press('Tab');assert.ok(await dialog.evaluate(el=>el.contains(document.activeElement)));
  await page.keyboard.press('Escape');await dialog.waitFor({state:'hidden'});
  assert.ok(await pricing.evaluate(el=>el===document.activeElement),'Pricing focus not restored');
  await account.getByRole('tab',{name:'Profile',exact:true}).focus();
  await page.keyboard.press('ArrowRight');await page.getByRole('heading',{name:'Data & privacy',exact:true}).waitFor();
  assert.equal(await page.getByRole('button',{name:'Export cloud workspace',exact:true}).count(),0);
  await account.getByRole('tab',{name:'Help',exact:true}).click();await page.getByRole('heading',{name:'Help center',exact:true}).waitFor();
  await page.getByText('How do I track a visa or permit?',{exact:true}).click();
  await page.getByText(/Open Notifications, enter the date/).waitFor();await shot('account-help');
  await account.getByRole('tab',{name:'Legal',exact:true}).click();
  await page.getByRole('heading',{name:'Privacy policy',exact:true}).waitFor();await shot('account-legal');
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2),'Account legal overflow '+width);
  await account.getByRole('tab',{name:'Profile',exact:true}).click();
  await page.locator('.nd-skip-link').focus();await page.keyboard.press('Enter');
  assert.equal(await page.evaluate(()=>document.activeElement?.id),'workspace-content');
  assert.equal(await nav.getByRole('button').count(),width>=1024?10:5,'Expected workspace destinations');
  await selectTab('Documents');await page.getByRole('button',{name:'Sign in',exact:true}).last().waitFor();
  assert.equal(await page.getByRole('button',{name:'Upload test file',exact:true}).count(),0);
  await selectTab('Community');await page.getByRole('heading',{name:'Sign in to join NomadOS Community',exact:true}).waitFor();
  await selectTab('Overview');await page.getByRole('textbox',{name:'Search workspace'}).fill('finance');
  await page.getByRole('button',{name:'Finance finance',exact:true}).click();
  await page.getByRole('heading',{name:'Finance',exact:true}).waitFor();
    await page.evaluate(()=>navigator.serviceWorker.ready);
  await page.reload({waitUntil:'domcontentloaded'});await page.locator('#landing-launch-app-btn').waitFor();
  await page.waitForFunction(()=>!!navigator.serviceWorker.controller);
  await context.setOffline(true);await page.goto(base+'/',{waitUntil:'domcontentloaded'});await page.locator('#landing-launch-app-btn').waitFor();
  await page.locator('#landing-launch-app-btn').click();await page.locator('#home-dashboard-view').waitFor();
  await page.locator('#offline-status-banner').waitFor();
  await selectTab('Travel');await page.getByRole('heading',{name:'Travel',exact:true}).waitFor();
  await context.close();console.log('Chromium guest online/offline shell passed at '+width+'px');
 }
}finally{await browser?.close();server.kill();}
