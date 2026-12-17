const test=require('node:test'),assert=require('node:assert/strict'),api=require('../premium-v2/control-checkpoint-v1.js');
const make=(d,v,s)=>api.createRecord(d,{scores:Object.fromEntries(api.FIELDS.map(([k])=>[k,v])),time:{status:s===null?'not-evaluable':'measured',seconds:s},technique:'squeeze',next:'pause',pedt:null,reflection:''});
test('one Control checkpoint, Elite unchanged',()=>{const rows=[{kind:'program-checkpoint',id:'program-checkpoint',assignmentId:'original'},{kind:'ep-checkpoint'},{kind:'pelvic'}];const c=api.selectActivities(rows,{primary:'ejaculation',productKey:'control',day:14});assert.equal(c.length,2);assert.equal(c[0].assignmentId,'original');assert.equal(api.selectActivities(rows,{primary:'ejaculation',productKey:'elite',day:14}),rows);});
test('real improvement, decline, missing and no evaluation',()=>{const a=make(1,1,45),b=make(14,2,60),f=make(28,3,95);assert.ok([a,b,f].every(api.valid));assert.equal(api.evolution({1:a,28:f},28).improved.length,5);assert.equal(api.evolution({1:a,28:make(28,0,null)},28).lower.length,5);assert.equal(api.evolution({1:a,28:make(28,null,null)},28).comparable,0);assert.equal(api.evolution({28:f},28).comparable,0);});
// The app reads the actual Control cycle and tab. A caller-supplied flag must
// never unlock a report. Isolate each fixture so no global survives a test.
const source=require('node:fs').readFileSync(require.resolve('../premium-v2/control-checkpoint-v1.js'),'utf8');
function checkpoint(day,closed=false,view='today'){
 const state={productKey:'control',primary:'ejaculation',userId:'test',planId:'test-plan',day,
  cycleStatus:closed?'completed':'active',completed:Array.from({length:closed?28:day-1},(_,i)=>i+1)};
 const sandbox={module:{exports:{}},SPM_RESOURCE_CONTEXT:()=>state,
  document:{getElementById:id=>id==='plan'?{dataset:{spmDailyView:view}}:null}};
 require('node:vm').runInNewContext(source,sandbox);
 return sandbox.module.exports;
}

test('report distinguishes missing and non-evaluable, includes training analogy',()=>{
 const rows={1:make(1,1,45),28:make(28,null,null)};
 assert.equal(checkpoint(28).report(rows,[],28,true),'');
 const html=checkpoint(28,true).report(rows,[],28);
 assert.match(html,/No evaluable/);
 assert.match(html,/Sin registro/);
 assert.match(html,/entrenamiento físico/);
 assert.doesNotMatch(html,/garantiza/);
 assert.equal(api.timing(null,{ielt_evaluable:true,ielt_seconds:42}).seconds,42);
});

test('encouragement leads the report, with completion congratulations only after closure',()=>{
 const done=checkpoint(28,true).report({},[],28),reached=checkpoint(28).report({},[],28,true),mid=checkpoint(14).report({},[],14);
 const order=['¡Felicitaciones, lo has logrado!','Culminaste tu recorrido de 28 días','Tu informe de evolución','El entrenamiento continúa contigo','Piensa en el entrenamiento físico'];
 let previous=-1;
 for(const text of order){
  const position=done.indexOf(text);
  assert.ok(position>previous,'Expected in order: '+text);
  previous=position;
 }
 assert.equal(reached,'');
 assert.doesNotMatch(reached,/Culminaste tu recorrido/);
 assert.match(mid,/¡Vas por buen camino!/);
 assert.match(mid,/Has llegado a la mitad de tu recorrido/);
});

test('three visual milestones appear in the shipped report without replacing the clinical narrative',()=>{
 const a=checkpoint(1).report({},[],1),b=checkpoint(14).report({},[],14),f=checkpoint(28,true).report({},[],28);
 assert.match(a,/control-milestone-start/);
 assert.match(b,/control-milestone-mid/);
 assert.match(b,/14 \/ 28 días/);
 assert.match(f,/control-trophy-halo/);
 assert.ok(f.indexOf('control-trophy-halo')<f.indexOf('¡Felicitaciones, lo has logrado!'));
 for(const blocked of [checkpoint(2),checkpoint(27),checkpoint(28),checkpoint(28,true,'library')]){
  assert.equal(blocked.report({},[],28,true),'');
  assert.equal(blocked.closingMarkup(),'');
 }
 assert.match(checkpoint(28,true).closingMarkup(),/control-trophy-halo/);
});
