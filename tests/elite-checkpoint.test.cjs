const { test }=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const { JSDOM }=require('jsdom');
const api=require('../premium-v2/elite/checkpoint.js');
const src=fs.readFileSync(path.join(__dirname,'../premium-v2/elite/checkpoint.js'),'utf8');
const catalog={window:{}};
require('node:vm').runInNewContext(fs.readFileSync(path.join(__dirname,'../premium-v2/engine.js'),'utf8'),catalog);
const engine=catalog.window.ENGINE.assessment;
const motives=['erection','ejaculation','desire','confidence'];
const context={productKey:'elite',motives,assessmentData:{motives,answers:{e_firm:5,ej_control:2,d_desire:1,c_fail:4,l_sleep:2}}};
const draft=()=>({metrics:{firmness:3,control:2,desire:1,confidence:2,comfort:3,sleep:4,skill:null},reflection:'Reconozco mejor lo que me ayuda.',continuity:'Retomaré mi práctica esta semana.'});
const tick=()=>new Promise(r=>setTimeout(r,10));

test('checkpoint uses distinct firmness/control metrics and strict milestones',()=>{
 const r=api.createRecord(14,draft(),context);
 assert.equal(api.valid(r),true);assert.equal(r.metrics.firmness,3);assert.equal(r.metrics.control,2);
 assert.equal(r.eliteAssessment.firmnessScale,'SCPM-0-4');
 for(const day of [1,7,15,21,27])assert.throws(()=>api.createRecord(day,draft(),context),/checkpoint-invalid/);
 assert.equal(api.valid({...r,submittedDay:15}),false);
 assert.equal(api.valid({...r,metrics:{...r.metrics,control:5}}),false);
 assert.equal(api.valid({...r,metrics:{...r.metrics,invented:2}}),false);
 assert.equal(api.valid({...r,eliteAssessment:undefined,vitalityAssessment:{version:1,firmnessScale:'SCPM-0-4'}}),false);
});

test('questions cover selected domains and shared supports without asking another day-one assessment',()=>{
 assert.deepEqual(api.fieldsFor({motives:['confidence']}).map(x=>x[0]),['confidence','comfort','sleep','skill']);
 assert.deepEqual(api.fieldsFor({motives:['erection','desire']}).map(x=>x[0]),['firmness','desire','confidence','comfort','sleep','skill']);
 const record=api.createRecord(14,{metrics:{confidence:2,comfort:null,sleep:3,skill:1}},{motives:['confidence']});
 assert.equal(record.metrics.firmness,null);assert.equal(record.metrics.control,null);assert.equal(record.metrics.desire,null);
 assert.throws(()=>api.createRecord(14,{metrics:{confidence:2,comfort:null,sleep:3}},{motives:['confidence']}),/checkpoint-invalid/);
});

test('initial questionnaire keeps its actual labels and cannot become a SCPM firmness baseline',()=>{
 const baseline=api.baselineFromAssessment(context.assessmentData,engine);
 assert.equal(baseline.find(x=>x.questionId==='e_firm').response,'Muy satisfecho');
 assert.equal(baseline.find(x=>x.questionId==='ej_control').response,'Un poco');
 assert.equal(baseline.find(x=>x.questionId==='c_fail').response,'Frecuentemente');
 assert.equal(baseline.some(x=>Object.hasOwn(x,'score')||Object.hasOwn(x,'firmness')),false);
 const r=api.createRecord(14,draft(),context);
 const result=api.evolution({1:{metrics:{firmness:4}},14:r},14);
 assert.equal(result.comparable,0);assert.deepEqual(result.lower,[]);assert.deepEqual(result.improved,[]);
 const html=api.report({14:r},14,false,{assessmentData:context.assessmentData,catalog:engine});
 assert.match(html,/Muy satisfecho/);assert.match(html,/Día 14/);assert.doesNotMatch(html,/Día 28|data-elite-final-report/);assert.doesNotMatch(html,/>Día 1<|antes: 4|porcentaje|60.*80/i);
});

