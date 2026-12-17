'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {JSDOM}=require('jsdom');
const checkpoint=require('../premium-v2/vitality/checkpoint.js');
const ROOT=path.resolve(__dirname,'../premium-v2');
const make=(day,value,note='')=>checkpoint.createRecord(day,{metrics:Object.fromEntries(checkpoint.FIELDS.map(([key])=>[key,value])),reflection:note,continuity:''});
const practice=(value=0)=>({source:'erection-practice-v1',erectionPracticeVersion:1,day:1,confirmed:true,anxiety:null,confidence:null,ehs:value,ehsEvaluable:true,ehsOmitted:false,ehsStatus:'recorded',attentionPracticeOutcome:'returned',attentionPracticeCompleted:true,completionAccepted:true,activityStatus:'completed',completed:true});
const settle=()=>new Promise(resolve=>setImmediate(resolve));
function harness(day=14){
 const dom=new JSDOM('<!doctype html><html><head></head><body><div id="plan"></div><button id="outside-response" data-sr-open="response">Outside hub</button></body></html>',{url:'https://vitality.example.test/',runScripts:'outside-only',pretendToBeVisual:true});
 const w=dom.window;
 w.HTMLDialogElement.prototype.showModal=function(){this.open=true;};
 w.HTMLDialogElement.prototype.close=function(){this.open=false;};
 w.IntersectionObserver=class{observe(){}unobserve(){}disconnect(){}};
 let context={productKey:'vitality',primary:'erection',userId:'user-a',planId:'plan-a',day,safety:'none',answers:{},flags:[],completed:[]};
 let records=[],primary=null,reader=null,dailyHistory={},writes=0;const scopes=[];
 w.SPM_RESOURCE_CONTEXT=()=>context;
 w.SPM_DAILY_RECORDS={readCheckpoints:async scope=>{scopes.push(['checkpoints',scope]);return reader?reader(scope):records;},read:async(scope,day)=>{scopes.push(['daily',scope,day]);return day===1?{main:primary}:dailyHistory[day]||{};},save:async()=>{writes++;throw Error('Report cannot save.');}};
 w.SPM_RESOURCE_RECORDS={read:async()=>[],save:async()=>{writes++;throw Error('Report cannot save.');}};
 for(const file of ['spm-resources-content.js','spm-resources.js','vitality/checkpoint.js','vitality/library.js'])w.eval(fs.readFileSync(path.join(ROOT,file),'utf8'));
 w.SPM_RESOURCES.refresh();w.SPM_VITALITY_LIBRARY.refresh();
 return {w,dom,scopes,get context(){return context;},get writes(){return writes;},setContext(value){context={...context,...value};w.dispatchEvent(new w.Event('spm:resourcecontext'));},setRecords(value){records=value;},setPrimary(value){primary=value;},setReader(value){reader=value;},setDailyHistory(value){dailyHistory=value;}};
}

