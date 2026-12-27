/** Real-browser acceptance regression for HYROX Lab. Uses only bundled, read-only public snapshots;
 *  imports one isolated synthetic record, never writes to source or external services. Run: node qa_browser.cjs */
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),http=require('node:http');
const {chromium}=(()=>{try{return require('playwright-core')}catch{return require('playwright')}})();
const C=require('./coach-core.js'), snapshot=JSON.parse(fs.readFileSync(path.join(__dirname,'data/coach-dashboard.json'))), plan=JSON.parse(fs.readFileSync(path.join(__dirname,'data/coach-season-science.json')));
const root=path.resolve(__dirname),prefix='/HyroxTrainingPlan/',mime={'.html':'text/html; charset=utf-8','.js':'application/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.json':'application/json; charset=utf-8','.webmanifest':'application/manifest+json','.png':'image/png','.svg':'image/svg+xml'};
const server=http.createServer((req,res)=>{
 const u=new URL(req.url,'http://localhost'),relative=decodeURIComponent(u.pathname.startsWith(prefix)?u.pathname.slice(prefix.length):u.pathname.slice(1)),f=path.resolve(root,relative||'index.html');
 if(!f.startsWith(root+path.sep)){res.writeHead(403);return res.end();}
 if(u.pathname==='/favicon.ico'){res.writeHead(204);return res.end();}
 let bytes;try{bytes=fs.readFileSync(f)}catch{res.writeHead(404);return res.end('Not found');}
 res.writeHead(200,{'Content-Type':mime[path.extname(f)]||'application/octet-stream','Cache-Control':'no-cache','Service-Worker-Allowed':prefix});
 res.end(req.method==='HEAD'?undefined:bytes);
});
let url,origin,browser;
const visible=(page,s)=>page.locator(s).waitFor({state:'visible'});
const read=(page,s)=>page.locator(s).innerText();
const current=(page)=>page.locator('.day-tile[aria-pressed="true"]').getAttribute('data-date');
const chosen=(page,s)=>page.locator(s).inputValue();
function watch(ctx,page,{allowFailedFetch=false}={}){
 const errors=[],net=[];
 page.on('pageerror',e=>errors.push(String(e)));
 page.on('console',m=>{if(m.type()==='error'&&!(allowFailedFetch&&/Failed to load resource|net::ERR_|network error/i.test(m.text())))errors.push(m.text());});
 ctx.on('request',r=>{const u=new URL(r.url());if(u.protocol!=='data:'&&u.protocol!=='blob:'&&(u.origin!==origin||!['GET','HEAD'].includes(r.method())))net.push({origin:u.origin,method:r.method()});});
 return ()=>{assert.deepEqual(net,[],'unexpected/outbound or mutating network request');assert.deepEqual(errors,[],'browser errors');};
}
async function setup(opts={}){
 const ctx=await browser.newContext({timezoneId:'Asia/Taipei',reducedMotion:'reduce',serviceWorkers:'block',...opts}),page=await ctx.newPage();
 page.setDefaultTimeout(12000);page.setDefaultNavigationTimeout(18000);
 // Keep race/calendar assertions deterministic even when CI runs past the published dates.
 if(page.clock?.setFixedTime)await page.clock.setFixedTime(new Date(snapshot.through+'T12:00:00+08:00'));
 return {ctx,page};
}
async function ready(page){
 await page.waitForFunction(ds=>ds.some(d=>document.querySelector('#source-status')?.title?.includes(d))&&!document.querySelector('.loading'),[snapshot.through,C.day(snapshot.through,1)]);
}
async function checkWidth(page,label){
 const v=await page.evaluate(()=>({inner:document.documentElement.clientWidth,scroll:document.documentElement.scrollWidth,body:document.body.scrollWidth,broken:[...document.querySelectorAll('#app h1,#app h2,#app p,#app .metric,#app .panel')].filter(el=>el.getBoundingClientRect().width>innerWidth+1).length,spill:[...document.querySelectorAll('body *')].map(el=>({el,r:el.getBoundingClientRect()})).filter(({r})=>r.width>0&&(r.right>document.documentElement.clientWidth+2||r.left< -2)).filter(({el})=>{for(let a=el.parentElement;a&&a!==document.body;a=a.parentElement){const c=getComputedStyle(a);if(['auto','scroll','hidden','clip'].includes(c.overflowX))return false}return true}).sort((a,b)=>b.r.right-a.r.right).slice(0,14).map(({el,r})=>({tag:el.tagName,id:el.id,cls:typeof el.className==='string'?el.className:'svg',parent:el.parentElement?.className,from:Math.round(r.left),to:Math.round(r.right),width:Math.round(r.width),scroll:el.scrollWidth}))}));
 assert(v.scroll<=v.inner+1&&v.body<=v.inner+1&&!v.broken,label+' horizontal document overflow '+JSON.stringify(v));
 const body=await page.locator('#app').innerText();
 assert(!/\b(?:NaN|undefined|Infinity|null)\b/.test(body),label+' invalid UI value');
 assert.equal(await page.locator('#app h1').count(),1,label+' one page title');
 assert.equal(await page.locator('nav [aria-current="page"]').count(),1,label+' exactly one active navigation');
}
async function targets(page,selector,minimum=44){
 const bad=await page.locator(selector).evaluateAll((els,min)=>els.filter(x=>x.offsetWidth&&x.offsetHeight&&(x.getBoundingClientRect().width<min-.6||x.getBoundingClientRect().height<min-.6)).map(x=>({tag:x.tagName,cls:x.className,w:x.getBoundingClientRect().width,h:x.getBoundingClientRect().height})),minimum);
 assert.deepEqual(bad,[],'touch areas smaller than '+minimum+' CSS px: '+selector);
}
async function nav(page,tab,title){
 await page.locator('nav [data-tab="'+tab+'"]').click();await page.waitForURL('**/#'+tab);
 await page.waitForFunction(t=>document.querySelector('#app h1')?.textContent===t,title);
 assert.equal(await page.locator('nav [data-tab="'+tab+'"]').getAttribute('aria-current'),'page');
}
async function pickDay(page,date){
 if(!await page.locator('#week-select').count())await nav(page,'week','訓練');
 await page.locator('#week-select').selectOption(C.sunday(date));
 await page.locator('.day-tile[data-date="'+date+'"]').click();
 await page.waitForFunction(d=>document.querySelector('.day-tile[aria-pressed="true"]')?.dataset.date===d,date);
}
async function openDisclosures(page){
 // Nested modules: toggle only visible, closed summaries. Repeat because some are inside another module.
 for(let i=0;i<4;i++){
  const n=await page.locator('details.module:not([open]) > summary:visible').count(); if(!n)break;
  for(let j=0;j<n;j++){const s=page.locator('details.module:not([open]) > summary:visible').first();if(await s.count())await s.click();}
 }
}
async function testView(name,opts,large=false){
 const {ctx,page}=await setup(opts),check=watch(ctx,page);
 try{
  await page.goto(url+'?entry=138&app=v1.0&v=138#roadmap');await ready(page);
  assert.equal(new URL(page.url()).search,'');assert.equal(new URL(page.url()).hash,'#week');
  if(large)await page.addStyleTag({content:'html{font-size:150% !important}'});
  // Switch to explicit light for that variant (default is intentionally dark).
  if(opts.colorScheme==='light'){
   await page.locator('#data-open').click();await visible(page,'#data-dialog[open]');await page.locator('[data-theme-choice="light"]').click();assert.equal(await page.locator('html').getAttribute('data-theme'),'light');await page.locator('[data-close]').click();
  }
  await checkWidth(page,name+' training');await targets(page,'.day-tile, #data-open, .week-nav .btn, .mini-day, nav a');
  assert.equal(await page.locator('.day-tile').count(),7);assert.equal(await page.locator('.planned-card').count(),1);assert.equal(await page.locator('.actual-card').count(),1);
  const latest=await chosen(page,'#week-select');await page.locator('[data-week="-1"]').click();assert.equal(await chosen(page,'#week-select'),C.day(latest,-7));await page.locator('[data-week="1"]').click();assert.equal(await chosen(page,'#week-select'),latest);
  // Legacy classes precede Garmin activity feed and must remain navigable.
  const choices=await page.locator('#week-select option').evaluateAll(els=>els.map(x=>x.value));assert(choices.length>plan.weeks.length);assert(choices[0]<plan.weeks[0].start);
  await page.locator('#week-select').selectOption(choices[0]);assert(await page.locator('[data-week="-1"]').isDisabled());await checkWidth(page,name+' archive');
  await page.locator('#week-select').selectOption(choices.at(-1));assert(await page.locator('[data-week="1"]').isDisabled());
  const races=['2027-03-12','2027-03-13'];
  for(const d of races){await pickDay(page,d);assert.match(await read(page,'.planned-card'),/HYROX/);assert.match(await read(page,'.planned-card'),d===races[0]?/Mixed Doubles/:/Men Open/);await checkWidth(page,name+' race day');}
  // Release 158: fixed classes are displayed as classes, not independent gym workouts.
  await pickDay(page,'2026-12-26');const sat=await read(page,'.planned-card');assert.match(sat,/Pull|背/i);assert.match(sat,/EMOM/i);assert.match(sat,/Row(?:Erg)?|划船/i);assert.match(sat,/Sled|雪橇/i);await checkWidth(page,name+' Saturday Pull EMOM');
  for(const [d,kind] of [['2026-12-30',/WOD/i],['2026-12-31',/間歇|Interval|Threshold/i],['2027-01-06',/WOD/i],['2027-01-07',/間歇|Interval|Threshold/i]]){
   await pickDay(page,d);const card=await read(page,'.planned-card');assert.match(await page.locator('.planned-card').getAttribute('data-venue'),/^Petra/i);assert.match(card,kind);assert.match(card,/RPE|強度/i);assert.match(card,/降階|縮量|低強度|取消|恢復|休息|Easy|減量/i);assert.match(card,/不上World Gym/);await checkWidth(page,name+' Petra fixed class');
  }
  for(const d of ['2027-03-03','2027-03-04']){await pickDay(page,d);const card=await read(page,'.planned-card');assert.match(await page.locator('.planned-card').getAttribute('data-venue'),/^Petra/i);assert.match(card,d.endsWith('03')?/RPE 3–5/:/RPE 2–4/);assert.match(card,/低強度|縮量/);assert.match(card,/不上World Gym/);}for(const d of ['2027-03-10','2027-03-11']){await pickDay(page,d);assert.match(await read(page,'.planned-card'),/不參加Petra/);assert.doesNotMatch(await page.locator('.planned-card').getAttribute('data-venue'),/^Petra/i);}
  // Long-run target is visible as a future prescription, not an achieved distance.
  await pickDay(page,'2027-01-03');const long=await read(page,'.planned-card');assert.match(long,/Long|長跑|長距離/i);assert.match(long,/(?:≥|至少)?\s*(?:1[0-9]|2[0-9])(?:\.\d+)?\s*(?:km|公里)/i);assert.match(long,/RPE|配速|交談/i);assert.match(await read(page,'.actual-card'),/尚無活動紀錄|尚未同步/);assert.equal(await page.locator('.actual-card .activity').count(),0);
  // WOD and interval facts must remain reachable; actual and plan cards distinct.
  await pickDay(page,'2026-12-23');assert.match(await read(page,'.actual-card'),/AMRAP 25/);assert.match(await read(page,'.actual-card'),/71/);
  await pickDay(page,'2026-12-24');assert.match(await read(page,'.actual-card'),/4×400m.*3×2km/);
  await page.locator('[data-today]').click();assert.equal(await current(page),await page.evaluate(()=>window.HyroxCore.today()));
  const next=await page.locator('.mini-day').first().getAttribute('data-date');await page.locator('.mini-day').first().click();assert.equal(await current(page),next);await page.waitForFunction(()=>document.activeElement?.id==='day-focus');
  await openDisclosures(page);await checkWidth(page,name+' training expanded');
  await nav(page,'running','跑步');await visible(page,'#run-select');await targets(page,'nav a');
  assert.equal(await page.locator('#run-select option').count(),C.runFacts(snapshot).all.length);
  const options=await page.locator('#run-select option').evaluateAll(els=>els.map(x=>({value:x.value,label:x.textContent})));
  for(const o of [options.at(-1),options[0]]){await page.locator('#run-select').selectOption(o.value);assert.equal(await chosen(page,'#run-select'),o.value);await checkWidth(page,name+' run selection');}
  for(const n of [4,8,16]){await page.locator('[data-runperiod="'+n+'"]').click();assert.equal(await page.locator('[data-runperiod="'+n+'"]').getAttribute('aria-pressed'),'true');assert.equal(await page.locator('#weekly-run-table tbody tr').count(),Math.min(n,C.weeklyRuns(snapshot).length));}
  await openDisclosures(page);assert.match(await read(page,'#weekly-run-table'),/km/);assert.match(await read(page,'#efficiency-method'),/m\/心跳|m\/beat/);assert.equal(await page.locator('[role="img"][aria-label]').count()>=1,true);await checkWidth(page,name+' running expanded');
  await nav(page,'analysis','綜合表現');
  assert.equal(await page.locator('.station').count(),8);
  for(const n of [7,14,28]){await page.locator('[data-loadperiod="'+n+'"]').click();assert.equal(await page.locator('[data-loadperiod="'+n+'"]').getAttribute('aria-pressed'),'true');assert.equal(await page.locator('#volume-table tbody tr').count(),n);}
  await openDisclosures(page);assert.match(await read(page,'#volume-table'),/分/);await checkWidth(page,name+' analysis expanded');
  await nav(page,'log','訓練紀錄');await visible(page,'#activity-filter');
  assert.equal(await page.locator('#history-list .activity').count(),Math.min(12,snapshot.recent.length));
  await page.locator('[data-more-history]').click();assert.equal(await page.locator('#history-list .activity').count(),Math.min(24,snapshot.recent.length));
  await page.locator('#activity-filter').selectOption('running');assert.equal(await page.locator('#history-list .activity').count(),Math.min(12,snapshot.recent.filter(r=>r[1]==='running').length));assert.equal(await page.locator('#history-list .activity .log-main b').allTextContents().then(x=>x.every(v=>v==='跑步')),true);
  await page.locator('[data-more-history]').click();assert.equal(await page.locator('#history-list .activity').count(),Math.min(24,snapshot.recent.filter(r=>r[1]==='running').length));
  await page.locator('#activity-filter').selectOption('all');assert.equal(await page.locator('#history-list .activity').count(),12);
  await page.locator('#history-query').fill('2026-12-27');assert.equal(await page.locator('#history-list .activity').count(),snapshot.recent.filter(r=>C.dkey(r[0])==='2026-12-27').length);await page.locator('#history-list .activity').first().click();await page.waitForURL('**/#week');assert.match(await read(page,'.actual-card'),/12:14/);
  await nav(page,'today','今日');assert.equal(await page.locator('.pulse-day').count(),7);await checkWidth(page,name+' today');await page.locator('.today-hero [data-open-date]').click();await page.waitForURL('**/#week');assert.equal(await current(page),snapshot.through);
  await nav(page,'log','訓練紀錄');await page.locator('#history-query').fill('');await openDisclosures(page);await checkWidth(page,name+' log expanded');
  await page.locator('#data-open').click();await visible(page,'#data-dialog[open]');assert.equal(await page.locator('#data-open').getAttribute('aria-expanded'),'true');await targets(page,'#data-dialog [data-close]');
  await page.locator('[data-theme-choice="system"]').click();assert.equal(await page.locator('html').getAttribute('data-theme'),'system');await page.locator('[data-theme-choice="dark"]').click();assert.equal(await page.locator('html').getAttribute('data-theme'),'dark');
  // No actual Garmin request: local re-read only.
  await page.locator('[data-refresh]').click();await page.locator('[data-refresh]:not([disabled])').waitFor();assert.match(await read(page,'#data-dialog-body'),new RegExp(snapshot.through));
  await page.keyboard.press('Escape');await page.locator('#data-dialog[open]').waitFor({state:'hidden'});await page.waitForFunction(()=>document.querySelector('#data-open')?.getAttribute('aria-expanded')==='false');
  await page.locator('#data-open').click();await visible(page,'#data-dialog[open]');await page.locator('[data-close]').click();await page.waitForFunction(()=>document.querySelector('#data-open')?.getAttribute('aria-expanded')==='false');
  // Verify theme persists and legacy hashes resolve; success depends on canonical URL.
  await page.reload();await ready(page);assert.equal(await page.locator('html').getAttribute('data-theme'),'dark');
  await page.goto(url+'?entry=138#unlock');await ready(page);assert.equal(new URL(page.url()).hash,'#analysis');assert.equal(new URL(page.url()).search,'');
  check();console.log('PASS '+name+' all tabs, controls, disclosures, layout and aliases');
 }finally{await ctx.close()}
}
async function deltaAndRetry(){
 const {ctx,page}=await setup({viewport:{width:390,height:844},isMobile:true,hasTouch:true}),check=watch(ctx,page,{allowFailedFetch:true});
 try{
  await page.goto(url);await ready(page);await page.locator('#data-open').click();await visible(page,'#data-dialog[open]');
  const key='hyrox_device_activity_delta_v1',next=C.day(snapshot.through,1),row={id:'99000000000001',date:next,type:'walking',seconds:120,km:.1},doc={schema:'hyrox-local-activity-1',from:next,through:next,activities:[row]};
  async function file(v){await page.evaluate(()=>{window.__qaImportDone=false;new MutationObserver((_,obs)=>{window.__qaImportDone=true;obs.disconnect()}).observe(document.querySelector('#import-status'),{childList:true,characterData:true,subtree:true});new MutationObserver((_,obs)=>{if(!document.contains(window.__qaImportNode)){window.__qaImportDone=true;obs.disconnect()}}).observe(document.querySelector('#data-dialog-body'),{childList:true});window.__qaImportNode=document.querySelector('#import-status');});await page.locator('#local-file').setInputFiles({name:'synthetic.json',mimeType:'application/json',buffer:Buffer.from(typeof v==='string'?v:JSON.stringify(v))});await page.waitForFunction(()=>window.__qaImportDone);}
  async function reject(v){await file(v);await page.waitForFunction(()=>document.querySelector('#import-status')?.textContent.startsWith('未匯入'));assert.equal(await page.evaluate(k=>localStorage.getItem(k),key),null);}
  await reject('{');await reject({...doc,schema:'bad'});await reject({...doc,activities:[row,row]});await reject({...doc,from:snapshot.through,through:snapshot.through,activities:[{...row,date:snapshot.through}]});
  await file(doc);await page.waitForFunction(()=>document.querySelector('#import-status')?.textContent.includes('未上傳任何資料'));
  assert.equal(JSON.parse(await page.evaluate(k=>localStorage.getItem(k),key)).activities.length,1);
  await page.locator('[data-close]').click();await pickDay(page,next);assert.match(await read(page,'.actual-card'),/步行/);assert.match(await read(page,'.actual-card'),/2:00/);
  await page.reload();await ready(page);await pickDay(page,next);assert.match(await read(page,'.actual-card'),/步行/);
  await page.locator('#data-open').click();await visible(page,'#data-dialog[open]');
  page.once('dialog',d=>d.dismiss());await page.locator('[data-clear-local]').click();assert.notEqual(await page.evaluate(k=>localStorage.getItem(k),key),null);
  page.once('dialog',d=>d.accept());await page.locator('[data-clear-local]').click();assert.equal(await page.evaluate(k=>localStorage.getItem(k),key),null);
  assert.equal(await page.locator('[data-clear-local]').count(),0);
  // A valid synthetic hard class on Wednesday should make the actual Thursday class lower intensity.
  const hardDate='2026-12-30',hardRow={id:'99000000000002',date:hardDate,type:'hiit',seconds:1500,aerobic:4.1,anaerobic:2.7};
  await file({schema:'hyrox-local-activity-1',from:hardDate,through:hardDate,activities:[hardRow]});
  await page.waitForFunction(()=>document.querySelector('#import-status')?.textContent.includes('未上傳任何資料'));
  await page.clock.setFixedTime(new Date('2026-12-31T12:00:00+08:00'));await page.reload();await ready(page);
  await page.locator('nav [data-tab="week"]').click();await page.locator('[data-today]').click();
  const scaled=await read(page,'.planned-card');assert.match(await page.locator('.planned-card').getAttribute('data-venue'),/^Petra/i);assert.match(scaled,/今日降階/);assert.match(scaled,/RPE 2–3/);assert.match(scaled,/不.*World Gym|不.*補課/i);
  await page.locator('#data-open').click();await visible(page,'#data-dialog[open]');page.once('dialog',d=>d.accept());await page.locator('[data-clear-local]').click();assert.equal(await page.evaluate(k=>localStorage.getItem(k),key),null);
  await page.clock.setFixedTime(new Date(snapshot.through+'T12:00:00+08:00'));
  // Explicit refresh failure must preserve earlier date & state; retry succeeds.
  await page.route('**/data/coach-dashboard.json?fresh=*',r=>r.abort('failed'));
  await page.locator('[data-refresh]').click();await page.waitForFunction(()=>document.querySelector('#data-dialog-body .data-message')?.textContent.includes('保留既有快照'));
  assert.match(await read(page,'#data-dialog-body'),new RegExp(snapshot.through));
  await page.unroute('**/data/coach-dashboard.json?fresh=*');await page.locator('[data-refresh]').click();
  await page.waitForFunction(()=>document.querySelector('#data-dialog-body .data-message')?.textContent.includes('已讀取公開快照'));await page.locator('[data-close]').click();
  assert(!await page.locator('.alert').count());check();console.log('PASS synthetic local import/rejection/persistence/cancel/clear; forced refresh failure/retry; no outgoing data');
 }finally{await ctx.close()}
}
async function offline(){
 const {ctx,page}=await setup({viewport:{width:390,height:844},isMobile:true,hasTouch:true,serviceWorkers:'allow'}),check=watch(ctx,page,{allowFailedFetch:true});
 try{
  await page.goto(url+'?entry=138#week');await ready(page);
  await page.waitForFunction(()=>!!navigator.serviceWorker.controller,{},{timeout:20000});
  await nav(page,'running','跑步');await nav(page,'analysis','綜合表現');await nav(page,'log','訓練紀錄');
  await ctx.setOffline(true);await page.reload({waitUntil:'domcontentloaded'});await ready(page);await visible(page,'#activity-filter');
  await nav(page,'week','訓練');await visible(page,'.planned-card');await nav(page,'running','跑步');await visible(page,'#run-select');
  await nav(page,'analysis','綜合表現');await nav(page,'today','今日');await visible(page,'.today-hero');await nav(page,'log','訓練紀錄');await visible(page,'#activity-filter');assert.equal(await page.evaluate(()=>navigator.onLine),false);assert.match(await read(page,'#source-status'),/離線/);await checkWidth(page,'cached offline');
  check();console.log('PASS service worker offline reload and all five tabs');
 }finally{await ctx.close()}
}
(async()=>{
 await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve)});origin='http://127.0.0.1:'+server.address().port;url=origin+prefix;
 try{
  browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),args:['--no-sandbox']});
  const failures=[];const run=async(name,task)=>{try{await task()}catch(e){failures.push(name);console.error('FAIL '+name, e)}};
  for(const width of [320,390,430])await run('mobile '+width,()=>testView('mobile '+width,{viewport:{width,height:844},isMobile:true,hasTouch:true}));
  await run('desktop 1366',()=>testView('desktop 1366',{viewport:{width:1366,height:900},reducedMotion:'no-preference'}));
  await run('mobile large text',()=>testView('mobile 390 large text+light/reduced motion',{viewport:{width:390,height:844},isMobile:true,hasTouch:true,colorScheme:'light'},true));
  await run('import and retry',deltaAndRetry);await run('offline',offline);assert.deepEqual(failures,[],'browser scenario failures');console.log('ALL BROWSER ACCEPTANCE TESTS PASS');
 }finally{if(browser)await browser.close();await new Promise(r=>server.close(r))}
})().catch(e=>{console.error(e);process.exitCode=1});
