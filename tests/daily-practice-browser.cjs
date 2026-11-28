const {chromium}=require('playwright'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {openRestoredToday}=require('./helpers/open-restored-today.cjs');
const base=process.env.SPM_TEST_BASE||'http://127.0.0.1:4173/premium-v2/';
const fixture=fs.readFileSync(path.join(__dirname,'support/daily-fixture.js'),'utf8');
(async()=>{
 const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_BIN,proxy:process.env.SPM_TEST_BASE&&process.env.HTTPS_PROXY?{server:process.env.HTTPS_PROXY}:undefined,args:['--no-sandbox']});let checks=0;
 async function pageFor(primary,day,width=390){
  const page=await browser.newPage({viewport:{width,height:844},ignoreHTTPSErrors:true});page.setDefaultTimeout(12000);
  page.errors=[];page.on('pageerror',e=>page.errors.push(e.message));
  await page.addInitScript(c=>window.SPM_QA_CONFIG=c,{primary,day});
  await page.route('**/npm/@supabase/supabase-js@2',r=>r.fulfill({body:fixture,contentType:'text/javascript'}));
  await page.goto(base+'live.html');await openRestoredToday(page);return page;
 }
 async function confirm(page,id){await page.locator(`[data-daily-confirm="${id}"]`).click();await page.locator('#spmDailyWorkspace input[type=checkbox]').check();await page.locator('#spmDailyWorkspace button[type=submit]').click();await page.locator(`[data-activity="${id}"] .spm-daily-saved`).waitFor();}
 async function saved(page,id){await page.locator(`[data-activity="${id}"] .spm-daily-saved`).waitFor();}
 try{
  // Actual live page and enhancement layers. The fixture models a legacy plan
  // with explicit synthetic closure history; no real account or patient data.
  for(const [primary,width] of [['erection',390],['ejaculation',768],['desire',1440],['confidence',390],['lifestyle',768]]){
   const p=await pageFor(primary,12,width);assert.equal(await p.locator('#dayGrid').isVisible(),false);assert.equal(await p.locator('#spmDesireLabEntry').isVisible(),false);checks+=2;
   assert.equal(await p.locator('#spmDailyComplete').isDisabled(),true);assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth+2),false);checks+=2;
   await p.locator('[data-daily-open="main"]').click();
   if(primary==='erection'){
    await p.locator('[data-ed5-session][data-screen="1"]').waitFor();assert.equal(await p.locator('#spmDeModal.on').count(),0);assert.ok((await p.locator('.spm-ed5-toolbar').textContent()).includes('Día 12'));checks+=2;
    for(const value of ['contact','privacy'])await p.locator(`[data-ed5-action="fac"][data-value="${value}"]`).click();
    await p.locator('[data-ed5-action="next"]').click();await p.locator('[data-ed5-session][data-screen="2"]').waitFor();
    for(const value of ['pressure','rush'])await p.locator(`[data-ed5-action="inhib"][data-value="${value}"]`).click();
    await p.locator('[data-ed5-action="next"]').click();await p.locator('[data-ed5-action="adjust"][data-value="time"]').click();
    await p.evaluate(()=>SPM_QA.failNext=true);await p.locator('[data-ed5-action="save"]').click();await p.waitForFunction(()=>document.querySelector('[data-ed5-status]')?.textContent.includes('No fue posible guardar'));
    assert.equal(await p.evaluate(()=>SPM_RESOURCE_CONTEXT().day),12);assert.equal(await p.locator('[data-ed5-action="adjust"][data-value="time"]').getAttribute('aria-pressed'),'true');checks+=2;
    // A retry must reach the same RPC operation without an intervening record
    // read (a read would clear the pending request and conceal the date bug).
    await p.waitForFunction(()=>Date.now()>Date.parse(SPM_QA.rpcCalls.filter(x=>x.name==='spm_save_activity').at(-1).args.p_metadata.date));
    await p.locator('[data-ed5-action="save"]').click();await saved(p,'main');
    const retry=await p.evaluate(()=>SPM_QA.rpcCalls.filter(x=>x.name==='spm_save_activity'&&x.args.p_activity_id==='main').map(x=>x.args));assert.equal(retry.length,2);assert.deepEqual(retry[1],retry[0]);checks+=2;
    assert.equal(await p.evaluate(()=>SPM_RESOURCE_CONTEXT().day),12);assert.deepEqual(await p.evaluate(()=>SPM_RESOURCE_CONTEXT().completed),Array.from({length:11},(_,i)=>i+1),'Saving an activity must not close day 12');assert.equal(await p.locator('#dayGrid').isVisible(),false);checks+=3;
    // Focus I session 3 has four learning screens. Saving the lesson does not
    // assert that a future intimate practice has already happened.
    await p.locator('[data-daily-open="sensate-presence"]').click();const sf=p.frameLocator('.spm-sensate-modal iframe');
    for(let page=1;page<=3;page++){await sf.getByRole('group',{name:`SPM Focalización I, sesión 3, pantalla ${page} de 4`,exact:true}).waitFor();await sf.locator('[data-act="next"]').click();}
    await sf.getByRole('group',{name:'SPM Focalización I, sesión 3, pantalla 4 de 4',exact:true}).waitFor();await sf.locator('[data-act="save"]').click();await p.locator('.spm-sensate-modal').waitFor({state:'detached'});await saved(p,'sensate-presence');
    const learning=await p.evaluate(()=>JSON.parse(SPM_QA.rows.activity_completions.find(r=>r.module_key==='resource:sensate_lab_state'&&r.day_number===12).metadata.state['spm-sensate-records']).find(r=>r.day===12&&r.practiceId==='sf-i-3'));assert.equal(learning.lessonCompleted,true);assert.equal(learning.intimatePracticeCompleted,null);checks+=2;
    assert.equal(await p.locator('#spmDailyComplete').isDisabled(),true);checks++;
    // Secondary Desire on this legacy erection plan retains the React Lab;
    // primary Desire below uses the newer week-2 tactile bridge.
    await p.locator('[data-daily-open="de-desire-12"]').click();const ds=p.frameLocator('.spm-desire-modal iframe');
    await ds.getByRole('button',{name:'Ir a mi práctica',exact:true}).waitFor();assert.equal(await ds.locator('.dz-tabs button').count(),1);assert.equal(await ds.getByRole('button',{name:'Recorrido 20 pantallas',exact:true}).count(),0);checks+=2;
    await ds.getByRole('button',{name:'Ninguno',exact:true}).click();await ds.getByRole('button',{name:'Táctiles',exact:true}).click();await ds.getByRole('button',{name:'Ir a mi práctica',exact:true}).click();
    await ds.getByRole('button',{name:'Iniciar mi práctica',exact:true}).click();await ds.getByRole('button',{name:'Ya terminé · Registrar experiencia',exact:true}).click();await ds.getByLabel('Realicé la actividad',{exact:true}).check();await ds.getByRole('button',{name:'Guardar y continuar',exact:true}).click();await p.locator('.spm-desire-modal').waitFor({state:'detached'});await saved(p,'de-desire-12');
    await p.locator('#spmDailyComplete').click();await p.waitForFunction(()=>SPM_RESOURCE_CONTEXT().day===13);assert.deepEqual(await p.evaluate(()=>SPM_RESOURCE_CONTEXT().completed),Array.from({length:12},(_,i)=>i+1),'Explicit closure adds day 12 exactly once');checks++;
    const rows=await p.evaluate(()=>SPM_QA.rows.activity_completions);assert.equal(rows.filter(r=>r.module_key==='daily_practice'&&r.day_number===12).length,1);assert.equal(rows.filter(r=>r.module_key.startsWith('resource:daily_activity:')&&r.day_number===12).length,3);checks+=2;
    await p.reload();await openRestoredToday(p);assert.equal(await p.evaluate(()=>SPM_RESOURCE_CONTEXT().day),13);assert.equal(await p.locator('[data-daily-open="breath-rescue"]').count(),1);checks+=2;
   }else if(primary==='ejaculation'){
    const ep=p.locator('#spmStartStopV2');await ep.waitFor({state:'visible'});assert.equal(await p.locator('#spmEcModal.on').count(),0);assert.ok((await ep.locator('#stepText').textContent()).includes('Paso 1 de 5'));checks+=2;
    for(let n=0;n<3;n++)await ep.locator('#next').click();await ep.locator('#timerBtn').click();await ep.locator('#registerBtn').click();assert.equal(await ep.locator('#count').textContent(),'1');checks++;
    await ep.locator('#next').click();await ep.locator('#feeling').selectOption('similar');await ep.locator('#saveBtn').click();await p.waitForFunction(()=>document.querySelector('#spmStartStopV2').shadowRoot.querySelector('#saveBtn')?.textContent==='✓ Sesión guardada');assert.equal(await p.evaluate(()=>SPM_RESOURCE_CONTEXT().day),12);checks++;
    await ep.locator('#next').click();await ep.waitFor({state:'hidden'});await saved(p,'main');
    const record=await p.evaluate(()=>SPM_QA.rows.activity_completions.find(r=>r.module_key==='resource:daily_activity:main'&&r.day_number===12).metadata);assert.equal(record.tech,'startstop');assert.equal(record.stops,1);checks+=2;
   }else if(primary==='desire'){
    const frame=p.frameLocator('.spm-ds-week2-root iframe');await frame.locator('.nav .count').waitFor();assert.equal(await p.locator('.spm-desire-modal').count(),0);assert.equal(await frame.locator('.nav .count').textContent(),'1 / 3');checks+=2;
    await frame.locator('.nav [data-act="next"]').click();await frame.locator('[data-field="moment"]').fill('Una tarde tranquila');await frame.locator('.nav [data-act="next"]').click();assert.equal(await frame.locator('.nav .count').textContent(),'3 / 3');checks++;
    await frame.locator('[data-act="home"]').click();await p.locator('.spm-ds-week2-root').waitFor({state:'detached'});assert.equal(await p.evaluate(()=>SPM_RESOURCE_CONTEXT().day),12);checks++;
   }else{
    const dialog=p.locator('.ep-block');await dialog.waitFor();await dialog.getByRole('button',{name:'Reducir la ansiedad durante la relación',exact:true}).click();await dialog.getByRole('button',{name:'Continuar',exact:true}).click();await dialog.waitFor({state:'detached'});await saved(p,'main');
    const record=await p.evaluate(()=>SPM_QA.rows.activity_completions.find(r=>r.module_key==='resource:daily_activity:main'&&r.day_number===12).metadata);assert.equal(record.answers.choice,'Reducir la ansiedad durante la relación');assert.equal(await p.evaluate(()=>SPM_RESOURCE_CONTEXT().day),12);checks+=2;
   }
   await p.screenshot({path:`/tmp/spm-today-${primary}-${width}.png`});
   await p.locator('[data-daily-view="library"]').click();assert.equal(await p.locator('#spmDesireLabEntry').isVisible(),true);await p.locator('[data-daily-view="today"]').click();checks++;
   assert.deepEqual(p.errors,[]);checks++;await p.close();
  }
  // The weekly assignment selects pelvic-weekly-flow-v1.js in the Lab entry
  // point. It does not mount the separate React library's .pf-count surface.
  const pelvic=await pageFor('erection',3);
  const pelvicBefore=await pelvic.evaluate(()=>({activities:SPM_QA.rows.activity_completions,closures:SPM_QA.rows.spm_day_closures}));
  assert.equal(await pelvic.evaluate(()=>SPM_DAILY_PRACTICE.assignments().filter(a=>a.pelvicIntent==='scheduled').length),0,'Unsure awareness must not assign strength');checks++;
  await pelvic.locator('[data-daily-open="pelvic-daily-lab"]').click();const pf=pelvic.frameLocator('.spm-pf-modal iframe');await pf.locator('#spmWeeklyFlow').waitFor();
  assert.equal(await pf.locator('.pf-weekly-week').textContent(),'SEMANA 1 / 4');
  assert.deepEqual(await pelvic.evaluate(()=>{const {day,origin,intent,activityId,restriction}=SPM_PELVIC_LAB_HOST.getContext();return{day,origin,intent,activityId,restriction};}),{day:3,origin:'dailyPlan',intent:'daily-relax',activityId:'pelvic-daily-lab',restriction:'relax'});
  assert.equal(await pf.getByRole('heading',{name:'Tu objetivo de esta sesión',exact:true}).isVisible(),true);checks+=3;
  await pf.locator('[data-action="continue-recognition"]').click();assert.equal(await pf.locator('[data-action="to-position"]').isDisabled(),true);checks++;
  await pf.locator('[data-choice="awareness"][data-value="unsure"]').click();assert.equal(await pf.locator('[data-choice="awareness"][data-value="unsure"]').getAttribute('aria-pressed'),'true');checks++;
  await pf.locator('[data-action="to-position"]').click();await pf.getByRole('heading',{name:'Acomódate y empieza',exact:true}).waitFor();
  assert.equal(await pf.locator('[data-posture]').count(),2);assert.equal(await pf.locator('[data-action="start"]').isEnabled(),true);assert.equal(await pelvic.locator('#spmPelvicV2:not([hidden])').count(),0);checks+=3;
  await pelvic.locator('[data-pf-close]').click();await pelvic.locator('.spm-pf-modal').waitFor({state:'detached'});
  assert.equal(await pelvic.evaluate(()=>SPM_RESOURCE_CONTEXT().day),3);assert.deepEqual(await pelvic.evaluate(()=>({activities:SPM_QA.rows.activity_completions,closures:SPM_QA.rows.spm_day_closures})),pelvicBefore,'Opening and preparing the awareness Lab must not save an activity or close any day');checks+=2;
  assert.deepEqual(pelvic.errors,[]);checks++;await pelvic.close();
  // The real checkpoints are the shared two-screen tactile evaluation, with
  // explicit unanswered/N/A handling rather than the retired EP modal.
  for(const day of [14,28]){const ep=await pageFor('ejaculation',day);await ep.locator('[data-daily-open="program-checkpoint"]').click();await ep.waitForFunction(()=>document.querySelector('[data-spm-checkpoint-touch],[data-checkpoint-edit]'));if(await ep.locator('[data-checkpoint-edit]').count())await ep.locator('[data-checkpoint-edit]').click();await ep.locator(`[data-spm-checkpoint-touch][data-checkpoint-day="${day}"]`).waitFor();assert.equal(await ep.locator('[data-ck-action="score"][aria-pressed="true"]').count(),0);assert.equal(await ep.evaluate(()=>SPM_RESOURCE_CONTEXT().day),day);checks+=2;assert.deepEqual(ep.errors,[]);checks++;await ep.close();}
  // The pattern screen persists two favorable and two unfavorable contexts.
  const p=await pageFor('confidence',2);await p.locator('[data-daily-open="main"]').click();await p.locator('.ep-pattern').getByRole('button',{name:'Abrir actividad',exact:true}).click();
  const better=['Con descanso adecuado','Con baja presión o estrés'],worse=['Con estrés o ansiedad','Con cansancio o falta de sueño'];
  for(const label of [...better,...worse])await p.locator('.ep-pattern').getByRole('button',{name:label,exact:true}).click();await p.locator('.ep-pattern').getByRole('button',{name:'Continuar',exact:true}).click();await p.locator('.ep-pattern').waitFor({state:'detached'});await saved(p,'main');assert.equal(await p.evaluate(()=>SPM_RESOURCE_CONTEXT().day),2);checks++;
  await p.reload();await openRestoredToday(p);await p.locator('[data-daily-open="main"]').click();await p.locator('.ep-pattern').getByRole('button',{name:'Abrir actividad',exact:true}).click();for(const label of [...better,...worse]){assert.equal(await p.locator('.ep-pattern').getByRole('button',{name:label,exact:true}).getAttribute('aria-pressed'),'true');checks++;}
  await p.locator('.ep-pattern').getByRole('button',{name:'Volver a Hoy',exact:true}).click();await p.evaluate(()=>{SPM_RESTORED_CONTEXT.map.safety_level='urgent';dispatchEvent(new Event('spm:resourcecontext'));});await p.locator('[data-activity="main"] .spm-daily-paused').waitFor();assert.equal(await p.locator('[data-activity="main"] .spm-daily-paused').count(),1);checks++;
  const before=await p.evaluate(()=>SPM_QA.writes.length);assert.equal(await p.evaluate(async()=>{try{await SPM_DAILY_PRACTICE.saveActivity('main');return false;}catch{return true;}}),true);assert.equal(await p.evaluate(()=>SPM_QA.writes.length),before);checks+=2;assert.deepEqual(p.errors,[]);checks++;await p.close();
  // In this legacy lifestyle fixture the route video is a required activity,
  // so closure is direct after requirements, not a zero-requirement dialog.
  const end=await pageFor('lifestyle',28);await confirm(end,'main');await end.locator('[data-daily-open="route-video-mental-preparation"]').click();await end.locator('[data-daily-video] [name="confirmed"]').check();await end.locator('[data-daily-video] button[type="submit"]').click();await saved(end,'route-video-mental-preparation');await checkpoint(end);
  assert.equal(await end.evaluate(()=>SPM_QA.rows.spm_day_closures.filter(r=>r.day_number===28).length),0);checks++;
  await end.locator('#spmDailyComplete').click();await end.waitForFunction(()=>SPM_RESOURCE_CONTEXT().completed.includes(28));assert.equal(await end.evaluate(()=>SPM_RESOURCE_CONTEXT().day),28);assert.equal(await end.evaluate(()=>SPM_QA.rows.spm_day_closures.filter(r=>r.day_number===28).length),1);assert.equal(await end.evaluate(()=>SPM_RESOURCE_CONTEXT().completed.includes(29)),false);checks+=3;
  assert.deepEqual(end.errors,[]);checks++;await end.close();console.log(`${checks} daily-practice browser checks passed.`);
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exit(1)});

async function checkpoint(page){
 await page.locator('[data-daily-open="program-checkpoint"]').click();await page.waitForFunction(()=>document.querySelector('[data-spm-checkpoint-touch],[data-checkpoint-edit]'));if(await page.locator('[data-checkpoint-edit]').count())await page.locator('[data-checkpoint-edit]').click();
 for(const key of ['firmness','control','desire','confidence'])await page.locator(`[data-ck-action="score"][data-metric="${key}"][data-value="5"]`).click();await page.locator('[data-ck-action="next"]').click();
 for(const key of ['comfort','sleep','skill'])await page.locator(`[data-ck-action="score"][data-metric="${key}"][data-value="5"]`).click();await page.locator('[data-ck-action="save"]').click();await page.locator('[data-program-report]').waitFor();await page.locator('[data-checkpoint-back]').click();
}
