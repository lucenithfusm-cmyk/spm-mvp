'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {JSDOM}=require('jsdom');
const checkpoint=require('../premium-v2/vitality/checkpoint.js');
const ROOT=path.resolve(__dirname,'../premium-v2');
const make=(day,value,note='')=>checkpoint.createRecord(day,{metrics:Object.fromEntries(checkpoint.FIELDS.map(([key])=>[key,value])),reflection:note,continuity:''});
const settle=()=>new Promise(resolve=>setImmediate(resolve));
function harness(day=14){
 const dom=new JSDOM('<!doctype html><html><head></head><body><div id="plan"></div><button id="outside-response" data-sr-open="response">Outside hub</button></body></html>',{url:'https://vitality.example.test/',runScripts:'outside-only',pretendToBeVisual:true});
 const w=dom.window;
 w.HTMLDialogElement.prototype.showModal=function(){this.open=true;};
 w.HTMLDialogElement.prototype.close=function(){this.open=false;};
 w.IntersectionObserver=class{observe(){}unobserve(){}disconnect(){}};
 let context={productKey:'vitality',primary:'erection',userId:'user-a',planId:'plan-a',day,safety:'none',answers:{},flags:[],completed:[]};
 let records=[],reader=null,writes=0;const scopes=[];
 w.SPM_RESOURCE_CONTEXT=()=>context;
 w.SPM_DAILY_RECORDS={readCheckpoints:async scope=>{scopes.push(scope);return reader?reader(scope):records;},save:async()=>{writes++;throw Error('Report cannot save.');}};
 w.SPM_RESOURCE_RECORDS={read:async()=>[],save:async()=>{writes++;throw Error('Report cannot save.');}};
 for(const file of ['spm-resources-content.js','spm-resources.js','vitality/checkpoint.js','vitality/library.js'])w.eval(fs.readFileSync(path.join(ROOT,file),'utf8'));
 w.SPM_RESOURCES.refresh();w.SPM_VITALITY_LIBRARY.refresh();
 return {w,dom,scopes,get context(){return context;},get writes(){return writes;},setContext(value){context={...context,...value};w.dispatchEvent(new w.Event('spm:resourcecontext'));},setRecords(value){records=value;},setReader(value){reader=value;}};
}

test('Mi evolución intercepts the real legacy listener and shows only saved Vitality checkpoints at days 14 and 28',async()=>{
 const h=harness(),{w}=h;
 try{
  const rows=[{day_number:1,metadata:make(1,0)},{day_number:14,metadata:make(14,null,'Revisión intermedia real')},{day_number:28,metadata:make(28,4,'Registro final real')}];
  h.setRecords(rows);const before=JSON.stringify({context:h.context,rows});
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
  assert.match(dialog.textContent,/Día 28: aún no corresponde/);assert.match(dialog.textContent,/Revisión intermedia real/);
  assert.doesNotMatch(dialog.textContent,/Registro final real|Felicitaciones|completaste|EHS|Performance Map|eyaculatorio/i);
  assert.equal(dialog.querySelector('input,textarea,form,[data-vitality-forward]'),null,'report is read-only');
  assert.equal(JSON.stringify({context:h.context,rows}),before);assert.equal(h.writes,0);
  dialog.querySelector('[data-vitality-evolution-close]').click();
  h.setContext({day:28});
  await w.SPM_RESOURCES.open('history',1); // An old link cannot substitute its day.
  dialog=w.document.querySelector('[data-vitality-evolution]');
  assert.match(dialog.textContent,/SPM VITALITY · DÍA 28/);assert.match(dialog.textContent,/4 · Erección completa/);assert.match(dialog.textContent,/Registro final real/);
  assert.doesNotMatch(dialog.textContent,/Felicitaciones|completaste|aún no corresponde/i);
  assert.deepEqual(h.scopes,['user-a:plan-a','user-a:plan-a']);assert.deepEqual(h.context.completed,[]);assert.equal(h.writes,0);
 }finally{h.dom.window.close();}
});

test('missing, future and incompatible records stay honest and library reports exist on every actual day',()=>{
 for(let day=1;day<=28;day++){
  const html=checkpoint.historyReport({},day);
  assert.match(html,new RegExp('SPM VITALITY · DÍA '+day+'<'));
  assert.match(html,/sin seguimiento guardado/);assert.doesNotMatch(html,/Felicitaciones|completaste/i);
 }
 const future=make(18,3,'Not yet submitted');
 const html=checkpoint.historyReport({1:{...make(1,4),vitalityAssessment:undefined},14:future,28:make(28,4,'Future final')},14);
 assert.match(html,/Día 1: sin seguimiento guardado/);assert.match(html,/Día 14: sin seguimiento guardado/);
 assert.doesNotMatch(html,/4 · Erección completa|Not yet submitted|Future final/);
});

test('scope changes invalidate delayed reads while shared resources and other products retain their original behavior',async()=>{
 const h=harness(),{w}=h;
 try{
  let resolve;
  h.setReader(()=>new Promise(done=>{resolve=done;}));
  const pending=w.SPM_RESOURCES.open('history',28);
  h.setContext({userId:'user-b',planId:'plan-b'});
  assert.equal(w.document.querySelector('[data-vitality-evolution]'),null);
  resolve([{day_number:1,metadata:make(1,3,'Private old account')}]);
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
