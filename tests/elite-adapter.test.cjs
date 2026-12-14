const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {JSDOM}=require('../labs/desire/node_modules/jsdom');
const root=path.resolve(__dirname,'..'),read=p=>fs.readFileSync(path.join(root,p),'utf8');
const script=read('premium-v2/elite/adapter.js'),wait=()=>new Promise(r=>setTimeout(r,25));
const erectionDays=[1,3,6,9,12,15,18,21,24,27];
function fixture(){
 const dom=new JSDOM('<!doctype html><html><body><div id="elite-program"></div><div id="plan"><div id="spmDailyLibraryIntro"><h2></h2><p></p></div><div data-direct-practice="erection"><button data-daily-open="main">Iniciar 4 pantallas táctiles</button></div><div class="spm-movement-preview"><img src="assets/activity/cards-v1/01-caminata-cardio-moderado.jpg"></div></div><div id="spmDailyWorkspace"></div></body></html>',{url:'https://spm.test/premium-v2/elite/index.html',runScripts:'outside-only',pretendToBeVisual:true});
 const w=dom.window,ctx={productKey:'elite',userId:'u',planId:'p',day:1,primary:'confidence',scheduleVersion:'spm-20261203-v4',safety:'none',flags:[]},mounts=[],saves=[],fallback=[],home=[];
 const routes=Object.fromEntries(erectionDays.map((day,index)=>[day,{id:'main',kind:'erection',sourceDay:day,scheduledDay:day,erectionLesson:index+1,assignmentId:'elite:'+day,contentId:'erection:lesson:'+(index+1),scheduleVersion:'spm-20261203-v4',routeVersion:'spm-elite-20261214-v1'}]));
 let active=null,restricted=false;
 w.HTMLElement.prototype.scrollIntoView=function(){};
 w.SPM_RESOURCE_CONTEXT=()=>ctx;w.SPM_ELITE_AGENDA={assignment:(day,id)=>id==='main'?routes[day]:null};
 const recovery={pending:()=>['e_firm'],blocks:()=>true,notice:()=> 'Completar evaluación'};w.SPM_PROGRAM_RECOVERY=recovery;
 w.SPM_AGENDA={resolve(c){const item=routes[c.day];return{ok:true,assignments:[...(item?[item]:[]),{id:'m',kind:'wellness',tip:{id:'mov.07',category:'movement'}}],required:item?[item]:[],resources:[]}},matches:(a,r)=>a.assignmentId===r.assignmentId};
 w.SPM_ERECTION_PRACTICE={supports:(c,a)=>c.primary==='erection'&&a?.id==='main',open:a=>{fallback.push(a);return 'legacy'},valid:r=>r?.confirmed===true,stop(){},pause(){}};
 w.SPM_ACTIVE_MODULE_RELEASE={resolve:(c,a)=>c.primary==='erection'&&a?.kind==='erection'?{module:'SPM_ED_DAY'+a.erectionLesson+'_TOUCH'}:null,ready:()=>true};
 for(let i=1;i<=10;i++)w['SPM_ED_DAY'+i+'_TOUCH']={mount(options){mounts.push({lesson:i,options});return true},stop(){},pause(){}};
 w.SPM_DAILY_RECORDS={read:async()=>({})};
 w.SPM_DAILY_PRACTICE={assignments:c=>w.SPM_AGENDA.resolve(c||ctx).assignments,active:()=>active,restricted:()=>restricted,
  saveActivity:async(id,record,scope,day)=>{saves.push({id,record,scope,day});return{ok:true}},open:()=>home.push('today'),returnToToday:()=>home.push('return')};
 w.SPM_ELITE_SHELL={home:()=>home.push('shell')};w.eval(script);w.SPM_ELITE_ADAPTER.guard();
 return{w,ctx,routes,recovery,mounts,saves,fallback,home,setActive:x=>active=x,setRestricted:x=>restricted=x,close:()=>w.close()};
}

