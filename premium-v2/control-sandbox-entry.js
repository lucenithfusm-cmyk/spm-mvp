(()=>{const scripts=[
  'engine.js','health-intake-v2.js?v=20261127-technical','assessment-policy.js?v=20261127-technical','program-recovery-v1.js?v=20261127-v1','modules.js?v=20261127-technical','pelvic-guidance-v1.js?v=20261129-editorial2','daily-support-plan-v1.js?v=20261129-editorial-stage2b','practice-audio-v1.js?v=20261127-technical','spm-video-library.js?v=20261129-editorial-stage2b','program-videos-v1.js?v=20261113-video-audio2','spm-inline-video-player.js?v=20261127-technical',
  'firmness-guide-v1.js?v=20261113-firmness-1','spm-resources-content.js?v=20261113-instructions1','spm-resources.js?v=20261127-technical','spm-visual-cards-staging-v4.js?v=20261113-instructions1','spm-nutrition-premium-images-v1.js',
  'nutrition-daily-cards-v1.js?v=20261129-editorial-stage2b','sleep-library-v1.js?v=20261129-editorial-stage2b','wellness-library-v1.js?v=20261113-gift1','wellness-daily-tip-v1.js?v=20261129-editorial-stage2b',
  'recovery-story-premium-v4.js?v=20261129-original-voices','recovery-story-extra-v1.js?v=20261113-instructions1','recovery-media-local-staging-v4.js?v=20261127-technical','recovery-story-audio-v1.js?v=20261113-recovery-audio2','recovery-audio-controller-staging-v10.js?v=20261129-original-voices',
  'technique-microclips.js','ejaculatory-startstop-v2.js?v=20261129-editorial2','ejaculatory-squeeze-v1.js?v=20261129-editorial2','ejaculatory-combined-v1.js?v=20261129-editorial2','ejaculatory-control.js?v=20261114-ep-combined-premium1','ejaculatory-control-router.js?v=20261204-control-eval1','erectile-function-route.js?v=20261127-technical','erectile-function-premium.js?v=20261113-closing1',
  'erectile-platform-v2.js','erectile-library-v3.js?v=20261114-pelvic-entry2','erectile-guided-v3.js','erectile-central-v3.js?v=20261114-pelvic-entry2',
  'pelvic-module-rebuild-v2.js?v=20261130-stage2-final','pelvic-guided-v3-hotfix.js?v=20261130-stage2-final','pelvic-lab-bridge-v1.js?v=20261204-control-pf8-final1','pelvic-strength-readiness-v1.js?v=20261114-pelvic-adaptive6','desire-lab-bridge-v1.js?v=20261129-desire-shared1','sensate-lab-bridge-v1.js?v=20261203-focal2','breathing-lab-bridge-v1.js?v=20261129-editorial-stage2b',
  'erection-daily-plan-v1.js?v=20261129-editorial-stage2b','daily-resource-plan-v1.js?v=20261117-erection10x28-v1','checkpoint-audio-v1.js?v=20261127-technical','spm-checkpoint-touch-v1.js?v=20261127-technical','control-welcome-v1.js?v=20261204-welcome-compact2','control-checkpoint-v1.js?v=20261216-control-cierre28','program-checkpoint-v1.js?v=20261204-control-eval1','erection-ten-schedule-v1.js?v=20261118-dia27-prevencion-v1','erection-practice-v1.js?v=20261129-editorial-stage2b',
  'erection-fullscreen-v1.js?v=20261117-er-fullscreen-cierre1',
  'erection-day1-touch-v1.js?v=20261129-editorial-stage2b','erection-day1-bridge-v1.js?v=20261116-approved6-v2',
  'erection-day2-touch-v1.js?v=20261129-editorial-stage2b','erection-day2-bridge-v1.js?v=20261117-erection10x28-v1',
  'erection-day3-touch-v1.js?v=20261129-editorial-stage2b','erection-day3-bridge-v1.js?v=20261117-erection10x28-v1',
  'erection-day4-touch-v1.js?v=20261129-editorial-stage2b','erection-day4-bridge-v1.js?v=20261117-erection10x28-v1',
   'erection-day5-touch-v1.js?v=20261129-editorial-stage2b','erection-day5-bridge-v1.js?v=20261117-day12-3clips-tactil-v2',
   'erection-day6-touch-v1.js?v=20261129-editorial-stage2b','erection-day6-bridge-v1.js?v=20261117-day15-stimuli-v1',
   'erection-day7-touch-v1.js?v=20261129-editorial-stage2b','erection-day7-bridge-v1.js?v=20261117-dia18-progreso-alertas-v1',
   'erection-day8-touch-v1.js?v=20261129-editorial-stage2b','erection-day8-bridge-v1.js?v=20261117-dia21-sostener-v1',
   'erection-day9-touch-v1.js?v=20261129-editorial-stage2b','erection-day9-bridge-v1.js?v=20261117-dia24-recuperacion-v1',
    'erection-day10-touch-v1.js?v=20261129-editorial-stage2b','erection-day10-bridge-v1.js?v=20261118-dia27-prevencion-v1',
  'spm-active-module-release-v1.js?v=20261118-dia27-prevencion-v1','ep-pattern.js','ep-bloque/voice.js?v=20261127-technical','confianza-nuevas/activities.js?v=20261129-editorial-stage2b','confianza-nuevas/day1.js','confianza-nuevas/screen.js?v=20261127-technical',
  'conexion-satisfaccion/guiones.js?v=20261129-editorial-stage2b','conexion-satisfaccion/actividades.js?v=20261127-technical','conexion-satisfaccion/pantalla.js?v=20261127-technical',
  'ep-bloque/screen.js?v=20261127-technical','agenda-manifest-20261127.js?v=20261127-technical','agenda-balanced-20261128.js?v=20261128-candidate','agenda-pelvic8-20261129.js?v=20261129-day26-guides1','agenda-focal-sequence-20261203.js?v=20261203-focal1','agenda-v2.js?v=20261204-control-eval1','daily-practice-v1.js?v=20261208-calendar1',
  'desire-day1-touch-v1.js?v=20261129-editorial-stage2b','desire-day1-bridge-v1.js?v=20261129-desire-shared1',
  'desire-day2-touch-v1.js?v=20261129-editorial-stage2b','desire-day2-bridge-v1.js?v=20261129-desire-shared1',
  'desire-day3-touch-v1.js?v=20261129-editorial-stage2b','desire-day3-bridge-v1.js?v=20261129-desire-shared1','desire-week1-bridge-v1.js?v=20261129-editorial-stage2b',
  'desire-week2-bridge-v1.js?v=20261129-editorial-stage2b',
  'desire-week3-bridge-v1.js?v=20261203-focal2',
  'desire-week4-v1/catalog.js?v=20261127-technical',
  'desire-week4-bridge-v1.js?v=20261129-editorial-stage2b'
];

(function entry(){
'use strict';
const $=id=>document.getElementById(id),clone=x=>JSON.parse(JSON.stringify(x));
let snap=null,loaded=false,serial=Promise.resolve(),booting=false,welcomeSave=null,lastRefresh=0,refreshFlight=null;
const metrics={start:performance.now(),requests:0,reads:0,scriptCount:scripts.length,phase:'loading'};window.SPM_SANDBOX_BOOT_METRICS=metrics;
function phase(name){metrics.phase=name;document.body.dataset.controlPhase=name;}
const mem=new Map(),sessionMem=new Map();
function ctx(){if(!snap)return null;const s=snap.state;return {productKey:'control',scheduleVersion:'spm-20261203-v4',cycleStatus:s.cycleStatus,planRevision:snap.revision,userId:snap.userId,planId:snap.planId,day:s.day,primary:'ejaculation',secondary:null,motives:['ejaculation'],answers:clone(s.answers),safety:s.safety,flags:clone(s.flags),checkins:clone(s.checkins),completed:clone(s.completed),nextDayLocked:s.nextDayLocked===true,nextDayAvailableOn:s.nextDayAvailableOn||null,calendarTimeZone:s.calendarTimeZone||null,lastClosedDate:s.lastClosedDate||null};}
const scope=()=>snap?snap.userId+':'+snap.planId:'';
function assert(expected,day){if(!snap||expected!==scope()||day!==undefined&&Number(day)!==snap.state.day)throw Error('La sesión o jornada cambió. Vuelve a abrir Hoy.');}
const released=document.documentElement.dataset.controlRelease==='production';
const errors={next_day_locked:'Tu jornada ya está completa. La siguiente estará disponible mañana.',sign_in_required:'Ingresa con la misma cuenta de compra.',invalid_login:'Correo o contraseña incorrectos.',control_access_required:released?'Aún no figura un acceso activo para esta cuenta. Si acabas de pagar, vuelve a entrar en unos minutos.':'Esta cuenta no tiene acceso activo a SPM Control en Sandbox.',conflict:'Tu progreso cambió en otra sesión. Recarga para recuperar la versión guardada.',day_changed:'Tu jornada cambió. Recarga para continuar.',assessment_pending:'Completa únicamente las respuestas clínicas pendientes.',activities_pending:'Faltan registros requeridos de hoy.',safety_review:'Revisa la indicación de seguridad antes de continuar.'};
function status(msg){$('control-status').textContent=msg;$('control-status').hidden=!msg;}
function showMetrics(){if(!new URLSearchParams(location.search).has('qa'))return;const el=$('control-qa');el.hidden=false;el.textContent='Inicio: '+Math.round(metrics.readyMs||0)+' ms · Sesión: '+Math.round(metrics.authMs||0)+' ms · Módulos: '+Math.round(metrics.modulesMs||0)+' ms · Lecturas iniciales: '+(metrics.initialReads??metrics.reads)+' · '+metrics.scriptCount+' módulos.';}
function lock(e){$('control-loading').hidden=true;if(e.status===401||e.status===403){window.SPM_CONTROL_SHELL?.hide();snap=null;$('control-program').hidden=true;$('control-login').hidden=false;phase('login');window.SPM_VOICE?.cancel();window.dispatchEvent(new Event('spm:session-change'));installUI();}else{phase('error');$('control-retry').hidden=false;}status(e.message);}
async function request(body){metrics.requests++;if(body.op==='read'||body.op==='login')metrics.reads++;const r=await fetch(released?'/api/spm-control-live-training':'/api/spm-control-training',{method:'POST',credentials:'same-origin',cache:'no-store',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});let v;try{v=await r.json()}catch{throw Error(released?'No se pudo conectar con SPM Control.':'No se pudo conectar con el entorno de pruebas.');}if(!r.ok){const e=Error(errors[v.error]||'No pudimos confirmar el registro. Reintenta sin perder tu progreso.');e.code=v.error;e.status=r.status;throw e;}return v;}
function apply(v){if(!v?.state||typeof v.userId!=='string'||typeof v.planId!=='string'||!Number.isSafeInteger(v.revision))throw Error('Respuesta de progreso inválida.');if(snap&&scope()!==v.userId+':'+v.planId){location.reload();throw Error('La cuenta cambió.');}if(!snap||v.revision>=snap.revision)snap=v;window.SPM_CURRENT_DAY=snap.state.day;document.documentElement.dataset.spmCurrentDay=String(snap.state.day);$('control-day').textContent='Día '+snap.state.day+' de 28';return snap;}
function queued(fn){const p=serial.then(fn);serial=p.catch(()=>{});return p;}
function read(expected){return queued(async()=>{assert(expected);return clone(snap);});}
function refresh(expected){if(refreshFlight)return refreshFlight;refreshFlight=queued(async()=>{assert(expected);const old=snap.revision,oldDay=snap.state.day,oldLock=snap.state.nextDayLocked;try{const v=apply(await request({op:'read'}));assert(expected);lastRefresh=Date.now();if(v.revision!==old||v.state.day!==oldDay||v.state.nextDayLocked!==oldLock)window.dispatchEvent(new Event('spm:resourcecontext'));return v;}catch(e){if(e.status===401||e.status===403)lock(e);throw e;}}).finally(()=>{refreshFlight=null;});return refreshFlight;}
function write(op,id,value,expected,day){return queued(async()=>{assert(expected,day);try{const v=await request({op,id,value,day:day===undefined?snap.state.day:Number(day),revision:snap.revision,...(op==='close'?{timeZone:Intl.DateTimeFormat().resolvedOptions().timeZone}: {})});apply(v);return v;}catch(e){if(e.status===401||e.status===403)lock(e);throw e;}});}
function storage(kind){const map=kind==='local'?mem:sessionMem;const welcomeKey=()=>snap?'spm_control_welcome_seen_v1:'+scope():'';return Object.freeze({get length(){return map.size},key(i){return [...map.keys()][Number(i)]??null},getItem(k){k=String(k);if(kind==='local'&&snap&&k===welcomeKey())return snap.state.welcomeSeen?'1':null;return map.get(k)??null},setItem(k,v){k=String(k);if(kind==='local'&&snap&&k===welcomeKey()){if(String(v)==='1'){welcomeSave=write('welcome',null,true,scope());welcomeSave.catch(e=>status(e.message));}return;}map.set(k,String(v));},removeItem(k){map.delete(String(k));},clear(){map.clear();}});}
function install(){
 Object.defineProperty(window,'localStorage',{value:storage('local'),configurable:false});Object.defineProperty(window,'sessionStorage',{value:storage('session'),configurable:false});
 window.SPM_RESOURCE_CONTEXT=()=>ctx();window.SPM_LANG='es';
 window.SPM_CONTROL_CALENDAR={refresh:async()=>{if(!snap)return null;return refresh(scope());}};
 for(const name of ['DESIRE','SENSATE','BREATHING','PELVIC'])window['SPM_'+name+'_RECORDS']={read:async(expected=scope())=>clone((await read(expected)).state.modules[name]||{}),save:async(v,expected,day=snap.state.day)=>{await write('module',name,v,expected,day);}};
 window.SPM_DAILY_RECORDS={read:async(expected,d)=>clone((await read(expected)).state.daily[Number(d)]||{}),readCheckpoints:async expected=>Object.entries((await read(expected)).state.daily).filter(([,x])=>x['program-checkpoint']).map(([day,x])=>({day_number:Number(day),metadata:clone(x['program-checkpoint'])})).sort((a,b)=>a.day_number-b.day_number),save:async(id,v,expected,d)=>{await write('daily',id,v,expected,d);}};
 window.SPM_RESOURCE_RECORDS={read:async()=>clone((await read(scope())).state.resource),save:async(v,expected)=>{await write('resource',v.id,v,expected,v.day);}};
 window.SPM_SAVE_MODULE=async({day,moduleKey,metricValue=null,metadata={}})=>{await write('resource','module:'+moduleKey+':'+day,{id:'module:'+moduleKey+':'+day,day,moduleKey,metricValue,metadata},scope(),day);return {ok:true};};
 window.SPM_EP_RECORDS={read:async expected=>clone((await read(expected)).state.ep),save:async(v,expected)=>{await write('ep',null,v,expected,v.day);}};
 window.SPM_CONTROL_SAVE_SAFETY=async(patch,expected)=>{await write('safety-screen',null,patch,expected);window.dispatchEvent(new Event('spm:resourcecontext'));};
 window.SPM_PROGRAM_REPAIR={save:async(patch,expected)=>{await write('answers',null,patch,expected);window.dispatchEvent(new Event('spm:resourcecontext'));},refresh:async expected=>{await refresh(expected);window.dispatchEvent(new Event('spm:resourcecontext'));},correctMistake:async(id,expected)=>{await write('correct',id,true,expected);window.dispatchEvent(new Event('spm:resourcecontext'));}};
 window.SPM_COMPLETE_DAILY_PRACTICE=async(d,expected,opts={})=>{assert(expected,d);const saved=(await read(expected)).state.daily[d]||{};assert(expected,d);const decision=window.SPM_DAILY_PRACTICE.closeDecision(ctx(),saved,{recordsLoaded:true});if(!decision.allowed)throw Error(decision.reason);if(decision.voluntary&&!opts.confirmVoluntary)throw Error('Confirma el cierre voluntario.');await write('close',null,opts.confirmVoluntary===true,expected,d);return {ok:true,dayClosed:d};};
}
function loadScripts(urls){
 // async=false preserves insertion/execution order while downloads overlap.
 return Promise.all(urls.map(url=>new Promise((resolve,reject)=>{const s=document.createElement('script');s.async=false;s.src=url;s.onload=resolve;s.onerror=()=>reject(Error('No se pudo cargar una actividad. Recarga para reintentar.'));document.body.append(s);})));
}
async function showToday(){
 try{
  if(welcomeSave)await welcomeSave;
  if(!snap)throw Error('No se recuperó la cuenta.');
  window.SPM_DAILY_PRACTICE.open({focus:false});
  await serial;
  $('control-loading').hidden=true;$('control-login').hidden=true;$('control-retry').hidden=true;phase('today');window.SPM_CONTROL_SHELL.activate();window.SPM_CONTROL_ENTRY_ADAPTER.updateToday();status('');
  metrics.readyMs??=performance.now()-metrics.start;metrics.initialReads??=metrics.reads;showMetrics();installUI();
 }catch(e){lock(e);}
}
async function openProgram(v){
 if(booting)return;booting=true;
 try{
  apply(v);lastRefresh=Date.now();$('control-login').hidden=true;window.SPM_CONTROL_SHELL.hide();$('control-program').hidden=true;$('control-retry').hidden=true;$('control-loading').hidden=false;phase('loading');status('');
  if(!loaded){
   install();const t=performance.now();
   const recoveryIndex=scripts.findIndex(s=>s.startsWith('program-recovery-v1.js'));
   if(recoveryIndex<0)throw Error('No se pudo preparar el programa.');
   await loadScripts(scripts.slice(0,recoveryIndex+1));
   window.SPM_CONTROL_ENTRY_ADAPTER.wrapRecovery();
   await loadScripts(scripts.slice(recoveryIndex+1));
   window.SPM_CONTROL_ENTRY_ADAPTER.guard();
   loaded=true;metrics.modulesMs=performance.now()-t;
  }
  window.dispatchEvent(new Event('spm:resourcecontext'));
  if(snap.state.day===1&&!snap.state.welcomeSeen){
   phase('welcome');const shown=window.SPM_CONTROL_WELCOME?.open({force:true,start:()=>{void showToday();}});
   if(shown){window.SPM_CONTROL_ENTRY_ADAPTER.prepareWelcome();$('control-loading').hidden=true;metrics.readyMs=performance.now()-metrics.start;metrics.initialReads=metrics.reads;showMetrics();return;}
   throw Error('No se pudo abrir la bienvenida. Recarga para reintentar.');
  }
  await showToday();
 }catch(e){lock(e);}finally{booting=false;}
}
async function start(){const t=performance.now();try{const v=await request({op:'read'});metrics.authMs=performance.now()-t;await openProgram(v);}catch(e){lock(e);$('control-login').hidden=false;}}
$('control-login').onsubmit=async e=>{e.preventDefault();const b=e.currentTarget.querySelector('button');b.disabled=true;status('Comprobando tu acceso…');metrics.start=performance.now();metrics.requests=0;metrics.reads=0;try{const v=await request({op:'login',email:$('control-email').value,password:$('control-password').value});metrics.authMs=performance.now()-metrics.start;$('control-password').value='';if(loaded){location.reload();return;}await openProgram(v);}catch(err){$('control-password').value='';status(err.message);}finally{b.disabled=false;}};
$('control-logout').onclick=async()=>{if(!confirm('¿Cerrar sesión? Tus registros guardados se conservan.'))return;try{await queued(()=>request({op:'logout'}));location.reload();}catch(e){status(e.message);}};
$('control-retry').onclick=()=>location.reload();
// Installation guidance belongs to the authenticated app shell, not a clinical day.
let prompt=null,installedHere=false,guideOffered=false;
const displayMode=window.matchMedia('(display-mode: standalone)');
const standalone=()=>displayMode.matches||navigator.standalone===true;
const installDevice=()=>{
 const n=navigator,ua=n.userAgent||'',platform=n.userAgentData?.platform||n.platform||'';
 if(/iPhone|iPad|iPod/i.test(ua)||/iPhone|iPad|iPod|iOS/i.test(platform)||/Mac/i.test(platform)&&(n.maxTouchPoints||0)>1)return 'ios';
 if(/Android/i.test(ua)||/Android/i.test(platform))return 'android';
 return 'other';
};
// The adapter replaces localStorage after authentication. Retain only a reference
// to native storage for this device-local, nonclinical installation preference.
const installPreferenceKey='spm_control_install_guide_seen_v1';
const installPreference=(()=>{try{return window.localStorage;}catch{return null;}})();
function seenInstallGuide(){try{return installPreference?.getItem(installPreferenceKey)==='1';}catch{return false;}}
function rememberInstallGuide(){try{installPreference?.setItem(installPreferenceKey,'1');}catch{}}
function installUI(){
 const phase=document.body.dataset.controlPhase,visible=phase==='today'&&!!snap,installed=standalone()||installedHere;
 const guide=$('control-install-help'),device=installDevice(),button=$('control-install');
 guide.hidden=!visible||installed;
 $('control-installed-state').hidden=!visible||!installed;
 $('control-install-android').hidden=device!=='android'&&device!=='other';
 $('control-install-ios').hidden=device!=='ios'&&device!=='other';
 $('control-install-other').hidden=device!=='other';
 button.hidden=!visible||installed||device==='ios'||!prompt;
 if(!visible||installed)return;
 if(!guideOffered){guideOffered=true;if(!seenInstallGuide()){guide.open=true;rememberInstallGuide();}}
}
window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();prompt=e;installUI();});
window.addEventListener('appinstalled',()=>{prompt=null;installedHere=true;installUI();});
displayMode.addEventListener?.('change',installUI);
$('control-install-later').onclick=()=>{const guide=$('control-install-help');guide.open=false;rememberInstallGuide();guide.querySelector('summary')?.focus();};
$('control-install').onclick=async()=>{const p=prompt;prompt=null;installUI();if(p)try{await p.prompt();await p.userChoice;}catch{}};
installUI();if('serviceWorker' in navigator&&isSecureContext)navigator.serviceWorker.register(released?'/premium-v2/control-live-sw.js':'/premium-v2/control-sandbox-sw.js',{scope:'/premium-v2/',updateViaCache:'none'}).catch(()=>{});
window.addEventListener('pageshow',e=>{if(e.persisted&&loaded&&snap)void refresh(scope()).catch(lock);});
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible'&&loaded&&snap&&(snap.state.nextDayLocked||Date.now()-lastRefresh>30000))void refresh(scope()).catch(lock);});
// Re-check the authoritative date while the closed-day screen is visible.
setInterval(()=>{if(document.visibilityState==='visible'&&loaded&&snap?.state.nextDayLocked)void refresh(scope()).catch(()=>{});},30000);
start();
})();})();
