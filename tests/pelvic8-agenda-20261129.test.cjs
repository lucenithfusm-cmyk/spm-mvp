const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const root=path.resolve(__dirname,'..'),window={};
vm.runInNewContext(fs.readFileSync(path.join(root,'premium-v2/agenda-balanced-20261128.js'),'utf8'),{window});
const {build,sessions}=require('../premium-v2/agenda-pelvic8-20261129.js');
const base=window.SPM_BALANCED_AGENDA_MANIFEST,{manifest}=build(base,sessions);
const rows=d=>Object.entries(d).flatMap(([day,v])=>[v.primary,v.support,...v.resources].filter(Boolean).map(a=>({day:+day,a})));
for(const [r,days] of Object.entries({...manifest.routes,...manifest.variants})){
 test(r+' · 28 days; eight distinct voluntary Lab encounters; no lost activities',()=>{
 const flat=rows(days),before=rows(({...base.routes,...base.variants})[r]),lab=flat.filter(x=>x.a.family==='pelvic_lab');
 assert.equal(Object.keys(days).length,28);assert.equal(lab.length,8);assert.equal(lab[2].day,10);assert.equal(lab[5].day,21);assert.equal(lab[6].day,24);assert.equal(lab[7].day,26);
 assert.deepEqual(lab.map(x=>x.a.pelvicSession),[1,2,3,4,5,6,7,8]);
 assert.equal(new Set(lab.flatMap(x=>x.a.pelvicActivityIds)).size,18);
 assert.equal(lab.flatMap(x=>x.a.pelvicActivityIds).length,18);
 for(let w=0;w<4;w++)assert.equal(lab.filter(x=>Math.floor((x.day-1)/7)===w).length,2);
 assert.ok(lab.every((x,i)=>!i||x.day-lab[i-1].day>=2));
 for(const x of lab){assert.equal(x.a.optional,true);assert.equal(x.a.pelvicIntent,'daily-relax');assert.ok(!flat.some(y=>y.day===x.day&&y.a.family==='pelvic_strength'));}
 const comparable=x=>[x.day,x.a.id,x.a.contentId,x.a.sourceDay,x.a.contentVersion,x.a.optional,x.a.condition];
 assert.deepEqual(flat.filter(x=>x.a.family!=='pelvic_lab').map(comparable),before.filter(x=>x.a.family!=='pelvic_lab').map(comparable));
 for(let d=1;d<=28;d++){const a=flat.filter(x=>x.day===d).map(x=>x.a);assert.ok(a.length);assert.equal(new Set(a.map(x=>x.id)).size,a.length);assert.equal(new Set(a.map(x=>x.contentId)).size,a.length);assert.ok(a.every(x=>x.scheduledDay===d));}
 });
}
test('client shared version and source inventory',()=>{
 const ctx={window:{}};vm.runInNewContext(fs.readFileSync(path.join(root,'premium-v2/pelvic-floor-lab/session-content-20261129.js'),'utf8'),ctx);
 const content=ctx.window.SPM_PELVIC8_CONTENT;
 assert.equal(content.activities.length,18);assert.deepEqual(JSON.parse(JSON.stringify(content.sessions)),sessions);
 const live=fs.readFileSync(path.join(root,'premium-v2/live.html'),'utf8'),review=fs.readFileSync(path.join(root,'premium-v2/program-review-v1.js'),'utf8');
 for(const s of [live,review])assert.ok(s.includes('agenda-pelvic8-20261129.js'));
});

test('premium visual mappings are clinically relevant and attached to content rather than date',()=>{const ctx={window:{}};vm.runInNewContext(fs.readFileSync(path.join(root,'premium-v2/pelvic-floor-lab/session-content-20261129.js'),'utf8'),ctx);const a=ctx.window.SPM_PELVIC8_CONTENT.activities;assert.equal(a.find(x=>x.id==='technique').visual,'');assert.equal(a.find(x=>x.id==='relax-first').visual,'');assert.equal(a.find(x=>x.id==='overload').visual,'');assert.ok(a.every(x=>x.lead));});

