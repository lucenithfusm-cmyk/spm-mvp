'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const {createHash}=require('node:crypto');
const path=require('node:path');
const {JSDOM}=require('jsdom');
const root=path.resolve(__dirname,'..');
const source=fs.readFileSync(path.join(root,'premium-v2/elite/elite-insights-v2.js'),'utf8');
const settle=()=>new Promise(resolve=>setImmediate(resolve));
const activeSource=fs.readFileSync(path.join(root,'premium-v2/elite/pausas/elite-insights-v2.js'),'utf8');
const {items}=require('../premium-v2/elite/pausas/film.js');
function harness(cinema=false){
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
 if(cinema){
   // Force visual fallback: the recording and manual controls must still work.
   w.film={items,ready:async()=>{throw Error('image unavailable');}};
   w.HTMLCanvasElement.prototype.getContext=()=>null;
   Object.defineProperty(w.document,'currentScript',{value:{src:new URL('./pausas/elite-insights-v2.js?v=elite16final',w.location.href).href}});
   w.eval(activeSource);
 }else w.eval(source);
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
test('approved film · SHA-256 hashes match all eight original Deep MP3 recordings',()=>{
 const approved=[
  "ab44ec03908bec47528e68de60010ab365f1cf57c84721958e9bc319bb4d433b",
  "a2d7692a4f8ce02beaf0b4e020f133eb2909119170fbb3b5aa7d766d0ad7dd40",
  "4162626abe1af1467ec562fc1a7020ac16adfbfac36328f90dfc53c1c2340503",
  "348ea879ffe05baab222ef4769e367b47c0ee4a337d44abc2671a3fe971eb876",
  "349a7efccef5915c051cd2ab784b5a4ab532715ce8b3bc7130d161d64e1a0efd",
  "43ec9cf4e376f2012e1f397875312674a85d9fa4006b031230b32a06f2550b20",
  "fff96dec340060058864a29cb968cea63a63dbb5b923d859894710f9c2191323",
  "c62b0af3493db77cf6035ac12fda678535016d00601ab64200e3ee2f03259d92"
];
 assert.equal(new Set(approved).size,8);
 assert.equal(items.length,8);
 for(let i=1;i<=8;i++){
   const id=String(i).padStart(2,'0');
   const pathToAudio=path.join(root,'premium-v2/elite/pausas/audio',items[i-1].file);
   assert.equal(items[i-1].file,'SPM_Insight_'+id+'_Deep.mp3');
   const bytes=fs.readFileSync(pathToAudio);
   assert.ok(bytes.length>200000);
   assert.equal(createHash('sha256').update(bytes).digest('hex'),approved[i-1]);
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

function firstFilm(h){
 let advances=0;
 for(let i=1;i<=6;i++)h.gesture(()=>h.flow.advance('q'+i,()=>advances++,{total:42,isLast:false}));
 assert.equal(h.$('.pauseScreen')?.getAttribute('aria-label'),items[0].title);
 assert.equal(advances,5);
 assert.equal(h.plays.at(-1).gesture,true);
 assert.equal(h.plays.at(-1).src,'https://example.test/premium-v2/elite/pausas/audio/SPM_Insight_01_Deep.mp3');
 return ()=>advances;
}

for(const failure of ['NotAllowedError','NotSupportedError']){
 test('approved recording · retry '+failure+' without advancing, even when imagery fails',async()=>{
   const h=harness(true);
   try{
     h.outcomes.push(failure);
     const advanced=firstFilm(h);
     await settle();
     assert.equal(advanced(),5);
     assert.equal(h.$('.pauseFallback').hidden,false);
     assert.equal(h.$('.pauseFallback span').textContent,items[0].audio);
     assert.equal(h.$('.pauseNote').hidden,false);
     assert.match(h.$('.pauseNote').textContent,/Toca reproducir/);
     assert.equal(h.$('.pauseToggle').dataset.state,'play');
     const initial=h.loads.length;
     h.gesture(()=>h.$('.pauseToggle').click());
     await settle();
     assert.equal(h.plays.length,2);
     assert.ok(h.plays[1].gesture);
     assert.equal(h.plays[1].media,h.plays[0].media);
     assert.equal(h.plays[1].media.error,null);
     assert.equal(h.loads.length,initial+(failure==='NotSupportedError'?1:0));
     assert.equal(h.$('.pauseToggle').dataset.state,'pause');
     assert.equal(h.$('.pauseNote').hidden,true);
     const slider=h.$('.pauseAudio input');
     slider.value=500;slider.dispatchEvent(new h.w.Event('input'));
     assert.equal(h.plays[1].media.currentTime,items[0].duration/2);
     h.plays[1].media.dispatchEvent(new h.w.Event('ended'));
     assert.equal(advanced(),5);
     const next=h.$('.pauseContinue');
     next.click();next.click();
     assert.equal(advanced(),6);
     assert.equal(h.$('.pauseScreen'),null);
   }finally{h.close();}
 });
}
test('approved recording · stale playback failure cannot revive the previous pause',async()=>{
 const h=harness(true);
 try{
   h.outcomes.push('pending');
   const firstDone=firstFilm(h),old=h.plays[0],removed=h.$('.pauseContinue');
   h.flow.reset();
   assert.equal(old.media.paused,true);
   assert.equal(h.$('.pauseScreen'),null);
   const secondDone=firstFilm(h),active=h.$('.pauseScreen');
   removed.click();
   old.reject(new h.w.DOMException('Late refusal','NotAllowedError'));
   await settle();
   assert.equal(firstDone(),5);
   assert.equal(secondDone(),5);
   assert.equal(h.$('.pauseScreen'),active);
   assert.equal(h.$('.pauseNote').hidden,true);
   assert.equal(h.$('.pauseToggle').dataset.state,'pause');
   h.w.dispatchEvent(new h.w.Event('pagehide'));
   assert.equal(h.plays[1].media.paused,true);
 }finally{h.close();}
});
