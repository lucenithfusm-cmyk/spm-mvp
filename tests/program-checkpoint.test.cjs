const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {JSDOM}=require('../labs/desire/node_modules/jsdom');
const keys=['firmness','control','desire','confidence','comfort','sleep','skill'];
const clone=value=>JSON.parse(JSON.stringify(value));
const activity={id:'program-checkpoint',title:'Mi punto de partida'};
const legacy={checkpointVersion:1,milestone:1,submittedDay:1,metrics:{firmness:8,control:null,desire:4,confidence:4,comfort:6,sleep:7,skill:4},reflection:'Aprendí <algo>',continuity:'Seguir con comodidad',at:'2026-10-01T12:00:00.000Z'};
const currentRecord=(value=2,extra={})=>({checkpointVersion:2,scaleMax:4,milestone:1,submittedDay:1,metrics:Object.fromEntries(keys.map(k=>[k,value])),reflection:'',continuity:'',...extra});
const deferred=()=>{let resolve,reject;const promise=new Promise((yes,no)=>{resolve=yes;reject=no;});return{promise,resolve,reject};};
function harness(){
 const d=new JSDOM('<div id="plan"><div id="spmDailyWorkspace"></div></div>',{url:'https://spm.test/premium-v2/live.html',runScripts:'outside-only',pretendToBeVisual:true}),w=d.window;
 w.HTMLElement.prototype.scrollIntoView=function(){};
 w.HTMLDialogElement.prototype.showModal=function(){this.open=true;};
 w.HTMLDialogElement.prototype.close=function(){this.open=false;};
 w.structuredClone=structuredClone;
 w.HTMLMediaElement.prototype.pause=function(){};w.HTMLMediaElement.prototype.load=function(){};w.HTMLMediaElement.prototype.play=async function(){};
 const c={userId:'u',planId:'p',day:1},db={},writes=[];
 w.SPM_RESOURCE_CONTEXT=()=>c;
 w.SPM_DAILY_RECORDS={
  read:async(s,day)=>clone(db[day]||{}),
  readCheckpoints:async()=>Object.entries(db).filter(([,value])=>value['program-checkpoint']).map(([day,value])=>({day_number:Number(day),metadata:clone(value['program-checkpoint'])}))
 };
 w.SPM_DAILY_PRACTICE={open(){},async saveActivity(id,record,scope,day){
  assert.equal(scope,'u:p');assert.equal(day,c.day);
  writes.push(clone(record));db[day]={[id]:clone(record)};
  w.document.getElementById('plan').innerHTML='<div id="spmDailyWorkspace"></div>';
 }};
 for(const file of ['modules.js','device-voice-v1.js','practice-audio-v1.js','confianza-nuevas/day1.js','erection-fullscreen-v1.js','spm-checkpoint-touch-v1.js','checkpoint-audio-v1.js','program-checkpoint-v1.js'])w.eval(fs.readFileSync(path.join(__dirname,'../premium-v2',file),'utf8'));
 return{w,c,db,writes,close:()=>w.close()};
}
const baselineKeys=['confidence','satisfaction','desire','performanceAnxiety'];
function baseline(h){return h.w.document.querySelector('dialog.conf-baseline[open]');}
function baselineSave(h){return [...baseline(h).querySelectorAll('button')].find(b=>b.textContent==='Guardar y finalizar').onclick();}
function fillBaseline(h,scores){
 for(const [key,value] of Object.entries(scores))baseline(h).querySelector(`[name="conf-d1-${key}"][value="${value}"]`).click();
}
function touch(h,action){return h.w.document.querySelector(`[data-ck-action="${action}"]`);}
function fillFollowup(h,value=2,note='',continuity=''){
 for(const page of [keys.slice(0,4),keys.slice(4)]){
  for(const key of page)h.w.document.querySelector(`[data-ck-action="score"][data-metric="${key}"][data-value="${key==='control'?5:value}"]`).click();
  if(page.length===4)touch(h,'next').click();
 }
 for(const [key,text] of Object.entries({reflection:note,continuity})){
  const input=h.w.document.querySelector(`[data-ck-note="${key}"]`);
  input.value=text;input.dispatchEvent(new h.w.Event('input',{bubbles:true}));
 }
}
const flush=()=>new Promise(resolve=>setImmediate(resolve));
async function saveFollowup(h){touch(h,'save').click();await flush();}
function reportText(w,rows){const box=w.document.createElement('div');box.innerHTML=w.SPM_PROGRAM_CHECKPOINT.comparison(rows);return box.textContent;}

