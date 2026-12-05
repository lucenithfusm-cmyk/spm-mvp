const test=require('node:test'),assert=require('node:assert/strict'),w=require('../premium-v2/control-welcome-v1.js');
const plan={userId:'u1',planId:'p1',productKey:'control',primary:'ejaculation',day:1,completed:[],cycleStatus:'active',safety:'none'};
const values=new Map(),store={getItem:k=>values.get(k),setItem:(k,v)=>values.set(k,v)};
test('welcome is specific to Control and four skill icons without repeating the technique schedule',()=>{assert.equal(w.eligible(plan),true);assert.equal(w.eligible({...plan,productKey:'elite'}),false);assert.deepEqual(w.weeks.map(a=>a[1]),['Reconoce','Regula','Integra','Consolida']);assert.doesNotMatch(w.narration,/Stop|primera semana|segunda semana|tercera semana/i);assert.match(w.narration,/se repiten/);});
test('first entrance only, per account and plan; no override of safety or progress',()=>{assert.ok(w.shouldOffer(plan,store));store.setItem(w.key(plan),'1');assert.equal(w.shouldOffer(plan,store),false);assert.ok(w.shouldOffer({...plan,planId:'p2'},store));assert.equal(w.shouldOffer({...plan,day:2},store),false);assert.equal(w.shouldOffer({...plan,completed:[1]},store),false);assert.equal(w.shouldOffer({...plan,safety:'review'},store),false);});

test('welcome ships the journey illustration and distinct weekly icons',()=>{const s=require('node:fs').readFileSync(require('node:path').join(__dirname,'../premium-v2/control-welcome-v1.js'),'utf8');assert.match(s,/control-welcome-route/);assert.match(s,/weekSymbol\(n\)/);assert.match(s,/control-week-symbol/);});

test('welcome sentences fit mobile speech and preserve control eyaculatorio',()=>{assert.match(w.narration,/control eyaculatorio/);assert.ok(w.narration.split('\n').every(p=>p.length<=160&&/[.!?]$/.test(p)));assert.match(w.narration,/días 14 y 28/);});
