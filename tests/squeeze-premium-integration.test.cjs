const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {JSDOM}=require('../labs/desire/node_modules/jsdom');
const root=path.resolve(__dirname,'..'),src=fs.readFileSync(path.join(root,'premium-v2/ejaculatory-squeeze-v1.js'),'utf8'),legacy=fs.readFileSync(path.join(root,'premium-v2/ejaculatory-control.js'),'utf8');
const wait=()=>new Promise(resolve=>setTimeout(resolve,20));
function harness(day=1){
 const dom=new JSDOM('<!doctype html><html><body></body></html>',{url:'https://spm.test/premium-v2/live.html',runScripts:'outside-only',pretendToBeVisual:true});
 const w=dom.window,ctx={userId:'qa-squeeze',planId:'ep-plan',day,primary:'ejaculation',safety:'none',flags:[],checkins:[]},saves=[],home=[];
 w.HTMLMediaElement.prototype.pause=function(){this.dataset.paused='yes'};
 w.SPM_RESOURCE_CONTEXT=()=>({...ctx});
 w.SPM_DAILY_RECORDS={async read(s,d){assert.equal(s,'qa-squeeze:ep-plan');return{}}};
 w.SPM_DAILY_PRACTICE={restricted:()=>false,assignments:()=>[{id:'main',kind:'ejaculation'}],async saveActivity(id,v,scope,d){assert.equal(scope,'qa-squeeze:ep-plan');assert.equal(d,ctx.day);saves.push({id,v,scope,d})},open(x){home.push(x)}};
 w.speechSynthesis={cancel(){},getVoices(){return[]},speak(){}};
 w.SpeechSynthesisUtterance=function(v){this.text=v};
 w.eval(require('./helpers/device-voice-fixture.cjs').read('premium-v2/device-voice-v1.js'));w.eval(src);
 const api=w.SPM_SQUEEZE_V1,host=w.document.querySelector('#spmSqueezeV1'),ui=host.shadowRoot;
 return{w,api,host,ui,ctx,saves,home,close(){api.close(false);w.close()}};
}
test('five original posters and five-second technique clip are real, independent assets',()=>{
 for(let i=1;i<=5;i++){
  const f=fs.readFileSync(path.join(root,'premium-v2/assets/ep/stop-squeeze/step-'+i+'.webp'));
  assert.ok(f.length>20000);assert.equal(f.toString('ascii',0,4),'RIFF');assert.equal(f.toString('ascii',8,12),'WEBP');
 }
 const mp4=fs.readFileSync(path.join(root,'premium-v2/assets/videos/techniques/stop-squeeze.mp4'));
 const offset=mp4.indexOf('mvhd');assert.ok(offset>0);const timescale=mp4.readUInt32BE(offset+16);
 const seconds=mp4.readUInt32BE(offset+20)/timescale;assert.ok(seconds>4.5&&seconds<6,'real MP4 duration is approximately five seconds');
 const h=harness();try{assert.deepEqual([...h.api.scheduledDays],[1,3,5,22])}finally{h.close()}
});
test('third page preserves all five source illustrations around video and fourth page offers a closed recap',()=>{
 const h=harness();try{
  assert.equal(h.api.open(1,{origin:'dailyPlan'}),true);
  assert.match(h.ui.querySelector('#stage img').src,/step-1\.webp$/);
  h.ui.querySelector('#next').click();assert.match(h.ui.querySelector('#stage img').src,/step-2\.webp$/);
  h.ui.querySelector('#next').click();
  const stage=h.ui.querySelector('#stage'),slices=stage.querySelectorAll('.squeeze-step-visual'),clip=stage.querySelector('#squeezeDemo');
  assert.equal(slices.length,2,'the original artwork is divided only between steps three and four');
  for(const visual of slices)assert.match(visual.querySelector('img').src,/stop-squeeze\/step-3\.webp$/);
  assert.ok(clip&&clip.controls&&clip.hasAttribute('playsinline'));
  assert.match(clip.getAttribute('src'),/stop-squeeze\.mp4$/);
  assert.equal(stage.children[1].querySelector('#squeezeDemo'),clip);
  assert.equal(stage.lastElementChild,slices[1]);
  h.ui.querySelector('#next').click();
  assert.equal(h.ui.querySelector('#squeezeDemo'),null);
  assert.match(h.ui.querySelector('#stage img').src,/step-4\.webp$/);
  const recap=h.ui.querySelector('details.squeeze-mini-demo'),mini=recap?.querySelector('#squeezeDemoMini');
  assert.ok(recap&&!recap.open,'on page four the video is an optional closed support');
  assert.ok(mini?.controls&&mini.hasAttribute('playsinline'));
  assert.equal(mini.preload,'none');
  h.ui.querySelector('#next').click();assert.match(h.ui.querySelector('#stage img').src,/step-5\.webp$/);
 }finally{h.close()}
});
test('moving the needle, timer, stop button and patient-day recording work for Stop Squeeze',async()=>{
 const h=harness();try{
  assert.equal(h.api.open(1,{origin:'dailyPlan'}),true);await wait();
  h.ui.querySelector('#next').click();const slider=h.ui.querySelector('.adjust');slider.value='7';slider.dispatchEvent(new h.w.Event('input',{bubbles:true}));
  assert.equal(h.ui.querySelector('.gauge').getAttribute('aria-valuenow'),'7');
  h.ui.querySelector('#next').click();h.ui.querySelector('#next').click();
  const reg=h.ui.querySelector('#registerBtn');assert.equal(reg.disabled,true);
  h.ui.querySelector('#timerBtn').click();reg.click();assert.equal(h.ui.querySelector('#count').textContent,'1');
  h.ui.querySelector('#next').click();h.ui.querySelector('#feeling').value='similar';h.ui.querySelector('#saveBtn').click();await wait();
  assert.equal(h.saves.length,1);assert.equal(h.saves[0].id,'main');
  assert.equal(h.saves[0].v.tech,'squeeze');assert.equal(h.saves[0].v.stops,1);assert.equal(h.saves[0].v.arousal,7);assert.equal(h.saves[0].d,1);
  assert.equal(h.ui.querySelector('#saveBtn').disabled,true);
  h.ui.querySelector('#next').click();assert.equal(h.host.hidden,true);assert.equal(h.home.length,1);
 }finally{h.close()}
});
test('clinical routing preserves the approved mixed fourth week and refuses unsafe access',()=>{
 const h=harness();try{
  h.ctx.day=2;assert.equal(h.api.open(1,{origin:'dailyPlan'}),false);
  h.ctx.day=1;h.ctx.safety='review';assert.equal(h.api.open(1,{origin:'dailyPlan'}),false);
  h.ctx.safety='none';h.ctx.primary='erection';assert.equal(h.api.open(1,{origin:'dailyPlan'}),false);
  const m=legacy.match(/const SCHEDULE=(\{[^;]+\});/);assert.ok(m);
  const schedule=Function('return ('+m[1]+')')();
  assert.deepEqual(Object.entries(schedule).filter(([,x])=>x.tech==='squeeze').map(([n])=>Number(n)),[1,3,5,22]);
  assert.deepEqual(Object.entries(schedule).filter(([,x])=>x.tech==='combined').map(([n])=>Number(n)),[15,17,19,26]);
  assert.match(legacy,/SPM_SQUEEZE_V1/,'Squeeze slots route to approved new module');
 }finally{h.close()}
});
test('patient program and 28-day reviewer load premium Stop-Squeeze before the unified control router',()=>{
 const live=fs.readFileSync(path.join(root,'premium-v2/live.html'),'utf8');
 const review=fs.readFileSync(path.join(root,'premium-v2/program-review-v1.js'),'utf8');
 for(const html of [live,review]){
  const squeeze=html.indexOf('ejaculatory-squeeze-v1.js'),router=html.indexOf('ejaculatory-control.js');
  assert.ok(squeeze>0,'Stop-Squeeze module must be loaded');
  assert.ok(router>squeeze,'Stop-Squeeze must load before unified control router');
 }
 assert.match(legacy,/slot\.tech==='squeeze'\)return window\.SPM_SQUEEZE_V1\?\.open\?\./);
 assert.match(legacy,/slot\.tech==='startstop'\)return window\.SPM_STARTSTOP_V2\?\.open\?\./);
});


