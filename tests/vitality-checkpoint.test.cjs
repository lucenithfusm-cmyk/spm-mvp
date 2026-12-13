const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const checkpoint=require('../premium-v2/vitality/checkpoint.js');
const welcome=require('../premium-v2/vitality/welcome.js');
const make=(day,value=2)=>checkpoint.createRecord(day,{metrics:Object.fromEntries(checkpoint.FIELDS.map(([key])=>[key,value])),reflection:'',continuity:''});

test('Vitality milestones use existing seven-key storage without inventing EP data',()=>{
 for(const day of [1,14,15,27,28]){
  const record=make(day);
  assert.equal(checkpoint.valid(record),true);
  assert.equal(record.milestone,day===1?1:day===28?28:14);
  assert.deepEqual(Object.keys(record.metrics),checkpoint.KEYS);
  assert.equal(record.metrics.control,null);
  assert.equal(record.vitalityAssessment.firmnessScale,'SCPM-0-4');
 }
 for(const day of [0,2,13,29,14.5,'14'])assert.throws(()=>make(day),/checkpoint-invalid/);
});

test('unanswered, invalid values, and mismatched scales cannot pass as answers',()=>{
 const record=make(14);
 const changed=(fn)=>{const copy=structuredClone(record);fn(copy);return copy;};
 for(const bad of [undefined,-1,5,2.5,'2',false])assert.equal(checkpoint.valid(changed(r=>{r.metrics.desire=bad;})),false);
 assert.equal(checkpoint.valid(changed(r=>{delete r.metrics.firmness;})),false);
 assert.equal(checkpoint.valid(changed(r=>{r.metrics.control=0;})),false);
 assert.equal(checkpoint.valid(changed(r=>{r.vitalityAssessment.firmnessScale='generic-0-4';})),false);
 assert.equal(checkpoint.valid(changed(r=>{r.vitalityAssessment.version=2;})),false);
 assert.equal(checkpoint.valid(changed(r=>{r.milestone=28;})),false);
 assert.equal(checkpoint.valid(changed(r=>{r.reflection='x'.repeat(2001);})),false);
 assert.equal(checkpoint.valid(changed(r=>{r.continuity=null;})),false);
});

test('zero, non-evaluable, and missing records remain distinct',()=>{
 const zero=make(1,0),unknown=make(14,null),later=make(28,3);
 assert.ok(checkpoint.valid(zero));assert.ok(checkpoint.valid(unknown));
 const html=checkpoint.report({1:zero,14:unknown},28);
 assert.match(html,/0 · Sin respuesta/);
 assert.match(html,/No evaluable/);
 assert.match(html,/Sin registro/);
 assert.equal(checkpoint.evolution({1:zero,14:unknown},14).comparable,0);
 assert.equal(checkpoint.evolution({1:zero,28:later},28).improved.length,6);
 assert.equal(checkpoint.evolution({1:later,28:zero},28).lower.length,6);
 assert.equal(checkpoint.evolution({1:zero,28:make(28,0)},28).steady.length,6);
});

test('report uses Vitality dimensions and approved continuity tone',()=>{
 const mid=checkpoint.report({},14);
 assert.match(mid,/¡Vas por buen camino!/);
 assert.match(mid,/mitad de tu recorrido/);
 const final=checkpoint.report({},28,false),done=checkpoint.report({},28,true);
 assert.match(final,/¡Felicitaciones por llegar al día 28!/);
 assert.doesNotMatch(final,/completaste tu recorrido/);
 assert.match(done,/¡Felicitaciones, completaste tu recorrido!/);
 assert.match(done,/entrenamiento físico/);
 assert.match(done,/inicio de un proceso/);
 assert.doesNotMatch(final,/control eyaculatorio|TLiV|PEDT|garantiza/i);
 const record=make(28);record.reflection='<script>bad()</script>';record.continuity='A & B';
 const escaped=checkpoint.report({28:record},28);
 assert.match(escaped,/&lt;script&gt;/);assert.match(escaped,/A &amp; B/);assert.doesNotMatch(escaped,/<script>/);
});