test('firmness2 and3 reports explain functional response without stigmatizing labels',()=>{
 for(const [value,label,meaning] of [[2,'Rigidez parcial',/todavía no permite penetrar/],[3,'Firmeza que permite penetrar',/firmeza que permite la penetración/]]){
  const d=draft();d.metrics.firmness=value;
  const record=api.createRecord(14,d,context),html=api.report({14:record},14,false,{assessmentData:context.assessmentData,catalog:engine});
  assert.match(html,new RegExp(label));assert.match(html,meaning);assert.match(html,/Tu siguiente foco de práctica/);
  assert.doesNotMatch(html,/incompleta|insuficiente|60.*80|garantizamos|diagnóstico/i);
 }
});

test('only compatible14-to28 records are compared, and null does not become zero',()=>{
 const a=api.createRecord(14,draft(),context),d=draft();d.metrics.firmness=4;d.metrics.control=1;d.metrics.skill=3;const b=api.createRecord(28,d,context);
 const result=api.evolution({14:a,28:b},28);
 assert.equal(result.comparable,6);assert.deepEqual(result.improved,['Firmeza · SCPM 0–4']);assert.deepEqual(result.lower,['Control del momento de eyacular']);
 assert.ok(!result.improved.includes('Claridad sobre cómo practicar'));
 const html=api.report({14:a,28:b},28,true,{assessmentData:context.assessmentData,catalog:engine});
 assert.match(html,/¡Felicitaciones, completaste tu recorrido!/);assert.match(html,/entrenamiento físico/);assert.match(html,/inicio de un proceso/);
 const earlier=api.report({14:a,28:b},14,false,{assessmentData:context.assessmentData,catalog:engine});
 assert.doesNotMatch(earlier,/4 · Erección completa/);assert.doesNotMatch(earlier,/Aún no corresponde|>Día 28<|data-elite-final-report/);
});

function harness(day=14,goals=motives){
 const dom=new JSDOM('<!doctype html><html><body><div id="spmDailyWorkspace"></div></body></html>',{url:'https://spm.test/premium-v2/elite/index.html',runScripts:'outside-only',pretendToBeVisual:true});
 const w=dom.window,c={...context,motives:goals,assessmentData:{...context.assessmentData,motives:goals},userId:'u',planId:'p',day,completed:[],safety:'none',flags:[]},saves=[],home=[];
 w.HTMLElement.prototype.scrollIntoView=function(){};w.SPM_RESOURCE_CONTEXT=()=>c;w.ENGINE={assessment:engine};
 const active={id:'program-checkpoint',scope:'u:p',day};
 w.SPM_DAILY_PRACTICE={active:()=>active,saveActivity:async(id,record,scope,d)=>{saves.push({id,record,scope,day:d});return{ok:true}},returnToToday:()=>home.push('today')};
 w.SPM_DAILY_RECORDS={readCheckpoints:async()=>[],read:async()=>({})};w.SPM_ELITE_SHELL={home:()=>home.push('home')};
 w.SPM_PROGRAM_CHECKPOINT={open:()=>false,valid:()=>false,assignment:()=>({id:'old'}),closingMarkup:()=>''};w.eval(src);
 return{w,c,saves,home,api:w.SPM_ELITE_CHECKPOINT,host:w.document.getElementById('spmDailyWorkspace'),close:()=>w.close()};
}

test('touch flow renders dynamic steps, saves all requested answers and then shows the full evolution report',async()=>{
 const h=harness();try{
  assert.equal(await h.api.open({id:'program-checkpoint'}),true);
  for(let step=0;step<4;step++){
   const panel=h.host.querySelector('[data-elite-checkpoint]');assert.equal(Number(panel.dataset.eliteStep),step);
   for(const field of h.host.querySelectorAll('fieldset')){
    const first=field.querySelector('[data-elite-score]'),key=first.dataset.key,value=key==='firmness'?3:key==='control'?2:1;
    field.querySelector('[data-value="'+value+'"]').click();
   }
   h.host.querySelector('[data-elite-forward]').click();await tick();
  }
  assert.equal(h.saves.length,1);assert.equal(h.saves[0].id,'program-checkpoint');assert.equal(h.saves[0].scope,'u:p');assert.equal(h.saves[0].day,14);
  assert.equal(h.saves[0].record.metrics.firmness,3);assert.equal(h.saves[0].record.metrics.control,2);assert.equal(api.valid(h.saves[0].record),true);
  assert.match(h.host.textContent,/Firmeza que permite penetrar/);assert.ok(h.host.querySelector('[data-elite-report]'));
 }finally{h.close()}
});

