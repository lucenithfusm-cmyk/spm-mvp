(function eliteAdapter(root){
'use strict';
const context=()=>root.SPM_RESOURCE_CONTEXT?.();
const eligible=c=>c?.productKey==='elite';
const scope=c=>c?c.userId+':'+c.planId:'';
const same=(expected,day)=>eligible(context())&&scope(context())===expected&&Number(context().day)===Number(day);
const wrapped=new WeakSet();
const epViews={squeeze:['spmSqueezeV1','SPM_SQUEEZE_V1'],startstop:['spmStartStopV2','SPM_STARTSTOP_V2'],combined:['spmCombinedV1','SPM_COMBINED_V1']};
let returnNotice=null;
function clearNotice(force=false){if(returnNotice&&(force||!same(returnNotice.scope,returnNotice.day))){returnNotice.element.remove();returnNotice=null;}}
// Reuse the photographs from the approved movement library. The layout crops
// out the library card's printed dose; the assigned day's own guidance remains.
const movementPhotos={
 'mov.06':{image:'assets/activity/cards-v1/02-entrenamiento-fuerza.jpg',imageAlt:'Entrenamiento de fuerza funcional.'},
 'mov.07':{image:'assets/activity/cards-v1/01-caminata-cardio-moderado.jpg',imageAlt:'Hombre caminando al aire libre junto al agua.'},
 'mov.09':{image:'assets/activity/cards-v1/05-bailar-y-moverte.jpg',imageAlt:'Hombre bailando en una actividad grupal.'}
};
function wrapPresentation(){
 const original=root.SPM_AGENDA;if(!original||original.elitePresentation)return;
 root.SPM_AGENDA=Object.freeze({...original,elitePresentation:true,resolve(c){
  const plan=original.resolve(c);if(!eligible(c)||!plan.ok)return plan;
  const replacements=new Map();
  const present=a=>{
   if(replacements.has(a))return replacements.get(a);
   if(a.kind!=='wellness'||a.tip?.category!=='movement')return a;
   // The source catalogue identifies the exercise. Only the Elite calendar
   // determines the day shown on the card and announced to screen readers.
   const day=Number(c.day),photo=movementPhotos[a.tip.id];
   const tip={...a.tip,day,imageAlt:'Movimiento del día '+day+' · '+a.tip.title};
   if(photo)Object.assign(tip,photo,{elitePhoto:true});
   const shown={...a,tip};
   replacements.set(a,shown);return shown;
  };
  return {...plan,assignments:plan.assignments.map(present),required:plan.required.map(present),resources:plan.resources.map(present)};
 }});
 if(!document.getElementById('spmElitePresentationStyle')){
  const css=document.createElement('style');css.id='spmElitePresentationStyle';
  css.textContent='#plan img[data-elite-movement-photo]{display:block;width:100%;max-width:100%;height:auto;aspect-ratio:16/9;object-fit:cover;object-position:center top}';
  document.head.appendChild(css);
 }
}
function updateToday(){
 clearNotice();
 if(!eligible(context()))return;
 const intro=document.getElementById('spmDailyLibraryIntro');
 if(intro&&!intro.dataset.elite){intro.dataset.elite='true';const h=intro.querySelector('h2'),p=intro.querySelector('p');if(h)h.textContent='Tu biblioteca Elite';if(p)p.textContent='Encuentra las prácticas de tu recorrido y recursos para acompañar tu entrenamiento. Tu práctica asignada está en Hoy.';}
 const nav=document.querySelector('[data-daily-view="library"]');if(nav&&nav.textContent!=='Mi biblioteca')nav.textContent='Mi biblioteca';
 document.querySelectorAll('[data-direct-practice="erection"] [data-daily-open]').forEach(button=>{
  if(/^Iniciar \d+ pantallas táctiles(?:\s*→)?$/.test(button.textContent.trim()))button.textContent='Iniciar mi práctica';
 });
 document.querySelectorAll('.spm-movement-preview>img,.spm-movement-art').forEach(img=>{
  if(Object.values(movementPhotos).some(photo=>img.getAttribute('src')===photo.image)&&!img.hasAttribute('data-elite-movement-photo'))img.setAttribute('data-elite-movement-photo','true');
 });
}
const erectionDays=new Map([[1,1],[3,2],[6,3],[9,4],[12,5],[15,6],[18,7],[21,8],[24,9],[27,10]]);
function assignedErection(c,a){
 if(!eligible(c)||c.scheduleVersion!=='spm-20261203-v4'||typeof c.userId!=='string'||!c.userId||typeof c.planId!=='string'||!c.planId||a?.id!=='main'||a.kind!=='erection')return false;
 const lesson=erectionDays.get(Number(c.day)),assigned=root.SPM_ELITE_AGENDA?.assignment?.(Number(c.day),a.id);
 return !!lesson&&a.erectionLesson===lesson&&a.sourceDay===Number(c.day)&&a.scheduledDay===Number(c.day)&&
  assigned?.kind==='erection'&&assigned.assignmentId===a.assignmentId&&assigned.contentId===a.contentId&&assigned.erectionLesson===lesson;
}
function wrapErection(){
 const original=root.SPM_ERECTION_PRACTICE;
 if(!original||original.eliteBridge)return;
 let currentUI=null,generation=0;
 const permitted=(captured,day,assignment,token,host)=>{
  const c=context(),active=root.SPM_DAILY_PRACTICE?.active?.();
  return generation===token&&same(captured,day)&&host?.isConnected&&assignedErection(c,assignment)&&
   root.SPM_DAILY_PRACTICE?.restricted?.(c,assignment)!==true&&(!active||active.id===assignment.id&&active.scope===captured&&Number(active.day)===day);
 };
 const stop=()=>{generation++;currentUI?.stop?.();currentUI=null;original.stop?.();};
 const pause=()=>{currentUI?.pause?.();original.pause?.();};
 async function open(a){
  const c=context();if(!eligible(c))return original.open(a);
  if(!assignedErection(c,a))return false;
  const day=Number(c.day),lesson=erectionDays.get(day),ui=root['SPM_ED_DAY'+lesson+'_TOUCH'],host=document.getElementById('spmDailyWorkspace');
  if(!ui?.mount||!host?.isConnected)return false;
  stop();const token=generation,captured=scope(c);currentUI=ui;
  if(!permitted(captured,day,a,token,host))return false;
  host.innerHTML='<p class="spm-erection-status" role="status">Recuperando tu práctica de hoy…</p>';
  let prior={};
  try{
   const rows=await root.SPM_DAILY_RECORDS.read(captured,day);
   if(!permitted(captured,day,a,token,host))return false;
   const record=rows?.[a.id];
   if(record&&original.valid?.(record,day)&&root.SPM_AGENDA?.matches?.(a,record)!==false)prior={...record};
  }catch{
   if(permitted(captured,day,a,token,host))host.innerHTML='<p role="alert">No se pudo recuperar tu registro. Vuelve a Hoy y reintenta.</p>';
   return false;
  }
  return ui.mount({host,prior,scope:captured,calendarDay:day,
   valid:()=>permitted(captured,day,a,token,host),
   save:record=>{
    if(!permitted(captured,day,a,token,host))return Promise.reject(Error('La sesión o la práctica cambió. Vuelve a Hoy.'));
    return root.SPM_DAILY_PRACTICE.saveActivity(a.id,{...record,day,erectionLesson:lesson},captured,day);
   },onBack:()=>{if(same(captured,day)){root.SPM_DAILY_PRACTICE?.open?.();root.SPM_ELITE_SHELL?.home?.();}}
  });
 }
 root.SPM_ERECTION_PRACTICE={...original,eliteBridge:true,
  supports:(c,a)=>eligible(c)?assignedErection(c,a):original.supports(c,a),open,pause,stop};
 const released=root.SPM_ACTIVE_MODULE_RELEASE;
 if(released&&!released.eliteBridge)root.SPM_ACTIVE_MODULE_RELEASE=Object.freeze({...released,eliteBridge:true,
  resolve:(c,a)=>assignedErection(c,a)?released.resolve({...c,primary:'erection'},a):released.resolve(c,a),
  ready:(c,a)=>assignedErection(c,a)?!!root['SPM_ED_DAY'+erectionDays.get(Number(c.day))+'_TOUCH']&&released.ready({...c,primary:'erection'},a):released.ready(c,a)});
 root.addEventListener('spm:session-change',stop);
 root.addEventListener('spm:resourcecontext',()=>{if(currentUI)stop();});
}

function wrapPelvic(daily){
 const pelvic=root.SPM_PELVIC_LAB;if(!pelvic||wrapped.has(pelvic))return;wrapped.add(pelvic);
 const open=pelvic.openScheduled;
 pelvic.openScheduled=async function(opts={}){
  const c=context(),active=daily.active?.(),expected=scope(c),day=Number(c?.day);
  const assignment=eligible(c)?daily.assignments(c).find(a=>a.id===opts.activityId):null;
  if(opts.origin!=='dailyPlan'||opts.intent!=='daily-relax'||assignment?.kind!=='pelvic'||assignment.pelvicIntent!=='daily-relax'||active?.id!==assignment.id||Number(opts.day)!==day)return open.call(this,opts);
  let host,modal,close,record=null,pending=null,dailySaved=false;
  const current=()=>same(expected,day)&&daily.active?.()===active&&root.SPM_PELVIC_LAB_HOST===host&&modal?.open;
  const status=(text,error=false)=>{
   if(!current())return;
   const label=modal.querySelector('[data-pf-status]'),retry=modal.querySelector('[data-pf-retry]');
   if(label){label.textContent=text;label.dataset.error=String(error);}if(retry)retry.hidden=!error;
  };
  function finish(){
   if(pending)return pending;
   const request=Promise.resolve().then(async()=>{
    if(!record||!current())return false;
    status('Guardando tu práctica…');
    try{
     // The Lab's explicit final action already confirms the performed practice.
     // Persist its unchanged module result first, then use the daily validator.
     await pelvic.flush();if(!current())return false;status('Guardando tu práctica…');
     if(!dailySaved){
      const saved=await daily.saveActivity(assignment.id,{confirmed:true,pelvicResult:record},expected,day);
      if(saved?.ok!==true)throw Error('Practice not saved');dailySaved=true;
     }
     if(!current())return false;
     if(await close()===false)throw Error('Practice still pending');
     if(same(expected,day))root.SPM_ELITE_SHELL?.home();
     return true;
    }catch{status('No se pudo guardar tu práctica. Pulsa Reintentar guardado para continuar.',true);return false;}
   });
   pending=request;request.then(()=>{if(pending===request)pending=null;});return request;
  }
  const opened=await open.call(this,{...opts,onResult:value=>{
   if(!same(expected,day)||daily.active?.()!==active||opts.onResult?.(value)!==true)return false;
   record=JSON.parse(JSON.stringify(value));void finish();return true;
  }});
  host=root.SPM_PELVIC_LAB_HOST;modal=document.querySelector('.spm-pf-modal[open]');
  if(!host||!modal||!current())return opened;
  close=host.close.bind(host);
  const leave=()=>record?finish():close();
  host.close=leave;
  const back=modal.querySelector('[data-pf-close]'),retry=modal.querySelector('[data-pf-retry]'),retryModule=retry?.onclick;
  if(back)back.onclick=leave;
  if(retry)retry.onclick=()=>record?finish():retryModule?.call(retry);
  modal.addEventListener('cancel',event=>{event.preventDefault();event.stopImmediatePropagation();void leave();},true);
  return opened;
 };
}
function guard(){
 const daily=root.SPM_DAILY_PRACTICE;if(!daily||wrapped.has(daily))return;wrapped.add(daily);
 wrapPresentation();
 wrapErection();
 const save=daily.saveActivity;
 daily.saveActivity=async function(...args){
  const [id,data,expected,day]=args,c=context(),current=eligible(c)&&same(expected,day);
  const active=current?daily.active?.():null,assignment=current?daily.assignments(c).find(a=>a.id===id):null;
  const kind=assignment?.kind,epView=kind==='ejaculation'?epViews[data?.tech]:null;
  const epHost=current&&epView?document.getElementById(epView[0]):null;
  const epButton=epHost&&!epHost.hidden?epHost.shadowRoot?.querySelector('#saveBtn'):null;
  const lab=current&&active?.id===id&&data?.confirmed===true&&((kind==='breathing'&&data.source==='breathing-lab')||(kind==='sensate'&&data.source==='sensate-lab'))?document.querySelector(kind==='breathing'?'.spm-breathing-modal[open]':'.spm-sensate-modal[open]'):null;
  const host=lab?(kind==='breathing'?root.SPM_BREATHING_LAB_HOST:root.SPM_SENSATE_LAB_HOST):null;
  const result=await save.apply(this,args);
  if(result?.ok===true&&current&&epButton)root.setTimeout(()=>{
   if(!same(expected,day)||epHost.hidden||epHost.shadowRoot?.querySelector('#saveBtn')!==epButton||epButton.textContent!=='✓ Sesión guardada'||(active&&daily.active?.()&&daily.active()!==active))return;
   const api=root[epView[1]];if(typeof api?.close!=='function')return;
   const guidance=data.tech==='combined'&&data.discomfort==='dolor'?epHost.shadowRoot.querySelector('#saveStatus')?.textContent:'';
   api.close();daily.returnToToday?.();root.SPM_ELITE_SHELL?.home?.();
   if(guidance){const program=document.getElementById('elite-program');if(program){clearNotice(true);const element=document.createElement('p');element.className='notice';element.setAttribute('role','status');element.textContent=guidance;program.prepend(element);returnNotice={element,scope:expected,day:Number(day)};}}
  },0);
  if(result?.ok===true&&current&&host)root.setTimeout(async()=>{
   if(!same(expected,day)||!lab.open||daily.active?.()!==active)return;
   const latest=kind==='breathing'?root.SPM_BREATHING_LAB_HOST:root.SPM_SENSATE_LAB_HOST;
   if(latest!==host||typeof host.close!=='function')return;
   try{if(await host.close()!==false&&same(expected,day))root.SPM_ELITE_SHELL?.home();}catch{/* The original module retains its retry state. */}
  },0);
  return result;
 };
 wrapPelvic(daily);
 root.addEventListener('spm:resourcecontext',updateToday);
 root.addEventListener('spm:session-change',()=>clearNotice(true));
 const plan=document.getElementById('plan');if(plan)new MutationObserver(updateToday).observe(plan,{childList:true,subtree:true});
 updateToday();
}
root.SPM_ELITE_ADAPTER={guard,updateToday,wrapErection};
})(window);
