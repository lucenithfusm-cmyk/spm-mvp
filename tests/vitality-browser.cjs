'use strict';
// Isolated end-to-end QA of the real Vitality review entry. Local fixtures are
// never production entitlements, and no real account or health data is used.
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const http=require('node:http');
const {chromium}=require('playwright');
const ROOT=path.resolve(__dirname,'..');
const OUT=process.env.SPM_VITALITY_QA_OUTPUT||'/tmp/spm-vitality-qa';
const MIME={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.mjs':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.json':'application/json','.webmanifest':'application/manifest+json','.png':'image/png','.webp':'image/webp','.jpg':'image/jpeg','.jpeg':'image/jpeg','.svg':'image/svg+xml','.gif':'image/gif','.mp4':'video/mp4','.mp3':'audio/mpeg','.woff2':'font/woff2'};
function server(){return http.createServer((req,res)=>{
 const u=new URL(req.url,'http://localhost');
 if(u.pathname==='/__qa__'){res.setHeader('content-type','text/html');res.end('<!doctype html><title>Local QA</title>');return;}
 if(u.pathname.startsWith('/api/')){res.writeHead(401,{'Content-Type':'application/json','Cache-Control':'no-store'});res.end('{"error":"sign_in_required"}');return;}
 let file=path.resolve(ROOT,'.'+decodeURIComponent(u.pathname));
 if(!file.startsWith(ROOT+path.sep)){res.writeHead(403);res.end();return;}
 try{if(fs.statSync(file).isDirectory())file=path.join(file,'index.html');const info=fs.statSync(file);if(!info.isFile())throw Error('not-file');res.writeHead(200,{'Content-Type':MIME[path.extname(file)]||'application/octet-stream','Content-Length':info.size,'Cache-Control':'no-cache'});fs.createReadStream(file).pipe(res);}catch{res.writeHead(404);res.end('Not found');}
});}
async function runBrowserQa(){
 assert.ok(fs.existsSync(path.join(ROOT,'premium-v2/vitality/review.html')),'Create Vitality entry before running browser QA.');
 fs.mkdirSync(OUT,{recursive:true});
 const app=server();await new Promise(resolve=>app.listen(0,'127.0.0.1',resolve));
 const base=process.env.SPM_TEST_ORIGIN||'http://127.0.0.1:'+app.address().port;
 let browser;
 try{browser=await chromium.launch({headless:true,...(process.env.CHROME_BIN?{executablePath:process.env.CHROME_BIN}:{}),args:['--no-sandbox']});}
 catch(error){await new Promise(resolve=>app.close(resolve));throw error;}
 const errors=[],missing=[],apiRequests=[],results={routeDays:[],modules:[],checkpoints:[],viewports:[]};
 const context=await browser.newContext({viewport:{width:390,height:844},deviceScaleFactor:1});
 const page=await context.newPage();page.setDefaultTimeout(20000);
 page.on('pageerror',e=>errors.push(e.message));
 page.on('response',r=>{if(r.url().startsWith(base)&&r.status()===404&&!r.url().includes('favicon.ico'))missing.push(r.url());});
 page.on('request',r=>{if(new URL(r.url()).pathname.startsWith('/api/'))apiRequests.push(r.url());});
 const review=base+'/premium-v2/vitality/review.html';
 const today=async day=>{
  await page.waitForFunction(day=>window.SPM_RESOURCE_CONTEXT?.()?.productKey==='vitality'&&window.SPM_RESOURCE_CONTEXT?.()?.day===day&&document.querySelector('#spmDailySession [data-daily-open]'),day);
 };
 const day=async d=>{await page.evaluate(async d=>{await window.SPM_VITALITY_REVIEW.setDay(d);},d);await today(d);};
 const noOverflow=async label=>{const size=await page.evaluate(()=>({width:innerWidth,scroll:document.documentElement.scrollWidth}));assert.ok(size.scroll<=size.width+2,label+': horizontal overflow '+JSON.stringify(size));};
 try{
  await page.goto(base+'/__qa__');
  await page.evaluate(async()=>{await navigator.serviceWorker.register('/premium-v2/control-live-sw.js',{scope:'/premium-v2/'});await navigator.serviceWorker.ready;});
  await page.goto(review);
  const welcome=page.locator('dialog.spm-vitality-welcome[open]');await welcome.waitFor();
  assert.match(await welcome.innerText(),/Vitality/);
  assert.doesNotMatch(await welcome.innerText(),/Start.?Stop|Squeeze|control eyaculatorio/i);
  await page.screenshot({path:path.join(OUT,'welcome-mobile.png'),fullPage:true});
  await page.locator('[data-vitality-welcome-start]').click();await today(1);
  assert.match(await page.locator('body').innerText(),/Revisión clínica/i);
  assert.equal(await page.locator('body').getAttribute('data-spm-product'),'vitality');
  await noOverflow('initial mobile today');
  await page.reload();await today(1);assert.equal(await page.locator('dialog.spm-vitality-welcome[open]').count(),0,'welcome once per plan');
  for(let d=1;d<=28;d++){
   if(d!==1)await day(d);
   const row=await page.evaluate(()=>{const c=SPM_RESOURCE_CONTEXT();const p=SPM_AGENDA.resolve(c);return {day:c.day,productKey:c.productKey,primary:c.primary,secondary:c.secondary,version:c.scheduleVersion,ok:p.ok,items:p.assignments.map(a=>({id:a.id,kind:a.kind,contentId:a.contentId,sourceDay:a.sourceDay,pelvicSession:a.pelvicSession,pelvicIntent:a.pelvicIntent}))};});
   assert.equal(row.ok,true,'day '+d);assert.equal(row.productKey,'vitality');assert.equal(row.primary,'erection');assert.equal(row.secondary,'desire');assert.equal(row.version,'spm-20261203-v4');
   assert.ok(row.items.length>0&&row.items.length<=6,'day '+d+' count');
   assert.ok(row.items.every(a=>!['ejaculation','ep-checkpoint'].includes(a.kind)),'day '+d+' no EP');
   assert.ok(row.items.some(a=>a.kind==='desire'&&a.sourceDay===d),'day '+d+' canonical Desire');
   assert.equal(new Set(row.items.map(a=>a.id)).size,row.items.length,'day '+d+' duplicate');
   assert.equal(row.items.some(a=>/^de-confidence-(7|14|21|28)$/.test(a.id)),false,'weekly reflections are integrated into checkpoints');
   if(row.items.some(a=>a.kind==='erection'))assert.equal(await page.locator('[data-daily-open="main"]').innerText(),'Iniciar mi práctica');
   await noOverflow('day '+d);results.routeDays.push(row);
  }
  // Restore day 1 and open the exact, already approved erection and desire UIs.
  await day(1);await page.locator('[data-daily-open="main"]').click();
  await page.locator('[data-ed1-act="exit"]').waitFor();
  assert.equal(await page.locator('.spm-ed1-toolbar').isVisible(),true);
  await page.screenshot({path:path.join(OUT,'erection-mobile.png'),fullPage:true});
  await page.locator('[data-ed1-act="exit"]').click();await today(1);results.modules.push('erection-day1');
  await page.locator('[data-daily-open="de-desire-1"]').click();await page.locator('[data-ds1-page="1"]').waitFor();
  await page.screenshot({path:path.join(OUT,'desire-mobile.png'),fullPage:true});
  await page.locator('[data-ds1-act="exit"]').click();await today(1);results.modules.push('desire-day1');
  await day(4);await page.locator('[data-daily-open="sensate-prepare"]').click();
  const sensate=page.locator('iframe[title*="Focalización"]');await sensate.waitFor();
  assert.match(await sensate.getAttribute('src'),/sensate-lab\/index\.html/);
  const sensateFrame=await (await sensate.elementHandle()).contentFrame();
  await sensateFrame.locator('body').waitFor();
  await page.locator('[data-sensate-close]').click();await today(4);results.modules.push('focalizacion-I');
  // Exercise a real PF Lab save through the review's same persistence adapters.
  await day(3);await page.locator('[data-daily-open="pelvic-daily-lab"]').click();
  const pelvic=page.locator('iframe[title*="Pelvic Floor"]');await pelvic.waitFor();
  assert.match(await pelvic.getAttribute('src'),/session-v3\.html/);
  const pf=await (await pelvic.elementHandle()).contentFrame();await pf.locator('[data-pf-session="1"]').waitFor();
  for(let i=0;i<3;i++)await pf.locator('[data-action="next"]').click();
  await pf.locator('[data-action="guide-toggle"]').waitFor();
  await pf.locator('[data-action="guide-toggle"]').click();
  await pf.waitForFunction(()=>document.querySelector('#clock')?.textContent!=='00:00');
  await pf.locator('[data-action="guide-toggle"]').click();
  assert.match(await pf.locator('[data-action="guide-toggle"]').innerText(),/Continuar/);
  const clock=await pf.locator('#clock').innerText();
  await page.screenshot({path:path.join(OUT,'pelvic-paused-mobile.png'),fullPage:true});
  assert.notEqual(clock,'00:00');
  await pf.locator('[data-action="guide-toggle"]').click();
  assert.match(await pf.locator('[data-action="guide-toggle"]').innerText(),/Pausar/);
  await pf.locator('[data-action="guide-end"]').click();
  await pf.locator('[data-action="choose:outcome:difficult"]').click();
  await pf.locator('[data-action="choose:voluntaryControl:unsure"]').click();
  await pf.locator('[data-action="save"]').click();
  await page.locator('.spm-pf-modal[open]').waitFor({state:'detached'});await today(3);
  const savedPF=await page.evaluate(async()=>{const c=SPM_RESOURCE_CONTEXT();return (await SPM_DAILY_RECORDS.read(c.userId+':'+c.planId,3))['pelvic-daily-lab'];});
  assert.equal(savedPF?.completed,true,'PF final daily write');assert.equal(savedPF?.scheduledDay,3);assert.equal(savedPF?.scheduleVersion,'spm-20261203-v4');assert.equal(savedPF?.pelvicResult.fullRelease,false);assert.equal(savedPF?.pelvicResult.weekly.voluntaryControl,'unsure');assert.equal(await page.locator('[data-pelvic-confirm]').count(),0);
  await page.reload();await today(3);
  const persistedPF=await page.evaluate(async()=>{const c=SPM_RESOURCE_CONTEXT();return (await SPM_DAILY_RECORDS.read(c.userId+':'+c.planId,3))['pelvic-daily-lab'];});
  assert.deepEqual(persistedPF,savedPF);results.modules.push('pelvic-session1-pause-resume-save-reload');
  // The approved erection practice is the only day-one evaluation.
  await day(1);
  assert.equal(await page.locator('[data-daily-open="program-checkpoint"]').count(),0,'no duplicate day-one evaluation');
  await page.locator('[data-daily-open="main"]').click();
  await page.locator('[data-ed1-act="next"]').click();
  await page.locator('[data-ed1-act="ehs"][data-value="0"]').click();
  for(let i=0;i<3;i++)await page.locator('[data-ed1-act="next"]').click();
  await page.locator('[data-ed1-act="outcome"][data-value="omitted"]').click();
  await page.locator('[data-ed1-act="save"]').click();
  await page.locator('[data-ed1-success-close]').waitFor();
  await page.locator('[data-ed1-success-close]').click();await today(1);
  const baseline=await page.evaluate(async()=>{const c=SPM_RESOURCE_CONTEXT();return (await SPM_DAILY_RECORDS.read(c.userId+':'+c.planId,1)).main;});
  assert.equal(baseline.ehs,0);assert.equal(baseline.ehsEvaluable,true);assert.equal(baseline.attentionPracticeOutcome,'omitted');
  results.checkpoints.push({day:1,source:baseline.source,firmness:baseline.ehs});
  // Separate follow-ups remain on days14/28; zero and NA stay distinct.
  for(const d of [14,28]){
   await day(d);await page.locator('[data-daily-open="program-checkpoint"]').click();
   await page.waitForFunction(()=>document.querySelector('[data-vitality-checkpoint], [data-vitality-report]'));
   if(await page.locator('[data-vitality-edit]').isVisible())await page.locator('[data-vitality-edit]').click();
   await page.locator('[data-vitality-checkpoint]').waitFor();
   assert.doesNotMatch(await page.locator('[data-vitality-checkpoint]').innerText(),/Control eyaculatorio|TLiV|PEDT|no garantiza/i);
   const values={firmness:d===14?'2':'3',desire:d===14?'na':'4',confidence:d===14?'2':'3',comfort:'3',sleep:'2',skill:d===14?'3':'4'};
   for(const pair of [['firmness','desire'],['confidence','comfort'],['sleep','skill']]){
    for(const key of pair)await page.locator(`[data-vitality-score][data-key="${key}"][data-value="${values[key]}"]`).click();
    if(pair[0]==='sleep'){
     await page.locator('[data-vitality-reflection]').fill('Reconozco mis disparadores y todavía quiero trabajar la presión.');
     await page.locator('[data-vitality-continuity]').fill('Continuaré la respiración antes de mi práctica.');
    }
    await page.locator('[data-vitality-forward]').click();
   }
   await page.locator('[data-vitality-report]').waitFor();
   assert.doesNotMatch(await page.locator('[data-vitality-report]').innerText(),/Control eyaculatorio|no garantiza/i);
   assert.doesNotMatch(await page.locator('[data-vitality-report]').innerText(),/Rigidez incompleta|Rigidez insuficiente/);
   assert.match(await page.locator('[data-vitality-report]').innerText(),d===14?/Rigidez parcial/:/Firmeza que permite penetrar/);
   const saved=await page.evaluate(async d=>{const c=SPM_RESOURCE_CONTEXT();return (await SPM_DAILY_RECORDS.read(c.userId+':'+c.planId,d))['program-checkpoint'];},d);
   assert.ok(saved,'checkpoint saved '+d);assert.equal(saved.scheduledDay,d);assert.equal(saved.metrics.firmness,Number(values.firmness));assert.equal(saved.metrics.desire,values.desire==='na'?null:Number(values.desire));
   assert.equal(saved.reflection,'Reconozco mis disparadores y todavía quiero trabajar la presión.');
   assert.equal(saved.continuity,'Continuaré la respiración antes de mi práctica.');
   assert.equal(await page.evaluate(()=>SPM_RESOURCE_CONTEXT().day),d,'checkpoint does not advance day');results.checkpoints.push({day:d,metrics:saved.metrics});
   if(d===28){await page.screenshot({path:path.join(OUT,'checkpoint-final-mobile.png'),fullPage:true});await page.reload();await today(28);await page.locator('[data-daily-open="program-checkpoint"]').click();await page.locator('[data-vitality-report]').waitFor();}
   await page.locator('[data-vitality-back]').first().click();await today(d);
  }
  for(const width of [360,390,768,1280]){
   await page.setViewportSize({width,height:844});await noOverflow('viewport '+width);results.viewports.push(width);
  }
  await page.setViewportSize({width:390,height:844});
  await page.waitForFunction(async()=>{const registrations=await navigator.serviceWorker.getRegistrations();return registrations.some(r=>new URL(r.scope).pathname==='/premium-v2/vitality/'&&r.active);});
  const scopes=await page.evaluate(async()=>(await navigator.serviceWorker.getRegistrations()).map(r=>new URL(r.scope).pathname));
  assert.ok(scopes.includes('/premium-v2/'),'Control registration retained');assert.ok(scopes.includes('/premium-v2/vitality/'),'Vitality own scope');results.workerScopes=scopes;
  const clinicalRequestsBeforePatient=apiRequests.length;assert.equal(clinicalRequestsBeforePatient,0,'Review never sends clinical writes to live API');
  // Review progress in this context must not grant a patient entry or day override.
  const patient=await context.newPage();await patient.goto(base+'/premium-v2/vitality/index.html?dia=28');
  await patient.locator('#vitality-login').waitFor();assert.equal(await patient.evaluate(()=>typeof window.SPM_VITALITY_REVIEW),'undefined');
  assert.equal(await patient.evaluate(()=>window.SPM_RESOURCE_CONTEXT?.()??null),null);
  assert.equal(await patient.locator('dialog.spm-vitality-welcome[open]').count(),0);await patient.close();
  await context.setOffline(true);await page.goto(review);assert.match(await page.locator('body').innerText(),/conexión|conectar|Internet/i);await context.setOffline(false);results.offline='reconnection screen without clinical response cache';
  assert.deepEqual(missing,[],'Missing local assets');assert.deepEqual(errors,[],'Browser JS errors');
  fs.writeFileSync(path.join(OUT,'results.json'),JSON.stringify(results,null,2));
  console.log('PASS: 28 Vitality days, canonical shared modules, PF pause/resume and real save/reload, original day-one erection baseline, follow-ups14/28, review/live isolation, four responsive sizes, separate workers and offline reconnection.');
  console.log('QA artifacts: '+OUT);
 }catch(error){
  try{fs.writeFileSync(path.join(OUT,'failure.json'),JSON.stringify({message:error.message,errors,missing,results},null,2));await page.screenshot({path:path.join(OUT,'failure.png'),fullPage:true});fs.writeFileSync(path.join(OUT,'failure.html'),await page.content());}catch{}
  throw error;
 }finally{await browser.close();await new Promise(resolve=>app.close(resolve));}
}