test('predominant confidence needs two steps and cannot submit or edit a checkpoint outside14/28',async()=>{
 const h=harness(14,['confidence']);try{
  await h.api.open({id:'program-checkpoint'});assert.match(h.host.textContent,/Paso 1 de 2/);assert.doesNotMatch(h.host.textContent,/SCPM|eyacular/);
  h.host.querySelector('[data-elite-forward]').click();assert.match(h.host.textContent,/Selecciona una respuesta/);assert.equal(h.saves.length,0);
  h.c.day=15;assert.equal(await h.api.open({id:'program-checkpoint'}),false);
  h.c.day=1;assert.equal(h.w.SPM_PROGRAM_CHECKPOINT.assignment(h.c),null);
 }finally{h.close()}
});

test('report escapes free text and never makes scale values from absent responses',()=>{
 const d=draft();d.reflection='<img src=x onerror=alert(1)>';d.continuity='<script>alert(2)</script>';
 const r=api.createRecord(28,d,context),html=api.report({28:r},28,true,{assessmentData:context.assessmentData,catalog:engine});
 assert.doesNotMatch(html,/<img|<script/);assert.match(html,/&lt;img/);assert.equal(api.baselineFromAssessment({answers:{e_firm:0},motives:['erection']},engine).length,0);
});

test('all 63 Elite domain combinations keep guidance specific and final results out of history',async()=>{
 const {DOMAINS,composeRoute}=await import('../premium-v2/elite/route-policy.mjs');
 const a=api.createRecord(14,draft(),context);
 const b=api.createRecord(28,{...draft(),reflection:'PRIVATE_FINAL_REFLECTION'},context);
 const checkins=[7,14,21,28].map(day_number=>({day_number,note:'NOTE_'+day_number+' <img src=x>'}));
 for(let mask=1;mask<64;mask++){
  const goals=DOMAINS.filter((_,i)=>mask&(1<<i)),route=composeRoute({motives:goals});
  assert.equal(Object.values(route.days).flat().filter(a=>a.kind==='program-checkpoint').length,2);
  for(const m of [14,28])assert.ok(route.days[m].some(a=>a.id==='program-checkpoint'&&a.optional&&!a.required));
  const rows={14:a,28:b},opts={assessmentData:{motives:goals,route},checkins};
  const final=api.report(rows,28,true,opts),mid=api.report(rows,14,false,opts);
  assert.equal(api.report(rows,28,false,opts),'');
  assert.match(mid,/data-elite-midpoint/);assert.match(mid,/NOTE_7/);assert.match(mid,/NOTE_14/);
  assert.doesNotMatch(mid,/NOTE_21|NOTE_28|PRIVATE_FINAL|data-elite-final/);
  for(const day of [1,2,7,14,21,27,28]){
   const history=api.historyReport(rows,day,opts);
   assert.doesNotMatch(history,/NOTE_28|PRIVATE_FINAL|data-elite-final|INFORME FINAL|Día 28|Felicitaciones/);
   if(day<14)assert.doesNotMatch(history,/NOTE_14|NOTE_21/);
  }
  assert.match(final,/PRIVATE_FINAL_REFLECTION/);
  assert.match(final,/Lo que has aprendido/);assert.match(final,/Cómo continuar/);assert.match(final,/Cuándo consultar/);
  for(const d of [7,14,21,28])assert.match(final,new RegExp('NOTE_'+d+' &lt;img'));
  for(const html of [mid,final]){
   assert.doesNotMatch(html,/<img|clipboard|Copiar mi informe|download|window.print/);
   for(const key of DOMAINS)assert.equal(html.includes('data-elite-area="'+key+'"'),goals.includes(key));
  }
 }
});

