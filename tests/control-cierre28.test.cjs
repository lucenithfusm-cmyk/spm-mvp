// node --test tests/control-cierre28.test.cjs (Node 22.13+, jsdom)
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {JSDOM} = require('jsdom');
const policy = require('../supabase/functions/spm-control-training-sandbox/training-policy.mjs');
const schedule = require('../supabase/functions/spm-control-training-sandbox/schedule.json');
const code = file => fs.readFileSync(path.join(__dirname,'../premium-v2', file),'utf8');
const tick = () => new Promise(resolve=>setImmediate(resolve));
const id = 'program-checkpoint', scheduleVersion = 'spm-20261203-v4';

async function harness(t,day,{ready=false,closed=false}={}){
 const dom = new JSDOM('<main id="plan"></main>', {runScripts:'outside-only',pretendToBeVisual:true, url:'https://example.test/premium-v2/control.html'});
 t.after(()=>dom.window.close());
 const w=dom.window, $=q=>w.document.querySelector(q);
 w.HTMLElement.prototype.scrollIntoView=()=>{};
 const snap={revision:0,state:{day,cycleStatus:'active',safety:'none',flags:[],answers:{},completed:Array.from({length:day-1},(_,i)=>i+1),daily:{},ep:[]}};
 const write=(op,id,value)=>{
   snap.state=policy.mutate(snap,{day,revision:snap.revision,op,id,value});snap.revision++;
 };
 const metadata=a=>({...a,activityKind:a.kind,scheduleVersion});
 if(ready||closed)for(const activity of schedule[day].filter(a=>a.required))
   write('daily',activity.id,{...metadata(activity),completed:true,activityStatus:'completed'});
 if(closed)write('close',null,true);
 w.SPM_RESOURCE_CONTEXT=()=>({...snap.state,productKey:'control',primary:'ejaculation',planId:'test-plan',userId:'test-user',scheduleVersion});
 w.SPM_DAILY_RECORDS={
   read:async()=>structuredClone(snap.state.daily[day]||{}),
   readCheckpoints:async()=>Object.entries(snap.state.daily).flatMap(([d,r])=>r[id]?[{day_number:Number(d),metadata:structuredClone(r[id])}]:[]),
   save:async(key,data)=>write('daily',key,data)
 };
 w.SPM_COMPLETE_DAILY_PRACTICE=async()=>write('close',null,true);
 w.eval(code('control-checkpoint-v1.js'));
 w.eval(code('program-checkpoint-v1.js'));
 const control=w.SPM_CONTROL_CHECKPOINT;
 // Use the actual server assignments. Only hydrate the activities needed by this test.
 w.SPM_AGENDA={register(){},resolve(c){
   const slots=schedule[c.day].filter(a=>a.id===id||(c.day===28&&a.required));
   const assignments=control.selectActivities(slots,c).map(a=>({...a,title:a.title||a.id,optional:!a.required}));
   return {ok:true,assignments,required:assignments.filter(a=>a.required),resources:[],version:scheduleVersion};
 },metadata,matches:(a,r)=>a.assignmentId===r.assignmentId};
 w.eval(code('daily-practice-v1.js'));
 const ui=w.SPM_DAILY_PRACTICE;
 await tick();ui.open();await tick();
 return {w,$,snap,ui,control};
}
function noFinal({w,$,control}){
 assert.equal(control.report({},[],28,true),'');
 assert.equal(control.closingMarkup(false,true),'');
 assert.equal(w.SPM_PROGRAM_CHECKPOINT.closingMarkup(),'');
 assert.equal($('[data-control-closing],[data-closing-report],[data-report]'),null);
 assert.doesNotMatch($('#spmDailySession').textContent,/informe final|informe de evolución|ver mi informe|ver informe con mis registros/i);
}

test('Días 1–27 y seguimiento inicial e intermedio sin informe de cierre',async t=>{
 const app=await harness(t,2),{control,ui,$,snap,w}=app;
 for(let day=1;day<=27;day++){
   snap.state.day=day;
   snap.state.cycleStatus='completed';snap.state.completed=[28];
   noFinal(app);
   assert.doesNotMatch(control.selectActivities([{kind:id}],w.SPM_RESOURCE_CONTEXT())[0].title,/informe final/i);
 }
 snap.state.day=2;snap.state.cycleStatus='active';snap.state.completed=[1];
 assert.equal(await control.open({id}),false);
 ui.library();assert.equal($('#plan').dataset.spmDailyView,'library');
 assert.equal(w.getComputedStyle($('#spmDailySession')).display,'none');
 assert.doesNotMatch($('#spmDailyLibraryIntro').textContent,/informe/i);
 for(const day of [1,14]){
   const a=await harness(t,day);await a.ui.launch(id);
   assert.ok(a.$('[data-control-evaluation]')); await save(a);
   assert.ok(a.$('[data-control-report]'));noFinal(a);
 }
});