test('Mi evolución combines the real primary baseline with saved Vitality follow-ups and ignores retired support',async()=>{
 const h=harness(),{w}=h;
 try{
  const rows=[{day_number:1,metadata:{...make(14,4,'Retired support'),milestone:1,submittedDay:1}},{day_number:14,metadata:make(14,null,'Revisión intermedia real')},{day_number:28,metadata:make(28,4,'Registro final real')}];
  h.setRecords(rows);h.setPrimary(practice(0));const before=JSON.stringify({context:h.context,rows});
  const hub=w.document.querySelector('#srHub');
  assert.equal(hub.querySelector('.sr-kicker').textContent,'SPM VITALITY');
  assert.equal(hub.querySelector('[data-sr-open="response"]').hidden,true);
  assert.equal(w.document.querySelector('#outside-response').hidden,false);
  for(const key of ['recovery','confidence','nutrition','movement','history'])assert.equal(hub.querySelector('[data-sr-open="'+key+'"]').hidden,false,key+' retained');
  hub.querySelector('[data-sr-open="history"]').click();await settle();
  let dialog=w.document.querySelector('[data-vitality-evolution]');
  assert.ok(dialog?.open);assert.equal(w.document.querySelectorAll('dialog.sr-dialog').length,0,'legacy handler never opens');
  assert.match(dialog.textContent,/SPM VITALITY · DÍA 14/);assert.match(dialog.textContent,/Revisión intermedia/);
  assert.match(dialog.textContent,/0 · Sin respuesta/);assert.match(dialog.textContent,/No evaluable/);
  assert.match(dialog.textContent,/evaluación inicial guardada en «Reconoce tu punto de partida»/);
  assert.match(dialog.textContent,/No evaluado en la práctica inicial/);
  assert.doesNotMatch(dialog.textContent,/Retired support/);
  assert.doesNotMatch(dialog.textContent,/Día 28:/);assert.equal(dialog.querySelectorAll('thead th').length,3);assert.match(dialog.textContent,/Revisión intermedia real/);
  assert.doesNotMatch(dialog.textContent,/Registro final real|Felicitaciones|completaste|EHS|Performance Map|eyaculatorio/i);
  assert.equal(dialog.querySelector('input,textarea,form,[data-vitality-forward]'),null,'report is read-only');
  assert.equal(JSON.stringify({context:h.context,rows}),before);assert.equal(h.writes,0);
  dialog.querySelector('[data-vitality-evolution-close]').click();
  h.setContext({day:28});
  await w.SPM_RESOURCES.open('history',1); // An old link cannot substitute its day.
  dialog=w.document.querySelector('[data-vitality-evolution]');
  assert.match(dialog.textContent,/SPM VITALITY · DÍA 28/);assert.match(dialog.textContent,/Revisión intermedia real/);
  assert.doesNotMatch(dialog.textContent,/4 · Erección completa|Registro final real|Cuándo consultar/);
  assert.equal(dialog.querySelector('[data-vitality-final-guidance]'),null);
  assert.deepEqual([...dialog.querySelectorAll('thead th')].map(th=>th.textContent),['Aspecto','Día 1','Día 14']);
  const closed=checkpoint.report({14:rows[1].metadata,28:rows[2].metadata},28,true);
  assert.match(closed,/4 · Erección completa/);assert.match(closed,/Registro final real/);
  assert.doesNotMatch(dialog.textContent,/Felicitaciones|completaste|aún no corresponde/i);
  assert.deepEqual(h.scopes,[['checkpoints','user-a:plan-a'],... [1,7,14].map(day=>['daily','user-a:plan-a',day]),['checkpoints','user-a:plan-a'],... [1,7,14,21,28].map(day=>['daily','user-a:plan-a',day])]);assert.deepEqual(h.context.completed,[]);assert.equal(h.writes,0);
 }finally{h.dom.window.close();}
});

test('missing, future and incompatible records stay honest and library reports exist on every actual day',()=>{
 for(let day=1;day<=28;day++){
  const html=checkpoint.historyReport({},day);
  assert.match(html,new RegExp('SPM VITALITY · DÍA '+day+'<'));
  assert.match(html,/sin registro de la práctica inicial/);assert.doesNotMatch(html,/Felicitaciones|completaste/i);
 }
 const future=make(18,3,'Not yet submitted');
 const html=checkpoint.historyReport({1:{...make(14,4),milestone:1,submittedDay:1},14:future,28:make(28,4,'Future final')},14);
 assert.match(html,/Día 1: sin registro de la práctica inicial/);assert.match(html,/Día 14: sin seguimiento guardado/);
 assert.doesNotMatch(html,/4 · Erección completa|Not yet submitted|Future final/);
});

