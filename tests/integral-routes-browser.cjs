// Real Central with synthetic transport; every navigation restores the same
// server/client day. This is fixture setup, never a product progress mutation.
const {chromium}=require('playwright'),fs=require('node:fs'),assert=require('node:assert/strict');
const {openRestoredToday}=require('./helpers/open-restored-today.cjs');
const fixture=fs.readFileSync(__dirname+'/support/daily-fixture.js','utf8');
const base=process.env.SPM_TEST_BASE||'http://127.0.0.1:4173/premium-v2/';
(async()=>{
 const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_BIN,args:['--no-sandbox']});
 const page=await browser.newPage({viewport:{width:390,height:844}}),errors=[];
 page.setDefaultTimeout(15000);page.on('pageerror',e=>errors.push(e.message));
 try{
  await page.addInitScript(()=>window.SPM_QA_CONFIG={primary:'erection',day:1});
  await page.route('**/npm/@supabase/supabase-js@2',r=>r.fulfill({body:fixture,contentType:'text/javascript'}));
  await page.goto(base+'live.html');await openRestoredToday(page);
  const seedDay=async(day,prepared=true)=>{
   await page.evaluate(({day,prepared})=>{
    const rows=SPM_QA.rows,plan=rows.plans[0],answers=rows.assessments[0].answers;
    Object.assign(plan,{current_day:day,status:'active',cycle_status:'open',revision:0});
    Object.assign(answers,{pf_awareness:prepared?'good_control':'unsure',pf_tension:1,e_maint:2,d_desire:2});
    // Explicit synthetic history makes this scenario internally coherent while
    // keeping the checkpoint records saved in earlier scenarios.
    rows.spm_day_closures=[];
    rows.activity_completions=rows.activity_completions.filter(row=>row.metadata?.source!=='synthetic-history');
    for(let prior=1;prior<day;prior++){
     const operation='00000000-0000-4000-8000-'+String(prior).padStart(12,'0');
     rows.spm_day_closures.push({plan_id:plan.id,user_id:plan.user_id,day_number:prior,schedule_version:'legacy',operation_id:operation,request:{},reason:'legacy',realized_count:0,revision_before:0,revision_after:0,next_day:prior+1,cycle_status:'open',closed_at:'2026-09-20T00:00:00Z'});
     rows.activity_completions.push({id:'qa-history-'+prior,plan_id:plan.id,user_id:plan.user_id,day_number:prior,module_key:'daily_practice',metadata:{source:'synthetic-history',dayStatus:'closed',scheduleVersion:'legacy'},completed_at:'2026-09-20T00:00:00Z'});
    }
    sessionStorage.setItem('spm-qa-rows',JSON.stringify(rows));
   },{day,prepared});
   await page.reload();await openRestoredToday(page);
   assert.equal(await page.evaluate(()=>SPM_RESOURCE_CONTEXT().day),day);
   assert.equal(await page.evaluate(()=>SPM_RESOURCE_CONTEXT().answers.pf_awareness),prepared?'good_control':'unsure');
  };
  await seedDay(1);
  const audit=await page.evaluate(()=>{const c=SPM_RESOURCE_CONTEXT();return Object.fromEntries(['erection','ejaculation','desire','confidence','wellbeing','lifestyle'].map(primary=>[primary,Array.from({length:28},(_,i)=>({day:i+1,items:SPM_DAILY_PRACTICE.assignments({...c,primary,day:i+1})}))]));});
  for(const days of Object.values(audit)){
   const items=days.flatMap(d=>d.items);
   assert.equal(items.filter(a=>a.kind==='wellness'&&a.tip.category==='sleep').length,18);
   assert.equal(items.filter(a=>a.kind==='recovery').length,7);
   assert.equal(items.filter(a=>a.kind==='program-checkpoint').length,16);
   for(const row of days)assert.equal(new Set(row.items.map(a=>a.id)).size,row.items.length);
  }
  assert.equal(audit.erection.flatMap(d=>d.items).filter(a=>a.kind==='desire').length,28);
  assert.equal(audit.erection.flatMap(d=>d.items).filter(a=>a.kind==='pelvic'&&a.pelvicIntent==='scheduled').length,8);
  assert.equal(audit.erection.flatMap(d=>d.items).filter(a=>a.kind==='pelvic'&&a.pelvicIntent==='daily-relax').length,4);
  // Baseline, midpoint and final are answered through the actual visible controls.
  // Zero and an explicit NA remain different; saving never closes or advances a day.
  for(const day of [1,14,28]){
   if(day!==1)await seedDay(day);
   const before=await page.evaluate(()=>({day:SPM_RESOURCE_CONTEXT().day,closed:SPM_RESOURCE_CONTEXT().completed}));
   await page.locator('[data-daily-open="program-checkpoint"]').click();
   if(day===28)await page.locator('[data-checkpoint-edit]').click();
   const baselineScores={confidence:0,satisfaction:1,desire:null,performanceAnxiety:2};
   const expected=Object.fromEntries(['firmness','control','desire','confidence','comfort','sleep','skill'].map(key=>[key,day===1?baselineScores[key]??null:key==='control'?null:day===14?2:4]));
   if(day===1){
    const baseline=page.locator('.conf-baseline[open]');
    await baseline.waitFor();
    for(const [key,value] of Object.entries(baselineScores)){
     await baseline.locator(`[name="conf-d1-${key}"][value="${value===null?'na':value}"]`).check();
    }
    await baseline.getByRole('button',{name:'Guardar y finalizar'}).click();
   }else{
    await page.locator('[data-checkpoint-screen="1"]').waitFor();
    for(const key of ['firmness','control','desire','confidence'])await page.locator(`[data-ck-action="score"][data-metric="${key}"][data-value="${expected[key]===null?5:expected[key]}"]`).click();
    await page.locator('[data-ck-action="next"]').click();await page.locator('[data-checkpoint-screen="2"]').waitFor();
    for(const key of ['comfort','sleep','skill'])await page.locator(`[data-ck-action="score"][data-metric="${key}"][data-value="${expected[key]}"]`).click();
    await page.locator('[data-ck-note="reflection"]').fill('Reconozco mejor mi cuerpo.');
    await page.locator('[data-ck-note="continuity"]').fill('Continuar las prácticas cómodas.');
    await page.locator('[data-ck-action="save"]').click();
   }
   await page.locator('[data-program-report]').waitFor();
   assert.match(await page.locator('[data-program-report]').innerText(),/Sin dato \/ no evaluable/);
   const saved=await page.evaluate(day=>SPM_QA.rows.activity_completions.filter(row=>row.day_number===day&&row.module_key==='resource:daily_activity:program-checkpoint'),day);
   assert.equal(saved.length,1);assert.deepEqual(saved[0].metadata.metrics,expected);
   if(day===1)assert.deepEqual(saved[0].metadata.answers.scores,baselineScores);
   else{
    assert.equal(saved[0].metadata.reflection,'Reconozco mejor mi cuerpo.');
    assert.equal(saved[0].metadata.continuity,'Continuar las prácticas cómodas.');
   }
   assert.deepEqual(await page.evaluate(()=>({day:SPM_RESOURCE_CONTEXT().day,closed:SPM_RESOURCE_CONTEXT().completed})),before);
   assert.equal(await page.evaluate(()=>SPM_QA.writes.filter(row=>row.table==='spm_day_closures').length),0);
  }
  assert.match(await page.locator('[data-program-report]').innerText(),/Tu informe final/);
  assert.match(await page.locator('[data-program-report]').innerText(),/completar el programa no garantiza un resultado específico/);
  assert.match(await page.locator('[data-program-report]').innerText(),/busca una valoración profesional/);
  await page.screenshot({path:'/tmp/spm-integral-report-mobile.png',fullPage:true});
  await page.reload();await openRestoredToday(page);await page.locator('[data-daily-open="program-checkpoint"]').click();
  await page.locator('[data-program-report]').waitFor();
  const confidence=page.locator('[data-program-report] tbody tr').filter({hasText:'Confianza'});
  assert.deepEqual(await confidence.locator('td').allTextContents(),['0/4','2/4','4/4']);
  const control=page.locator('[data-program-report] tbody tr').filter({hasText:'Control eyaculatorio, si pudiste observarlo'});
  assert.deepEqual(await control.locator('td').allTextContents(),Array(3).fill('Sin dato / no evaluable'));
  assert.equal(await page.evaluate(()=>SPM_RESOURCE_CONTEXT().day),28);
  // A prepared synthetic profile can enter scheduled strength. Uncertain
  // localization receives the separate weekly Lab, without an extra strength slot.
  await seedDay(2,true);await page.locator('[data-daily-open="support-pelvic"]').click();
  await page.locator('#spmPelvicV2 [data-pelvic-poster-step="1"]').waitFor();
  assert.equal(await page.locator('#spmPelvicV2').isVisible(),true);
  assert.equal(await page.locator('#spmPelvicV2 .pv2-step').count(),7);
  const pelvicNav=page.locator('#spmPelvicV2 .pv2-nav');
  assert.equal(await pelvicNav.evaluate(nav=>getComputedStyle(nav).position),'static');
  assert.equal(await pelvicNav.evaluate(nav=>nav.previousElementSibling.matches('.pv2-main')),true);
  for(const [step,file] of [[2,'fuerza-sentado.gif'],[4,'fuerza-recostado.gif']]){
   await page.locator('#spmPelvicV2 .pv2-step').nth(step-1).click();
   const animation=page.locator('#spmPelvicV2 .pv2-main .pv2-demo');
   await animation.waitFor();
   assert.ok((await animation.getAttribute('src')).endsWith('/'+file));
   await page.waitForFunction(()=>{const gif=document.querySelector('#spmPelvicV2 .pv2-demo');return gif?.complete&&gif.naturalWidth>0;});
  }
  await page.locator('.pv2-close').click();
  await page.locator('#spmPelvicV2').waitFor({state:'hidden'});
  await seedDay(3,false);
  assert.equal(await page.evaluate(()=>SPM_DAILY_PRACTICE.assignments().filter(a=>a.pelvicIntent==='scheduled').length),0);
  await page.locator('[data-daily-open="pelvic-daily-lab"]').click();await page.locator('iframe[title*="Pelvic Floor"]').waitFor();
  assert.equal(await page.evaluate(()=>SPM_PELVIC_LAB_HOST.getContext().restriction),'relax');
  assert.equal(await page.evaluate(()=>SPM_PELVIC_LAB_HOST.getContext().intent),'daily-relax');await page.locator('[data-pf-close]').click();
  await page.locator('.spm-pf-modal').waitFor({state:'detached'});
  // The exact water alternative remains reachable from the daily movement card.
  await seedDay(23,false);await page.locator('[data-daily-open="wellness-movement"]').click();
  await page.locator('[data-wellness-library]').click();await page.locator('#srActivityDetail').waitFor();assert.match(await page.locator('#srActivityDetail').innerText(),/agua/i);
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+2),false);assert.deepEqual(errors,[]);
  fs.writeFileSync('/tmp/spm-integral-calendar.json',JSON.stringify(audit,null,2));
  console.log('PASS: 168 route-days; visible checkpoint controls and save/reload; exact zero/NA comparison; no closure or advance; classic/Lab readiness; water deep link; mobile overflow; no page errors.');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exit(1)});