test('day 1 offers four tactile ratings from 0 to 4 or NA, with no default and optional device narration',async()=>{
 const h=harness();try{
  await h.w.SPM_PROGRAM_CHECKPOINT.open(activity);
  const dialog=baseline(h);assert.ok(dialog);
  assert.equal(h.w.document.querySelector('[data-program-checkpoint]'),null);
  for(const key of baselineKeys){
   const radios=[...dialog.querySelectorAll(`[name="conf-d1-${key}"]`)];
   assert.deepEqual(radios.map(r=>r.value),['0','1','2','3','4','na']);
   assert.ok(radios.every(r=>!r.checked));
  }
  assert.equal(dialog.querySelector('[data-spm-speak]').dataset.spmSpeak,h.w.SPM_MODULES.days[0].practice_es);
  assert.equal(dialog.querySelector('audio'),null);
  await baselineSave(h);assert.equal(h.writes.length,0);
  assert.match(dialog.querySelector('[role=alert]').textContent,/Elige una opción/);
 }finally{h.close();}
});

test('all three tactile checkpoints save version 2, preserve zero and null, and reopen reports without day advance',async()=>{
 const h=harness();try{
  await h.w.SPM_PROGRAM_CHECKPOINT.open(activity);
  fillBaseline(h,{confidence:0,satisfaction:4,desire:'na',performanceAnxiety:2});
  await baselineSave(h);
  const first=h.writes[0];
  assert.deepEqual(first.answers.scores,{confidence:0,satisfaction:4,desire:null,performanceAnxiety:2});
  assert.equal(first.metrics.confidence,0);assert.equal(first.metrics.desire,null);
  assert.equal(first.metrics.firmness,null);
  assert.ok(h.w.document.querySelector('[data-program-report]'));assert.equal(h.c.day,1);
  await h.w.SPM_PROGRAM_CHECKPOINT.open(activity);
  assert.ok(h.w.document.querySelector('[data-program-report]'));
  h.w.document.querySelector('[data-checkpoint-edit]').click();await flush();
  assert.equal(baseline(h).querySelector('[name="conf-d1-confidence"]:checked').value,'0');
  assert.equal(baseline(h).querySelector('[name="conf-d1-desire"]:checked').value,'na');
  for(const [day,value] of [[14,2],[28,4]]){
   h.c.day=day;await h.w.SPM_PROGRAM_CHECKPOINT.open(activity,true);
   fillFollowup(h,value,'<script>texto</script>','Continuar');await saveFollowup(h);
   assert.ok(h.w.document.querySelector('[data-program-report]'));assert.equal(h.c.day,day);
  }
  assert.equal(h.writes.length,3);
  for(const [index,record] of h.writes.entries()){
   assert.equal(record.checkpointVersion,2);assert.equal(record.scaleMax,4);assert.equal(record.metrics.control,null);
   assert.equal(record.milestone,[1,14,28][index]);assert.equal(record.submittedDay,record.milestone);
  }
  assert.equal(h.w.document.querySelectorAll('script').length,0);assert.match(h.w.document.body.textContent,/Tu informe final/);
  assert.match(h.w.document.body.textContent,/Sin dato \/ no evaluable/);
  await h.w.SPM_PROGRAM_CHECKPOINT.open(activity);assert.ok(h.w.document.querySelector('[data-program-report]'));assert.equal(h.writes.length,3);
 }finally{h.close();}
});

test('validation distinguishes legacy 0–10 from version 2 and rejects malformed or incomplete ratings',()=>{
 const h=harness();try{
  const valid=h.w.SPM_PROGRAM_CHECKPOINT.valid;
  assert.equal(valid(legacy),true);assert.equal(valid({...legacy,metrics:{...legacy.metrics,firmness:10}}),true);
  assert.equal(valid(currentRecord(0)),true);assert.equal(valid(currentRecord(4)),true);assert.equal(valid(currentRecord(null)),true);
  assert.equal(valid({...currentRecord(),scaleMax:10}),false);assert.equal(valid({...currentRecord(),scaleMax:undefined}),false);
  for(const value of [-1,5,10,1.5,'2',true,undefined,NaN])assert.equal(valid({...currentRecord(),metrics:Object.fromEntries(keys.map(key=>[key,value]))}),false,'reject '+String(value));
  const missing=currentRecord();delete missing.metrics.sleep;assert.equal(valid(missing),false);
  assert.equal(valid({...currentRecord(),checkpointVersion:3}),false);
  assert.equal(valid({...currentRecord(),reflection:'x'.repeat(2001)}),false);
  assert.equal(valid({...currentRecord(),continuity:'x'.repeat(2001)}),false);
 }finally{h.close();}
});