test('page 2 keeps its full headline and complete legend bands, rather than slicing through text',()=>{
 const h=harness();try{
  h.api.open(1,{origin:'dailyPlan'});h.ui.querySelector('#next').click();
  const slices=[...h.ui.querySelector('#stage').querySelectorAll('.slice')];
  assert.equal(slices.length,2);
  assert.equal(slices[0].style.aspectRatio,'941/702.240','top source region extends past entire title and subtitle');
  assert.equal(slices[1].style.aspectRatio,'941/418.000','bottom starts before the first complete scale legend');
  assert.match(slices[1].querySelector('img').style.transform,/translateY\(-75/);
  assert.ok(h.ui.querySelector('section .gauge'),'interactive scale is retained');
 }finally{h.close()}
});
test('the final button fits its intended mobile label and retains a full accessible description',()=>{
 const h=harness();try{
  h.api.open(1,{origin:'dailyPlan'});
  for(let i=0;i<4;i++)h.ui.querySelector('#next').click();
  const next=h.ui.querySelector('#next');
  assert.equal(next.textContent,'Finalizar');
  assert.equal(next.getAttribute('aria-label'),'Finalizar y volver a Hoy');
  assert.match(h.ui.querySelector('style').textContent,/\.nav \.btn\{[^}]*white-space:normal/);
 }finally{h.close()}
});
test('audio stages contain a focused intro, numeric scale, all five precise clinical steps, and concise controls and saving',()=>{
 const h=harness(),spoken=[];
 try{
  let passage='';h.w.speechSynthesis.speak=u=>{passage+=(passage?' ':'')+u.text;u.onstart?.();u.onend?.();};
  h.api.open(1,{origin:'dailyPlan'});
  for(let i=0;i<5;i++){
   passage='';h.ui.querySelector('#listen').click();spoken.push(passage);
   if(i<4)h.ui.querySelector('#next').click();
  }
  assert.equal(spoken.length,5);
  assert.match(spoken[0],/pausa de la estimulación con una compresión suave y breve/);
  assert.doesNotMatch(spoken[0],/tres sesiones|bocina/i);
  assert.match(spoken[1],/Cero significa ausencia/);
  assert.match(spoken[1],/ocho sobre diez/);
  assert.match(spoken[2],/Para esta práctica, busca un lugar privado, cómodo y tranquilo/);
  assert.match(spoken[2],/autoestimulación o masturbación/);
  for(const label of ['Paso uno:','Paso dos:','Paso tres:','Paso cuatro:','Paso cinco:'])assert.ok(spoken[2].includes(label),label);
  assert.match(spoken[2],/Revisa el videoclip de cinco segundos para identificar exactamente dónde presionar/);
  assert.match(spoken[2],/cinco a diez segundos/);
  assert.match(spoken[2],/detén por completo la estimulación/);
  assert.match(spoken[2],/retira por completo la presión/);
  assert.match(spoken[2],/reanuda la autoestimulación/);
  assert.match(spoken[2],/dolor, irritación o molestia/);
  assert.doesNotMatch(spoken[2],/tres sesiones semanales|activa la bocina/i);
  assert.match(spoken[3],/Registrar parada/);
  assert.match(spoken[3],/cronómetro es opcional/);
  assert.match(spoken[4],/Guardar sesión/);
  assert.ok(spoken[2].length>spoken[0].length*2,'the detailed clinical instruction belongs mainly on page 3');
 }finally{h.close()}
});
test('pre-entry uses concise guidance and week four order remains Squeeze, Start then Combined',()=>{
 const dom=new JSDOM('<!doctype html><html><body></body></html>',{url:'https://spm.test/premium-v2/live.html',runScripts:'outside-only'});
 try{
  dom.window.eval(legacy);
  const r=dom.window.SPM_EJACULATORY_CONTROL;
  const voice=r.introFor(22);
  assert.match(voice,/Semana cuatro/);
  assert.match(voice,/Stop–Squeeze/);
  assert.ok(voice.length<330);
  assert.doesNotMatch(voice,/tres sesiones|bocina/i);
  const schedule=r.schedule;
  assert.equal(Object.keys(schedule).length,12);
  assert.deepEqual(Object.entries(schedule).filter(([,x])=>x.tech==='squeeze').map(([n])=>Number(n)),[1,3,5,22]);
  assert.equal(schedule[24].tech,'startstop');
  assert.equal(schedule[26].tech,'combined');
 }finally{dom.window.close()}
});
test('completed historical Stop–Start day-1 session cannot be overwritten by Squeeze',async()=>{
 const h=harness();
 try{
  h.w.SPM_DAILY_RECORDS.read=async(scope,day)=>day===1?{main:{day:1,completed:true,tech:'startstop',stops:3}}:{};
  assert.equal(h.api.open(1,{origin:'dailyPlan'}),true);await wait();
  for(let n=0;n<4;n++)h.ui.querySelector('#next').click();
  assert.match(h.ui.querySelector('#stage').textContent,/registro.*(conserv|anterior)/i);
  assert.equal(h.ui.querySelector('#saveBtn').disabled,true);
  assert.equal(h.saves.length,0);
 }finally{h.close();}
});

test('week four Stop–Squeeze day 22 reuses approved premium UI with structured post-session check',async()=>{
 const h=harness(22);
 try{
  assert.equal(h.api.open(22,{origin:'dailyPlan'}),true);await wait();
  for(let i=0;i<3;i++)h.ui.querySelector('#next').click();
  h.ui.querySelector('#timerBtn').click();h.ui.querySelector('#registerBtn').click();h.ui.querySelector('#next').click();
  assert.ok(h.ui.querySelector('#difficulty')&&h.ui.querySelector('#discomfort')&&h.ui.querySelector('#progress'));
  for(const [id,value] of [['feeling','similar'],['difficulty','dificil'],['discomfort','ninguna'],['progress','no_seguro']])h.ui.querySelector('#'+id).value=value;
  h.ui.querySelector('#saveBtn').click();await wait();
  assert.equal(h.saves.length,1);assert.equal(h.saves[0].d,22);
  assert.equal(h.saves[0].v.tech,'squeeze');assert.equal(h.saves[0].v.difficulty,'dificil');
  assert.equal(h.saves[0].v.discomfort,'ninguna');assert.equal(h.saves[0].v.progressPerceived,'no_seguro');
 }finally{h.close();}
});