// --dom is a functional fallback for environments without a browser binary.
// It does not establish visual, audio, service-worker or installability results.
async function runDomQa(){
 const {JSDOM,ResourceLoader,VirtualConsole}=require('jsdom');
 const vm=require('node:vm');
 assert.equal(typeof vm.SourceTextModule,'function','Run --dom with node --experimental-vm-modules');
 const local='https://vitality.test',entryFile=path.join(ROOT,'premium-v2/vitality/entry.js');
 const doms=[],logs=[];
 class LocalResources extends ResourceLoader{
  fetch(url){
   const u=new URL(url);if(u.origin!==local)return null;
   const file=path.resolve(ROOT,'.'+decodeURIComponent(u.pathname));
   if(!file.startsWith(ROOT+path.sep)||!fs.existsSync(file))return null;
   let source=fs.readFileSync(file);
   if(file===entryFile){const code=source.toString();assert.ok(code.includes("import('/premium-v2/vitality/state-policy.mjs')"));source=Buffer.from(code.replace("import('/premium-v2/vitality/state-policy.mjs')",'window.__VITALITY_TEST_POLICY_PROMISE'));}
   return Promise.resolve(source);
  }
 }
 const wait=async(predicate,label,w)=>{const start=Date.now();while(Date.now()-start<15000){if(predicate())return;if(w?.document.body.dataset.vitalityPhase==='error')throw Error(label+': '+w.document.getElementById('vitality-status')?.textContent);await new Promise(r=>setTimeout(r,20));}throw Error('Timeout: '+label);};
 const boot=async(mode='review',query='',seed=null)=>{
  const file='premium-v2/vitality/'+(mode==='review'?'review':'index')+'.html';let resolvePolicy;const policyPromise=new Promise(resolve=>{resolvePolicy=resolve;});
  const virtual=new VirtualConsole();virtual.on('jsdomError',error=>{if(error.type!=='css parsing'&&!error.message.startsWith('Could not parse CSS stylesheet'))logs.push(error.message);});
  const dom=new JSDOM(read(file),{url:local+'/'+file+query,runScripts:'dangerously',resources:new LocalResources(),pretendToBeVisual:true,virtualConsole:virtual,beforeParse(w){
   w.__VITALITY_TEST_POLICY_PROMISE=policyPromise;w.__nativeStorage=w.localStorage;if(seed)w.localStorage.setItem('spm_vitality_review_v1',seed);
   w.matchMedia=()=>({matches:false,addEventListener(){},removeEventListener(){}});w.scrollTo=()=>{};w.HTMLElement.prototype.scrollIntoView=()=>{};w.requestAnimationFrame=fn=>w.setTimeout(()=>fn(w.performance.now()),0);w.cancelAnimationFrame=id=>w.clearTimeout(id);
   w.HTMLDialogElement.prototype.showModal=function(){this.open=true;};w.HTMLDialogElement.prototype.close=function(){this.open=false;this.dispatchEvent(new w.Event('close'));};
   w.HTMLMediaElement.prototype.load=()=>{};w.HTMLMediaElement.prototype.pause=()=>{};w.HTMLMediaElement.prototype.play=()=>Promise.resolve();
   w.IntersectionObserver=class{observe(){}disconnect(){}unobserve(){}};w.ResizeObserver=class{observe(){}disconnect(){}};
   w.fetch=async()=>({ok:false,status:401,json:async()=>({error:'sign_in_required'})});w.confirm=()=>true;w.alert=()=>{};
  }});
  doms.push(dom);const modules=new Map(),ctx=dom.getInternalVMContext();
  const get=file=>{if(modules.has(file))return modules.get(file);const m=new vm.SourceTextModule(fs.readFileSync(file,'utf8'),{context:ctx,identifier:file});modules.set(file,m);return m;};
  const main=get(path.join(ROOT,'premium-v2/vitality/state-policy.mjs'));await main.link((spec,ref)=>get(path.resolve(path.dirname(ref.identifier),spec)));await main.evaluate();resolvePolicy(main.namespace);
  const w=dom.window;await wait(()=>['welcome','today','login'].includes(w.document.body.dataset.vitalityPhase),'boot '+mode,w);return w;
 };
 const click=(w,selector)=>{const el=w.document.querySelector(selector);assert.ok(el,'Missing '+selector);el.click();};
 const today=async(w,d)=>wait(()=>w.SPM_RESOURCE_CONTEXT?.()?.day===d&&w.document.querySelector('#spmDailySession [data-daily-open]'),'today '+d,w);
 try{
  if(process.argv.includes('--pelvic')){
   const openPf=async w=>{
    click(w,'[data-daily-open="pelvic-daily-lab"]');
    await wait(()=>w.document.querySelector('.spm-pf-modal iframe')?.contentDocument?.querySelector('[data-pf-session="1"]'),'original PF session1',w);
    return w.document.querySelector('.spm-pf-modal iframe').contentWindow;
   };
   const completePf=async(w,pf,pause=false)=>{
    for(let i=0;i<2;i++)click(pf,'[data-action="next"]');
    click(pf,'[data-action="choose:awareness:unsure"]');click(pf,'[data-action="next"]');
    if(pause){
     click(pf,'[data-action="guide-toggle"]');await wait(()=>pf.document.querySelector('#clock')?.textContent!=='00:00','PF running timer',w);
     click(pf,'[data-action="guide-toggle"]');assert.match(pf.document.querySelector('[data-action="guide-toggle"]').textContent,/Continuar/);
     click(pf,'[data-action="guide-toggle"]');assert.match(pf.document.querySelector('[data-action="guide-toggle"]').textContent,/Pausar/);
    }
    click(pf,'[data-action="guide-end"]');click(pf,'[data-action="choose:outcome:difficult"]');click(pf,'[data-action="choose:voluntaryControl:unsure"]');
   };
   const w=await boot('review','?dia=3');await today(w,3);
   await openPf(w);click(w,'[data-pf-close]');await wait(()=>!w.document.querySelector('.spm-pf-modal[open]'),'PF exit without completion',w);
   assert.equal(w.SPM_VITALITY_REVIEW.snapshot().state.daily[3]?.['pelvic-daily-lab'],undefined);
   await today(w,3);const pf=await openPf(w);await completePf(w,pf,true);
   let releaseWrite,dailyStarted=false;const gate=new Promise(resolve=>{releaseWrite=resolve;});
   const saveDaily=w.SPM_DAILY_RECORDS.save;
   w.SPM_DAILY_RECORDS.save=async function(...args){
    assert.equal(w.SPM_VITALITY_REVIEW.snapshot().state.modules.PELVIC['pf-results'].length,1,'module saved before daily write');dailyStarted=true;await gate;return saveDaily.apply(this,args);
   };
   click(pf,'[data-action="save"]');
   await wait(()=>dailyStarted,'PF daily write starts',w);
   assert.equal(w.document.querySelector('.spm-pf-modal').open,true,'modal stays open while saving');
   click(w,'[data-pf-close]');await new Promise(resolve=>setTimeout(resolve,30));
   assert.equal(w.document.querySelector('.spm-pf-modal').open,true,'close waits for final persistence');
   assert.equal(w.SPM_VITALITY_REVIEW.snapshot().state.daily[3]?.['pelvic-daily-lab'],undefined);releaseWrite();
   await wait(()=>w.SPM_VITALITY_REVIEW.snapshot().state.daily[3]?.['pelvic-daily-lab']?.completed===true,'PF final action saves daily record',w);
   await wait(()=>!w.document.querySelector('.spm-pf-modal[open]'),'PF closes after successful persistence',w);
   const snap=w.SPM_VITALITY_REVIEW.snapshot(),record=snap.state.daily[3]['pelvic-daily-lab'];
   assert.equal(record.confirmed,true);assert.equal(record.pelvicResult.fullRelease,false);assert.equal(record.pelvicResult.weekly.voluntaryControl,'unsure');assert.equal(record.pelvicResult.weekly.recognition,'unsure');
   assert.equal(snap.state.modules.PELVIC['pf-results'].length,1);assert.equal(snap.state.day,3);assert.equal(w.document.querySelector('[data-pelvic-confirm]'),null);
   const restored=await boot('review','',w.__nativeStorage.getItem('spm_vitality_review_v1'));await today(restored,3);
   assert.equal(JSON.stringify(restored.SPM_VITALITY_REVIEW.snapshot().state.daily[3]['pelvic-daily-lab']),JSON.stringify(record));
   for(const name of ['SPM_PELVIC_RECORDS','SPM_DAILY_RECORDS']){
    const retry=await boot('review','?dia=3');await today(retry,3);const frame=await openPf(retry);await completePf(retry,frame);
    const save=retry[name].save;let attempts=0;
    retry[name].save=async function(...args){attempts++;if(attempts===1)throw Error('QA: simulated write interruption');return save.apply(this,args);};
    click(frame,'[data-action="save"]');
    await wait(()=>retry.document.querySelector('[data-pf-status]')?.dataset.error==='true','PF retry after '+name+' interruption',retry);
    assert.equal(retry.document.querySelector('.spm-pf-modal').open,true);
    assert.equal(retry.SPM_VITALITY_REVIEW.snapshot().state.daily[3]?.['pelvic-daily-lab'],undefined,'failed write never completes today');
    click(retry,'[data-pf-retry]');
    await wait(()=>retry.SPM_VITALITY_REVIEW.snapshot().state.daily[3]?.['pelvic-daily-lab']?.completed===true,'PF retry reaches actual policy '+name,retry);
    await wait(()=>!retry.document.querySelector('.spm-pf-modal[open]'),'PF closes after retry '+name,retry);
    assert.equal(attempts,2);assert.equal(retry.SPM_VITALITY_REVIEW.snapshot().state.modules.PELVIC['pf-results'].length,1,'retry never duplicates PF result');
    assert.equal(retry.SPM_RESOURCE_CONTEXT().day,3);assert.equal(retry.document.querySelector('[data-pelvic-confirm]'),null);
   }
   assert.deepEqual(logs,[],'DOM script errors');
   console.log('PASS (DOM integration): original PF session1 iframe, exit without completion, unsure recognition, timer pause/resume, difficult release, unsure control, final save through actual Vitality module and daily policy, delayed-write close guard, automatic return, snapshot reload, module/daily failure and retry without duplicate results.');return;
  }
  let w=await boot();assert.equal(w.document.body.dataset.vitalityPhase,'welcome');click(w,'[data-vitality-welcome-start]');await today(w,1);
  assert.equal(w.document.querySelector('#vitality-review details')?.open,true,'28-day selector is visible immediately');
  assert.equal(w.document.querySelectorAll('#vitality-review-day option').length,28);
  assert.equal(w.document.querySelector('[data-daily-open="program-checkpoint"]'),null,'no duplicate day-one evaluation');
  click(w,'[data-daily-open="main"]');await wait(()=>w.document.querySelector('[data-ed1-session]'),'original day-one erection UI',w);
  click(w,'[data-ed1-act="next"]');click(w,'[data-ed1-act="ehs"][data-value="0"]');
  for(let i=0;i<3;i++)click(w,'[data-ed1-act="next"]');
  click(w,'[data-ed1-act="outcome"][data-value="omitted"]');click(w,'[data-ed1-act="save"]');
  await wait(()=>w.document.querySelector('[data-ed1-success-close]'),'original day-one baseline saves',w);
  click(w,'[data-ed1-success-close]');await today(w,1);
  const primary=w.SPM_VITALITY_REVIEW.snapshot().state.daily[1].main;
  assert.equal(primary.ehs,0);assert.equal(primary.ehsEvaluable,true);assert.equal(primary.attentionPracticeOutcome,'omitted');
  assert.equal(w.SPM_VITALITY_REVIEW.snapshot().state.daily[1]['program-checkpoint'],undefined);
  for(const d of [14,28]){
   await w.SPM_VITALITY_REVIEW.setDay(d);await today(w,d);
   click(w,'[data-daily-open="program-checkpoint"]');await wait(()=>w.document.querySelector('[data-vitality-checkpoint], [data-vitality-report]'),'open checkpoint '+d,w);
   if(w.document.querySelector('[data-vitality-edit]'))click(w,'[data-vitality-edit]');
   const values={firmness:d===14?'2':'3',desire:d===14?'na':'4',confidence:'2',comfort:'2',sleep:'3',skill:'2'};
   for(const pair of [['firmness','desire'],['confidence','comfort'],['sleep','skill']]){
    for(const key of pair)click(w,'[data-vitality-score][data-key="'+key+'"][data-value="'+values[key]+'"]');
    if(pair[0]==='sleep')for(const [key,text] of [['reflection','Reconozco mis disparadores y todavía quiero trabajar la presión.'],['continuity','Continuaré la respiración antes de mi práctica.']]){
     const input=w.document.querySelector('[data-vitality-'+key+']');input.value=text;input.dispatchEvent(new w.Event('input',{bubbles:true}));
    }
    click(w,'[data-vitality-forward]');
   }
   await wait(()=>w.document.querySelector('[data-vitality-report]'),'save checkpoint '+d,w);
   const c=w.SPM_RESOURCE_CONTEXT(),saved=(await w.SPM_DAILY_RECORDS.read(c.userId+':'+c.planId,d))['program-checkpoint'];
   assert.equal(saved.metrics.firmness,Number(values.firmness));assert.equal(saved.metrics.desire,d===14?null:4);assert.equal(c.day,d);
   assert.equal(saved.reflection,'Reconozco mis disparadores y todavía quiero trabajar la presión.');
   assert.equal(saved.continuity,'Continuaré la respiración antes de mi práctica.');
   assert.match(w.document.querySelector('[data-vitality-report]').textContent,/No evaluado en la práctica inicial/);
   assert.match(w.document.querySelector('[data-vitality-report]').textContent,d===14?/Rigidez parcial/:/Firmeza que permite penetrar/);
   assert.doesNotMatch(w.document.querySelector('[data-vitality-report]').textContent,/Rigidez incompleta|Rigidez insuficiente/);
   assert.doesNotMatch(w.document.querySelector('[data-vitality-report]').textContent,/Control eyaculatorio|no garantiza/i);click(w,'[data-vitality-back]');
  }
  const seed=w.__nativeStorage.getItem('spm_vitality_review_v1');assert.ok(seed);
  w=await boot('review','',seed);await today(w,28);assert.equal(w.document.querySelector('dialog.spm-vitality-welcome[open]'),null);
  const restored=await w.SPM_DAILY_RECORDS.readCheckpoints(w.SPM_RESOURCE_CONTEXT().userId+':'+w.SPM_RESOURCE_CONTEXT().planId);assert.deepEqual(Array.from(restored,x=>x.day_number),[14,28]);
  assert.equal(w.SPM_VITALITY_REVIEW.snapshot().state.daily[1].main.ehs,0,'primary baseline restored');
  for(let d=1;d<=28;d++){
   await w.SPM_VITALITY_REVIEW.setDay(d);await today(w,d);const c=w.SPM_RESOURCE_CONTEXT(),p=w.SPM_AGENDA.resolve(c);assert.equal(p.ok,true);assert.ok(p.assignments.every(a=>!['ejaculation','ep-checkpoint'].includes(a.kind)));assert.ok(p.assignments.some(a=>a.kind==='desire'&&a.sourceDay===d));
   assert.equal(p.assignments.some(a=>/^de-confidence-(7|14|21|28)$/.test(a.id)),false);
   if(p.assignments.some(a=>a.kind==='erection')&&d!==1)await wait(()=>w.document.querySelector('[data-daily-open="main"]')?.textContent==='Iniciar mi práctica','simple erection CTA day '+d,w);
   if([18,26].includes(d)){
    const movement=p.assignments.find(a=>a.tip?.category==='movement');assert.ok(movement?.tip?.image,'movement image day '+d);
    assert.ok(w.document.querySelector('[data-activity="wellness-movement"] img'),'movement card image day '+d);
   }
  }
  const direct=await boot('review','?dia=14');await today(direct,14);assert.equal(direct.SPM_RESOURCE_CONTEXT().day,14);
  const live=await boot('live','?dia=28',seed);assert.equal(live.document.body.dataset.vitalityPhase,'login');assert.equal(live.SPM_VITALITY_REVIEW,undefined);assert.equal(live.SPM_RESOURCE_CONTEXT?.()??null,null);
  assert.deepEqual(logs,[],'DOM script errors');
  console.log('PASS (DOM only): real source boot, approved welcome, 28-day selector, original firmness baseline, consolidated14/28 reviews, descriptive firmness2/3 reports and reflection persistence, single erection CTA, movement images18/26, all28 route days, snapshot restore and patient entry isolation.');
 }catch(error){console.error('DOM QA diagnostics',JSON.stringify({logs,windows:doms.map(d=>({phase:d.window.document.body?.dataset.vitalityPhase,status:d.window.document.getElementById('vitality-status')?.textContent,context:d.window.SPM_RESOURCE_CONTEXT?.(),catalogs:Object.fromEntries(['SPM_DAILY_SUPPORT','SPM_DAILY_RESOURCES','SPM_WELLNESS_DAILY_TIP_V1','SPM_PROGRAM_CHECKPOINT','SPM_CONFIDENCE_TOUCH','SPM_CONNECTION','SPM_ERECTION_DAILY','SPM_ERECTION_10_SCHEDULE','SPM_PROGRAM_RECOVERY','SPM_ASSESSMENT_POLICY','ENGINE','SPM_VIDEO_LIBRARY'].map(k=>[k,d.window[k]?Object.keys(d.window[k]):null])),today:d.window.document.getElementById('spmDailySession')?.outerHTML.slice(0,3000),agenda:d.window.SPM_AGENDA?.resolve(d.window.SPM_RESOURCE_CONTEXT?.()),text:d.window.document.body?.textContent.slice(0,3500)}))},null,2));throw error;}
 finally{for(const dom of doms)dom.window.close();}
 function read(file){return fs.readFileSync(path.join(ROOT,file),'utf8');}
}

(process.argv.includes('--dom')?runDomQa():runBrowserQa()).catch(error=>{console.error(error);process.exitCode=1;});
