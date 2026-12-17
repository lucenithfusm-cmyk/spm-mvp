const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const checkpoint=require('../premium-v2/vitality/checkpoint.js');
const welcome=require('../premium-v2/vitality/welcome.js');
const make=(day,value=2)=>checkpoint.createRecord(day,{metrics:Object.fromEntries(checkpoint.FIELDS.map(([key])=>[key,value])),reflection:'',continuity:''});
const practice=(value=0,outcome='maintained')=>({source:'erection-practice-v1',erectionPracticeVersion:1,day:1,confirmed:true,anxiety:null,confidence:null,ehs:typeof value==='number'?value:null,ehsEvaluable:value==='omitted'?null:value!=='na',ehsOmitted:value==='omitted',ehsStatus:value==='omitted'?'omitted':value==='na'?'not_evaluable':'recorded',attentionPracticeOutcome:outcome,attentionPracticeCompleted:outcome!=='omitted',completionAccepted:true,activityStatus:outcome==='omitted'?'omitted':'completed',completed:outcome!=='omitted'});
const baseline=(value=0,outcome='maintained')=>checkpoint.baselineFromPractice(practice(value,outcome));
const weeklyPractice=(day)=>({confirmed:true,completed:true,activityStatus:'completed',activityKind:'confidence',scheduleVersion:'spm-20261203-v4',assignmentId:'spm-20261203-v4:erection-desire:'+day+':de-confidence-'+day,contentId:[7,21].includes(day)?'confidence:day:'+day:'confidence:erection:'+day+':de-confidence-'+day,contentVersion:'20261128',scheduledDay:day,...(day===7?{answers:{semana:'Identifiqué mejor mis disparadores',progreso:0}}:day===21?{answers:{notes:{0:'No he identificado cambios',1:'Me presiono cuando comparo',2:'Volver a mis sensaciones'}}}:{reflection:'Reflexión real de la semana '+day/7,measure:'Una medida antigua que no se convierte en puntuación'})});