test('Hoy opens the report after closing day 28 with or without optional answers, never before',async()=>{
 for(const fill of [false,true]){
  const h=harness(28,['confidence']);
  try{
   const app=h.w.SPM_PROGRAM_CHECKPOINT;
   h.w.SPM_DAILY_RECORDS.readCheckpoints=async()=>h.saves.map(save=>({day_number:save.day,metadata:save.record}));
   const activity=app.assignment(h.c);
   assert.equal(app.closingMarkup(),'');
   assert.ok(await app.open(activity));
   assert.ok(h.host.querySelector('[data-elite-checkpoint]'));
   assert.equal(h.host.querySelector('[data-elite-show-report]'),null);
   if(fill){
    for(let i=0;i<2;i++){
     for(const field of h.host.querySelectorAll('fieldset'))field.querySelector('[data-value="na"]').click();
     h.host.querySelector('[data-elite-forward]').click();await tick();
    }
    assert.equal(h.saves.length,1);assert.ok(h.host.querySelector('[data-elite-saved]'));
   }
   assert.equal(h.host.querySelector('[data-elite-report]'),null);
   h.c.completed=[28];h.c.cycleStatus='completed';
   assert.match(app.closingMarkup(),/Completaste/);
   assert.ok(await app.open(app.assignment(h.c)));
   assert.ok(h.host.querySelector('[data-elite-final-report]'));
   assert.equal(Boolean(h.host.querySelector('table')),fill);
   assert.equal(h.host.querySelector('[data-elite-copy],a[download]'),null);
   assert.doesNotMatch(h.host.textContent,/Copiar|Imprimir|Descargar|SCPM/);
   h.host.querySelector('[data-elite-back]').click();assert.deepEqual(h.home,['today','home']);
   assert.ok(await app.open(app.assignment(h.c)));
   assert.ok(h.host.querySelector('[data-elite-final-report]'));
   h.c.day=2;h.w.dispatchEvent(new h.w.Event('spm:resourcecontext'));
   assert.equal(h.host.querySelector('[data-elite-report]'),null);
   assert.equal(await app.open(activity),false);assert.equal(app.closingMarkup(),'');
  }finally{h.close();}
 }
});

test('no manufactured progress, duplicate notes, or recommendation to continue through a safety pause',()=>{
 const datum={motives:['optimization'],route:{supportDomains:['wellbeing']},answers:{h_has_condition:true,h_cv:true}};
 const r=api.createRecord(28,draft(),datum);
 const opts={assessmentData:datum,checkins:[{day_number:28,note:r.reflection}],safety:'review'};
 const html=api.report({28:r},28,true,opts);
 assert.match(html,/data-elite-area="wellbeing"/);assert.match(html,/data-elite-area="lifestyle"/);
 assert.match(html,/controles médicos/);assert.match(html,/mantener en pausa/);
 assert.doesNotMatch(html,/Valoraciones que aumentaron|entrenamiento físico|diabetes|hipertensión/);
 assert.equal(html.split(r.reflection).length,2);
 assert.equal(api.report({28:r},28,true,{...opts,safety:'urgent'}),'');
});

test('the shared daily screen closes a voluntary final day and reopens the report from Hoy',async()=>{
 const h=harness(28,['confidence']);
 try{
  const {w,c}=h,d=w.document;
  d.body.innerHTML='<main id="plan"></main>';
  w.HTMLDialogElement.prototype.showModal=function(){this.open=true;};
  w.HTMLDialogElement.prototype.close=function(){this.open=false;};
  w.SPM_AGENDA={register(){},resolve:state=>({ok:true,assignments:[w.SPM_PROGRAM_CHECKPOINT.assignment(state)],required:[],resources:[]})};
  w.SPM_COMPLETE_DAILY_PRACTICE=async day=>{c.completed=[day];c.cycleStatus='completed';};
  w.eval(fs.readFileSync(path.join(__dirname,'../premium-v2/daily-practice-v1.js'),'utf8'));
  await tick();w.SPM_DAILY_PRACTICE.open();
  assert.equal(d.querySelector('[data-elite-final-report]'),null);
  d.querySelector('#spmDailyComplete').click();
  d.querySelector('[data-confirm-day]').click();await tick();
  d.querySelector('[data-closing-report]').click();await tick();
  assert.ok(d.querySelector('[data-elite-final-report]'));
  d.querySelector('[data-elite-back]').click();await tick();
  d.querySelector('[data-daily-view="today"]').click();
  d.querySelector('[data-daily-open="program-checkpoint"]').click();await tick();
  assert.equal(d.querySelectorAll('[data-elite-final-report]').length,1);
 }finally{h.close();}
});
