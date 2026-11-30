const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {JSDOM}=require('../labs/desire/node_modules/jsdom');
const source=fs.readFileSync(path.join(__dirname,'../premium-v2/pelvic-module-rebuild-v2.js'),'utf8');
const settle=()=>new Promise(resolve=>setImmediate(resolve));
function setup(){
 const dom=new JSDOM('<body></body>',{url:'https://spm.test/premium-v2/live.html',runScripts:'outside-only',pretendToBeVisual:true}),w=dom.window;
 let context={userId:'qa',planId:'plan',day:2},restriction='ready',fail=false,tick=null,closes=0;
 const writes=[],results=[],audioEvents=[];
 w.SPM_RESOURCE_CONTEXT=()=>context;
 w.SPM_SAVE_MODULE=async value=>{if(fail)throw Error('save failed');writes.push(value);return {ok:true};};
 w.setInterval=fn=>{tick=fn;return 1;};w.clearInterval=()=>{tick=null;};
 w.speechSynthesis={cancel(){},speak(){}};w.SpeechSynthesisUtterance=function(text){this.text=text;};
 w.Audio=function(){return {src:'',currentTime:0,play(){audioEvents.push('play:'+this.src);return Promise.resolve()},pause(){audioEvents.push('pause')}};};
 w.eval(require('./helpers/device-voice-fixture.cjs').read('premium-v2/device-voice-v1.js'));w.eval(source);w.document.dispatchEvent(new w.Event('DOMContentLoaded'));
 const options={origin:'dailyPlan',intent:'scheduled',activityId:'support-pelvic',readiness:()=>restriction,onResult:r=>{results.push(r);return true;},onClose:()=>closes++};
 const open=()=>w.SPM_PELVIC_V2.open(options);
 const select=step=>w.document.querySelector('[data-step="'+step+'"]').click();
 const complete=()=>{select(5);w.document.querySelector('#pv2Start').click();for(let i=0;i<420;i++){const current=tick;if(!current)break;current();}};
 return {w,writes,results,audioEvents,open,select,complete,closes:()=>closes,setFail:x=>{fail=x;},setRestriction:x=>{restriction=x;},setContext:x=>{context=x;},tick:()=>tick?.(),close:()=>w.close()};
}
test('reading or navigating to the last screen cannot register strength',async()=>{
 const h=setup();try{
  assert.equal(h.open(),true);h.select(6);h.w.document.querySelector('#pv2Next').click();await settle();
  assert.equal(h.w.document.querySelector('#spmPelvicV2').hidden,true);
  assert.equal(h.writes.length,0);assert.equal(h.results.length,0);
  assert.equal(h.closes(),1,'returns to daily callback without saving an incomplete series');
 }finally{h.close();}
});
test('only a completed real sequence with acknowledged save emits the fresh scoped result',async()=>{
 const h=setup();try{
  h.open();h.complete();assert.equal(h.w.document.querySelector('#pv2Phase').textContent,'COMPLETADO');
  assert.equal(h.writes.length,0);assert.equal(h.results.length,0,'the timer does not save by itself');
  h.setFail(true);h.w.document.querySelector('#pv2Save').click();await settle();
  assert.equal(h.writes.length,0);assert.equal(h.results.length,0);assert.match(h.w.document.body.textContent,/No se pudo guardar/);
  h.setFail(false);h.w.document.querySelector('#pv2Save').click();await settle();
  assert.equal(h.writes.length,1);assert.equal(h.results.length,1);
  assert.equal(h.writes[0].metadata.guided_completed,true);
  assert.equal(h.results[0].source,'pelvic-classic-v2');assert.equal(h.results[0].activityId,'support-pelvic');assert.equal(h.results[0].intent,'scheduled');assert.equal(h.results[0].day,2);assert.ok(Date.parse(h.results[0].at));
  assert.match(h.w.document.body.textContent,/Entrenamiento guardado/);
 }finally{h.close();}
});
test('pause, invalid readiness and a changed account cannot emit a completion',async()=>{
 const h=setup();try{
  h.open();h.select(5);h.w.document.querySelector('#pv2Start').click();h.tick();
  h.w.document.querySelector('#pv2Start').click();for(let i=0;i<500;i++)h.tick();
  assert.equal(h.w.document.querySelector('#pv2Phase').textContent,'CONTRAE');assert.equal(h.results.length,0);
  h.setRestriction('relax');h.w.SPM_PELVIC_V2.close();assert.equal(h.open(),false);
  h.setRestriction('ready');h.open();h.complete();h.setContext({userId:'another',planId:'other',day:2});
  h.w.document.querySelector('#pv2Save').click();await settle();assert.equal(h.writes.length,0);assert.equal(h.results.length,0);
 }finally{h.close();}
});