test('Vitality milestones use existing seven-key storage without inventing EP data',()=>{
 for(const day of [14,15,27,28]){
  const record=make(day);
  assert.equal(checkpoint.valid(record),true);
  assert.equal(record.milestone,day===28?28:14);
  assert.deepEqual(Object.keys(record.metrics),checkpoint.KEYS);
  assert.equal(record.metrics.control,null);
  assert.equal(record.vitalityAssessment.firmnessScale,'SCPM-0-4');
 }
 for(const day of [0,1,2,13,29,14.5,'14'])assert.throws(()=>make(day),/checkpoint-invalid/);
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

test('initial firmness comes only from the approved practice without inventing other dimensions',()=>{
 for(const value of [0,1,2,3,4,'na','omitted']){
  const row=baseline(value);
  assert.equal(checkpoint.validBaseline(row),true);
  assert.deepEqual(Object.keys(row.metrics),['firmness']);
  assert.equal(row.metrics.firmness,typeof value==='number'?value:null);
 }
 for(const bad of [undefined,null,{},make(14),{...practice(),source:'program-checkpoint'},{...practice(),day:3},{...practice(),ehs:5},{...practice('omitted'),ehsEvaluable:false},{...practice(),attentionPracticeCompleted:false}])assert.equal(checkpoint.baselineFromPractice(bad),null);
 const omittedAttention=baseline(3,'omitted');
 assert.equal(omittedAttention.metrics.firmness,3);
 assert.equal(omittedAttention.attentionPracticeOutcome,'omitted');
 const html=checkpoint.report({1:omittedAttention,14:make(14,4)},14);
 assert.match(html,/3 · Firmeza que permite penetrar/);
 assert.match(html,/Preferí omitir la práctica/);
 assert.match(html,/No evaluado en la práctica inicial/);
 assert.equal(checkpoint.evolution({1:omittedAttention,14:make(14,4)},14).comparable,1);
});

test('zero, non-evaluable, omitted and missing initial measurements remain distinct',()=>{
 const zero=baseline(0),unknown=make(14,null),later=make(28,3);
 assert.ok(checkpoint.validBaseline(zero));assert.ok(checkpoint.valid(unknown));
 const html=checkpoint.report({1:zero,14:unknown},28,true);
 assert.match(html,/0 · Sin respuesta/);
 assert.match(html,/No evaluable/);
 assert.match(html,/Sin registro/);
 assert.equal(checkpoint.evolution({1:zero,14:unknown},14).comparable,0);
 assert.equal(checkpoint.evolution({1:zero,28:later},28).improved.length,1);
 assert.equal(checkpoint.evolution({1:baseline(4),28:make(28,0)},28).lower.length,1);
 assert.equal(checkpoint.evolution({1:zero,28:make(28,0)},28).steady.length,1);
 assert.match(checkpoint.historyReport({1:baseline('na')},1),/>No evaluable</);
 assert.match(checkpoint.historyReport({1:baseline('omitted')},1),/>Valoración omitida</);
 assert.equal(checkpoint.evolution({1:baseline('omitted'),28:later},28).comparable,0);
 assert.equal(checkpoint.evolution({1:baseline('na'),28:later},28).comparable,0);
 assert.match(checkpoint.historyReport({},1),/sin registro de la práctica inicial/);
});

test('report uses Vitality dimensions and approved continuity tone',()=>{
 const mid=checkpoint.report({},14);
 assert.match(mid,/¡Vas por buen camino!/);
 assert.match(mid,/mitad de tu recorrido/);
 const final=checkpoint.report({},28,false),done=checkpoint.report({},28,true);
 assert.equal(final,'','reaching day 28 alone must not release the final report');
 assert.doesNotMatch(final,/completaste tu recorrido/);
 assert.match(done,/¡Felicitaciones, completaste tu recorrido!/);
 assert.match(done,/entrenamiento físico/);
 assert.match(done,/conocer la técnica es el punto de partida/);
 assert.match(done,/la repetición y la constancia/);
 assert.doesNotMatch(done,/control eyaculatorio|TLiV|PEDT|garantiza/i);
 const record=make(28);record.reflection='<script>bad()</script>';record.continuity='A & B';
 assert.equal(checkpoint.report({28:record},28),'','saving is independent from closing');
 const escaped=checkpoint.report({28:record},28,true);
 assert.match(escaped,/&lt;script&gt;/);assert.match(escaped,/A &amp; B/);assert.doesNotMatch(escaped,/<script>/);
});

test('firmness reports describe function and next focus without changing the approved ordinal question',()=>{
 assert.equal(checkpoint.FIRMNESS[2][0],'Rigidez insuficiente');
 assert.equal(checkpoint.FIRMNESS[3][0],'Rigidez incompleta');
 for(const day of [14,28]){
  const grade3=checkpoint.report({1:baseline(2),[day]:make(day,3)},day,day===28);
  assert.match(grade3,/3 · Firmeza que permite penetrar/);
  assert.match(grade3,/Tu valoración describe una erección con firmeza que permite la penetración/);
  assert.match(grade3,/Tu siguiente foco de práctica/);
  assert.doesNotMatch(grade3,/Rigidez incompleta|Rigidez insuficiente|60|80|%|has penetrado/);
  const grade2=checkpoint.report({1:baseline(3),[day]:make(day,2)},day,day===28);
  assert.match(grade2,/2 · Rigidez parcial/);
  assert.match(grade2,/Reconoces una respuesta eréctil con rigidez/);
  assert.match(grade2,/todavía no permite penetrar/);
  assert.match(grade2,/respiración, atención a las sensaciones/);
  assert.doesNotMatch(grade2,/Rigidez incompleta|Rigidez insuficiente|%/);
  const unavailable=checkpoint.report({1:baseline(3),[day]:make(day,null)},day,day===28);
  assert.doesNotMatch(unavailable,/data-vitality-firmness-report/,'a prior score cannot substitute the unmeasured current score');
 }
});

test('weekly reflections remain real dated history, separate from clinical metric comparisons',()=>{
 const raw=[7,14,21,28].map(weeklyPractice),before=JSON.stringify(raw);
 raw[2].answers.notes[0]='<script>Not an improvement</script>';
 const weekly=raw.map((record,index)=>checkpoint.weeklyFromPractice(record,[7,14,21,28][index]));
 assert.equal(weekly.length,4);assert.ok(weekly.every(Boolean));
 assert.equal(weekly[0].progress,0);assert.equal(weekly[1].measure,undefined);
 assert.ok(weekly.every(row=>!Object.hasOwn(row,'metrics')));
 const mid=checkpoint.report({14:make(14,2),weekly},14);
 assert.match(mid,/Semana 1 · Día 7/);assert.match(mid,/Semana 2 · Día 14/);
 assert.match(mid,/percepción de progreso en ese momento: 0 de 4/);
 assert.doesNotMatch(mid,/Semana 3|Semana 4|Una medida antigua/);
 const rows={14:make(14,2),28:make(28,3),weekly};
 assert.equal(checkpoint.report(rows,28,false),'');
 assert.doesNotMatch(checkpoint.historyReport(rows,28),/Semana 4|Reflexión real de la semana 4/);
 const final=checkpoint.report(rows,28,true);
 assert.match(final,/Semana 3 · Día 21/);assert.match(final,/Semana 4 · Día 28/);
 assert.match(final,/&lt;script&gt;Not an improvement&lt;\/script&gt;/);assert.doesNotMatch(final,/<script>|Una medida antigua/);
 assert.equal(checkpoint.evolution({14:make(14,2),28:make(28,3),weekly},28).comparable,0,'weekly progress never invents baseline firmness');
 assert.doesNotMatch(checkpoint.report({},28,true),/Reflexiones que ya guardaste/);
 raw[2].answers.notes[0]='No he identificado cambios';assert.equal(JSON.stringify(raw),before);
 for(const day of [7,14,21,28]){
  const original=weeklyPractice(day);
  for(const patch of [{confirmed:false},{completed:false},{activityStatus:'omitted'},{scheduledDay:day+1},{assignmentId:'another-plan-route'},{contentId:'confidence:another-content'},{contentVersion:'different'}])assert.equal(checkpoint.weeklyFromPractice({...original,...patch},day),null);
 }
 assert.equal(checkpoint.weeklyFromPractice({...weeklyPractice(7),answers:{semana:'Inventado',progreso:4}},7),null);
 assert.equal(checkpoint.weeklyFromPractice({...weeklyPractice(21),answers:{notes:{0:'x'.repeat(251)}}},21),null);
 assert.equal(checkpoint.weeklyFromPractice({...weeklyPractice(14),reflection:'',measure:'4'} ,14),null);
 assert.match(checkpoint.reflectionPrompts(14).reflection,/disparadores/);
 assert.match(checkpoint.reflectionPrompts(28).reflection,/ausencia de cambios|dudas/);
 assert.match(checkpoint.reflectionPrompts(28).continuity,/mantener o ajustar/);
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
 const selector={selectActivities:(rows,c)=>c.productKey==='control'?rows.filter(a=>a.kind!=='ep-checkpoint'):rows,open:()=> 'original-control-open'};
 const root={SPM_PROGRAM_CHECKPOINT:original,SPM_CONTROL_CHECKPOINT:selector,SPM_RESOURCE_CONTEXT:()=>context,addEventListener(){}};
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
 context={...context,day:1};
 assert.equal(root.SPM_PROGRAM_CHECKPOINT.assignment(context),null);
 assert.equal(root.SPM_VITALITY_CHECKPOINT.milestone(1),null);
 const selected=[{id:'main',kind:'erection'},{id:'program-checkpoint',kind:'program-checkpoint'},{id:'desire',kind:'desire'}];
 assert.deepEqual(root.SPM_CONTROL_CHECKPOINT.selectActivities(selected,context).map(x=>x.id),['main','desire']);
 assert.equal(selector.vitalitySelectionAdapter,undefined);
 assert.equal(root.SPM_CONTROL_CHECKPOINT.open(),'original-control-open');
 assert.deepEqual(root.SPM_CONTROL_CHECKPOINT.selectActivities(selected,{...context,day:14}),selected);
 const scheduled=(day,title='Mi evaluación del día 28')=>day!==28?selected:
  selected.map(a=>a.kind==='program-checkpoint'?{...a,title}:a);
 for(const [state,title] of [
  [{cycleStatus:'active',completed:[]},'Mi evaluación del día 28'],
  [{cycleStatus:'completed'},'Mi informe final · Vitality'],
  [{cycleStatus:'active',completed:[28]},'Mi informe final · Vitality']
 ]){
  const c={...context,day:28,...state};
  const rows=root.SPM_CONTROL_CHECKPOINT.selectActivities(selected,c);
  assert.deepEqual(structuredClone(rows),scheduled(28,title));
  assert.equal(root.SPM_PROGRAM_CHECKPOINT.assignment(c).title,title);
  assert.equal(selected[1].title,undefined,'selection cannot mutate shared agenda items');
 }
 for(const day of [7,14,21,28]){
  const weekly={id:'de-confidence-'+day,kind:'confidence',sourceDay:day};
  const other={...weekly,id:'other-confidence'},differentSource={...weekly,sourceDay:11};
  assert.deepEqual(structuredClone(root.SPM_CONTROL_CHECKPOINT.selectActivities([...selected,weekly,other,differentSource],{...context,day})),[...scheduled(day),other,differentSource]);
  assert.deepEqual(root.SPM_CONTROL_CHECKPOINT.selectActivities([...selected,weekly],{...context,day,productKey:'elite'}),[...selected,weekly]);
 }
 for(const day of [11,25]){
  const confidence={id:'de-confidence-'+day,kind:'confidence',sourceDay:day};
  assert.deepEqual(root.SPM_CONTROL_CHECKPOINT.selectActivities([...selected,confidence],{...context,day}),[...selected,confidence]);
 }
 for(const productKey of ['control','elite']){
  context={...context,productKey,primary:productKey==='control'?'ejaculation':'erection'};
  assert.equal(root.SPM_PROGRAM_CHECKPOINT.open('a',true),'original-open');
  assert.equal(root.SPM_PROGRAM_CHECKPOINT.assignment(context).title,'original-title');
  assert.equal(root.SPM_PROGRAM_CHECKPOINT.closingMarkup(true),'<p>original-close</p>');
  assert.deepEqual(root.SPM_CONTROL_CHECKPOINT.selectActivities(selected,context),selected);
 }
 assert.deepEqual(root.SPM_CONTROL_CHECKPOINT.selectActivities([...selected,{kind:'ep-checkpoint'}],{...context,productKey:'control'}),selected,'existing Control selection remains active');
 const adapted=root.SPM_PROGRAM_CHECKPOINT;
 assert.equal(root.SPM_VITALITY_CHECKPOINT.install(),true);
 assert.equal(root.SPM_PROGRAM_CHECKPOINT,adapted);
 assert.equal(calls.filter(c=>c[0]==='open').length,2);
});

test('readRows ignores the retired day-one support even when it conflicts with the primary practice',async()=>{
 const old={...make(14,4),milestone:1,submittedDay:1};
 const reads=[],root={SPM_RESOURCE_CONTEXT:()=>({productKey:'vitality',primary:'erection'}),SPM_DAILY_RECORDS:{
  readCheckpoints:async captured=>{reads.push(['checkpoints',captured]);return [{day_number:1,metadata:old},{day_number:14,metadata:make(14,2)}];},
  read:async(captured,day)=>{reads.push(['daily',captured,day]);return {main:practice(0), 'program-checkpoint':old};}
 },addEventListener(){}};
 root.window=root;root.document={createElement:()=>({}),head:{appendChild(){}},getElementById:()=>null};
 vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../premium-v2/vitality/checkpoint.js'),'utf8'),root);
 const rows=await root.SPM_VITALITY_CHECKPOINT.readRows('actual-user:actual-plan',14);
 assert.equal(rows[1].metrics.firmness,0);assert.equal(rows[1].metrics.desire,undefined);
 assert.equal(rows[14].metrics.firmness,2);
 assert.deepEqual(reads,[['checkpoints','actual-user:actual-plan'],['daily','actual-user:actual-plan',1],['daily','actual-user:actual-plan',7],['daily','actual-user:actual-plan',14]]);
 const html=root.SPM_VITALITY_CHECKPOINT.historyReport(rows,14);
 assert.match(html,/0 · Sin respuesta/);assert.doesNotMatch(html,/4 · Erección completa/);
 root.SPM_DAILY_RECORDS.read=async()=>({'program-checkpoint':old});
 assert.equal((await root.SPM_VITALITY_CHECKPOINT.readRows('actual-user:actual-plan',14))[1],undefined);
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