test('day 24: opens three independent optional visual guides and cancels audio on navigation',()=>{
 const window={},events={},root={innerHTML:'',addEventListener:(name,fn)=>{events[name]=fn},querySelector:()=>null};
 const context={day:24,pelvicSession:7,origin:'dailyPlan',intent:'daily-relax',activityId:'pelvic-daily-lab',restriction:'none'};
 let writes=0,canceled=0,spoken='';
 window.parent={SPM_PELVIC_LAB_HOST:{getContext:()=>context,write:()=>{writes++;return true;},onResult:()=>{writes++;return true;},close:()=>{}}};
 window.addEventListener=()=>{};
 window.SPM_VOICE={listen:(s)=>{spoken=s},cancel:()=>{canceled++}};
 const box=vm.createContext({window,document:{getElementById:()=>root,addEventListener:()=>{}},clearInterval:()=>{}});
 const file=p=>fs.readFileSync(path.join(__dirname,'../premium-v2/pelvic-floor-lab',p),'utf8');
 vm.runInContext(file('session-content-20261129.js'),box);
 vm.runInContext(file('session-v3.js'),box);
 const click=act=>events.click({target:{closest:()=>({dataset:{action:act}})}});
 assert.match(root.innerHTML,/Ubicar la zona/);
 for(const [key,asset] of [['awareness','pelvic-anatomy-Be2oguaa.jpg'],['breath','spm-pf-day24-breathe.gif'],['release','spm-pelvic-relaxation-animation.webp']]){
  click('open-library-guide:'+key);
  assert.ok(root.innerHTML.includes(asset));
  assert.doesNotMatch(root.innerHTML,/data-action="open-library-guide:/);
  click('listen');
  assert.equal(spoken,window.SPM_PELVIC8_CONTENT.day24Guides[key].trainer);
  click('return-library');
  assert.match(root.innerHTML,/Ubicar la zona/);
 }
 assert.equal(writes,0);assert.equal(canceled,3);
 click('open-library-guide:release');click('continue-library');
 assert.match(root.innerHTML,/Adapta la práctica a tu ritmo/);
 assert.equal(writes,0);
});

test('day 26: distinct feedback guides; navigation does not complete practice',()=>{
 const window={},events={},root={innerHTML:'',addEventListener:(name,fn)=>{events[name]=fn},querySelector:()=>null};
 const context={day:26,pelvicSession:8,origin:'dailyPlan',intent:'daily-relax',activityId:'pelvic-daily-lab',restriction:'none'};
 let writes=0,canceled=0,spoken='';
 window.parent={SPM_PELVIC_LAB_HOST:{getContext:()=>context,write:()=>{writes++;return true;},onResult:()=>{writes++;return true;},close:()=>{}}};
 window.addEventListener=()=>{};
 window.SPM_VOICE={listen:(s)=>{spoken=s},cancel:()=>{canceled++}};
 const box=vm.createContext({window,document:{getElementById:()=>root,addEventListener:()=>{}},clearInterval:()=>{}});
 const file=p=>fs.readFileSync(path.join(__dirname,'../premium-v2/pelvic-floor-lab',p),'utf8');
 vm.runInContext(file('session-content-20261129.js'),box);
 vm.runInContext(file('session-v3.js'),box);
 const click=act=>events.click({target:{closest:()=>({dataset:{action:act}})}});
 assert.match(root.innerHTML,/Comenzar mi práctica/);
 for(const [key,asset] of [['support','spm-posture-seated-20261113.webp'],['breath','spm-pf-day26-breathe.gif'],['tension','pelvic-anatomy-Be2oguaa.jpg'],['unclear','spm-posture-seated-20261113.webp']]){
  click('open-perception-guide:'+key);
  assert.ok(root.innerHTML.includes(asset));
  assert.doesNotMatch(root.innerHTML,/data-action="open-perception-guide:/);
  click('listen');
  assert.equal(spoken,window.SPM_PELVIC8_CONTENT.day26Guides[key].trainer);
  click('return-perception');
  assert.match(root.innerHTML,/Comenzar mi práctica/);
  assert.ok(root.innerHTML.includes('data-action="open-perception-guide:'+key+'" aria-pressed="true"'));
 }
 assert.equal(writes,0);assert.equal(canceled,4);
 click('open-perception-guide:unclear');click('continue-perception');
 assert.match(root.innerHTML,/Comenzar mi práctica/);assert.equal(writes,0);
 click('guide-end');assert.match(root.innerHTML,/Registra tu experiencia/);assert.equal(writes,0);
});

test('each encounter shows its week, position and unified premium objective',()=>{
 const file=name=>fs.readFileSync(path.join(root,'premium-v2/pelvic-floor-lab',name),'utf8');
 for(let session=1;session<=8;session++){
  const rootNode={innerHTML:'',addEventListener(){}};
  const window={addEventListener(){},parent:{SPM_PELVIC_LAB_HOST:{getContext:()=>({
   day:3,pelvicSession:session,origin:'dailyPlan',intent:'daily-relax',activityId:'pelvic-daily-lab',restriction:'none'
  })}}};
  const sandbox={window,document:{getElementById:()=>rootNode,addEventListener(){}}};
  vm.runInNewContext(file('session-content-20261129.js'),sandbox);
  vm.runInNewContext(file('session-v3.js'),sandbox);
  assert.ok(rootNode.innerHTML.includes('Semana '+Math.ceil(session/2)+' de 4'));
  assert.ok(rootNode.innerHTML.includes('Sesión '+((session-1)%2+1)+' de 2'));
  assert.match(rootNode.innerHTML,/Tu objetivo de esta sesión/);
  assert.ok(rootNode.innerHTML.includes('session-goal'));
  assert.ok(rootNode.innerHTML.includes('activity-lead'));
  if(session===1){assert.match(rootNode.innerHTML,/spm-pf-welcome\.gif/);}
 }
});

for(const session of [1,2])test('session '+session+' has narrated phases, a visible timer and optional duration',()=>{
 const file=name=>fs.readFileSync(path.join(root,'premium-v2/pelvic-floor-lab',name),'utf8');
 const handlers={},rootNode={innerHTML:'',addEventListener:(key,fn)=>{handlers[key]=fn},querySelector:()=>null};
 let now=0,tick,writes=0;const spoken=[];
 const window={addEventListener(){},SPM_VOICE:{listen(text){spoken.push(text)},cancel(){}},parent:{SPM_PELVIC_LAB_HOST:{
  getContext:()=>({day:session===1?3:7,pelvicSession:session,origin:'dailyPlan',intent:'daily-relax',activityId:'pelvic-daily-lab',restriction:'none'}),
  write:()=>{writes++;return true;}
 }}};
 const sandbox={window,document:{getElementById:()=>rootNode,addEventListener(){}},performance:{now:()=>now},
  setInterval:fn=>{tick=fn;return 1},clearInterval:()=>{tick=null}};
 vm.runInNewContext(file('session-content-20261129.js'),sandbox);
 vm.runInNewContext(file('session-v3.js'),sandbox);
 const click=action=>handlers.click({target:{closest:()=>({dataset:{action}})}});
 if(session===1){
  click('next');click('next');click('next');
  assert.match(rootNode.innerHTML,/Semana 1 · Práctica guiada/);
 }else{
  assert.doesNotMatch(rootNode.innerHTML,/spm-pf-prepare\.gif/);
  assert.match(rootNode.innerHTML,/spm-posture-seated-20261113\.webp/);
  click('next');
  assert.match(rootNode.innerHTML,/spm-pf-hand-on-abdomen\.gif/);
  click('listen');assert.match(spoken.pop(),/Coloca una mano sobre el abdomen/);
 }
 assert.match(rootNode.innerHTML,/id="clock">00:00/);
 assert.match(rootNode.innerHTML,/id="remaining">00:12/);
 click('guide-toggle');assert.match(spoken.at(-1),session===1?/^Percibe\. Nota el apoyo/:/^Apoya la espalda/);
 now=12000;tick();assert.match(spoken.at(-1),session===1?/^Dirige la atención/:/^Deja entrar/);
 now=36000;tick();assert.match(spoken.at(-1),session===1?/^Suelta\./:/^Permite que la mandíbula/);
 now=54000;tick();assert.match(rootNode.innerHTML,/Repetir guía/);assert.equal(tick,null);
 click('guide-toggle');now=55000;click('next');
 assert.equal(tick,null);
 assert.match(rootNode.innerHTML,/Volver a mi entrenamiento/);
 assert.doesNotMatch(rootNode.innerHTML,/data-action="save"/);
 assert.equal(writes,0);
});

test('all eight sessions have distinct narrated exercises, explicit completion and one concise outcome',()=>{
 const read=name=>fs.readFileSync(path.join(root,'premium-v2/pelvic-floor-lab',name),'utf8');
 const titles=new Set();
 for(let session=1;session<=8;session++){
  const handlers={},spoken=[],writes=[],results=[],state={},box={innerHTML:'',querySelector:()=>null,addEventListener:(n,f)=>{handlers[n]=f}};
  const ctx={day:3,pelvicSession:session,origin:'dailyPlan',intent:'daily-relax',activityId:'pelvic-daily-lab',restriction:'none'};
  let now=0,tick=null;
  const window={addEventListener(){},SPM_VOICE:{listen:x=>spoken.push(x),cancel(){}},parent:{SPM_PELVIC_LAB_HOST:{getContext:()=>ctx,getState:()=>state,write:(k,v)=>{state[k]=v;writes.push(k);return true},onResult:r=>{results.push(r);return true},close(){}}}};
  const sandbox={window,document:{getElementById:()=>box,addEventListener(){}},performance:{now:()=>now},setInterval:f=>{tick=f;return 1},clearInterval:()=>{tick=null}};
  vm.runInNewContext(read('session-content-20261129.js'),sandbox);
  vm.runInNewContext(read('session-v3.js'),sandbox);
  const click=action=>handlers.click({target:{closest:()=>({dataset:{action}})}});
  for(let n=0;n<(session===1?3:session===8?0:1);n++)click('next');
  const profile=window.SPM_PELVIC8_CONTENT.practices[session-1];titles.add(profile.title);
  assert.ok(box.innerHTML.includes(profile.title));assert.match(box.innerHTML,/Comenzar mi práctica/);if(session<=2)assert.deepEqual(Array.from(profile.steps,x=>x.label),['Percibe','Respira','Suelta']);
  click('guide-toggle');assert.ok(tick);const first=spoken.at(-1);
  now=profile.steps[0].seconds*1000;tick();assert.notEqual(spoken.at(-1),first);
  click('guide-end');
  if(session===8){assert.match(box.innerHTML,/Registra tu experiencia/);click('next');click('next');}
  assert.match(box.innerHTML,/Cierra tu práctica/);assert.doesNotMatch(box.innerHTML,/choose:performed:/);
  assert.equal(writes.length,0);
  click('choose:outcome:release');click('choose:voluntaryControl:yes');click('save');
  assert.equal(results.length,1);assert.equal(results[0].weekly.session,session);assert.equal(results[0].fullRelease,true);
 }
 assert.equal(titles.size,8);
});
test('synthetic review defaults to eight Lab encounters',()=>{const code=fs.readFileSync(path.join(root,'premium-v2/program-review-v1.js'),'utf8');assert.ok(code.includes("params.get('agenda')==='v1'?'spm-20261127-v1':'spm-20261129-v3'"));});