async function save({$}){
 $('[data-forward]').click();
 for(const key of ['control','signals']) $('[data-score="'+key+'"][data-value="2"]').click();
 $('[data-forward]').click();
 for(const key of ['pause','regulation','confidence']) $('[data-score="'+key+'"][data-value="3"]').click();
 $('[data-forward]').click();
 if($('[data-tech]')) $('[data-tech="breath"]').click();
 $('#control-note').value='Nota de prueba';
 $('[data-forward]').click();await tick();
}
test('El día 28 abierto conserva la evaluación opcional, también al guardarla y reabrirla',async t=>{
 const a=await harness(t,28);const {ui,$,snap}=a;
 noFinal(a);await ui.launch(id);noFinal(a);
 await save(a);noFinal(a);
 assert.equal(snap.state.daily[28][id].reflection,'Nota de prueba');
 assert.equal($('#spmDailyComplete').disabled,true);
 assert.throws(()=>policy.mutate(snap,{op:'close',revision:snap.revision,day:28,value:true}),/activities_pending/);
 await ui.launch(id);noFinal(a);
 assert.ok($('[data-control-evaluation]'));
 assert.equal($('[data-control-report]'),null);
});
test('Cambiar de vista o de cuenta mientras se leen los datos cancela la apertura',async t=>{
 for(const reason of ['library','account']){
  const app=await harness(t,28,{closed:true});
  let resume;
  app.w.SPM_DAILY_RECORDS.readCheckpoints=()=>new Promise(r=>resume=r);
  const pending=app.ui.launch(id);
  if(reason==='library')app.ui.library();
  else {const c=app.w.SPM_RESOURCE_CONTEXT();app.w.SPM_RESOURCE_CONTEXT=()=>({...c,userId:'otro'});}
  resume([]);await pending;
  assert.equal(app.$('[data-control-report]'),null);
 }
});
test('No basta una señal parcial de cierre',async t=>{
 const a=await harness(t,28,{ready:true});
 for(const [cycleStatus,completed] of [['completed',[]],['active',[28]],['completed',null]]){
  Object.assign(a.snap.state,{cycleStatus,completed});noFinal(a);
 }
});
for(const answered of [false,true])test('El cierre confirmado da acceso desde Hoy, con seguimiento '+(answered?'guardado':'omitido'),async t=>{
 const a=await harness(t,28,{ready:true});
 const {ui,$,snap,w,control}=a;
 if(answered){await ui.launch(id);await save(a);}
 noFinal(a);
 assert.equal($('#spmDailyComplete').disabled,false);
 $('#spmDailyComplete').click();await tick();
 assert.equal(snap.state.cycleStatus,'completed');assert.ok(snap.state.completed.includes(28));
 assert.ok($('[data-control-closing]'));$('[data-closing-report]').click();await tick();
 assert.match($('[data-control-report]').textContent,/Tu informe de evolución/);
 if(answered)assert.match($('[data-control-report]').textContent,/Nota de prueba/);
 assert.ok($('[data-edit]'));$('[data-edit]').click();assert.ok($('[data-report]'));$('[data-report]').click();
 ui.library();assert.equal(w.getComputedStyle($('#spmDailySession')).display,'none');
 assert.equal(control.report({},[],28,true),'');
 assert.equal(await control.open({id}),false);
 assert.equal($('#spmDailyLibraryIntro [data-control-report]'),null);
 ui.open();await ui.launch(id);assert.ok($('[data-control-report]'));
});
test('Producción y revisión cargan la misma versión',()=>{
 const asset='control-checkpoint-v1.js?v=20261216-control-cierre28';
 for(const name of ['control-sandbox-entry.js','program-review-v1.js','live.html'])assert.ok(code(name).includes(asset));
 for(const name of ['control.html','control-sandbox.html'])assert.ok(code(name).includes('control-sandbox-entry.js?v=20261216-control-cierre28'));
 assert.ok(code('spm-control-review.html').includes('program-review-v1.js?v=20261216-control-cierre28'));
});
