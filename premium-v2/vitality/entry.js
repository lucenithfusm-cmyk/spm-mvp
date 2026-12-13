(function vitalityEntry(root){
'use strict';
const $=id=>document.getElementById(id),clone=x=>JSON.parse(JSON.stringify(x));
const review=document.documentElement.dataset.vitalityMode==='review';
const nativeStorage=(()=>{try{return root.localStorage;}catch{return null;}})();
const reviewKey='spm_vitality_review_v1',installKey='spm_vitality_install_guide_v1';
let snap=null,loaded=false,booting=false,serial=Promise.resolve(),welcomeSave=null,refreshFlight=null,lastRefresh=0,policy=null;
const memory=new Map(),sessionMemory=new Map();
const scope=()=>snap?snap.userId+':'+snap.planId:'';
const errors={sign_in_required:'Ingresa con el correo de tu cuenta SPM Vitality.',invalid_login:'Revisa tu correo y contraseña.',vitality_access_required:'Esta cuenta aún no tiene un acceso activo a SPM Vitality.',next_day_locked:'Tu jornada está completa. La siguiente estará disponible mañana.',conflict:'Tu progreso cambió en otra sesión. Recarga para recuperar la versión guardada.',day_changed:'Tu jornada cambió. Recarga para continuar.',activities_pending:'Guarda los registros de tu práctica antes de continuar.',safety_review:'Revisa la indicación de esta práctica para continuar.',invalid_activity:'No pudimos confirmar esta actividad. Vuelve a Hoy e inténtalo de nuevo.'};
function status(message){$('vitality-status').textContent=message||'';$('vitality-status').hidden=!message;}
function phase(value){document.body.dataset.vitalityPhase=value;}
function context(){if(!snap)return null;const s=snap.state;return {productKey:'vitality',scheduleVersion:'spm-20261203-v4',primary:'erection',secondary:'desire',motives:['erection','desire','confidence'],userId:snap.userId,planId:snap.planId,planRevision:snap.revision,day:s.day,cycleStatus:s.cycleStatus,answers:clone(s.answers||{}),safety:s.safety,flags:clone(s.flags||[]),checkins:clone(s.checkins||[]),completed:clone(s.completed||[]),nextDayLocked:s.nextDayLocked===true,nextDayAvailableOn:s.nextDayAvailableOn||null,calendarTimeZone:s.calendarTimeZone||null,lastClosedDate:s.lastClosedDate||null};}
function assert(expected,day){if(!snap||expected!==scope()||(day!==undefined&&Number(day)!==Number(snap.state.day)))throw Error('La sesión o jornada cambió. Vuelve a abrir Hoy.');}
function queue(fn){const promise=serial.then(fn);serial=promise.catch(()=>{});return promise;}
function apply(value){
 if(!value?.state||value.productKey!=='vitality'||typeof value.userId!=='string'||typeof value.planId!=='string'||!Number.isSafeInteger(value.revision))throw Error('No se pudo recuperar tu progreso.');
 if(snap&&scope()!==value.userId+':'+value.planId){location.reload();throw Error('La cuenta cambió.');}
 if(!snap||value.revision>=snap.revision)snap=value;
 root.SPM_CURRENT_DAY=snap.state.day;document.documentElement.dataset.spmCurrentDay=String(snap.state.day);
 $('vitality-day').textContent='Día '+snap.state.day+' de 28';$('vitality-review-day').value=String(snap.state.day);
 $('vitality-review-prev').disabled=snap.state.day<=1;$('vitality-review-next').disabled=snap.state.day>=28;
 return snap;
}
function saveReview(value){
 if(!review)throw Error('review_unavailable');
 try{nativeStorage?.setItem(reviewKey,JSON.stringify(value));}catch{status('No se pudo conservar esta revisión al cerrar el navegador. Puedes seguir revisando en esta sesión.');}
}
// The reviewer may inspect any day without pretending that earlier practices
// were completed. Only the policy's calendar input is projected; actual review
// completions, scores, module records and progression prerequisites are retained.
// This code is unreachable in the authenticated patient transport.
function reviewProjection(value){
 const projected=clone(value),day=Number(projected.state.day);
 const completed=Array.isArray(value.state.completed)?value.state.completed:[];
 projected.state.completed=Array.from({length:day-1},(_,i)=>i+1);
 if(completed.includes(day))projected.state.completed.push(day);
 return projected;
}
function normalizeReview(value){
 const normalized=policy.normalizeSnapshot(reviewProjection(value),new Date());
 normalized.state.completed=clone(value.state.completed||[]);
 return normalized;
}
async function reviewRequest(body){
 if(!review)throw Error('review_unavailable');
 policy??=await import('/premium-v2/vitality/state-policy.mjs');
 if(body.op==='read'){
  let value=snap;
  if(!value){try{value=JSON.parse(nativeStorage?.getItem(reviewKey)||'null');}catch{}}
  if(!value||value.productKey!=='vitality'||value.review!==true||!value.state||!Number.isSafeInteger(value.revision))value={productKey:'vitality',scheduleVersion:'spm-20261203-v4',review:true,userId:crypto.randomUUID(),planId:crypto.randomUUID(),revision:0,state:policy.initialState()};
  const rawDay=new URLSearchParams(location.search).get('dia');
  if(!snap&&rawDay&&/^(?:[1-9]|1[0-9]|2[0-8])$/.test(rawDay))value={...value,state:{...value.state,day:Number(rawDay),cycleStatus:'active',nextDayLocked:false,nextDayAvailableOn:null}};
  value=normalizeReview(value);saveReview(value);return clone(value);
 }
 if(body.op==='logout')return {ok:true};
 if(!snap)throw Error('sign_in_required');
 const state=policy.mutate(reviewProjection(snap),clone(body),new Date());
 state.completed=clone(snap.state.completed||[]);
 if(body.op==='close'&&!state.completed.includes(snap.state.day))state.completed.push(snap.state.day);
 state.completed.sort((a,b)=>a-b);
 const value=normalizeReview({...snap,revision:snap.revision+1,state});saveReview(value);return clone(value);
}
async function request(body){
 if(review){try{return await reviewRequest(body);}catch(err){const code=err.message;err.code=code;err.message=errors[code]||'No se pudo guardar este registro. Vuelve a Hoy y reintenta.';throw err;}}
 const response=await fetch('/api/spm-vitality-training',{method:'POST',credentials:'same-origin',cache:'no-store',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
 let value;try{value=await response.json();}catch{throw Error('No pudimos conectar con tu programa. Reintenta en unos momentos.');}
 if(!response.ok){const err=Error(errors[value.error]||'No pudimos confirmar el registro. Reintenta conservando tu sesión.');err.code=value.error;err.status=response.status;throw err;}
 return value;
}
function lock(err){
 $('vitality-loading').hidden=true;
 if(err.status===401||err.status===403){root.SPM_VITALITY_SHELL?.hide();snap=null;$('vitality-program').hidden=true;$('vitality-login').hidden=false;phase('login');root.SPM_VOICE?.cancel();root.dispatchEvent(new Event('spm:session-change'));}
 else{phase('error');$('vitality-retry').hidden=false;}
 status(err.message);
}
function read(expected=scope()){return queue(async()=>{assert(expected);return clone(snap);});}
function refresh(expected=scope()){
 if(refreshFlight)return refreshFlight;
 refreshFlight=queue(async()=>{assert(expected);const revision=snap.revision,day=snap.state.day,locked=snap.state.nextDayLocked;try{const value=apply(await request({op:'read'}));lastRefresh=Date.now();if(revision!==value.revision||day!==value.state.day||locked!==value.state.nextDayLocked)root.dispatchEvent(new Event('spm:resourcecontext'));return value;}catch(err){if(err.status===401||err.status===403)lock(err);throw err;}}).finally(()=>{refreshFlight=null;});return refreshFlight;
}
function write(op,id,value,expected=scope(),day=snap?.state.day){
 return queue(async()=>{assert(expected,day);try{return apply(await request({productKey:'vitality',planId:snap.planId,op,id,value,revision:snap.revision,day:Number(day),...(op==='close'?{timeZone:Intl.DateTimeFormat().resolvedOptions().timeZone}: {})}));}catch(err){if(err.status===401||err.status===403)lock(err);throw err;}});
}
function scopedStorage(kind){
 const map=kind==='local'?memory:sessionMemory;
 const welcomeKey=()=>snap?'spm_vitality_welcome_seen_v1:'+scope():'';
 return Object.freeze({get length(){return map.size;},key(i){return [...map.keys()][Number(i)]??null;},getItem(key){key=String(key);if(kind==='local'&&snap&&key===welcomeKey())return snap.state.welcomeSeen?'1':null;return map.get(key)??null;},setItem(key,value){key=String(key);if(kind==='local'&&snap&&key===welcomeKey()){if(String(value)==='1'){welcomeSave=write('welcome',null,true,scope());welcomeSave.catch(err=>status(err.message));}return;}map.set(key,String(value));},removeItem(key){map.delete(String(key));},clear(){map.clear();}});
}
function installRecords(){
 Object.defineProperty(root,'localStorage',{value:scopedStorage('local'),configurable:false});Object.defineProperty(root,'sessionStorage',{value:scopedStorage('session'),configurable:false});
 root.SPM_RESOURCE_CONTEXT=context;root.SPM_LANG='es';root.SPM_VITALITY_CALENDAR={refresh};
 for(const name of ['DESIRE','SENSATE','BREATHING','PELVIC'])root['SPM_'+name+'_RECORDS']={read:async(expected=scope())=>clone((await read(expected)).state.modules[name]||{}),save:async(value,expected=scope(),day=snap.state.day)=>{await write('module',name,value,expected,day);}};
 root.SPM_DAILY_RECORDS={read:async(expected=scope(),day=snap.state.day)=>clone((await read(expected)).state.daily[Number(day)]||{}),readCheckpoints:async expected=>Object.entries((await read(expected)).state.daily).filter(([,rows])=>rows['program-checkpoint']).map(([day,rows])=>({day_number:Number(day),metadata:clone(rows['program-checkpoint'])})).sort((a,b)=>a.day_number-b.day_number),save:async(id,value,expected,day)=>{await write('daily',id,value,expected,day);}};
 root.SPM_RESOURCE_RECORDS={read:async()=>clone((await read()).state.resource),save:async(value,expected=scope())=>{await write('resource',value.id,value,expected,value.day);}};
 root.SPM_SAVE_MODULE=async({day,moduleKey,metricValue=null,metadata={}})=>{await write('resource','module:'+moduleKey+':'+day,{id:'module:'+moduleKey+':'+day,day,moduleKey,metricValue,metadata},scope(),day);return {ok:true};};
 root.SPM_PROGRAM_REPAIR={save:async(patch,expected)=>{await write('answers',null,patch,expected);root.dispatchEvent(new Event('spm:resourcecontext'));},refresh:async expected=>{await refresh(expected);root.dispatchEvent(new Event('spm:resourcecontext'));},correctMistake:async(id,expected)=>{await write('correct',id,true,expected);root.dispatchEvent(new Event('spm:resourcecontext'));}};
 root.SPM_COMPLETE_DAILY_PRACTICE=async(day,expected,options={})=>{
  assert(expected,day);const saved=(await read(expected)).state.daily[day]||{};assert(expected,day);
  const decision=root.SPM_DAILY_PRACTICE.closeDecision(context(),saved,{recordsLoaded:true});
  if(!decision.allowed)throw Error(decision.reason);if(decision.voluntary&&!options.confirmVoluntary)throw Error('Confirma que deseas continuar tu ruta.');
  await write('close',null,options.confirmVoluntary===true,expected,day);return {ok:true,dayClosed:day};
 };
}
function loadScripts(urls){return Promise.all(urls.map(url=>new Promise((resolve,reject)=>{const script=document.createElement('script');script.async=false;script.src='/premium-v2/'+url;script.onload=resolve;script.onerror=()=>reject(Error('No se pudo cargar una práctica. Recarga para reintentar.'));document.body.append(script);})));}
let activeShell=false;
function renderShell(tab='inicio',scroll=false){
 if(!activeShell)return;
 $('vitality-program').hidden=tab!=='inicio';$('tienda').hidden=tab!=='tienda';$('compartir-spm').hidden=tab!=='compartir-spm';
 $('vitality-shell').dataset.tab=tab;
 document.querySelectorAll('[data-vitality-tab]').forEach(button=>{if(button.dataset.vitalityTab===tab)button.setAttribute('aria-current','page');else button.removeAttribute('aria-current');});
 if(scroll)root.scrollTo(0,0);
}
function home(){renderShell('inicio',true);}
function activateShell(){activeShell=true;$('vitality-shell').hidden=false;const owned=$('tienda').querySelector('[data-product="vitality"]');if(owned){owned.textContent='Continuar mi entrenamiento →';owned.disabled=false;const label=owned.closest('.store-card')?.querySelector('small');if(label)label.textContent=review?'Programa en revisión':'Tu programa';}home();}
function hideShell(){activeShell=false;$('vitality-shell').hidden=true;$('vitality-program').hidden=true;$('tienda').hidden=true;$('compartir-spm').hidden=true;$('spm-product-dialog')?.close?.();}
root.SPM_VITALITY_SHELL={activate:activateShell,hide:hideShell,home};
document.querySelectorAll('[data-vitality-tab]').forEach(button=>button.onclick=()=>{root.SPM_VOICE?.cancel();renderShell(button.dataset.vitalityTab,true);});
document.querySelectorAll('[data-vitality-home]').forEach(button=>button.onclick=home);
$('tienda').addEventListener('click',event=>{if(!activeShell||!event.target.closest('[data-product="vitality"]'))return;event.preventDefault();event.stopImmediatePropagation();home();},true);
async function showToday(){
 try{if(welcomeSave)await welcomeSave;if(!snap)throw Error('No se recuperó tu sesión.');root.SPM_DAILY_PRACTICE.open({focus:false});await serial;$('vitality-loading').hidden=true;$('vitality-login').hidden=true;$('vitality-retry').hidden=true;phase('today');activateShell();root.SPM_VITALITY_ADAPTER.updateToday();status('');installUI();}
 catch(err){lock(err);}
}
async function openProgram(value){
 if(booting)return;booting=true;
 try{
  apply(value);lastRefresh=Date.now();$('vitality-login').hidden=true;hideShell();$('vitality-loading').hidden=false;phase('loading');status('');
  if(!loaded){installRecords();const scripts=[...root.SPM_VITALITY_SCRIPTS];const checkpoint=scripts.findIndex(url=>url.startsWith('program-checkpoint-v1.js'));scripts.splice(checkpoint+1,0,'vitality/checkpoint.js?v=20261213-baseline1','vitality/welcome.js?v=20261212','vitality/library.js?v=20261213-baseline1');const recovery=scripts.findIndex(url=>url.startsWith('program-recovery-v1.js'));if(recovery<0)throw Error('No se pudo preparar tu programa.');await loadScripts(scripts.slice(0,recovery+1));root.SPM_VITALITY_ADAPTER.wrapRecovery();await loadScripts(scripts.slice(recovery+1));root.SPM_VITALITY_CHECKPOINT?.install();root.SPM_VITALITY_ADAPTER.guard();loaded=true;}
  root.dispatchEvent(new Event('spm:resourcecontext'));
  if(snap.state.day===1&&!snap.state.welcomeSeen){phase('welcome');const opened=root.SPM_VITALITY_WELCOME?.open({force:true,start:()=>void showToday()});if(opened){$('vitality-loading').hidden=true;return;}}
  await showToday();
 }catch(err){lock(err);}finally{booting=false;}
}
async function start(){try{await openProgram(await request({op:'read'}));}catch(err){lock(err);}}
$('vitality-login').onsubmit=async event=>{event.preventDefault();const button=event.currentTarget.querySelector('button');button.disabled=true;status('Recuperando tu programa…');try{const value=await request({op:'login',email:$('vitality-email').value,password:$('vitality-password').value});$('vitality-password').value='';if(loaded){location.reload();return;}await openProgram(value);}catch(err){$('vitality-password').value='';status(err.message);}finally{button.disabled=false;}};
$('vitality-logout').hidden=review;
$('vitality-logout').onclick=async()=>{if(!confirm('¿Cerrar sesión? Tus registros guardados se conservan.'))return;try{await queue(()=>request({op:'logout'}));location.reload();}catch(err){status(err.message);}};
$('vitality-retry').onclick=()=>location.reload();
$('vitality-welcome').onclick=()=>{root.SPM_VOICE?.cancel();root.SPM_VITALITY_WELCOME?.open({force:true,start:()=>void showToday()});};
if(review){
 $('vitality-review').hidden=false;$('vitality-install-note').textContent='Esta app conserva tu revisión en este dispositivo. Necesitas conexión para abrir las prácticas.';
 async function setDay(requestedDay){
  const day=Number(requestedDay);if(!Number.isInteger(day)||day<1||day>28)throw Error('invalid_day');
  if(!snap||!loaded)throw Error('El programa todavía está cargando.');
  root.SPM_VITALITY_WELCOME?.close();root.SPM_VOICE?.cancel();
  for(const name of ['DESIRE','SENSATE','BREATHING','PELVIC']){const api=root['SPM_'+name+'_LAB'];if(api?.close&&await api.close()===false)throw Error('Guarda o cierra la práctica abierta antes de cambiar de día.');}
  await serial;const value={...snap,revision:snap.revision+1,state:{...snap.state,day,cycleStatus:'active',nextDayLocked:false,nextDayAvailableOn:null}};
  saveReview(value);apply(value);const url=new URL(location.href);url.searchParams.set('dia',String(day));history.replaceState(null,'',url.pathname+url.search);
  root.dispatchEvent(new Event('spm:resourcecontext'));await showToday();return day;
 }
 root.SPM_VITALITY_REVIEW=Object.freeze({setDay,snapshot:()=>clone(snap)});
 $('vitality-review-day').onchange=event=>void setDay(event.target.value).catch(err=>status(err.message));
 $('vitality-review-prev').onclick=()=>void setDay(snap.state.day-1).catch(err=>status(err.message));
 $('vitality-review-next').onclick=()=>void setDay(snap.state.day+1).catch(err=>status(err.message));
 $('vitality-review-reset').onclick=()=>{if(!confirm('¿Reiniciar los registros de esta revisión en tu dispositivo?'))return;try{nativeStorage?.removeItem(reviewKey);}catch{}location.replace(location.pathname);};
}
let installPrompt=null,installedHere=false;
const displayMode=root.matchMedia('(display-mode: standalone)');
function device(){const agent=navigator.userAgent||'',platform=navigator.userAgentData?.platform||navigator.platform||'';if(/iPhone|iPad|iPod/i.test(agent)||/iPhone|iPad|iPod|iOS/i.test(platform)||/Mac/i.test(platform)&&navigator.maxTouchPoints>1)return 'ios';return /Android/i.test(agent+' '+platform)?'android':'other';}
function installUI(){const visible=document.body.dataset.vitalityPhase==='today'&&!!snap,installed=displayMode.matches||navigator.standalone===true||installedHere,os=device();$('vitality-install-help').hidden=!visible||installed;$('vitality-installed').hidden=!visible||!installed;$('vitality-install-android').hidden=os==='ios';$('vitality-install-ios').hidden=os==='android';$('vitality-install').hidden=!visible||installed||os==='ios'||!installPrompt;}
root.addEventListener('beforeinstallprompt',event=>{event.preventDefault();installPrompt=event;installUI();});root.addEventListener('appinstalled',()=>{installPrompt=null;installedHere=true;installUI();});displayMode.addEventListener?.('change',installUI);
$('vitality-install').onclick=async()=>{const prompt=installPrompt;installPrompt=null;installUI();if(prompt)try{await prompt.prompt();await prompt.userChoice;}catch{}};
if('serviceWorker' in navigator&&isSecureContext)navigator.serviceWorker.register('/premium-v2/vitality/sw.js',{scope:'/premium-v2/vitality/',updateViaCache:'none'}).catch(()=>{});
root.addEventListener('pageshow',event=>{if(event.persisted&&loaded&&snap)void refresh().catch(lock);});
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible'&&loaded&&snap&&(snap.state.nextDayLocked||Date.now()-lastRefresh>30000))void refresh().catch(lock);});
setInterval(()=>{if(document.visibilityState==='visible'&&loaded&&snap?.state.nextDayLocked)void refresh().catch(()=>{});},30000);
start();
})(window);
