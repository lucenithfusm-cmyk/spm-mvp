'use strict';
// Run from the repository root with Node >=20 and jsdom 26.
// node --test tests/vitality-day28.test.cjs
const test=require('node:test'),assert=require('node:assert/strict');
const {readFileSync}=require('node:fs'),{resolve}=require('node:path');
const {JSDOM}=require('jsdom');
const app=resolve(__dirname,'../premium-v2');
const shared=process.env.VITALITY_SHARED || app;
const read=(path,base=shared)=>readFileSync(resolve(base,path),'utf8');
const checkpoint=read('vitality/checkpoint.js',app);
const tick=()=>new Promise(r=>setImmediate(r));
const finalText=/data-vitality-final-guidance|Lo que has aprendido|Cómo continuar|Cuándo consultar|informe final|NOTA_FINAL|FINAL_SEMANAL/i;
const sample=(api,day)=>api.createRecord(day,{
 metrics:{firmness:3,desire:2,confidence:3,comfort:3,sleep:3,skill:2},
 reflection:day===28?'NOTA_FINAL':'NOTA_INTERMEDIA'
});
function setup(t,day=28){
 const dom=new JSDOM('<main id="plan"><div id="srHub"><button data-sr-open="history">Mi evolución</button></div><section id="spmDailySession"><div id="spmDailyWorkspace"></div></section></main>',{runScripts:'outside-only',pretendToBeVisual:true,url:'https://localhost/premium-v2/vitality/index.html'});
 const w=dom.window;
 t.after(()=>w.close());
 w.HTMLElement.prototype.scrollIntoView=()=>{};
 w.HTMLDialogElement.prototype.showModal=function(){this.open=true};
 w.HTMLDialogElement.prototype.close=function(){this.open=false};
 const c={day,cycleStatus:'active',completed:[],productKey:'vitality',primary:'erection',secondary:'desire',scheduleVersion:'spm-20261203-v4',userId:'u',planId:'p',safety:'none'};
 w.SPM_RESOURCE_CONTEXT=()=>c;
 w.SPM_RESOURCES={open:()=>false};
 w.eval(read('program-checkpoint-v1.js'));
 w.eval(checkpoint);
 w.eval(read('vitality/library.js'));
 return {w,c,api:w.SPM_VITALITY_CHECKPOINT,$:q=>w.document.querySelector(q)};
}
test('Both patient and review entries load the updated checkpoint',()=>{
 for(const path of ['index.html','review.html'])assert.match(read('vitality/'+path,app),/vitality\/entry\.js\?v=20261216-cierre28/);
 assert.match(read('vitality/entry.js',app),/vitality\/checkpoint\.js\?v=20261216-cierre28/);
});
test('Days 1–28, library click and direct history route, including after completion',async t=>{
 const {w,c,api,$}=setup(t);
 const rows={14:sample(api,14),28:sample(api,28),weekly:[{day:28,vitalityWeeklyHistoryVersion:1,reflection:'FINAL_SEMANAL'}]};
 w.SPM_DAILY_RECORDS={read:async()=>({}),readCheckpoints:async()=>[14,28].map(d=>({day_number:d,metadata:rows[d]}))};
 for(let day=1;day<=29;day++){
  c.day=Math.min(28,day);c.completed=Array.from({length:day-1},(_,i)=>i+1);
  const completed=day===29;c.cycleStatus=completed?'completed':'active';
  if(!completed){
   assert.equal(api.report(rows,28,true),'');
   assert.equal(api.closingMarkup(),'');
   assert.equal(w.SPM_PROGRAM_CHECKPOINT.closingMarkup(),'');
   assert.doesNotMatch(api.report(rows,c.day,false),finalText);
   await w.SPM_PROGRAM_CHECKPOINT.open({id:'program-checkpoint'});
   assert.doesNotMatch($('#spmDailyWorkspace').innerHTML,finalText);
  }else{
   assert.match(api.report(rows,28,true),/NOTA_FINAL/);
   assert.match(api.closingMarkup(),/data-vitality-final-guidance/);
  }
  assert.doesNotMatch(api.historyReport(rows,c.day),finalText);
  for(const click of [true,false]){
   if(click){$('[data-sr-open=history]').click();await tick();}
   else assert.equal(await w.SPM_RESOURCES.open('history'),true);
   const history=$('[data-vitality-evolution-content]').innerHTML;
   assert.doesNotMatch(history,finalText);
   assert.equal(history.includes('NOTA_INTERMEDIA'),c.day>=14);
   assert.equal($('[data-vitality-evolution] [data-vitality-show-report]'),null);
   $('[data-vitality-evolution-close]').click();
  }
 }
 c.day=2;assert.equal(api.closingMarkup(),'');
});
test('Pending report cannot appear if the day or session changed while loading',async t=>{
 const {w,c,api,$}=setup(t);
 c.cycleStatus='completed';let finish;
 const pending=new Promise(r=>{finish=r;}); w.SPM_DAILY_RECORDS={readCheckpoints:()=>pending};
 const opened=api.open({id:'program-checkpoint'});
 c.day=2;c.cycleStatus='active';w.dispatchEvent(new w.Event('spm:resourcecontext'));
 finish([{day_number:28,metadata:sample(api,28)}]);
 assert.equal(await opened,false);
 assert.doesNotMatch($('#spmDailyWorkspace').innerHTML,finalText);
});
// Use the real V4 agenda, day-close handler and state policy. Only storage,
// off-topic catalog entries and previously completed practices are fixtures.
for(const record of [true,false])test('Close and reopen day 28 '+(record?'with':'without')+' an assessment',async t=>{
 const {w,c,$}=setup(t);
 const policy=await import(resolve(shared,'vitality/state-policy.mjs'));
 const snap={userId:'u',planId:'p',productKey:'vitality',revision:0,scheduleVersion:policy.VERSION,state:{...policy.initialState(),day:28,completed:Array.from({length:27},(_,i)=>i+1)}};
 function change(op,id,value){
  snap.state=policy.mutate(snap,{op,id,value:JSON.parse(JSON.stringify(value)),productKey:'vitality',planId:'p',revision:snap.revision,day:28});
  snap.revision++;
 }
 w.SPM_RESOURCE_CONTEXT=()=>({...c,...snap.state});
 const compose=(main,support)=>({main,support});
 Object.assign(w,{
  ENGINE:{assessment:{questions:[{}]}},SPM_MODULES:{days:[{d:27},{d:28}]},
  SPM_VIDEO_LIBRARY:[{}],SPM_ERECTION_10_SCHEDULE:{slot:()=>null,isReady:()=>false},
  SPM_DAILY_SUPPORT:{assignments:day=>day===27?[{id:'breath-autonomy',lab:'breathing'}]:[]},
  SPM_DAILY_RESOURCES:{compose},SPM_ERECTION_DAILY:{compose,desireCurriculum:{}},
  SPM_CONNECTION:{compose,days:[]},SPM_CONFIDENCE_TOUCH:{compose},
  SPM_WELLNESS_DAILY_TIP_V1:{tipsFor:()=>[{id:'nut.10',category:'nutrition'}]},
  SPM_PROGRAM_RECOVERY:{blocks:()=>false,pending:()=>[],notice:()=>''},
  SPM_ASSESSMENT_POLICY:{missing:()=>[]},
  SPM_DAILY_RECORDS:{
   read:async(_,d)=>structuredClone(snap.state.daily[d]||{}),
   readCheckpoints:async()=>Object.entries(snap.state.daily).filter(([,r])=>r['program-checkpoint']).map(([d,r])=>({day_number:Number(d),metadata:r['program-checkpoint']})),
   save:async(id,val)=>change('daily',id,val)
  }
 });
 for(const file of ['agenda-balanced-20261128.js','agenda-pelvic8-20261129.js','agenda-focal-sequence-20261203.js','agenda-v2.js'])w.eval(read(file));
 for(const a of policy.assignments(snap.state).filter(a=>a.required))change('daily',a.id,{...w.SPM_AGENDA.metadata(a),activityKind:a.kind,activityStatus:'completed',completed:true});
 w.eval(read('daily-practice-v1.js'));
 const daily=w.SPM_DAILY_PRACTICE;
 daily.open();await tick();
 const activity=()=>daily.assignments().find(a=>a.kind==='program-checkpoint');
 assert.ok(activity(),JSON.stringify(daily.agenda()));
 assert.equal(activity().title,'Mi evaluación del día 28');
 assert.doesNotMatch($('#spmDailySession').innerHTML,finalText);
 if(record){
  await daily.launch('program-checkpoint');await tick();
  for(let i=0;i<3;i++){
   assert.equal($('[data-vitality-show-report]'),null);
   for(const b of w.document.querySelectorAll('[data-vitality-score][data-value="3"]'))b.click();
   if(i===2)$('[data-vitality-reflection]').value='NOTA_FINAL';
   await $('[data-vitality-forward]').onclick();
  }
  assert.ok($('[data-vitality-saved]'),$('#spmDailyWorkspace').textContent);
  assert.equal(snap.state.daily[28]['program-checkpoint'].reflection,'NOTA_FINAL');
  assert.doesNotMatch($('#spmDailySession').innerHTML,finalText);
  $('[data-vitality-back]').click();
 }
 assert.equal($('#spmDailyComplete').disabled,false,$('#spmDailyStatus').textContent);
 w.SPM_COMPLETE_DAILY_PRACTICE=async()=>{throw Error('Sin conexión')};
 $('#spmDailyComplete').click();await tick();
 assert.equal($('[data-closing-report]'),null);
 assert.doesNotMatch($('#spmDailySession').innerHTML,finalText);
 w.SPM_COMPLETE_DAILY_PRACTICE=async()=>change('close',null,false);
 $('#spmDailyComplete').click();await tick();
 assert.equal(snap.state.cycleStatus,'completed',$('#spmDailyStatus').textContent);
 assert.ok($('[data-closing-report]'));
 $('[data-closing-report]').click();await tick();
 assert.ok($('[data-vitality-report] [data-vitality-final-guidance]'));
 assert.equal($('[data-vitality-report]').innerHTML.includes('NOTA_FINAL'),record);
 daily.library();await tick();
 assert.equal(w.getComputedStyle($('#spmDailySession')).display,'none');
 assert.equal(await w.SPM_RESOURCES.open('history'),true);
 assert.doesNotMatch($('[data-vitality-evolution-content]').innerHTML,finalText);
 $('[data-vitality-evolution-close]').click();
 daily.open();await tick();
 assert.equal(activity().title,'Mi informe final · Vitality');
 $('[data-daily-open="program-checkpoint"]').click();await tick();
 assert.ok($('[data-vitality-report] [data-vitality-final-guidance]'));
 // The review selector resets cycleStatus while preserving completed days.
 snap.state.cycleStatus='active';
 daily.open();await tick();await daily.launch('program-checkpoint');
 assert.ok($('[data-vitality-report] [data-vitality-final-guidance]'));
});
