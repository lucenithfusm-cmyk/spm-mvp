'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const {JSDOM,VirtualConsole}=require('jsdom');
const ROOT=path.resolve(__dirname,'..');
const read=p=>fs.readFileSync(path.join(ROOT,'premium-v2',p),'utf8');
const tick=()=>new Promise(resolve=>setTimeout(resolve,30));
async function harness(day=18){
 const virtual=new VirtualConsole();
 const dom=new JSDOM('<!doctype html><head><base href="/premium-v2/"></head><body><main id="plan"></main></body>',{url:'https://vitality.test/premium-v2/vitality/review.html',runScripts:'outside-only',pretendToBeVisual:true,virtualConsole:virtual}),w=dom.window;
 const observers=[],Observer=w.MutationObserver;
 w.MutationObserver=class extends Observer{constructor(fn){super(fn);observers.push(this);}};
 w.HTMLElement.prototype.scrollIntoView=function(){};
 w.HTMLMediaElement.prototype.pause=function(){};w.HTMLMediaElement.prototype.load=function(){};w.HTMLMediaElement.prototype.play=async function(){};
 w.HTMLDialogElement.prototype.showModal=function(){this.open=true;};w.HTMLDialogElement.prototype.close=function(){this.open=false;};
 w.matchMedia=()=>({matches:false,addEventListener(){},removeEventListener(){}});w.IntersectionObserver=class{observe(){}disconnect(){}unobserve(){}};
 w.fetch=async()=>({ok:false,status:401,json:async()=>({error:'sign_in_required'})});
 const c={productKey:'vitality',userId:'presentation-qa',planId:'vitality-plan',primary:'erection',secondary:'desire',motives:['erection','desire','confidence'],day,scheduleVersion:'spm-20261203-v4',answers:{},safety:'none',flags:[],checkins:[],completed:[]};
 const writes=[],records={},resourceOpens=[];
 w.SPM_RESOURCE_CONTEXT=()=>c;
 w.SPM_DAILY_RECORDS={read:async(_scope,d)=>JSON.parse(JSON.stringify(records[d]||{})),save:async(id,record,scope,d)=>{writes.push({id,record,scope,day:d});(records[d]??={})[id]=JSON.parse(JSON.stringify(record));}};
 const load=file=>vm.runInContext(read(file),dom.getInternalVMContext(),{filename:file});
 try{
  load('vitality/adapter.js');load('vitality/modules.js');
  for(const url of w.SPM_VITALITY_SCRIPTS){
   const file=url.split('?')[0];load(file);
   if(file==='program-recovery-v1.js')w.SPM_VITALITY_ADAPTER.wrapRecovery();
   if(file==='program-checkpoint-v1.js')load('vitality/checkpoint.js');
  }
 }catch(error){observers.forEach(o=>o.disconnect());w.close();throw error;}
 w.SPM_VITALITY_ADAPTER.guard();
 const originalOpen=w.SPM_RESOURCES.open;
 w.SPM_RESOURCES.open=(...args)=>{resourceOpens.push(args);return true;};
 await tick();w.SPM_DAILY_PRACTICE.open({focus:false});await tick();
 return {w,d:w.document,c,writes,records,resourceOpens,originalOpen,async day(value){c.day=value;w.dispatchEvent(new w.Event('spm:resourcecontext'));await tick();w.SPM_DAILY_PRACTICE.open({focus:false});await tick();},close(){observers.forEach(o=>o.disconnect());w.close();}};
}