test('the actual library report gathers old weekly reflections without asking or saving another evaluation',async()=>{
 const h=harness(28),{w}=h;
 try{
  const record=day=>({confirmed:true,completed:true,activityStatus:'completed',activityKind:'confidence',scheduleVersion:'spm-20261203-v4',assignmentId:'spm-20261203-v4:erection-desire:'+day+':de-confidence-'+day,contentId:[7,21].includes(day)?'confidence:day:'+day:'confidence:erection:'+day+':de-confidence-'+day,contentVersion:'20261128',scheduledDay:day});
  const daily={7:{'de-confidence-7':{...record(7),answers:{semana:'Aún hay aspectos por reforzar',progreso:0}}},21:{'de-confidence-21':{...record(21),answers:{notes:{0:'No identifico cambios todavía',2:'Retomar las sensaciones'}}}},28:{'de-confidence-28':{...record(28),reflection:'Quiero mantener mi momento tranquilo',measure:'No convertir esta medida en resultado clínico'}}};
  const before=JSON.stringify(daily);
  h.setContext({cycleStatus:'completed',completed:[28]});
  h.setDailyHistory(daily);h.setRecords([{day_number:14,metadata:make(14,1,'Nota intermedia')},{day_number:28,metadata:make(28,3,'Reconozco mi respuesta')}]);h.setPrimary(practice(2));
  await w.SPM_RESOURCES.open('history',28);
  const dialog=w.document.querySelector('[data-vitality-evolution]');
  assert.match(dialog.textContent,/1 · Aumento de tamaño/);
  assert.match(dialog.textContent,/Nota intermedia/);
  assert.doesNotMatch(dialog.textContent,/3 · Firmeza que permite penetrar|Reconozco mi respuesta|Semana 4|Cuándo consultar/);
  assert.match(dialog.textContent,/Qué significa tu valoración de firmeza/);
  assert.match(dialog.textContent,/Aún hay aspectos por reforzar/);
  assert.match(dialog.textContent,/percepción de progreso en ese momento: 0 de 4/);
  assert.match(dialog.textContent,/No identifico cambios todavía/);
  assert.doesNotMatch(dialog.textContent,/Quiero mantener mi momento tranquilo/);
  const api=w.SPM_VITALITY_CHECKPOINT;
  const rows=await api.readRows('user-a:plan-a',28);
  assert.equal(api.report(rows,28,false),'');
  const final=api.report(rows,28,true);
  assert.match(final,/3 · Firmeza que permite penetrar/);
  assert.match(final,/Reconozco mi respuesta/);
  assert.match(final,/Quiero mantener mi momento tranquilo/);
  assert.doesNotMatch(final,/No convertir esta medida/);
  assert.doesNotMatch(dialog.textContent,/No convertir esta medida|Rigidez incompleta|Rigidez insuficiente/);
  assert.equal(dialog.querySelector('input,textarea,form'),null);assert.equal(h.writes,0);assert.equal(JSON.stringify(daily),before);
 }finally{h.dom.window.close();}
});

test('scope changes invalidate delayed reads while shared resources and other products retain their original behavior',async()=>{
 const h=harness(),{w}=h;
 try{
  let resolve;
  h.setReader(()=>new Promise(done=>{resolve=done;}));
  const pending=w.SPM_RESOURCES.open('history',28);
  h.setContext({userId:'user-b',planId:'plan-b'});
  assert.equal(w.document.querySelector('[data-vitality-evolution]'),null);
  resolve([{day_number:14,metadata:make(14,3,'Private old account')}]);
  assert.equal(await pending,false);assert.doesNotMatch(w.document.body.textContent,/Private old account/);
  h.setReader(null);h.setRecords([]);
  w.document.querySelector('#srHub [data-sr-open="confidence"]').click();
  assert.match(w.document.querySelector('.sr-dialog').textContent,/Mi confianza y mis respuestas/);
  w.document.querySelector('.sr-dialog [data-sr-open="history"]').click();await settle();
  assert.equal(w.document.querySelector('.sr-dialog'),null);
  assert.match(w.document.querySelector('[data-vitality-evolution]').textContent,/sin seguimiento guardado/);
  h.setContext({productKey:'elite'});
  assert.equal(w.document.querySelector('[data-vitality-evolution]'),null);
  const hub=w.document.querySelector('#srHub');
  assert.equal(hub.querySelector('.sr-kicker').textContent,'SPM Premium');
  assert.equal(hub.querySelector('[data-sr-open="response"]').hidden,false);
  hub.querySelector('[data-sr-open="history"]').click();
  assert.ok(w.document.querySelector('.sr-dialog'));assert.match(w.document.querySelector('.sr-dialog').textContent,/EHS · 1–4/);
  assert.equal(w.document.querySelector('[data-vitality-evolution]'),null);assert.equal(h.writes,0);
 }finally{h.dom.window.close();}
});