test('comparison retains raw denominators and identifies mixed scales without inventing missing zeros',()=>{
 const h=harness();try{
  const text=reportText(h.w,{1:legacy,28:currentRecord(4,{milestone:28,submittedDay:28})});
  assert.match(text,/8\s*\/\s*10/);assert.match(text,/4\s*\/\s*4/);
  assert.match(text,/escalas diferentes/i);assert.match(text,/no (?:se )?comparan directamente|no son directamente comparables/i);
  assert.match(text,/Sin dato \/ no evaluable/);assert.doesNotMatch(text,/0\s*\/\s*[14]0?/);
  const empty=reportText(h.w,{});assert.doesNotMatch(empty,/0\s*\/\s*4/);
  const zeros=reportText(h.w,{1:currentRecord(0)});assert.match(zeros,/0\s*\/\s*4/,'an actual zero remains a real answer');
 }finally{h.close();}
});

test('reanswering a legacy baseline leaves tactile ratings blank and retains one original snapshot',async()=>{
 const h=harness();try{
  h.db[1]={'program-checkpoint':clone(legacy)};
  await h.w.SPM_PROGRAM_CHECKPOINT.open(activity,true);
  assert.equal(baseline(h).querySelector(':checked'),null);
  const scores={confidence:2,satisfaction:3,desire:2,performanceAnxiety:'na'};
  fillBaseline(h,scores);await baselineSave(h);const first=h.writes[0];
  assert.equal(first.checkpointVersion,2);assert.deepEqual(first.legacyCheckpoint,legacy);
  assert.equal(first.reflection,legacy.reflection);assert.equal(first.continuity,legacy.continuity);
  const archive=h.w.document.querySelector('[data-program-report] .spm-checkpoint-archive');
  assert.match(archive.textContent,/8\s*\/\s*10/);assert.equal(archive.open,false);
  await h.w.SPM_PROGRAM_CHECKPOINT.open(activity,true);
  assert.equal(baseline(h).querySelector('[name="conf-d1-confidence"]:checked').value,'2');
  fillBaseline(h,{confidence:3});await baselineSave(h);
  assert.deepEqual(h.writes[1].legacyCheckpoint,legacy);
 }finally{h.close();}
});

test('failed tactile saves retain answers and allow retry',async()=>{
 const h=harness();try{
  const save=h.w.SPM_DAILY_PRACTICE.saveActivity;
  h.w.SPM_DAILY_PRACTICE.saveActivity=async()=>{throw Error('offline');};
  await h.w.SPM_PROGRAM_CHECKPOINT.open(activity,true);
  fillBaseline(h,{confidence:0,satisfaction:3,desire:3,performanceAnxiety:'na'});
  await baselineSave(h);
  assert.match(baseline(h).querySelector('[role=alert]').textContent,/No se pudo guardar/);
  assert.equal(baseline(h).querySelector('[name="conf-d1-confidence"]:checked').value,'0');
  h.w.SPM_DAILY_PRACTICE.saveActivity=save;await baselineSave(h);
  assert.equal(h.writes[0].metrics.confidence,0);
  h.c.day=14;await h.w.SPM_PROGRAM_CHECKPOINT.open(activity,true);fillFollowup(h,3,'Conservar');
  h.w.SPM_DAILY_PRACTICE.saveActivity=async()=>{throw Error('offline');};
  await saveFollowup(h);
  assert.equal(h.w.document.querySelector('[data-ck-note=reflection]').value,'Conservar');
  assert.equal(touch(h,'save').disabled,false);assert.match(h.w.document.querySelector('[data-ck-status]').textContent,/No fue posible guardar/);
  h.w.SPM_DAILY_PRACTICE.saveActivity=save;await saveFollowup(h);
  assert.equal(h.writes.length,2);assert.equal(h.writes[1].reflection,'Conservar');
  assert.equal(h.writes[1].metrics.sleep,3);
 }finally{h.close();}
});

test('duplicate in-flight tactile submission sends one save',async()=>{
 const h=harness();try{
  await h.w.SPM_PROGRAM_CHECKPOINT.open(activity,true);
  fillBaseline(h,{confidence:0,satisfaction:3,desire:3,performanceAnxiety:'na'});
  const pending=deferred(),save=h.w.SPM_DAILY_PRACTICE.saveActivity;let calls=0;
  h.w.SPM_DAILY_PRACTICE.saveActivity=async(...args)=>{calls++;await pending.promise;return save(...args);};
  const first=baselineSave(h);assert.equal(baseline(h).querySelector('.conf-baseline-art').inert,true);
  await baselineSave(h);assert.equal(calls,1);pending.resolve();await first;assert.equal(h.writes.length,1);
 }finally{h.close();}
});

