const {chromium}=require('playwright'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {openRestoredToday}=require('./helpers/open-restored-today.cjs');
const fixture=fs.readFileSync(path.join(__dirname,'support/daily-fixture.js'),'utf8');
const base=process.env.SPM_TEST_BASE||'http://127.0.0.1:4173/premium-v2/';
(async()=>{
 const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_BIN,proxy:process.env.SPM_TEST_BASE&&process.env.HTTPS_PROXY?{server:process.env.HTTPS_PROXY}:undefined,args:['--no-sandbox']});let checks=0;
 async function pageFor(config,width=390){
  const page=await browser.newPage({viewport:{width,height:844},ignoreHTTPSErrors:true});page.setDefaultTimeout(15000);page.errors=[];page.on('pageerror',e=>page.errors.push(e.message));
  await page.addInitScript(c=>window.SPM_QA_CONFIG=c,config);await page.route('**/npm/@supabase/supabase-js@2',r=>r.fulfill({body:fixture,contentType:'text/javascript'}));
  await page.goto(base+'live.html'+(process.env.SPM_TEST_QUERY||''));await openRestoredToday(page);return page;
 }
 try{
  const review=await pageFor({primary:'confidence',day:14,safety:'review',flags:['h_cv_event']});
  await review.locator('[data-daily-open="main"]').click();
  await review.locator('.ep-block').getByRole('button',{name:'No evaluable',exact:true}).click();
  await review.locator('.ep-block').getByRole('button',{name:'0',exact:true}).click();
  await review.locator('.ep-block').getByRole('button',{name:'Guardar y continuar',exact:true}).click();
  await review.locator('[data-activity="main"] .spm-daily-saved').waitFor();
  assert.deepEqual(await review.evaluate(()=>SPM_QA.rows.activity_completions.find(r=>r.day_number===14&&r.module_key==='resource:daily_activity:main').metadata.answers),{IELT:'No evaluable',experiencia:0});checks++;
  assert.equal(await review.locator('#spmDailyComplete').isDisabled(),true);
  await review.locator('[data-daily-open="route-video-performance-anxiety"]').click();assert.equal(await review.locator('[data-daily-video] textarea').count(),0);await review.locator('[data-daily-video] [data-video-action="performance-anxiety"]').waitFor();await review.locator('[name=confirmed]').check();await review.locator('#spmDailyWorkspace button[type=submit]').click();await review.locator('[data-activity="route-video-performance-anxiety"] .spm-daily-saved').waitFor();await checkpoint(review);assert.equal(await review.locator('#spmDailyComplete').isDisabled(),false);assert.equal(await review.locator('[data-activity="wellness-movement"] .spm-daily-paused').count(),1);checks+=2;
  await review.screenshot({path:'/tmp/spm-calendar-day14-review.png'});
  await review.locator('#spmDailyComplete').click();await review.waitForFunction(()=>SPM_RESOURCE_CONTEXT().day===15);assert.equal(await review.evaluate(()=>SPM_RESOURCE_CONTEXT().safety),'review');checks++;
  assert.deepEqual(review.errors,[]);checks++;await review.close();
  for(const [day,category,width] of [[1,'nutrition',390],[2,'movement',768],[3,'sleep',1440]]){
   const p=await pageFor({primary:'lifestyle',day},width);
   await p.locator(`[data-daily-open="wellness-${category}"]`).first().click();
   const assigned=await p.evaluate(category=>SPM_DAILY_PRACTICE.assignments().find(a=>a.id==='wellness-'+category),category);
   if(category==='sleep'){
    await p.locator('.slModal[open] [data-sl-done]').waitFor();assert.equal(await p.locator('.slModal [data-sl-tip]').getAttribute('data-sl-tip'),assigned.tip.sleepTipId);checks++;
    await p.locator('[data-sl-done]').click();
   }else{
    await p.locator('[data-wellness-session]').waitFor();assert.equal(await p.locator('[data-wellness-done]').isVisible(),true);checks++;
    await p.locator('[data-wellness-done]').click();
   }
   await p.locator(`[data-activity="wellness-${category}"] .spm-daily-saved`).waitFor();
   assert.equal(await p.evaluate(category=>SPM_QA.rows.activity_completions.find(r=>r.day_number===SPM_RESOURCE_CONTEXT().day&&r.module_key==='resource:daily_activity:wellness-'+category).metadata.tipId,category),assigned.tip.id);checks++;
   assert.equal(await p.evaluate(()=>SPM_RESOURCE_CONTEXT().day),day);checks++;
   await p.reload();await openRestoredToday(p);await p.locator(`[data-activity="wellness-${category}"] .spm-daily-saved`).waitFor();checks++;
   assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth+2),false);assert.deepEqual(p.errors,[]);checks+=2;
   if(day===1){
    const matrix=await p.evaluate(()=>{
     const c=SPM_RESOURCE_CONTEXT(),routes=['erection','ejaculation','desire','confidence','wellbeing','lifestyle'];
     return routes.map(primary=>({primary,days:Array.from({length:28},(_,i)=>SPM_DAILY_PRACTICE.assignments({...c,primary,secondary:null,motives:[primary],day:i+1}).map(a=>({id:a.id,kind:a.kind,optional:!!a.optional,title:a.title})))}));
    });
    for(const r of matrix)for(const [index,items] of r.days.entries()){assert.ok(items.length>=2&&items.length<=9);assert.equal(items[0].id,r.primary==='wellbeing'&&[1,4,7,10,13,16,19,21,24,28].includes(index+1)?'conexion-satisfaccion':'main');assert.ok([1,2].includes(items.filter(a=>a.kind==='wellness').length));assert.equal(new Set(items.map(a=>a.id)).size,items.length);checks+=4;}
    await p.locator('[data-daily-view="library"]').click();await p.locator('.dayCard').first().locator('.dayTop').click();
    await p.evaluate(()=>document.querySelector('.doneBtn').click());assert.equal(await p.evaluate(()=>SPM_RESOURCE_CONTEXT().day),1);checks++;
    await p.evaluate(()=>SPM_SAVE_MODULE({day:28,moduleKey:'library-test',metadata:{test:true}}));await p.reload();await openRestoredToday(p);assert.equal(await p.evaluate(()=>SPM_RESOURCE_CONTEXT().day),1);checks++;
    assert.equal(await p.evaluate(async()=>{try{const c=SPM_RESOURCE_CONTEXT();await SPM_COMPLETE_DAILY_PRACTICE(1,c.userId+':'+c.planId);return false;}catch{return true;}}),true);checks++;
   }
   await p.close();
  }
  const urgent=await pageFor({primary:'confidence',day:14,safety:'urgent',flags:['s_cardiac']});
  await urgent.locator('[data-daily-open="main"]').click();assert.equal(await urgent.locator('#spmDailyWorkspace [data-daily-library]').count(),2);assert.equal(await urgent.locator('#spmDailyComplete').isDisabled(),true);checks+=2;
  assert.equal(await urgent.evaluate(async()=>{try{await SPM_DAILY_PRACTICE.saveActivity('main');return false;}catch{return true;}}),true);checks++;
  await urgent.locator('#spmDailyWorkspace [data-daily-library]').last().click();assert.equal(await urgent.locator('#spmDailyLibraryIntro').isVisible(),true);checks++;await urgent.close();
  const recovery=await pageFor({primary:'ejaculation',day:11});await recovery.locator('[data-daily-open="main"]').click();await recovery.locator('#srScenario .sr-scene').waitFor();assert.equal(await recovery.locator('[data-scenario="early"]').isVisible(),false);assert.ok((await recovery.locator('#srScenario').textContent()).length>200);assert.equal(await recovery.evaluate(()=>SPM_RESOURCE_CONTEXT().day),11);checks+=3;await recovery.close();
  const connection=await pageFor({primary:'erection',day:7});await connection.locator('[data-daily-open="conexion-satisfaccion"]').click();await connection.locator('.cx-dialog[open]').waitFor();assert.match(await connection.locator('.cx-dialog').getAttribute('aria-label'),/^Día 7/);assert.equal(await connection.evaluate(()=>SPM_RESOURCE_CONTEXT().day),7);assert.equal(await connection.evaluate(()=>SPM_QA.writes.filter(x=>x.rpc==='spm_close_program_day').length),0);checks+=3;await connection.close();
  console.log(`${checks} calendar and safety browser checks passed; 168 route-days verified.`);
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exit(1)});

async function checkpoint(page){
 await page.locator('[data-daily-open="program-checkpoint"]').click();
 if(await page.locator('[data-checkpoint-edit]').count())await page.locator('[data-checkpoint-edit]').click();
 for(const key of ['firmness','control','desire','confidence'])await page.locator(`[data-ck-action="score"][data-metric="${key}"][data-value="5"]`).click();
 await page.locator('[data-ck-action="next"]').click();
 for(const key of ['comfort','sleep','skill'])await page.locator(`[data-ck-action="score"][data-metric="${key}"][data-value="5"]`).click();
 await page.locator('[data-ck-action="save"]').click();await page.locator('[data-program-report]').waitFor();
}
