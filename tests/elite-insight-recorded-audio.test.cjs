'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {JSDOM}=require('jsdom');
const root=path.resolve(__dirname,'..');
const source=fs.readFileSync(path.join(root,'premium-v2/elite/elite-insights-v2.js'),'utf8');
const settle=()=>new Promise(resolve=>setImmediate(resolve));
function harness(){
 const dom=new JSDOM('<html lang="es"><head></head><body></body></html>',{url:'https://example.test/premium-v2/elite/insights-review.html',runScripts:'outside-only',pretendToBeVisual:true});
 const w=dom.window,$=q=>w.document.querySelector(q);
 const states=new WeakMap(),plays=[],paused=[],loads=[],outcomes=[];
 let inGesture=false;
 const nativeSrc=Object.getOwnPropertyDescriptor(w.HTMLMediaElement.prototype,'src');
 const state=element=>{if(!states.has(element))states.set(element,{paused:true,error:null});return states.get(element);};
 Object.defineProperty(w.HTMLMediaElement.prototype,'src',{
   configurable:true,get(){return nativeSrc.get.call(this);},
   set(src){nativeSrc.set.call(this,src);state(this).error=null;state(this).paused=true;}
 });
 Object.defineProperty(w.HTMLMediaElement.prototype,'paused',{configurable:true,get(){return state(this).paused;}});
 Object.defineProperty(w.HTMLMediaElement.prototype,'error',{configurable:true,get(){return state(this).error;}});
 w.HTMLMediaElement.prototype.load=function(){state(this).paused=true;state(this).error=null;loads.push(this.src);};
 w.HTMLMediaElement.prototype.pause=function(){state(this).paused=true;paused.push(this);};
 w.HTMLMediaElement.prototype.play=function(){
   const outcome=state(this).error?.code===4?'NotSupportedError':outcomes.shift()||'allow';
   const current={media:this,src:this.src,gesture:inGesture,outcome};
   plays.push(current);
   if(outcome==='NotAllowedError'||outcome==='NotSupportedError'){
     if(outcome==='NotSupportedError')state(this).error={code:4};
     state(this).paused=true;
     return Promise.reject(new w.DOMException(outcome,outcome));
   }
   state(this).paused=false;
   if(outcome==='pending')return new Promise((resolve,reject)=>{current.resolve=resolve;current.reject=reject;});
   this.dispatchEvent(new w.Event('playing'));
   return Promise.resolve();
 };
 w.eval(source);
 const gesture=fn=>{inGesture=true;try{return fn();}finally{inGesture=false;}};
 const flow=w.SPM_ELITE_INSIGHTS,preview=w.SPM_ELITE_INSIGHTS_PREVIEW;
 return {w,$,flow,preview,gesture,plays,paused,loads,outcomes,close:()=>{flow.reset();dom.window.close();}};
}
function first(h){
 let advances=0;
 for(let i=1;i<=6;i++)h.gesture(()=>h.flow.advance('q'+i,()=>advances++,{total:42,isLast:false}));
 assert.equal(h.$('.spmEliteInsightOverlay')?.querySelector('.spmEliteInsightTitle').textContent,'Conocerte es el primer avance');
 assert.equal(advances,5);
 return ()=>advances;
}
test('eight Deep MP3 files are distinct, original and self-hosted',()=>{
 const manifest=fs.readFileSync(path.join(root,'premium-v2/elite/elite-insights-v2.js'),'utf8');
 const mp3=Array.from(manifest.matchAll(/"audio":"([^"]+)"/g),v=>v[1]);
 assert.equal(mp3.length,8);
 for(let i=1;i<=8;i++){
   const id=String(i).padStart(2,'0');
   const pathToAudio=path.join(root,'premium-v2/elite/assets/insights/elite-insight-'+id+'-deep.mp3');
   const bytes=fs.readFileSync(pathToAudio);
   assert.ok(bytes.length>200000);
   assert.match(mp3[i-1],new RegExp('elite-insight-'+id+'-deep\\.mp3$'));
   assert.ok(bytes[0]===0xff||bytes.subarray(0,3).toString()==='ID3');
 }
});
test('first insight plays immediately; image and audio never navigate',async()=>{
 const h=harness();
 try{
  const advanced=first(h);
  assert.equal(h.plays.length,1);assert.equal(h.plays[0].gesture,true);
  const host=h.$('.spmEliteInsightOverlay');
  host.querySelector('.spmEliteInsightImage').click();
  assert.equal(advanced(),5);
  h.gesture(()=>host.querySelector('.spmEliteInsightListen').click());
  await settle();assert.equal(advanced(),5);
  h.gesture(()=>host.querySelector('.spmEliteInsightListen').click());
  assert.equal(advanced(),5);
  const audio=h.plays[0].media;
  audio.dispatchEvent(new h.w.Event('ended'));
  assert.equal(advanced(),5);
  assert.ok(host.isConnected);
  h.gesture(()=>host.querySelector('.spmEliteInsightContinue').click());
  assert.equal(advanced(),6);
  assert.equal(h.$('.spmEliteInsightOverlay'),null);
 }finally{h.close();}
});
test('autoplay refusal displays a direct Play retry without advancing',async()=>{
 const h=harness();
 try{
  h.outcomes.push('NotAllowedError');
  const advanced=first(h);
  await settle();
  assert.equal(advanced(),5);assert.equal(h.plays.length,1);
  assert.match(h.$('.spmEliteInsightStatus').textContent,/Pulsa Escuchar/);
  h.gesture(()=>h.$('.spmEliteInsightListen').click());
  await settle();
  assert.equal(h.plays.length,2);
  assert.equal(h.plays[1].gesture,true);
  assert.equal(h.$('.spmEliteInsightListen').getAttribute('aria-pressed'),'true');
  assert.equal(advanced(),5);
 }finally{h.close();}
});
test('a corrupted media source resets via load and can retry, without dismissing insight',async()=>{
 const h=harness();
 try{
  h.outcomes.push('NotSupportedError');
  const advanced=first(h);await settle();
  assert.equal(advanced(),5);
  h.gesture(()=>h.$('.spmEliteInsightListen').click());
  await settle();
  assert.equal(h.plays.length,2);
  assert.equal(h.plays[1].media.error,null);
  assert.equal(h.$('.spmEliteInsightListen').getAttribute('aria-pressed'),'true');
  assert.equal(advanced(),5);
 }finally{h.close();}
});
test('late audio promise cannot revive a reset overlay or alter the next one',async()=>{
 const h=harness();
 try{
  h.outcomes.push('pending');
  const advanced=first(h),attempt=h.plays[0];
  const removed=h.$('.spmEliteInsightContinue');
  h.flow.reset();
  assert.equal(attempt.media.paused,true);
  assert.equal(h.$('.spmEliteInsightOverlay'),null);
  removed.click();assert.equal(advanced(),5);
  h.gesture(()=>h.preview.open(3));
  const next=h.$('.spmEliteInsightOverlay');
  assert.ok(next);
  h.gesture(()=>h.$('.spmEliteInsightListen').click());
  const status=h.$('.spmEliteInsightStatus').textContent;
  attempt.resolve();await settle();
  assert.equal(h.$('.spmEliteInsightOverlay'),next);
  assert.equal(h.$('.spmEliteInsightStatus').textContent,status);
  assert.equal(advanced(),5);
 }finally{h.close();}
});
