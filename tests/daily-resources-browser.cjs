const {chromium}=require('playwright'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {openRestoredToday}=require('./helpers/open-restored-today.cjs');
const fixture=fs.readFileSync(path.join(__dirname,'support/daily-fixture.js'),'utf8');
const base=process.env.SPM_TEST_BASE||'http://127.0.0.1:4173/premium-v2/';
(async()=>{
 const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_BIN,proxy:process.env.SPM_TEST_BASE&&process.env.HTTPS_PROXY?{server:process.env.HTTPS_PROXY}:undefined,args:['--no-sandbox']});let checks=0;
 async function pageFor(primary,day,width=390){
  const p=await browser.newPage({viewport:{width,height:844},ignoreHTTPSErrors:true});p.setDefaultTimeout(20000);p.errors=[];p.on('pageerror',e=>p.errors.push(e.message));
  await p.addInitScript(c=>window.SPM_QA_CONFIG=c,{primary,day});await p.route('**/npm/@supabase/supabase-js@2',r=>r.fulfill({body:fixture,contentType:'text/javascript'}));
  await p.goto(base+'live.html'+(process.env.SPM_TEST_QUERY||''));await openRestoredToday(p);return p;
 }
 async function finish(p){assert.deepEqual(p.errors,[]);assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth+2),false);checks+=2;await p.close();}
 try{
  const baseline=process.env.SPM_ROUTES_BASELINE?JSON.parse(fs.readFileSync(process.env.SPM_ROUTES_BASELINE,'utf8')):null;
  for(const [i,primary] of ['erection','ejaculation','desire','confidence','wellbeing','lifestyle'].entries()){
   const p=await pageFor(primary,1,[390,768,1440][i%3]);
   const matrix=await p.evaluate(()=>{const c=SPM_RESOURCE_CONTEXT();if(c.scheduleVersion!=='legacy')throw Error('This regression covers the retained legacy calendar');return Array.from({length:28},(_,i)=>{const day=i+1,items=SPM_DAILY_PRACTICE.assignments({...c,day});return {items,agenda:SPM_DAILY_AGENDA_ITEMS(day)};});});
   for(const [index,{items,agenda}] of matrix.entries()){
    assert.ok(items.length>=2&&items.length<=9);assert.equal(items[0].id,primary==='wellbeing'&&[1,4,7,10,13,16,19,21,24,28].includes(index+1)?'conexion-satisfaccion':'main');assert.ok([1,2].includes(items.filter(a=>a.kind==='wellness').length));assert.equal(new Set(items.map(a=>a.id)).size,items.length);
    assert.equal(items.find(a=>a.kind==='wellness').tip.category,['nutrition','movement','sleep'][index%3]);assert.ok(items.every(a=>agenda.some(text=>text.startsWith(a.title))));checks+=6;
    if(baseline){assert.deepEqual(items.filter(a=>!a.id.startsWith('route-')),baseline[primary][index]);checks++;}
   }
   assert.deepEqual(matrix.flatMap(({items},i)=>items.some(a=>a.kind==='video')?[i+1]:[]),['erection','desire','wellbeing','lifestyle'].includes(primary)?[1,2,3,7,9,10,14,16,18,21,23,28]:[1,3,7,10,14,16,18,21,23,28]);checks++;
   assert.ok(matrix[10].items.some(a=>a.kind==='recovery'));assert.ok(matrix[24].items.some(a=>a.kind==='recovery'));checks+=2;
   const current=await p.evaluate(()=>({day:SPM_RESOURCE_CONTEXT().day,completed:SPM_RESOURCE_CONTEXT().completed,writes:SPM_QA.writes.length}));
   await p.locator('[data-daily-view="library"]').click();await p.locator('#spmVideoLibrary').waitFor();assert.equal(await p.locator('#spmVideoLibrary [data-key]').count(),12);checks++;
   for(const id of ['spmDesireLabEntry','spmBreathingLabEntry','spmSensateLabEntry','spmPelvicLibraryChoices','srHub']){assert.equal(await p.locator('#'+id).isVisible(),true);checks++;}
   assert.equal(await p.locator('#spmPelvicLibraryChoices button').count(),2);assert.equal(await p.locator('#spmPelvicLabEntry').count(),0);checks+=2;
   if(primary==='desire'){
    // All twelve Library buttons must open the real matching asset. CI Chrome
    // also decodes and plays every video; opening one never completes a day.
    const catalog=await p.evaluate(()=>SPM_VIDEO_LIBRARY);
    for(const v of catalog){
     await p.locator(`#spmVideoLibrary [data-key="${v.key}"]`).click();await p.locator('#spmVideoModal.on').waitFor();
     assert.equal(await p.locator('#spmVpTitle').textContent(),v.title);assert.equal(await p.locator('#spmVpVideo').getAttribute('src'),v.url);checks+=2;
     const h264=await p.locator('#spmVpVideo').evaluate(v=>!!v.canPlayType('video/mp4; codecs="avc1.42E01E, mp4a.40.2"'));assert.ok(h264||!process.env.CI,'Chrome CI must verify all twelve videos');
     if(h264){await p.locator('#spmVpVideo').evaluate(v=>v.play());await p.waitForFunction(()=>document.querySelector('#spmVpVideo').currentTime>0);checks++;}
     await p.locator('.spmVpClose').click();
    }
   }
   assert.deepEqual(await p.evaluate(()=>({day:SPM_RESOURCE_CONTEXT().day,completed:SPM_RESOURCE_CONTEXT().completed,writes:SPM_QA.writes.length})),current);checks++;
   await p.locator('[data-daily-view="today"]').click();assert.equal(await p.locator('#spmDailySession').isVisible(),true);checks++;
   if(primary==='desire')await p.screenshot({path:'/tmp/spm-desire-resources-day1.png'});
   await finish(p);
  }
  // Desire's daily video is saved independently, survives a reload and handles
  // failure without losing the confirmation or marking the main session complete.
  const desire=await pageFor('desire',23);
  await desire.locator('[data-daily-open="route-video-dr-low-desire"]').click();assert.equal(await desire.locator('[data-daily-video] textarea').count(),0);await desire.locator('[data-daily-video] [data-video-action="dr-low-desire"]').waitFor();await desire.locator('[name=confirmed]').check();
  await desire.evaluate(()=>SPM_QA.failNext=true);await desire.locator('#spmDailyWorkspace button[type=submit]').click();await desire.getByText('No se pudo guardar. Tu confirmación se conserva; reintenta.',{exact:true}).waitFor();assert.equal(await desire.locator('[name=confirmed]').isChecked(),true);checks++;
  await desire.locator('#spmDailyWorkspace button[type=submit]').click();await desire.locator('[data-activity="route-video-dr-low-desire"] .spm-daily-saved').waitFor();assert.equal(await desire.locator('#spmDailyComplete').isDisabled(),true);assert.equal(await desire.evaluate(()=>SPM_QA.writes.filter(x=>x.rpc==='spm_save_activity').length),1);assert.equal(await desire.evaluate(()=>SPM_RESOURCE_CONTEXT().day),23);checks+=3;
  await desire.reload();await openRestoredToday(desire);await desire.locator('[data-activity="route-video-dr-low-desire"] .spm-daily-saved').waitFor();assert.equal(await desire.evaluate(()=>SPM_RESOURCE_CONTEXT().day),23);checks++;
  await finish(desire);
  // Mixed EP + Desire keeps EP's scheduled session and opens just the Desire
  // assignment for the same central day, never the full course or another route.
  const mixed=await pageFor('ejaculation',5);
  assert.equal(await mixed.evaluate(()=>SPM_DAILY_PRACTICE.assignments()[0].kind),'ejaculation');checks++;
  await mixed.evaluate(()=>SPM_QA.rows.activity_completions.push({user_id:'qa-user',plan_id:'qa-plan',day_number:1,module_key:'resource:desire_lab_state',metadata:{state:{'spm-desire-state':JSON.stringify({health:['none'],stimuli:['touch']})}}}));
  await mixed.locator('[data-daily-open="route-desire-5"]').click();
  const practice=mixed.locator('.spm-ds-week1-root iframe');
  await practice.waitFor();
  const url=new URL(await practice.getAttribute('src'),mixed.url());
  assert.equal(url.pathname,'/premium-v2/desire-week1-v1/index.html');
  assert.equal(url.searchParams.get('day'),'5');
  assert.equal(await mixed.locator('.spm-desire-modal[open]').count(),0);
  const screen=practice.contentFrame();
  await screen.locator('.sitebar .pill').filter({hasText:'Día 5 · Deseo'}).waitFor();
  await screen.locator('.sitebar [data-action="home"]').click();
  await practice.waitFor({state:'detached'});
  assert.deepEqual(await mixed.evaluate(()=>({primary:SPM_RESOURCE_CONTEXT().primary,day:SPM_RESOURCE_CONTEXT().day})),{primary:'ejaculation',day:5});
  checks+=5;await finish(mixed);
  const recovery=await pageFor('ejaculation',25);await recovery.locator('[data-daily-open="recovery-next"]').click();await recovery.locator('#srScenario .sr-scene').waitFor();assert.equal(await recovery.locator('[data-scenario="next"]').isVisible(),false);assert.equal(await recovery.evaluate(()=>SPM_RESOURCE_CONTEXT().day),25);checks+=2;await finish(recovery);
  console.log(`${checks} resource checks passed across all 168 route-days, mixed priorities, Library and persistence.`);
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exit(1)});