test('the original seven-step strength program uses premium posture images and a visual technique guide',()=>{
 const h=setup();try{
  assert.equal(h.open(),true);
  assert.equal(h.w.document.querySelectorAll('[data-step]').length,7);
  h.select(2);
  assert.match(h.w.document.querySelector('.pv2-cover-crop img').getAttribute('alt'),/Posición inicial/);
  assert.equal(h.w.document.querySelectorAll('[data-pv2-position]').length,2);
  h.w.document.querySelector('[data-pv2-position="seated"]').click();
  assert.equal(h.w.document.querySelector('[data-pv2-position="seated"]').getAttribute('aria-pressed'),'true');
  assert.match(h.w.document.querySelector('[data-pv2-position="seated"] img').getAttribute('src'),/assets\/pelvic\/postures\/seated\.webp/);
  h.select(4);
  assert.equal(h.w.document.querySelectorAll('[data-pv2-technique]').length,2);
  h.w.document.querySelector('[data-pv2-technique="contract"]').click();
  assert.match(h.w.document.querySelector('.pv2-technique-status').textContent,/elevar suavemente/);
  h.w.document.querySelector('[data-pv2-technique="relax"]').click();
  assert.match(h.w.document.querySelector('.pv2-technique-status').textContent,/reposo/);
  assert.equal(h.results.length,0,'learning pages cannot complete strength');
 }finally{h.close()}
});
test('the strength timer displays real contraction, release and rest stages but never completes on reading',()=>{
 const h=setup();try{
  h.open();h.select(5);
  assert.ok(h.w.document.querySelector('#pv2VisualCue'));
  assert.ok(h.w.document.querySelector('#pv2CueToggle'));
  assert.equal(h.w.document.querySelector('#pv2CueToggle').getAttribute('aria-pressed'),'false');
  h.w.document.querySelector('#pv2Start').click();
  assert.equal(h.w.document.querySelector('[data-pv2-state="CONTRAE"]').classList.contains('on'),true);
  for(let i=0;i<5;i++)h.tick();
  assert.equal(h.w.document.querySelector('#pv2Phase').textContent,'RELAJA');
  assert.equal(h.w.document.querySelector('[data-pv2-state="RELAJA"]').classList.contains('on'),true);
  h.w.document.querySelector('#pv2Start').click();
  for(let i=0;i<30;i++)h.tick();
  assert.equal(h.results.length,0);
  assert.equal(h.writes.length,0);
 }finally{h.close()}
});

// The final step is a navigation action, not a false exercise completion.
test('premium step buttons show the active/completed state with readable mobile labels',()=>{
 const h=setup();try{
  h.open();const nav=h.w.document.querySelector('.pv2-progress');
  assert.equal(nav.querySelectorAll('.pv2-step').length,7);
  h.select(3);assert.equal(nav.querySelector('[aria-current="step"]').dataset.step,'3');
  assert.equal(nav.querySelectorAll('.pv2-step.done').length,3);
  assert.match(h.w.document.head.textContent,/white-space:normal/);
  h.select(6);assert.match(h.w.document.querySelector('#pv2Next').textContent,/Finalizar y volver a mi día/);
 }finally{h.close();}
});
test('final button saves a completed sequence then returns to the assigned day',async()=>{
 const h=setup();try{
  h.open();h.complete();h.select(6);h.w.document.querySelector('#pv2Next').click();await settle();
  assert.equal(h.writes.length,1);assert.equal(h.results.length,1);assert.equal(h.closes(),1);
  assert.equal(h.w.document.querySelector('#spmPelvicV2').hidden,true);
 }finally{h.close();}
});
test('final button keeps the session open and retries after a failed save',async()=>{
 const h=setup();try{
  h.open();h.complete();h.select(6);h.setFail(true);
  h.w.document.querySelector('#pv2Next').click();await settle();
  assert.equal(h.w.document.querySelector('#spmPelvicV2').hidden,false);
  assert.equal(h.writes.length,0);assert.equal(h.closes(),0);
  assert.match(h.w.document.querySelector('.pv2-save-status').textContent,/No se pudo guardar/);
  h.setFail(false);h.w.document.querySelector('#pv2Next').click();await settle();
  assert.equal(h.w.document.querySelector('#spmPelvicV2').hidden,true);
  assert.equal(h.writes.length,1);assert.equal(h.results.length,1);assert.equal(h.closes(),1);
 }finally{h.close();}
});

