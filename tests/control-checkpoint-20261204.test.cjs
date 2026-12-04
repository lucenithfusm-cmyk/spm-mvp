const test=require('node:test'),assert=require('node:assert/strict'),api=require('../premium-v2/control-checkpoint-v1.js');
const make=(d,v,s)=>api.createRecord(d,{scores:Object.fromEntries(api.FIELDS.map(([k])=>[k,v])),time:{status:s===null?'not-evaluable':'measured',seconds:s},technique:'squeeze',next:'pause',pedt:null,reflection:''});
test('one Control checkpoint, Elite unchanged',()=>{const rows=[{kind:'program-checkpoint',id:'program-checkpoint',assignmentId:'original'},{kind:'ep-checkpoint'},{kind:'pelvic'}];const c=api.selectActivities(rows,{primary:'ejaculation',productKey:'control',day:14});assert.equal(c.length,2);assert.equal(c[0].assignmentId,'original');assert.equal(api.selectActivities(rows,{primary:'ejaculation',productKey:'elite',day:14}),rows);});
test('real improvement, decline, missing and no evaluation',()=>{const a=make(1,1,45),b=make(14,2,60),f=make(28,3,95);assert.ok([a,b,f].every(api.valid));assert.equal(api.evolution({1:a,28:f},28).improved.length,5);assert.equal(api.evolution({1:a,28:make(28,0,null)},28).lower.length,5);assert.equal(api.evolution({1:a,28:make(28,null,null)},28).comparable,0);assert.equal(api.evolution({28:f},28).comparable,0);});
test('report distinguishes missing and non-evaluable, includes training analogy',()=>{const html=api.report({1:make(1,1,45),28:make(28,null,null)},[],28);assert.match(html,/No evaluable/);assert.match(html,/Sin registro/);assert.match(html,/entrenamiento físico/);assert.doesNotMatch(html,/garantiza/);assert.equal(api.timing(null,{ielt_evaluable:true,ielt_seconds:42}).seconds,42);});

test('encouragement leads the report, with completion congratulations only after closure',()=>{
 const done=api.report({},[],28,true),reached=api.report({},[],28,false),mid=api.report({},[],14,false);
 assert.ok(done.indexOf('¡Felicitaciones, lo has logrado!')<done.indexOf('Tu informe de evolución'));
 assert.ok(done.indexOf('Culminaste tu recorrido de 28 días')<done.indexOf('El entrenamiento continúa contigo'));
 assert.ok(done.indexOf('El entrenamiento continúa contigo')<done.indexOf('Piensa en el entrenamiento físico'));
 assert.match(reached,/¡Felicitaciones por llegar al día 28!/);
 assert.doesNotMatch(reached,/Culminaste tu recorrido/);
 assert.match(mid,/¡Vas por buen camino!/);
 assert.match(mid,/Has llegado a la mitad de tu recorrido/);
});

test('three visual milestones appear in the shipped report without replacing the clinical narrative',()=>{
 const a=api.report({},[],1,false),b=api.report({},[],14,false),f=api.report({},[],28,true);
 assert.match(a,/control-milestone-start/);assert.match(b,/control-milestone-mid/);assert.match(b,/14 \/ 28 días/);
 assert.match(f,/control-trophy-halo/);assert.ok(f.indexOf('control-trophy-halo')<f.indexOf('¡Felicitaciones, lo has logrado!'));
 assert.match(api.report({},[],28,false),/¡Felicitaciones por llegar al día 28!/);
});