test('Vitality movement days 18 and 26 use approved photographs and keep their assigned instructions and records',async()=>{
 const h=await harness();try{
  for(const [day,id,file] of [[18,'mov.07','01-caminata-cardio-moderado.jpg'],[26,'mov.09','05-bailar-y-moverte.jpg']]){
   await h.day(day);
   const a=h.w.SPM_DAILY_PRACTICE.assignments().find(a=>a.id==='wellness-movement');
   assert.equal(a.tip.id,id);assert.equal(a.tip.day,day);assert.equal(a.optional,true);
   const source=h.w.SPM_WELLNESS_DAILY_TIP_V1.TIPS.movement.find(t=>t.id===id);
   assert.deepEqual(Array.from(a.tip.steps),Array.from(source.steps));assert.equal(a.tip.body,source.body);
   assert.equal(source.image,undefined,'the shared catalog remains unchanged');
   const card=h.d.querySelector('[data-activity="wellness-movement"]'),img=card.querySelector('img');
   assert.ok(img,'movement photo on day '+day);assert.equal(img.getAttribute('src'),'assets/activity/cards-v1/'+file);
   assert.equal(img.dataset.vitalityMovementPhoto,'true');assert.match(card.textContent,new RegExp('DÍA '+day));
   assert.ok(fs.existsSync(path.join(ROOT,'premium-v2',img.getAttribute('src'))));
   assert.equal(h.w.getComputedStyle(img).aspectRatio,'16/9');assert.equal(h.w.getComputedStyle(img).objectPosition,'center top');
   card.querySelector('[data-daily-open]').click();await tick();
   const panel=h.d.querySelector('[data-wellness-session]');
   assert.equal(panel.querySelector('img').getAttribute('src'),img.getAttribute('src'));
   assert.equal(panel.querySelector('img').dataset.vitalityMovementPhoto,'true');
   assert.deepEqual(Array.from(panel.querySelectorAll('li'),li=>li.textContent),Array.from(source.steps));
   assert.equal(panel.querySelector('[data-spm-speak]').dataset.spmSpeak,source.steps.map((s,i)=>`Paso ${i+1}. ${s}`).join(' '));
   panel.querySelector('[data-wellness-library]').click();
   const link=h.resourceOpens.at(-1);assert.equal(link[0],'movement');assert.equal(link[1],day);assert.equal(link[2].activityId,source.movementId);
   panel.querySelector('[data-wellness-done]').click();await tick();
   const saved=h.writes.at(-1);assert.equal(saved.id,'wellness-movement');assert.equal(saved.day,day);assert.equal(saved.record.tipId,id);assert.equal(saved.record.assignmentId,a.assignmentId);assert.equal(saved.record.contentId,a.contentId);assert.equal(h.c.day,day);
   assert.match(h.d.querySelector('[data-activity="wellness-movement"]').textContent,/Registrada/);
  }
 }finally{h.close();}
});

test('all ten Vitality Firmeza entry buttons use the patient-facing label after the original renderer refreshes',async()=>{
 const h=await harness(1);try{
  for(const day of [1,3,6,9,12,15,18,21,24,27]){
   await h.day(day);
   const card=h.d.querySelector('[data-activity="main"]');
   assert.equal(h.w.SPM_DAILY_PRACTICE.assignments().find(a=>a.id==='main').kind,'erection');
   assert.equal(card.querySelector('[data-daily-open]').textContent,'Iniciar mi práctica','day '+day);
   assert.equal(card.querySelector('[data-daily-open]').disabled,false);
  }
  const button=h.d.querySelector('[data-activity="main"] [data-daily-open]');
  for(const label of ['Volver a abrir','Ver indicación y opciones']){button.textContent=label;h.w.SPM_VITALITY_ADAPTER.updateToday();assert.equal(button.textContent,label);}
  h.c.safety='urgent';h.w.dispatchEvent(new h.w.Event('spm:resourcecontext'));await tick();
  assert.match(h.d.querySelector('[data-activity="main"] [data-daily-open]').textContent,/Ver indicación y opciones/);
  assert.equal(h.writes.length,0);
 }finally{h.close();}
});

test('presentation additions stay within Vitality and do not bypass movement restrictions',async()=>{
 const h=await harness(26);try{
  for(const productKey of ['control','elite',undefined]){
   const plan=h.w.SPM_AGENDA.resolve({...h.c,productKey});assert.equal(plan.ok,true);
   assert.equal(plan.assignments.find(a=>a.id==='wellness-movement').tip.image,undefined);
  }
  h.c.productKey='elite';await h.day(18);
  assert.equal(h.d.querySelector('[data-activity="main"] [data-daily-open]').textContent,'Completar evaluación pendiente','Elite keeps its own assessment requirement and label');
  h.c.productKey='vitality';h.c.safety='urgent';await h.day(26);
  const card=h.d.querySelector('[data-activity="wellness-movement"]');
  assert.equal(card.querySelector('img'),null);assert.match(card.textContent,/Práctica en pausa/);
  await assert.rejects(h.w.SPM_DAILY_PRACTICE.saveActivity('wellness-movement',{confirmed:true}));
  assert.equal(h.writes.length,0);
 }finally{h.close();}
});