test('page 1/7 displays only the cropped white SPM artwork and keeps spoken guidance',()=>{
 const h=setup();try{
  h.open();
  const page=h.w.document.querySelector('.pv2-main');
  assert.equal(page.classList.contains('pv2-cover-page'),true);
  assert.equal(page.querySelectorAll('.pv2-cover-crop img').length,1);
  assert.match(page.querySelector('.pv2-cover-crop img').getAttribute('src'),/8c01592d-7a59-434e-a0b6-11a7497a0b0d/);
  assert.equal(page.querySelectorAll('.pv2-card,.pv2-info,.pv2-title,.pv2-lead').length,0);
  const audio=page.querySelector('.pv2-cover-audio');assert.ok(audio);
  assert.match(audio.getAttribute('aria-label'),/Escuchar explicación y recomendaciones/);
  const speech=[];h.w.speechSynthesis.speak=utterance=>speech.push(utterance.text);
  audio.click();assert.equal(speech.length,1);assert.match(speech[0],/piso pélvico masculino/);
  h.select(1);
  assert.equal(page.classList.contains('pv2-cover-page'),true);
  assert.ok(page.querySelector('.pv2-cover-crop'));
  assert.equal(page.querySelectorAll('.pv2-card').length,0,'educational step two remains a single white image');
  assert.match(page.querySelector('.pv2-cover-crop img').getAttribute('alt'),/Identifica los músculos/);
  h.select(0);assert.ok(page.querySelector('.pv2-cover-crop'));
  assert.ok(h.w.document.head.textContent.includes('pv2-meter-track'));
 }finally{h.close();}
});

test('seven distinct SPM posters each carry the full step audio and a real progress meter',()=>{
 const h=setup();try{
  h.open();
  const expected=[14,28,43,57,71,86,100];
  const images=['8c01592d','88248104','c06c0c2c','3ff4df78','841613f3','653bbcb2','dd8b7cf0'];
  for(let i=0;i<7;i++){
   h.select(i);
   const page=h.w.document.querySelector('.pv2-main');
   assert.ok(page.classList.contains('pv2-cover-page'));
   const poster=page.querySelector('.pv2-cover-crop img');
   assert.match(poster.getAttribute('src'),new RegExp(images[i]));
   assert.equal(h.w.document.querySelector('#pv2MeterLabel').textContent,'Paso '+(i+1)+' de 7');
   assert.equal(h.w.document.querySelector('#pv2MeterValue').textContent,expected[i]+'%');
   assert.equal(h.w.document.querySelector('#pv2MeterFill').style.width,expected[i]+'%');
   assert.equal(Number(h.w.document.querySelector('.pv2-meter-track').getAttribute('aria-valuenow')),i+1);
   const audio=page.querySelector('.pv2-cover-audio');
   assert.ok(audio);assert.ok(audio.dataset.say.length>250);
   assert.match(audio.dataset.say,/\S.{200,}/,'each step has substantive spoken guidance');
   assert.ok(page.querySelector('.pv2-transcript').textContent.length>100);
  }
  assert.equal(h.w.document.querySelectorAll('.pv2-step').length,7);
  assert.equal(h.w.document.querySelector('[data-step="6"]').getAttribute('aria-label').includes('paso 7'),true);
 }finally{h.close();}
});
test('posture, visual comparison, timer, and safe closing remain interactive below the white posters',()=>{
 const h=setup();try{
  h.open();
  h.select(2);assert.equal(h.w.document.querySelectorAll('[data-pv2-position]').length,2);
  h.select(4);assert.equal(h.w.document.querySelectorAll('[data-pv2-technique]').length,2);
  h.select(5);assert.ok(h.w.document.querySelector('#pv2Start'));assert.ok(h.w.document.querySelector('#pv2CueToggle'));
  assert.equal(h.w.document.querySelectorAll('.pv2-cover-extras .pv2-image').length,1);
  h.select(6);assert.match(h.w.document.querySelector('.pv2-protocol').textContent,/dos sesiones semanales/);
  assert.equal(h.results.length,0);
  h.w.document.querySelector('#pv2Next').click();assert.equal(h.w.document.querySelector('#spmPelvicV2').hidden,true);
  assert.equal(h.writes.length,0);
 }finally{h.close();}
});