test('checkpoint adapter preserves other products and immutable original APIs',()=>{
 let context={productKey:'vitality',primary:'erection',userId:'u',planId:'v',day:14};
 const calls=[];
 const original={
  open:(...args)=>{calls.push(['open',...args]);return 'original-open';},
  valid:record=>{calls.push(['valid',record]);return record?.legacy===true;},
  assignment:()=>({id:'program-checkpoint',title:'original-title',assignmentId:'approved-id'}),
  closingMarkup:()=>'<p>original-close</p>',
  readRows:()=>Promise.resolve({})
 };
 const root={SPM_PROGRAM_CHECKPOINT:original,SPM_RESOURCE_CONTEXT:()=>context,addEventListener(){}};
 root.window=root;
 root.document={createElement:()=>({}),head:{appendChild(){}},getElementById:()=>null};
 vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../premium-v2/vitality/checkpoint.js'),'utf8'),root);
 assert.notEqual(root.SPM_PROGRAM_CHECKPOINT,original);
 assert.equal(original.vitalityAdapter,undefined);
 assert.equal(root.SPM_PROGRAM_CHECKPOINT.readRows,original.readRows);
 assert.equal(root.SPM_PROGRAM_CHECKPOINT.assignment(context).assignmentId,'approved-id');
 assert.match(root.SPM_PROGRAM_CHECKPOINT.assignment(context).title,/Vitality/);
 assert.equal(root.SPM_PROGRAM_CHECKPOINT.valid(make(14)),true);
 const corrupt=make(14);corrupt.metrics.desire=7;
 assert.equal(root.SPM_PROGRAM_CHECKPOINT.valid(corrupt),false);
 assert.equal(root.SPM_PROGRAM_CHECKPOINT.valid({legacy:true}),true);
 for(const productKey of ['control','elite']){
  context={...context,productKey,primary:productKey==='control'?'ejaculation':'erection'};
  assert.equal(root.SPM_PROGRAM_CHECKPOINT.open('a',true),'original-open');
  assert.equal(root.SPM_PROGRAM_CHECKPOINT.assignment(context).title,'original-title');
  assert.equal(root.SPM_PROGRAM_CHECKPOINT.closingMarkup(true),'<p>original-close</p>');
 }
 const adapted=root.SPM_PROGRAM_CHECKPOINT;
 assert.equal(root.SPM_VITALITY_CHECKPOINT.install(),true);
 assert.equal(root.SPM_PROGRAM_CHECKPOINT,adapted);
 assert.equal(calls.filter(c=>c[0]==='open').length,2);
});

test('welcome is first-day only, replayable via API, and isolated by user and plan',()=>{
 const c={productKey:'vitality',primary:'erection',userId:'u',planId:'p',day:1,completed:[]};
 const data=new Map(),storage={getItem:key=>data.get(key)||null};
 assert.equal(welcome.shouldOffer(c,storage),true);
 data.set(welcome.key(c),'1');
 assert.equal(welcome.shouldOffer(c,storage),false);
 assert.equal(welcome.shouldOffer({...c,planId:'q'},storage),true);
 assert.equal(welcome.shouldOffer({...c,userId:'v'},storage),true);
 assert.equal(welcome.shouldOffer({...c,day:2},storage),false);
 assert.equal(welcome.shouldOffer({...c,completed:[1]},storage),false);
 assert.equal(welcome.shouldOffer({...c,cycleStatus:'completed'},storage),false);
 assert.equal(welcome.eligible({...c,productKey:'control'}),false);
 assert.equal(welcome.eligible({...c,productKey:'elite'}),false);
 assert.doesNotMatch(welcome.narration,/squeeze|stop.start|eyacul|garantiza/i);
 assert.match(welcome.key(c),/^spm_vitality_welcome_seen_v1:u:p$/);
});

test('a delayed checkpoint read cannot replace a different activity on the same day',async()=>{
 let activeSession={id:'program-checkpoint'},resolveRead;
 const host={isConnected:true,innerHTML:''};
 const context={productKey:'vitality',primary:'erection',userId:'u',planId:'p',day:14};
 const root={SPM_RESOURCE_CONTEXT:()=>context,SPM_DAILY_PRACTICE:{active:()=>activeSession},
  SPM_DAILY_RECORDS:{readCheckpoints:()=>new Promise(resolve=>{resolveRead=resolve;})},
  addEventListener(){}};
 root.window=root;
 root.document={createElement:()=>({}),head:{appendChild(){}},getElementById:()=>host};
 vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../premium-v2/vitality/checkpoint.js'),'utf8'),root);
 const pending=root.SPM_VITALITY_CHECKPOINT.open({id:'program-checkpoint'});
 activeSession={id:'de-desire-14'};
 host.innerHTML='Another activity';
 resolveRead([]);
 assert.equal(await pending,false);
 assert.equal(host.innerHTML,'Another activity');
});