test('Elite preserves approved movement resources, concise practice CTA, and assessment recovery guards',()=>{
 const h=fixture();try{
  assert.equal(h.w.SPM_PROGRAM_RECOVERY,h.recovery);assert.deepEqual(h.w.SPM_PROGRAM_RECOVERY.pending(),['e_firm']);assert.equal(h.w.SPM_PROGRAM_RECOVERY.blocks(),true);
  const plan=h.w.SPM_AGENDA.resolve(h.ctx),photo=plan.assignments.find(a=>a.id==='m').tip;
  assert.equal(photo.image,'assets/activity/cards-v1/01-caminata-cardio-moderado.jpg');assert.equal(photo.elitePhoto,true);
  assert.equal(h.w.document.querySelector('[data-daily-open]').textContent,'Iniciar mi práctica');
  assert.ok(h.w.document.querySelector('[data-elite-movement-photo]'));
  assert.match(h.w.document.getElementById('spmElitePresentationStyle').textContent,/object-position:center top/);
  h.ctx.productKey='control';const untouched=h.w.SPM_AGENDA.resolve(h.ctx).assignments.find(a=>a.id==='m');assert.equal(untouched.tip.image,undefined);
 }finally{h.close()}
});

test('all10 approved erection screens can open as co-priority without changing real primary or source calendar',async()=>{
 const h=fixture();try{
  for(let i=0;i<erectionDays.length;i++){
   const day=erectionDays[i];h.ctx.day=day;const a=h.routes[day];h.setActive({id:'main',scope:'u:p',day});
   assert.equal(h.w.SPM_ERECTION_PRACTICE.supports(h.ctx,a),true);
   assert.equal(h.w.SPM_ACTIVE_MODULE_RELEASE.resolve(h.ctx,a).module,'SPM_ED_DAY'+(i+1)+'_TOUCH');
   assert.equal(await h.w.SPM_ERECTION_PRACTICE.open(a),true);
   const mounted=h.mounts.at(-1);assert.equal(mounted.lesson,i+1);assert.equal(mounted.options.calendarDay,day);assert.equal(mounted.options.valid(),true);
   await mounted.options.save({confirmed:true,source:'approved-ui'});
   const saved=h.saves.at(-1);assert.equal(saved.id,'main');assert.equal(saved.day,day);assert.equal(saved.record.day,day);assert.equal(saved.record.erectionLesson,i+1);
   assert.equal(h.ctx.primary,'confidence');
  }
  assert.equal(h.fallback.length,0);
 }finally{h.close()}
});

test('assigned lesson identity, safety, account and concurrent day changes remain guards',async()=>{
 const h=fixture();try{
  const a=h.routes[1];h.setActive({id:'main',scope:'u:p',day:1});
  assert.equal(h.w.SPM_ERECTION_PRACTICE.supports(h.ctx,{...a,assignmentId:'other'}),false);
  assert.equal(await h.w.SPM_ERECTION_PRACTICE.open({...a,erectionLesson:2}),false);
  h.setRestricted(true);assert.equal(await h.w.SPM_ERECTION_PRACTICE.open(a),false);h.setRestricted(false);
  let release;h.w.SPM_DAILY_RECORDS.read=()=>new Promise(r=>release=r);
  const pending=h.w.SPM_ERECTION_PRACTICE.open(a);h.ctx.day=3;release({});assert.equal(await pending,false);assert.equal(h.mounts.length,0);
  h.ctx.day=1;h.ctx.userId='';assert.equal(h.w.SPM_ERECTION_PRACTICE.supports(h.ctx,a),false);
  h.ctx.productKey='control';assert.equal(await h.w.SPM_ERECTION_PRACTICE.open(a),'legacy');
 }finally{h.close()}
});