test('original unboxed speaker pulses and toggles on every page',()=>{
 const h=setup();try{
  h.open();
  const css=h.w.document.head.textContent;
  assert.match(css,/pv2SpeakerPulse/);assert.match(css,/pv2SpeakerHalo/);assert.doesNotMatch(css,/pv2VoiceBounce/);
  for(let i=0;i<7;i++){
   h.select(i);const b=h.w.document.querySelector('.pv2-cover-audio');
   assert.ok(b);assert.doesNotMatch(b.textContent,/TOCA PARA ESCUCHAR/);
   assert.ok(b.querySelector('.pv2-audio-glyph svg'));
   assert.equal(b.getAttribute('aria-pressed'),'false');
  }
  const b=h.w.document.querySelector('.pv2-cover-audio');
  b.click();assert.equal(b.classList.contains('on'),true);assert.equal(b.getAttribute('aria-pressed'),'true');
  b.click();assert.equal(b.classList.contains('on'),false);assert.equal(b.getAttribute('aria-pressed'),'false');
 }finally{h.close();}
});
test('Iniciar uses the standard voice for a cue; pause, resume and mute leave records unchanged',()=>{
 const h=setup();try{
  const spoken=[];let canceled=0;
  h.w.speechSynthesis.speak=u=>{spoken.push(u);u.onstart?.();};h.w.speechSynthesis.cancel=()=>{canceled++;};
  h.open();h.select(5);assert.equal(spoken.length,0);
  const start=h.w.document.querySelector('#pv2Start'),toggle=h.w.document.querySelector('#pv2CueToggle');
  assert.equal(toggle.getAttribute('aria-pressed'),'false');start.click();assert.equal(spoken.length,0,'starting the timer does not opt in to speech');toggle.click();assert.equal(toggle.getAttribute('aria-pressed'),'true');
  assert.equal(spoken.at(-1).text,'Contrae.');assert.equal(spoken.at(-1).lang,'es-CO');assert.ok(!spoken.at(-1).voice);
  assert.equal(h.w.document.querySelector('#pv2Phase').textContent,'CONTRAE');
  let before=canceled;start.click();assert.equal(h.w.document.querySelector('#pv2Start').textContent,'Iniciar');assert.ok(canceled>before);
  start.click();assert.equal(spoken.length,2);before=canceled;toggle.click();
  assert.equal(toggle.getAttribute('aria-pressed'),'false');assert.ok(canceled>before);
  assert.ok(!h.audioEvents.some(x=>x.startsWith('play:')),'no historical recording is used');
  h.w.document.querySelector('#pv2Reset').click();assert.equal(h.writes.length,0);assert.equal(h.results.length,0);
 }finally{h.close();}
});
test('final white poster cannot show baked legacy navigation in the visible crop and real controls fit',()=>{
 const h=setup();try{
  h.open();h.select(6);
  const crop=h.w.document.querySelector('.pv2-cover-crop'),style=crop.getAttribute('style');
  assert.match(style,/741 \/ 1040/);
  assert.ok(h.w.document.querySelector('.pv2-nav'));
  const css=h.w.document.head.textContent;
  const nav=h.w.document.querySelector('.pv2-nav');
  assert.equal(h.w.getComputedStyle(nav).position,'static');
  assert.equal(h.w.document.querySelector('.pv2-main').nextElementSibling,nav);
  assert.match(css,/#pv2Prev,#spmPelvicV2 #pv2Next\s*\{/);assert.match(css,/box-sizing:border-box;min-width:0;max-width:none;width:100%/);
  assert.equal(h.w.document.querySelectorAll('#pv2Prev').length,1);
  assert.equal(h.w.document.querySelectorAll('#pv2Next').length,1);
 }finally{h.close();}
});
