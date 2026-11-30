const {chromium}=require('playwright'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {openRestoredToday}=require('./helpers/open-restored-today.cjs');
const fixture=fs.readFileSync(path.join(__dirname,'support/daily-fixture.js'),'utf8');
const base=process.env.SPM_TEST_BASE||'http://127.0.0.1:4173/premium-v2/';
(async()=>{
 const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_BIN,proxy:process.env.SPM_TEST_BASE&&process.env.HTTPS_PROXY?{server:process.env.HTTPS_PROXY}:undefined,args:['--no-sandbox']});let checks=0;
 async function pageFor(day,width=390,safety='none'){
  const page=await browser.newPage({viewport:{width,height:844},ignoreHTTPSErrors:true});page.setDefaultTimeout(15000);
  page.errors=[];page.on('pageerror',e=>page.errors.push(e.message));
  await page.addInitScript(c=>window.SPM_QA_CONFIG=c,{primary:'erection',day,safety,flags:safety==='review'?['h_cv_event']:safety==='urgent'?['s_cardiac']:[]});
  await page.route('**/npm/@supabase/supabase-js@2',r=>r.fulfill({body:fixture,contentType:'text/javascript'}));
  await page.goto(base+'live.html'+(process.env.SPM_TEST_QUERY||''));await openRestoredToday(page);return page;
 }
 async function clean(page){assert.deepEqual(page.errors,[]);assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+2),false);checks+=2;await page.close();}
 try{
  const p=await pageFor(1);
  const matrix=await p.evaluate(()=>{const c=SPM_RESOURCE_CONTEXT();if(c.scheduleVersion!=='legacy')throw Error('This regression covers the retained legacy calendar');return Array.from({length:28},(_,i)=>{const day=i+1,items=SPM_DAILY_PRACTICE.assignments({...c,day});return {day,items,agenda:SPM_DAILY_AGENDA_ITEMS(day),definition:SPM_ERECTION_PRACTICE.definition(day)};});});
  for(const row of matrix){
   assert.ok(row.items.length>=3&&row.items.length<=9);const lesson=[1,3,6,9,12,15,18,21,24,27].indexOf(row.day)+1;if(lesson){assert.equal(row.items[0].kind,'erection');assert.equal(row.items[0].erectionLesson,lesson);assert.equal(row.items[0].title,row.definition.title);}else{assert.equal(row.items[0].kind,'erection-support-day');assert.equal(row.items[0].optional,true);}
   assert.ok(row.items.filter(a=>a.kind!=='wellness').length>=2);assert.ok([1,2].includes(row.items.filter(a=>a.kind==='wellness').length));
   assert.equal(new Set(row.items.map(a=>a.id)).size,row.items.length);assert.ok(row.items.every(a=>row.agenda.some(text=>text.startsWith(a.title))));checks+=6;
  }
  const days=kind=>matrix.filter(row=>row.items.some(a=>a.kind===kind)).map(row=>row.day);
  assert.deepEqual(days('desire'),Array.from({length:28},(_,i)=>i+1));assert.deepEqual(days('breathing'),[1,3,6,10,13,17,20,24,27]);assert.deepEqual(days('sensate'),[4,8,12,19,23,26]);assert.deepEqual(days('pelvic'),[3,10,17,24]);assert.deepEqual(days('recovery'),[4,8,11,15,18,22,25]);assert.deepEqual(days('video'),[1,2,3,7,9,10,14,16,18,21,23,28]);checks+=6;
  const habits=matrix.map(r=>r.items.find(a=>a.kind==='wellness').tip.category);assert.deepEqual(habits,Array.from({length:28},(_,i)=>['nutrition','movement','sleep'][i%3]));checks++;
  // Exact pre-change EP comparison is enabled for the implementation audit.
  if(process.env.SPM_EP_BASELINE){const before=JSON.parse(fs.readFileSync(process.env.SPM_EP_BASELINE,'utf8')).ep;const ep=await p.evaluate(()=>{const c=SPM_RESOURCE_CONTEXT();return Array.from({length:28},(_,i)=>SPM_DAILY_PRACTICE.assignments({...c,primary:'ejaculation',day:i+1}));});assert.deepEqual(ep,before);checks++;}
  await p.locator('[data-daily-open="de-video-dr-performance-anxiety"]').click();const video=p.locator('[data-daily-video] video');
  const h264=await video.evaluate(v=>!!v.canPlayType('video/mp4; codecs="avc1.42E01E, mp4a.40.2"'));
  assert.ok(h264||!process.env.CI,'Chrome CI must verify actual H.264 playback');
  if(h264)await p.waitForFunction(()=>document.querySelector('[data-daily-video] video').readyState>=1);
  else{const media=await p.request.get(new URL(await video.getAttribute('src'),base).href,{headers:{Range:'bytes=0-4095'}});assert.equal(media.status(),206);assert.equal((await media.body()).length,4096);console.log('Local Chromium lacks H.264: verified the actual MP4 range response; Chrome CI verifies playback.');}
  assert.equal(await video.getAttribute('controls'),'');assert.match(await video.getAttribute('src'),/dr-spm-performance-anxiety-content\.mp4$/);assert.equal(await p.evaluate(()=>SPM_RESOURCE_CONTEXT().day),1);checks+=3;
  if(h264)await video.evaluate(v=>v.play());await p.locator('[data-daily-view="library"]').click();assert.equal(await video.evaluate(v=>v.paused),true);checks++;
  await p.locator('[data-daily-view="today"]').click();await p.locator('[data-daily-open="de-video-dr-performance-anxiety"]').click();
  // The video supplies an action; registering the review requires no written answer.
  assert.equal(await p.locator('[data-daily-video] textarea').count(),0);await p.locator('[data-daily-video] [data-video-action="dr-performance-anxiety"]').waitFor();await p.locator('[name=confirmed]').check();await p.locator('#spmDailyWorkspace button[type=submit]').click();await p.locator('[data-activity="de-video-dr-performance-anxiety"] .spm-daily-saved').waitFor();
  assert.equal(await p.evaluate(()=>SPM_RESOURCE_CONTEXT().day),1);assert.equal(await p.locator('#spmDailyComplete').isDisabled(),true);checks+=2;
  await p.reload();await openRestoredToday(p);await p.locator('[data-activity="de-video-dr-performance-anxiety"] .spm-daily-saved').waitFor();checks++;
  await p.screenshot({path:'/tmp/spm-erection-day1.png',fullPage:true});await clean(p);
  for(const [index,day] of [2,5,7,10,11,12,15,17,21,22,25,26].entries()){
   const page=await pageFor(day,[390,768,1440][index%3]);
   await page.evaluate(()=>SPM_QA.rows.activity_completions.push({user_id:'qa-user',plan_id:'qa-plan',day_number:1,module_key:'resource:desire_lab_state',metadata:{state:{'spm-desire-state':JSON.stringify({health:['none'],stimuli:['touch']})}}}));
   await page.locator(`[data-daily-open="de-desire-${day}"]`).click();
   if(day===2){
    const surface=page.locator('.spm-ds2-session[data-ds2-page="1"]');
    await surface.waitFor();
    await surface.locator('[data-ds2-action="exit"]').click();
    await surface.waitFor({state:'detached'});
   }else{
    const week=Math.ceil(day/7),root=page.locator(`.spm-ds-week${week}-root iframe`);
    await root.waitFor();
    const url=new URL(await root.getAttribute('src'),page.url());
    assert.equal(url.pathname,`/premium-v2/desire-week${week}-v1/index.html`);
    assert.equal(url.searchParams.get('day'),String(day));
    const exit=week===2?'[data-act="home"]':'[data-action="home"]';
    await root.contentFrame().locator(exit).click();
    await root.waitFor({state:'detached'});
   }
   assert.equal(await page.locator('.spm-desire-modal[open]').count(),0);
   assert.equal(await page.evaluate(()=>SPM_RESOURCE_CONTEXT().day),day);checks+=3;
   await clean(page);
  }
  const breath=await pageFor(3);await breath.locator('[data-daily-open="breath-learn"]').click();await breath.frameLocator('.spm-breathing-modal iframe').locator('body').waitFor();assert.equal(await breath.evaluate(()=>SPM_BREATHING_LAB_HOST.getContext().activity.id),'breath-learn');checks++;await breath.evaluate(()=>SPM_BREATHING_LAB.close());await clean(breath);
  const pelvic=await pageFor(3);await pelvic.locator('[data-daily-open="pelvic-daily-lab"]').click();const weekly=pelvic.frameLocator('.spm-pf-modal iframe');await weekly.locator('#spmWeeklyFlow').waitFor();assert.equal((await weekly.locator('.pf-weekly-week').textContent()).trim(),'SEMANA 1 / 4');checks++;assert.deepEqual(await pelvic.evaluate(()=>{const c=SPM_PELVIC_LAB_HOST.getContext();return {day:c.day,intent:c.intent,restriction:c.restriction};}),{day:3,intent:'daily-relax',restriction:'relax'});assert.equal(await pelvic.evaluate(()=>SPM_DAILY_PRACTICE.assignments().some(a=>a.pelvicIntent==='scheduled')),false);checks+=2;await pelvic.locator('[data-pf-close]').click();await clean(pelvic);
  const focus=await pageFor(19);await focus.locator('[data-daily-open="sensate-progress"]').click();await focus.frameLocator('.spm-sensate-modal iframe').locator('body').waitFor();assert.equal(await focus.evaluate(()=>SPM_SENSATE_LAB_HOST.getContext().activity.practiceId),'sf-focus-2');checks++;await focus.evaluate(()=>SPM_SENSATE_LAB.close());await clean(focus);
  const sensoryVideo=await pageFor(16);await sensoryVideo.locator('[data-daily-open="de-video-sensory-focus"]').click();assert.match(await sensoryVideo.locator('[data-daily-video] video').getAttribute('src'),/sensory-focus\.mp4$/);assert.equal(await sensoryVideo.evaluate(()=>SPM_DAILY_PRACTICE.assignments().some(a=>a.kind==='sensate')),false);assert.equal(await sensoryVideo.evaluate(()=>SPM_RESOURCE_CONTEXT().day),16);checks+=3;await clean(sensoryVideo);
  const recovery=await pageFor(11);assert.equal(await recovery.evaluate(()=>SPM_DAILY_PRACTICE.assignments()[0].kind),'erection-support-day');assert.equal(await recovery.locator('#spmDeModal.on').count(),0);checks+=2;
  await recovery.locator('[data-daily-open="recovery-before"]').click();await recovery.locator('#srScenario .sr-scene').waitFor();assert.equal(await recovery.locator('[data-scenario="before"]').isVisible(),false);checks++;await clean(recovery);
  const partner=await pageFor(18,768);await partner.locator('[data-daily-open="de-video-partner-communication"]').click();assert.match(await partner.locator('[data-daily-video] video').getAttribute('src'),/partner-communication\.mp4$/);assert.equal(await partner.locator('[data-daily-video] h3').textContent(),'Comunicación con la pareja sin presión');checks+=2;await clean(partner);
  const review=await pageFor(12,390,'review');await review.locator('[data-daily-open="main"]').click();await review.locator('[name=reflection]').fill('Reconozco mis facilitadores y dudas para el seguimiento.');await review.locator('[name=confirmed]').check();await review.locator('#spmDailyWorkspace button[type=submit]').click();await review.locator('[data-activity="main"] .spm-daily-saved').waitFor();assert.equal(await review.evaluate(()=>SPM_RESOURCE_CONTEXT().safety),'review');assert.equal(await review.locator('[data-activity="de-desire-12"] .spm-daily-paused').count(),1);checks+=2;await clean(review);
  const urgent=await pageFor(1,390,'urgent');await urgent.locator('[data-daily-open="de-video-dr-performance-anxiety"]').click();assert.equal(await urgent.locator('[data-daily-video]').count(),0);assert.equal(await urgent.locator('#spmDailyComplete').isDisabled(),true);checks+=2;await clean(urgent);
  console.log(`${checks} erection daily-route checks passed: 28 days, all program handoffs, video persistence and clinical gates.`);
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exit(1)});
