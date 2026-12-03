(()=>{'use strict';
if(window.SPM_SENSATE_LAB)return;
const keys=['spm-sensate-state','spm-sensate-records'];
const ctx=()=>window.SPM_RESOURCE_CONTEXT?.(),scopeOf=c=>c?c.userId+':'+c.planId:'',clone=x=>JSON.parse(JSON.stringify(x));
// Sensate Focus I/II is a voluntary educational practice. Medical flags remain elsewhere in SPM.
const focal=()=>window.SPM_FOCAL_SEQUENCE;
const newSequence=c=>focal()?.enabled(c)===true;
const restriction=c=>!c?'unavailable':newSequence(c)?(window.SPM_DAILY_PRACTICE?.safety?.(c)||c.safety||'unavailable'):'none';
const dailyFocus=(c,d=Number(c?.day))=>{
 if(!newSequence(c))return null;
 return window.SPM_DAILY_PRACTICE?.assignments?.({...c,day:d})?.find(a=>a.kind==='sensate')||null;
};
function phaseReason(c){return newSequence(c)?focal().prerequisiteReason(state,day,restriction(c)):'';}
function sameAssignment(a,b){return !!a&&!!b&&a.assignmentId===b.assignmentId&&a.contentId===b.contentId&&a.scheduledDay===b.scheduledDay;}
function actualAssignment(c=ctx()){return newSequence(c)?dailyFocus(c):window.SPM_DAILY_PRACTICE?.contentAssignment?.('sensate')||window.SPM_DAILY_PRACTICE?.assignments?.().find(a=>a.kind==='sensate');}
function phaseReady(c,modality){return !newSequence(c)||(!phaseReason(c)&&focal().validReadiness(readiness,modality==='partner')&&readiness.modality===modality);}
function recordMatches(r,a){return r?.day===day&&r.completed===true&&(!newSequence(ctx())||r.origin==='dailyPlan'&&r.assignmentId===a.assignmentId&&r.contentId===a.contentId&&(r.practiceId===a.practiceId||a.practiceId==='sf-focus-2'&&r.practiceId==='sf-focus-2-solo'));}

function relevant(c){return !!c && ['erection','ejaculation','desire','confidence','anxiety','wellbeing','lifestyle','optimization','mixed'].some(x=>c.primary===x||c.secondary===x||c.motives?.includes(x));}
function validState(s){return !!s&&typeof s==='object'&&!Array.isArray(s)&&JSON.stringify(s).length<700000&&Object.entries(s).every(([k,v])=>keys.includes(k)&&typeof v==='string'&&v.length<350000);}
let readiness=null;let modal=null,scope='',state={},day=1,origin='library',activity=null,mode='library',dirty=0,saved=0,timer=0,watch=0,flight=null,generation=0,lastFocus=null;
function status(text,error=false){const el=modal?.querySelector('[data-sensate-status]');if(el){el.textContent=text;el.dataset.error=String(error);}const retry=modal?.querySelector('[data-sensate-retry]');if(retry)retry.hidden=!error;}
function notify(){modal?.querySelector('iframe')?.contentWindow?.dispatchEvent(new Event('spm:sensate-context'));}
async function flush(){
 clearTimeout(timer);const token=generation;
 if(flight){await flight;if(token===generation&&dirty>saved)return flush();return;}
 if(dirty===saved)return;
 const captured=scope,revision=dirty,payload=clone(state);
 if(scopeOf(ctx())!==captured)throw Error('Program changed');
 status('Guardando en tu programa…');const request=window.SPM_SENSATE_RECORDS.save(payload,captured,day);flight=request;
 try{await request;if(token!==generation||scope!==captured)return;saved=revision;status('Guardado en tu programa ✓');}
 catch(e){if(token===generation)status('No se pudo guardar. Conserva esta pantalla y reintenta.',true);throw e;}
 finally{if(flight===request)flight=null;}
 if(token===generation&&dirty>saved)return flush();
}
function write(k,v){
 if(!modal||scopeOf(ctx())!==scope||!keys.includes(k)||typeof v!=='string')return false;
 const next={...state,[k]:v};if(!validState(next))return false;if(state[k]===v)return true;
 if(newSequence(ctx())&&k==='spm-sensate-records'){
  const old=focal().records(state),updated=focal().records(next);
  for(const r of updated){
   if(!focal().II.includes(r.practiceId)||r.completed!==true||old.some(x=>x.id===r.id&&JSON.stringify(x)===JSON.stringify(r)))continue;
   if(origin!=='dailyPlan'||!sameAssignment(activity,actualAssignment())||activity.practiceId!=='sf-focus-2'||!recordMatches(r,activity)||!phaseReady(ctx(),r.practiceId==='sf-focus-2'?'partner':'individual'))return false;
  }
 }
 state=next;dirty++;status('Cambios pendientes de guardar…');clearTimeout(timer);timer=setTimeout(()=>flush().catch(()=>{}),600);return true;
}
function dispose(){window.SPM_PROGRAM_VIDEOS?.unmount(modal?.querySelector('iframe')?.contentDocument?.body);generation++;clearTimeout(timer);clearInterval(watch);modal?.close();modal?.remove();modal=null;delete window.SPM_SENSATE_LAB_HOST;state={};scope='';readiness=null;dirty=saved=0;flight=null;lastFocus?.focus?.();}
async function close(resume=true){
 if(!modal)return true;
 modal.querySelector('iframe')?.contentWindow?.dispatchEvent(new Event('pagehide'));
 try{await flush();}catch{return false;}
 const current=window.SPM_DAILY_PRACTICE?.active?.();
 const daily=origin==='dailyPlan'&&current?.scope===scope&&current?.day===day&&window.SPM_DAILY_PRACTICE?.assignments?.().some(a=>a.id===current.id&&a.kind==='sensate');
 dispose();
 if(resume!==false&&daily)window.SPM_DAILY_PRACTICE.showContinuation();
 return true;
}
async function open(opts={}){
 if(modal&&!await close(false))return false;
 const c=ctx();if(!c)return false;
 scope=scopeOf(c);day=Math.min(28,Math.max(1,Number(c.day)||1));origin=['erectile','ejaculation','dailyPlan'].includes(opts.origin)?opts.origin:'library';state={};dirty=saved=0;
 mode=origin==='library'?'library':'daily';readiness=null;
 if(newSequence(c)){
  // Never hydrate an obsolete calendar button or a caller-provided stale assignment.
  const current=dailyFocus(c);
  if(origin==='dailyPlan'&&(!current||opts.activity&&!sameAssignment(opts.activity,current)))return false;
  if(origin!=='dailyPlan'){origin='library';mode='library';}
  activity=mode==='daily'?{...current,day}:null;
 }else activity=mode==='daily'?(opts.activity?.kind==='sensate'?{...opts.activity,day}:window.SPM_DAILY_PRACTICE?.contentAssignment?.('sensate',c)||window.SPM_DAILY_SUPPORT?.activity('sensate',Number(opts.day)||day,c)||null):null;
 lastFocus=document.activeElement;modal=document.createElement('dialog');modal.className='spm-sensate-modal';modal.setAttribute('aria-label','Focalización sensorial SPM');
 modal.dataset.sensateApproved=String(activity?.practiceId==='sf-i-1');
 modal.innerHTML='<header><button type="button" data-sensate-close>← Volver a '+(origin==='erectile'?'DE':origin==='ejaculation'?'EP':'mi programa')+'</button><span role="status" data-sensate-status>Cargando tu progreso…</span><button type="button" data-sensate-retry hidden>Reintentar guardado</button></header><main></main>';
 document.body.appendChild(modal);modal.showModal();modal.querySelector('[data-sensate-close]').onclick=close;modal.querySelector('[data-sensate-retry]').onclick=()=>flush().catch(()=>{});modal.addEventListener('cancel',e=>{e.preventDefault();close();});
 const token=++generation,captured=scope;
 let lastRestriction=restriction(c);
 watch=setInterval(()=>{const current=ctx();if(scopeOf(current)!==scope || Number(current?.day || 1)!==day){dispose();return;}const r=restriction(current);if(lastRestriction!==r){lastRestriction=r;notify();}},300);
 try{
  const value=await window.SPM_SENSATE_RECORDS.read(captured);if(token!==generation||scopeOf(ctx())!==captured)return false;if(!validState(value))throw Error('Invalid state');state=clone(value);
  window.SPM_SENSATE_LAB_HOST={flush,close,recordDaily:async()=>{
   if(token!==generation||scopeOf(ctx())!==captured||Number(ctx()?.day)!==day)return false;
   if(origin!=='dailyPlan')return true;
   const assigned=actualAssignment();
   if(!assigned)return !newSequence(ctx());
   if(newSequence(ctx())&&!sameAssignment(activity,assigned))return false;
   try{
    const entries=JSON.parse(state['spm-sensate-records']||'[]');
    if(!entries.some(s=>recordMatches(s,assigned)))return false;
    if(newSequence(ctx())&&assigned.practiceId==='sf-focus-2'&&!phaseReady(ctx(),readiness?.modality))return false;
    await flush();
    if(token!==generation||scopeOf(ctx())!==captured||Number(ctx()?.day)!==day)return false;
    if(newSequence(ctx())&&(!sameAssignment(activity,actualAssignment())||assigned.practiceId==='sf-focus-2'&&!phaseReady(ctx(),readiness?.modality)))return false;
    const result=await window.SPM_DAILY_PRACTICE.saveActivity(assigned.id,{confirmed:true,source:'sensate-lab',...(newSequence(ctx())?{practiceId:assigned.practiceId}: {})},captured,day);
    if(result===false)return false;
    return true;
   }catch{status('No pudimos guardar la actividad. Reintenta antes de salir.',true);return false;}
  },isDailyCompleted:async()=>{
   if(origin!=='dailyPlan')return false;
   if(token!==generation||scopeOf(ctx())!==captured||Number(ctx()?.day)!==day)throw Error('La sesión cambió');
   const assigned=actualAssignment();
   if(!assigned||newSequence(ctx())&&!sameAssignment(activity,assigned)||!window.SPM_DAILY_RECORDS?.read)throw Error('No es posible comprobar la práctica');
   const rows=await window.SPM_DAILY_RECORDS.read(captured,day);
   if(token!==generation||scopeOf(ctx())!==captured)return false;
   const r=rows?.[assigned.id];
   return r?.completed===true&&(!newSequence(ctx())||window.SPM_AGENDA?.matches(assigned,r)===true);
  },authorizeFocusII:(values,modality)=>{
   if(token!==generation||scopeOf(ctx())!==captured||Number(ctx()?.day)!==day||!newSequence(ctx())||!['individual','partner'].includes(modality)||phaseReason(ctx())||!focal().validReadiness(values,modality==='partner'))return false;
   readiness={comfortable:values.comfortable,willing:values.willing,pressure:values.pressure,partnerConsent:modality==='partner'&&values.partnerConsent===true,modality};
   return true;
  },openControl:async()=>{if(await close(false))window.SPM_EJACULATORY_CONTROL?.open?.(day);},getState:()=>token===generation&&scopeOf(ctx())===captured?clone(state):{},write:(k,v)=>token===generation&&write(k,v),openLibrary:async()=>{if(await close(false))return open({origin:'library'});return false;},getContext:()=>({day,origin,mode,activity,profile:ctx()?.primary||null,restriction:token===generation&&scopeOf(ctx())===captured?restriction(ctx()):'urgent',
   focalSequence:newSequence(ctx()),phaseIIReason:token===generation&&scopeOf(ctx())===captured?phaseReason(ctx()):'La sesión cambió.',
   phaseIIReady:readiness?.modality&&phaseReady(ctx(),readiness.modality)?readiness.modality:null,
   phaseIIReferenceOnly:newSequence(ctx())&&origin==='library'})};
  const frame=document.createElement('iframe');frame.title='Focalización sensorial · Focalización sensorial';frame.allow='autoplay';frame.src='sensate-lab/index.html?v=20261203-focal2&origin='+(['dailyPlan','erectile','ejaculation'].includes(origin)?'dailyPlan':'library');modal.querySelector('main').replaceChildren(frame);status('Progreso conectado a tu programa');return true;
 }catch{if(token!==generation)return false;status('No pudimos recuperar tu progreso. Vuelve a intentarlo.',true);modal.querySelector('[data-sensate-retry]').onclick=()=>open(opts);return false;}
}
let scheduled=false;
function mount(){
 scheduled=false;const plan=document.getElementById('plan'),c=ctx();if(!plan||!c)return;
 let box=document.getElementById('spmSensateLabEntry');if(!box){box=document.createElement('section');box.id='spmSensateLabEntry';box.className='card';box.innerHTML='<span>SPM · FOCALIZACIÓN SENSORIAL</span><h3>Biblioteca de focalización sensorial</h3><p data-sensate-reason></p><button type="button" class="btn sec">Explorar biblioteca de focalización</button>';plan.appendChild(box);box.querySelector('button').onclick=()=>open({origin:'library'});}
 const text=relevant(c)?'Apoyo para tu ruta: practica focalización sensorial junto a tu programa principal, conservando el mismo día y progreso.':'Explora los recursos de focalización sensorial cuando los necesites.';const p=box.querySelector('p');if(p.textContent!==text)p.textContent=text;
 plan.querySelectorAll('.dayCard').forEach(card=>{
  const d=Number(card.querySelector('.dayNum')?.textContent||c.day),a=newSequence(c)?dailyFocus(c,d):window.SPM_DAILY_SUPPORT?.activity('sensate',d,c),existing=card.querySelector('[data-sensate-daily]');
  if(!a){existing?.remove();return;}const b=existing||document.createElement('button');b.type='button';b.className='btn sec';b.dataset.sensateDaily='1';
  const label=a.title+' · A tu ritmo';if(b.textContent!==label)b.textContent=label;b.disabled=d!==Number(c.day);b.title=b.disabled?'Actividad del día '+d:'Abrir la actividad asignada';
  b.onclick=()=>open({origin:'dailyPlan',day:d,...(newSequence(c)?{activity:a}:{})});if(!existing)(card.querySelector('.dayBody')||card).appendChild(b);
 });
}
function schedule(){if(!scheduled){scheduled=true;requestAnimationFrame(mount);}}
new MutationObserver(schedule).observe(document.getElementById('plan')||document.body,{subtree:true,childList:true});
window.addEventListener('spm:open-lab',e=>{if(['sensate','sensate-focus','focalizacion'].includes(e.detail?.lab))open(e.detail||{});});
document.addEventListener('click',e=>{if(e.target.closest('#logoutBtn,#newAssessment')&&modal)dispose();},true);
window.addEventListener('spm:session-change',()=>{if(modal&&scopeOf(ctx())!==scope)dispose();schedule();});
const style=document.createElement('style');style.textContent='.spm-sensate-modal{padding:0;border:1px solid #31545c;border-radius:18px;background:#07171f;color:#eef8f6;width:min(1120px,calc(100vw - 12px));height:94dvh;max-height:96dvh;overflow:hidden}.spm-sensate-modal[open]{display:flex;flex-direction:column}.spm-sensate-modal::backdrop{background:#020a10ed}.spm-sensate-modal>header{flex:0 0 auto;display:flex;flex-wrap:wrap;gap:8px;align-items:center;justify-content:space-between;padding:10px;border-bottom:1px solid #31545c}.spm-sensate-modal button{min-height:44px;background:#17343e;border:1px solid #42616a;border-radius:10px;color:#eef8f6;padding:8px 12px}.spm-sensate-modal>header span{font-size:12px;color:#a3d3c7}.spm-sensate-modal>main{flex:1 1 0;min-height:0;overflow:hidden}.spm-sensate-modal iframe{display:block;width:100%;height:100%;border:0}.spm-sensate-modal>header{background:#0b2948;border-bottom:1px solid #c5a46c78}.spm-sensate-modal>header button{border-color:#c5a46c88;background:#17385b}.spm-sensate-modal>header span{color:#f0d48f}.spm-sensate-modal{border-color:#c5a46c99;background:#091c36}#spmSensateLabEntry>span{color:#d8ba75;font-size:11px;letter-spacing:.1em}[data-sensate-daily]{margin-top:12px}.spm-sensate-modal[data-sensate-approved="true"]{width:min(540px,100vw);height:100dvh;max-height:100dvh;border:0;border-radius:0;background:#082f39}.spm-sensate-modal[data-sensate-approved="true"]>header{display:none}.spm-sensate-modal[data-sensate-approved="true"]>main{overflow:auto;background:#082f39}.spm-sensate-modal[data-sensate-approved="true"] iframe{min-height:100%;background:#082f39}';document.head.appendChild(style);
window.addEventListener('spm:resourcecontext',schedule);
window.SPM_SENSATE_LAB={open,close,flush,validState,relevant,restriction};schedule();
})();