async function epHarness(tech,day){
 const {composeRoute}=await import('../premium-v2/elite/route-policy.mjs');
 const route=composeRoute({motives:['erection','ejaculation'],profile:{primary:'erection'}});
 const names={squeeze:['ejaculatory-squeeze-v1.js','SPM_SQUEEZE_V1','spmSqueezeV1'],startstop:['ejaculatory-startstop-v2.js','SPM_STARTSTOP_V2','spmStartStopV2'],combined:['ejaculatory-combined-v1.js','SPM_COMBINED_V1','spmCombinedV1']};
 const [file,key,id]=names[tech];
 const dom=new JSDOM('<!doctype html><html><body><section id="elite-program"></section><div id="plan"></div></body></html>',{url:'https://spm.test/premium-v2/elite/index.html',runScripts:'outside-only',pretendToBeVisual:true});
 const w=dom.window,ctx={productKey:'elite',userId:'u',planId:'p',primary:'erection',day,scheduleVersion:route.scheduleVersion,safety:'none',flags:[],checkins:[]},writes=[],homes=[];
 const originalErection={day,completed:true,erectionPracticeVersion:1,erectionLesson:route.days[day].find(a=>a.kind==='erection')?.erectionLesson},records={[day]:{main:originalErection}};
 const active={id:'ep-main',scope:'u:p',day};
 w.HTMLMediaElement.prototype.pause=function(){};w.HTMLElement.prototype.scrollIntoView=function(){};
 w.SPM_RESOURCE_CONTEXT=()=>ctx;w.SPM_ELITE_AGENDA={assignment:(d,id)=>route.days[d]?.find(a=>a.id===id)||null};
 w.SPM_AGENDA={resolve:()=>({ok:true,assignments:route.days[ctx.day],required:[],resources:[]})};
 w.SPM_DAILY_RECORDS={read:async(scope,d)=>{assert.equal(scope,'u:p');return records[d]||{}}};
 w.SPM_DAILY_PRACTICE={assignments:()=>route.days[ctx.day],active:()=>active,restricted:()=>ctx.safety!=='none',
  saveActivity:async(id,record,scope,d)=>{const spec=route.days[d].find(a=>a.id===id);writes.push({id,record:{...record,assignmentId:spec.assignmentId,routeVersion:spec.routeVersion},scope,day:d});records[d]={...(records[d]||{}),[id]:{...record,completed:true}};return{ok:true}},open:()=>homes.push('today'),returnToToday:()=>homes.push('return')};
 w.SPM_ELITE_SHELL={home:()=>homes.push('shell')};w.speechSynthesis={cancel(){},getVoices(){return[]},speak(){}};w.SpeechSynthesisUtterance=function(t){this.text=t};
 w.eval(require('./helpers/device-voice-fixture.cjs').read('premium-v2/device-voice-v1.js'));w.eval(read('premium-v2/'+file));w.eval(script);w.SPM_ELITE_ADAPTER.guard();
 return{w,ctx,route,api:w[key],host:w.document.getElementById(id),ui:w.document.getElementById(id).shadowRoot,writes,records,originalErection,homes,close(){w[key].close(false);w.close()}};
}

for(const [tech,day] of [['squeeze',1],['startstop',24],['combined',15]])test(tech+' shares a day with erection, stores ep-main and returns to Hoy after actual save',async()=>{
 const h=await epHarness(tech,day);try{
  assert.equal(h.ctx.primary,'erection');assert.equal(h.api.open(day,{origin:'dailyPlan'}),true);await wait();
  for(let i=0;i<3;i++)h.ui.querySelector('#next').click();
  const button=h.ui.querySelector('#registerBtn');if(button.disabled)h.ui.querySelector('#timerBtn').click();button.click();
  h.ui.querySelector('#next').click();
  for(const [id,value] of [['feeling','similar'],['difficulty','dificil'],['discomfort','ninguna'],['progress','no_seguro']]){const input=h.ui.querySelector('#'+id);if(input){input.value=value;input.dispatchEvent(new h.w.Event('change',{bubbles:true}));}}
  assert.equal(h.ui.querySelector('#saveBtn').disabled,false);h.ui.querySelector('#saveBtn').click();await wait();
  assert.equal(h.writes.length,1);assert.equal(h.writes[0].id,'ep-main');assert.equal(h.writes[0].record.tech,tech);assert.equal(h.writes[0].record.routeVersion,'spm-elite-20261214-v1');
  assert.equal(h.records[day].main,h.originalErection);assert.equal(h.ctx.primary,'erection');assert.equal(h.host.hidden,true);assert.ok(h.homes.includes('shell'));
 }finally{h.close()}
});

test('Elite EP cannot open an unassigned route or ignore recorded safety',async()=>{
 const h=await epHarness('squeeze',1);try{
  h.ctx.safety='review';assert.equal(h.api.open(1,{origin:'dailyPlan'}),false);h.ctx.safety='none';
  const assignment=h.w.SPM_ELITE_AGENDA.assignment;h.w.SPM_ELITE_AGENDA.assignment=()=>null;h.ctx.primary='ejaculation';assert.equal(h.api.open(1,{origin:'dailyPlan'}),false);
  h.w.SPM_ELITE_AGENDA.assignment=assignment;h.ctx.day=2;assert.equal(h.api.open(1,{origin:'dailyPlan'}),false);
  assert.equal(h.writes.length,0);
 }finally{h.close()}
});