test('tactile baselines from a previous account, plan, day or replaced activity cannot save',async()=>{
 for(const change of [h=>h.c.userId='other',h=>h.c.planId='other',h=>h.c.day=14,h=>h.w.document.getElementById('spmDailyWorkspace').replaceChildren()]){
  const h=harness();try{
   await h.w.SPM_PROGRAM_CHECKPOINT.open(activity,true);
   fillBaseline(h,{confidence:0,satisfaction:3,desire:3,performanceAnxiety:'na'});
   const save=[...baseline(h).querySelectorAll('button')].find(b=>b.textContent==='Guardar y finalizar').onclick;
   change(h);await save();assert.equal(h.writes.length,0);
  }finally{h.close();}
 }
});

test('a completed save cannot replace a newer tactile evaluation in the same session',async()=>{
 const h=harness();try{
  h.c.day=14;await h.w.SPM_PROGRAM_CHECKPOINT.open(activity,true);fillFollowup(h,2);
  const pending=deferred();h.w.SPM_DAILY_PRACTICE.saveActivity=()=>pending.promise;
  touch(h,'save').click();
  await h.w.SPM_PROGRAM_CHECKPOINT.open(activity,true);
  const reopened=h.w.document.querySelector('[data-checkpoint-screen="1"]');
  assert.ok(reopened);
  pending.resolve();await flush();
  assert.ok(reopened.isConnected);
  assert.equal(h.w.document.querySelector('[data-program-report]'),null);
 }finally{h.close();}
});

test('failed history read never offers a form that could replace unseen answers',async()=>{
 const h=harness();try{
  h.w.SPM_DAILY_RECORDS.readCheckpoints=async()=>{throw Error('offline');};await h.w.SPM_PROGRAM_CHECKPOINT.open(activity,true);
  assert.equal(h.w.document.querySelector('form'),null);assert.match(h.w.document.body.textContent,/No pudimos cargar/);assert.equal(h.writes.length,0);
 }finally{h.close();}
});

test('a stale history response cannot render a form for a changed account or day',async()=>{
 for(const change of [h=>h.c.userId='other',h=>h.c.day=14]){
  const h=harness();try{const pending=deferred();h.w.SPM_DAILY_RECORDS.readCheckpoints=()=>pending.promise;const open=h.w.SPM_PROGRAM_CHECKPOINT.open(activity,true);change(h);pending.resolve([]);await open;assert.equal(h.w.document.querySelector('form'),null);assert.equal(h.writes.length,0);}finally{h.close();}
 }
});

test('final report remains available without evaluations or writes and retains continuity advice',async()=>{
 const h=harness();try{
  h.c.day=28;await h.w.SPM_PROGRAM_CHECKPOINT.open(activity);assert.ok(h.w.document.querySelector('[data-program-report]'));
  assert.match(h.w.document.body.textContent,/Tu informe reúne las respuestas disponibles/);assert.match(h.w.document.body.textContent,/qué prácticas te resultaron útiles/);
  let copied='';h.w.navigator.clipboard={writeText:async text=>{copied=text;}};
  h.w.document.querySelector('[data-checkpoint-audio] details').open=true;
  await h.w.document.querySelector('[data-checkpoint-copy]').onclick();
  assert.match(copied,/Piensa en el gimnasio/);assert.match(copied,/Sin dato \/ no evaluable/);
  assert.equal(copied.split('Lo aprendido continúa contigo').length-1,1,'the report includes the closing once, independently of the audio transcript');
  assert.doesNotMatch(copied,/Escuchar mensaje de cierre|Copiar mi informe|Completar o revisar evaluación/);
  assert.equal(h.w.document.querySelector('[data-checkpoint-report-status]').textContent,'Informe copiado.');
  assert.equal(h.writes.length,0);assert.equal(h.c.day,28);
 }finally{h.close();}
});

test('late midpoint records the actual response day and is recovered without a new reminder',async()=>{
 const h=harness();try{
  h.c.day=18;await h.w.SPM_PROGRAM_CHECKPOINT.open(activity);assert.ok(h.w.document.querySelector('[data-checkpoint-day="14"]'));fillFollowup(h,0);await saveFollowup(h);
  assert.equal(h.writes[0].milestone,14);assert.equal(h.writes[0].submittedDay,18);assert.equal(h.writes[0].checkpointVersion,2);
  assert.match(h.w.document.body.textContent,/respondido el día 18/);assert.equal(h.w.SPM_PROGRAM_CHECKPOINT.assignment(h.c),null);
  await h.w.SPM_PROGRAM_CHECKPOINT.open(activity);assert.ok(h.w.document.querySelector('[data-program-report]'));assert.match(h.w.document.body.textContent,/respondido el día 18/);
  assert.equal(h.writes.length,1);
 }finally{h.close();}
});
