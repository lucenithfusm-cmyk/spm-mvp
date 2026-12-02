/* Candidate segmented Lab. Uses the existing authenticated bridge, never writes account or plan IDs itself. */
(()=>{'use strict';
const root=document.getElementById('session'),host=(()=>{try{return window.parent.SPM_PELVIC_LAB_HOST}catch{return null}})(),ctx=host?.getContext?.(),catalog=window.SPM_PELVIC8_CONTENT,session=Number(ctx?.pelvicSession);
const sessionSpec=catalog?.sessions?.[session-1];
const valid=()=>{try{const c=host?.getContext?.();return !!c&&c.origin==='dailyPlan'&&c.intent==='daily-relax'&&c.activityId==='pelvic-daily-lab'&&c.day===ctx.day&&c.pelvicSession===session&&c.restriction!=='review'}catch{return false}};
if(!root||!sessionSpec||ctx?.origin!=='dailyPlan'||ctx?.activityId!=='pelvic-daily-lab'){if(root)root.textContent='Abre esta sesión desde tu jornada de SPM.';return}
const items=sessionSpec.items.map(id=>catalog.activities.find(x=>x.id===id));
const assets={hand:'assets/spm-pf-hand-on-abdomen.gif',anatomy:'assets/pelvic-anatomy-Be2oguaa.jpg',animation:'assets/spm-pelvic-relaxation-animation.webp',seated:'assets/spm-posture-seated-20261113.webp',reclined:'assets/spm-posture-reclined-20261113.webp','approved-welcome':'assets/spm-pf-welcome.gif?v=20261129-editorial2','approved-prepare':'assets/spm-pf-prepare.gif','approved-check':'assets/spm-pf-check.gif','approved-stop':'assets/spm-pf-stop.gif','approved-day24-main':'assets/spm-pf-day24-main.gif','approved-day24-locate':'assets/spm-pf-day24-locate.gif','approved-day24-breathe':'assets/spm-pf-day24-breathe.gif','approved-day24-release':'assets/spm-pf-day24-release.gif','approved-day26-main':'assets/spm-pf-day26-main.gif?v=20261129-day26-realistic2','approved-day26-support':'assets/spm-pf-day26-support.gif?v=20261129-day26-realistic2','approved-day26-breathe':'assets/spm-pf-day26-breathe.gif?v=20261129-day26-realistic2','approved-day26-tension':'assets/spm-pf-day26-tension.gif?v=20261129-day26-realistic2','approved-day26-explore':'assets/spm-pf-day26-explore.gif?v=20261129-day26-realistic2'};
const escape=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const phaseEnds=[12000,36000,54000];
let index=0,view='activity',libraryGuideKey=null,voiceState='idle',voiceKey='',clinicalStop=false,busy=false,pending=null,accepted=false,observations={},guideIndex=0,guideStart=null,guideElapsed=0,sessionGuidedTime=0,timer=null;
const phases=[["Percibe", "Percibe. Nota el apoyo de tu pelvis y la base de tu cuerpo. Observa sin apretar, sin intentar mover nada y sin buscar una sensación especial."], ["Respira", "Respira. Deja entrar y salir el aire con naturalidad. Nota cómo se mueve suavemente tu abdomen y permite que la zona pélvica acompañe la respiración. No retengas el aire ni fuerces el ritmo."], ["Suelta", "Suelta. Afloja suavemente la mandíbula, el abdomen y los glúteos. Permite que el piso pélvico descanse sin empujar hacia abajo. Quédate con una sensación cómoda."]];
const button=(a,t,cls='',pressed)=>'<button type="button" class="'+cls+'" data-action="'+escape(a)+'"'+(pressed===undefined?'':' aria-pressed="'+pressed+'"')+'>'+escape(t)+'</button>';
const choices=(field,opts)=>'<div class="choices">'+opts.map(([key,label])=>button('choose:'+field+':'+key,label,'',observations[field]===key)).join('')+'</div>';
const picture=(key,alt)=>assets[key]?'<img class="visual"'+(key.startsWith('approved-')?' data-approved-visual="true"':'')+' src="'+assets[key]+'" alt="'+escape(alt)+'">':'';
function cancelVoice(){if(voiceKey){voiceKey='';voiceState='idle';window.SPM_VOICE?.cancel();}}
function audio(text,key){if(!valid())return;if(voiceKey===key&&voiceState==='paused'){window.SPM_VOICE?.resume();return}if(voiceKey===key&&['preparing','playing'].includes(voiceState)){window.SPM_VOICE?.pause();return}if(voiceKey===key&&voiceState==='error'){window.SPM_VOICE?.retry();return}cancelVoice();voiceKey=key;window.SPM_VOICE?.listen(text,{owner:root,lang:'es-CO',onstate:({state,message})=>{if(voiceKey!==key)return;voiceState=state;const el=root.querySelector('[data-audio-status]');if(el)el.textContent=message||'';const b=root.querySelector(key.startsWith('listen-choice:')?'[data-action="'+key+'"]':'[data-action="listen"]');if(b)b.textContent=state==='playing'?'Pausar guía':state==='paused'?'Reanudar guía':state==='error'?'Reintentar audio':'Escuchar guía';if(['ended','stopped'].includes(state)){voiceKey='';voiceState='idle'}},oncancel:()=>{voiceKey='';voiceState='idle'}});}
function elapsedGuide(){return guideElapsed+(guideStart===null?0:Math.max(0,performance.now()-guideStart));}
function pauseGuide(){guideElapsed=Math.min(phaseEnds.at(-1),elapsedGuide());guideStart=null;clearInterval(timer);timer=null;cancelVoice();}
function resetGuide(){pauseGuide();sessionGuidedTime+=guideElapsed;guideIndex=0;guideElapsed=0;}
function time(ms){const n=Math.floor(Math.max(0,ms)/1000);return String(Math.floor(n/60)).padStart(2,'0')+':'+String(n%60).padStart(2,'0');}
function clock(){return time(elapsedGuide());}
function remaining(){return time(Math.ceil((phaseEnds[guideIndex]-elapsedGuide())/1000)*1000);}
function updateClock(){
 const elapsed=root.querySelector('#clock'),left=root.querySelector('#remaining');
 if(elapsed)elapsed.textContent=clock();
 if(left)left.textContent=remaining();
}
const safetyGuidance='Consulta si aparece dolor pélvico, perineal, testicular o al eyacular, sangre en orina o semen, fiebre o síntomas urinarios nuevos. Busca atención inmediata si no puedes orinar, tienes dolor abdominal intenso o dolor testicular repentino e intenso.';
function stop(){clinicalStop=true;pauseGuide();render();}
function practice(){return '<section><h2>'+escape(phases[guideIndex][0])+'</h2><p>'+escape(phases[guideIndex][1])+'</p><div class="pair">'+phases.map(([label],i)=>button('phase:'+i,label,'',i===guideIndex)).join('')+'</div><div class="guide-clock"><span>Tiempo transcurrido <strong id="clock">'+clock()+'</strong></span><span>Tiempo restante del paso <strong id="remaining">'+remaining()+'</strong></span></div><p class="note">Puedes avanzar en cualquier momento.</p><div class="pair">'+button('guide-toggle',guideStart!==null?'Pausar':guideElapsed>=phaseEnds.at(-1)?'Repetir guía':'Iniciar o reanudar','gold')+button('guide-end','Terminé la práctica')+'</div>'+button('stop','Detener por malestar')+'</section>'}
function speakPhase(){audio(phases[guideIndex][1],'phase-'+guideIndex);}
function tickGuide(){
 if(!valid()){render();return;}
 const next=phaseEnds.findIndex(end=>elapsedGuide()<end);
 if(next<0){pauseGuide();render();return;}
 if(next!==guideIndex){guideIndex=next;render();speakPhase();}
 updateClock();
}
const guidance={
 recognitionStep:{support:'Nota el apoyo de la pelvis sobre el asiento y observa la zona resaltada, sin contraer.',breath:'Deja que el aire entre y salga con comodidad; observa el paso del aire.',release:'Afloja el esfuerzo de los glúteos y permite que la región perineal repose, sin empujar.'},
 cycleStep:{inhale:'Deja que las costillas inferiores y el abdomen se expandan suavemente al inspirar.',exhale:'Deja salir el aire con naturalidad; afloja el esfuerzo y permite el reposo del piso pélvico.'},
 anchor:{hands:'Deja descansar las manos y nota su contacto mientras respiras.',body:'Nota el peso del cuerpo sobre el apoyo y afloja los glúteos al espirar.',sound:'Escucha un sonido del entorno y vuelve a él mientras dejas salir el aire.'},
 transfer:{individual:'Al sentarte después de trabajar o antes de masturbarte, nota el apoyo del cuerpo, observa si sostienes tensión en los glúteos y afloja mientras respiras.',partner:'Durante el contacto piel a piel, acuerden una pausa, respiren con comodidad y retomen las caricias cuando ambos lo deseen.'},
 progression:{posture:'Ajusta el apoyo de la espalda o los pies y vuelve a probar la referencia que elegiste.',repeat:'Repite el paso que elegiste a un ritmo cómodo y observa qué te ayuda a recordarlo.',routine:'Elige un momento cotidiano para probar esa misma habilidad, como al sentarte después de trabajar.'},
 next:{awareness:'Al sentarte, repasa cómo reconoces el apoyo y la zona perineal.',breath:'Durante una pausa, observa el movimiento del abdomen al inspirar y al espirar.',release:'En un momento cómodo, deja descansar mandíbula, hombros y base de la pelvis.'}
};
function selectedGuidance(field){
 const cue=guidance[field][observations[field]];
 return cue?'<div class="practice-cue"><p>'+escape(cue)+'</p>'+button('listen-choice:'+field,'Escuchar este paso','listen')+'</div>':'';
}
function controls(item){
 switch(item.action){
 case 'intro':return '<p class="note">Conciencia y relajación · práctica individual.</p>';
 case 'map':return (observations.map==='rest'?anatomyVisual():relaxationVisual())+choices('map',[['rest','Reposo'],['release','Relajación']]);
 case 'awareness':return choices('awareness',[['yes','Identifico la zona'],['unsure','Tengo dudas'],['no','Todavía estoy ubicándola']]);
 case 'posture':return '<div class="posture">'+['seated','reclined'].map((id,i)=>'<button type="button" data-action="choose:posture:'+id+'" aria-pressed="'+(observations.posture===id)+'"><img src="'+assets[id]+'" alt="'+(i?'Recostado con apoyo':'Sentado con apoyo')+'">'+(i?'Recostado':'Sentado')+'</button>').join('')+'</div>';
 case 'guide':return practice();
 case 'guided-check':return '<section><h2>Reconoce el apoyo, la respiración y el reposo</h2>'+choices('recognitionStep',[['support','Percibe el apoyo'],['breath','Acompaña la respiración'],['release','Suelta el esfuerzo']])+selectedGuidance('recognitionStep')+'<h2>¿Qué percibiste?</h2>'+choices('sensation',[['comfortable','Más comodidad'],['similar','Sensación similar'],['exploring','Sigo explorando']])+button('stop','Detener por malestar')+'</section>';
 case 'breath-cycle':return '<section><h2>Practica un ciclo a tu ritmo</h2>'+choices('cycleStep',[['inhale','Inspirar suavemente'],['exhale','Espirar y soltar']])+selectedGuidance('cycleStep')+'<h2>¿Qué reconociste?</h2>'+choices('cycle',[['inhale','Reconocí la inspiración'],['exhale','Reconocí la espiración'],['both','Reconocí las dos'],['exploring','Sigo explorando']])+button('stop','Detener por malestar')+'</section>';
 case 'screening':return '<section><h2>'+(item.id==='overload'?'¿Qué notaste durante o después de practicar?':'¿Cómo te encuentras hoy?')+'</h2>'+choices(item.id,[['comfortable','Me encuentro cómodo'],['uncertain','Todavía estoy reconociendo las sensaciones'],['symptom','Necesito orientación por dolor, ardor, pesadez o síntomas urinarios nuevos']])+'</section>';
 case 'coordination':return choices('breath',[['inhale','Inhala suave'],['exhale','Exhala sin apretar']])+'<p>'+escape(observations.breath==='inhale'?'Deja que el abdomen se expanda suavemente.':observations.breath==='exhale'?'Deja que el aire salga sin apretar.':'Observa cómo acompaña la región pélvica.')+'</p>';
 case 'anchor':return choices('anchor',[['hands','Contacto de las manos'],['body','Peso del cuerpo'],['sound','Sonido del entorno']])+selectedGuidance('anchor');
 case 'transfer':return choices('transfer',[['individual','Práctica individual'],['partner','Práctica en pareja']])+selectedGuidance('transfer');
 case 'safety':return '<details><summary>Cuándo pedir orientación</summary><p>'+escape(safetyGuidance)+'</p></details>';
 case 'library':return '<div class="choices day24-options">'+[['awareness','Ubicar la zona'],['breath','Acompañar con respiración'],['release','Soltar tensión']].map(([key,label])=>button('open-library-guide:'+key,label)).join('')+'</div>';
 case 'progression':return choices('progression',[['posture','Ajustar mi postura'],['repeat','Repetir una guía breve'],['routine','Integrarla en mi rutina']])+selectedGuidance('progression');
 case 'perception':return '<div class="choices day24-options">'+[['support','Reconozco el apoyo'],['breath','Reconozco mi respiración'],['tension','Identifico tensión'],['unclear','Sigo explorando']].map(([key,label])=>button('open-perception-guide:'+key,label,'',observations.perception===key)).join('')+'</div>';
 case 'checkin':return '<label for="tension">Tensión percibida (opcional): <output id="value">'+escape(observations.tension??'Sin registrar')+'</output></label><input id="tension" type="range" min="0" max="10" step="1" value="'+(observations.tension??0)+'">'+choices('ease',[['easy','Fácil'],['regular','Regular'],['difficult','Difícil']])+button('omit-checkin','Omitir medición');
 case 'close':return choices('next',[['awareness','Reconocer la zona'],['breath','Respirar con calma'],['release','Reducir el esfuerzo']])+selectedGuidance('next');
 default:return '';
 }
}
const week=Math.ceil(session/2);
const encounter=(session-1)%2+1;
const anatomyVisual=()=>picture('anatomy','Pelvis masculina con la zona del piso pélvico resaltada');
const relaxationVisual=()=>picture('animation','Animación del piso pélvico al relajarse');
function render(){
 const header='<header class="session-header"><div class="session-brand"><span aria-hidden="true">SPM</span><div><b>Pelvic Floor Lab</b><small>Conciencia · Relajación</small></div></div><div class="session-week"><strong>Semana '+week+' de 4</strong><span>Sesión '+encounter+' de 2</span></div></header><progress max="'+items.length+'" value="'+Math.min(index+1,items.length)+'" aria-label="Avance de la sesión"></progress>';
 if(!valid()){pauseGuide();root.innerHTML=header+'<h1>Consulta la orientación de seguridad</h1><p>Tu información clínica indica que debes revisar la práctica antes de continuar.</p>'+button('leave','Volver a Hoy','gold');return}
 if(clinicalStop){root.innerHTML=header+'<h1>Cuida tu comodidad</h1><p>Descansa y respira con naturalidad. Si el malestar persiste, es nuevo o empeora, solicita valoración.</p>'+(session>=3?'<details open><summary>Cuándo pedir orientación</summary><p>'+escape(safetyGuidance)+'</p></details>':'')+button('leave','Volver a Hoy','gold');return}
 if(view==='library-guide'){
  const guide=catalog.day24Guides?.[libraryGuideKey];if(!guide){view='activity';render();return}
  root.innerHTML=header+'<p class="note">Día '+ctx.day+' · Guía orientativa</p><h1>'+escape(guide.title)+'</h1>'+picture(guide.visual,guide.visualAlt)+button('listen','Escuchar guía','gold listen')+'<div class="status" data-audio-status role="status"></div><p>'+escape(guide.cue)+'</p><details><summary>Leer instrucciones</summary><p>'+escape(guide.trainer)+'</p></details><div class="nav">'+button('return-library','Volver a las opciones')+button('continue-library','Continuar sesión','gold')+'</div>';return;
 }
 if(view==='perception-guide'){
  const guide=catalog.day26Guides?.[libraryGuideKey];if(!guide){view='activity';render();return}
  root.innerHTML=header+'<p class="note">Día '+ctx.day+' · Reconoce tu aprendizaje</p><h1>'+escape(guide.title)+'</h1>'+picture(guide.visual,guide.visualAlt)+button('listen','Escuchar guía','gold listen')+'<div class="status" data-audio-status role="status"></div><p>'+escape(guide.cue)+'</p><details><summary>Leer instrucciones</summary><p>'+escape(guide.trainer)+'</p></details><div class="nav">'+button('return-perception','Volver a las opciones')+button('continue-perception','Continuar sesión','gold')+'</div>';return;
 }
 if(view==='first-guide'){
  root.innerHTML=header+'<p class="note">Semana 1 · Práctica guiada</p><h1>Percibe · Respira · Suelta</h1>'+anatomyVisual()+practice()+'<div class="nav">'+button('previous','Anterior')+button('next','Siguiente','gold')+'</div>';
  return;
 }
 if(view==='saved'){root.innerHTML=header+'<h1>Práctica registrada</h1><p>Tu experiencia queda registrada. Continúa con tu jornada cuando estés listo.</p>'+button('leave','Volver a Hoy','gold');return}
 if(view==='finish'){root.innerHTML=header+'<h1>Tu experiencia de hoy</h1><p>Si realizaste la práctica, puedes guardar cómo se sintió. También puedes regresar a Hoy sin registrar.</p>'+choices('performed',[['yes','Realicé la práctica'],['no','Solo revisé la explicación']])+choices('release',[['yes','Pude dejar la zona en reposo'],['no','Me costó soltar']])+choices('discomfort',[['yes','Sentí dolor o molestia'],['no','Me sentí cómodo']])+choices('postTension',[['yes','Sentí más tensión'],['no','La tensión no aumentó']])+choices('voluntaryControl',[['yes','Ya sé contraer y soltar sin molestias'],['no','Todavía me cuesta'],['unsure','No estoy seguro']])+'<p class="note">Responde sobre tu experiencia, sin hacer una contracción para comprobarlo.</p><div class="nav">'+button('save','Guardar práctica','gold')+button('leave','Volver a Hoy sin registrar')+'</div><div class="status" data-status role="status"></div>';return}
 const item=items[index];
 const handVisual=item.id==='breath'?'<section class="breath-visual">'+picture('hand','Una mano sobre el abdomen acompaña el movimiento suave al respirar')+'<p>Coloca una mano sobre el abdomen. Observa si se eleva suavemente al inspirar y vuelve al reposo al expirar. Permite el movimiento natural sin empujar el abdomen.</p></section>':'';
 if(item.id==='welcome'){
  root.innerHTML=header+'<section class="session-intro"><p class="intro-kicker">Semana 1 · Introducción</p><h1>Tu objetivo de esta sesión</h1><p>Identifica la zona y aprende a soltar sin contraer.</p><div class="intro-audio">'+button('listen','Escuchar guía','gold listen')+'<div class="status" data-audio-status role="status"></div></div>'+picture(item.visual,item.visualAlt)+'<details><summary>Leer instrucciones</summary><p>'+escape(item.trainer)+'</p></details><h2>Reconoce la zona</h2><div class="intro-media">'+anatomyVisual()+relaxationVisual()+'</div><p>El piso pélvico está en la base de la pelvis. Observa la imagen y la animación con el cuerpo apoyado y la zona en reposo.</p><div class="nav">'+button('leave','Volver a Hoy')+button('next','Reconocer la zona','gold')+'</div></section>';
  return;
 }
 root.innerHTML=header+'<p class="note">'+escape(sessionSpec.title)+' · Actividad '+(index+1)+' de '+items.length+'</p><h1>'+escape(item.title)+'</h1>'+((item.visual&&item.action!=='map')?picture(item.visual,item.visualAlt||(item.visual==='animation'?'Animación educativa de relajación pélvica':'Referencia anatómica de la pelvis masculina')):'')+button('listen','Escuchar guía','gold listen')+'<div class="status" data-audio-status role="status"></div><details><summary>Leer instrucciones</summary><p>'+escape(item.trainer)+'</p></details>'+handVisual+controls(item)+'<div class="nav">'+(index?button('previous','Anterior'):button('leave','Volver a Hoy'))+button('next',session===1&&item.id==='awareness'?'Ir a la práctica guiada':index===items.length-1?'Finalizar sesión':'Siguiente','gold')+'</div>';
}
async function save(){
 if(busy||accepted||!valid())return;const o=observations,status=root.querySelector('[data-status]');
 if(o.performed!=='yes'||!o.release||!o.discomfort||!o.postTension){status.textContent='Elige tus respuestas para guardar, o vuelve a Hoy sin registrar.';return}
 if(o.discomfort==='yes'){stop();return}
 busy=true;const saveBtn=root.querySelector('[data-action="save"]');if(saveBtn)saveBtn.disabled=true;
 try{if(!pending){pending={practiceId:'percibe',completed:true,cleanContraction:null,fullRelease:o.release==='yes',discomfort:false,postTension:o.postTension==='yes',recommendation:o.release==='yes'&&o.postTension==='no'?'repeat':'relax',at:new Date().toISOString(),origin:'dailyPlan',day:ctx.day,activityId:'pelvic-daily-lab',intent:'daily-relax',weekly:{week,session,guidedSeconds:Math.floor((sessionGuidedTime+guideElapsed)/1000),voluntaryControl:o.voluntaryControl||null,recognition:o.awareness||null,anchor:o.anchor||null,perception:o.perception||null,posture:o.posture||null}}}
 const state=host.getState(),prior=state['pf-results']||[];
 if(!prior.some(x=>JSON.stringify(x)===JSON.stringify(pending))&&!host.write('pf-results',[...prior,pending].slice(-60)))throw Error('record');
 if(!host.write('pf-daily-result',pending)||!host.onResult(pending))throw Error('daily');
 accepted=true;view='saved';render();
 }catch{if(status)status.textContent='No se pudo preparar el registro. Reintenta sin cambiar tus respuestas.';}
 finally{busy=false;if(saveBtn?.isConnected)saveBtn.disabled=false;}
}
// Keep the candidate functional until the original GIF binaries are transferred.
root.addEventListener('error',e=>{if(e.target.matches?.('img[data-approved-visual]'))e.target.hidden=true;},true);
root.addEventListener('input',e=>{if(e.target.id==='tension'){observations.tension=Number(e.target.value);root.querySelector('#value').textContent=e.target.value;}});
root.addEventListener('click',e=>{
 const act=e.target.closest('button')?.dataset.action;if(!act)return;
 if(act==='leave'){pauseGuide();void host.close();return}
 if(!valid()){render();return}
 if(act==='listen'){const guide=view==='library-guide'?catalog.day24Guides?.[libraryGuideKey]:view==='perception-guide'?catalog.day26Guides?.[libraryGuideKey]:null;const item=items[index];if(guide)audio(guide.trainer,(view==='perception-guide'?'day26-':'day24-')+libraryGuideKey);else audio(item.trainer,item.id);return}
 if(act.startsWith('listen-choice:')){
  const field=act.split(':')[1],cue=guidance[field]?.[observations[field]];
  if(cue)audio(cue,act);
  return;
 }
 if(act.startsWith('open-perception-guide:')){const key=act.split(':')[1];if(view!=='activity'||items[index]?.id!=='progress'||!Object.prototype.hasOwnProperty.call(catalog.day26Guides||{},key))return;pauseGuide();observations.perception=key;libraryGuideKey=key;view='perception-guide';render();return}
 if(act==='return-perception'||act==='continue-perception'){if(view!=='perception-guide')return;pauseGuide();libraryGuideKey=null;view='activity';if(act==='continue-perception'&&index<items.length-1)index++;render();return}
 if(act.startsWith('open-library-guide:')){const key=act.split(':')[1];if(view!=='activity'||items[index]?.id!=='library'||!Object.prototype.hasOwnProperty.call(catalog.day24Guides||{},key))return;pauseGuide();libraryGuideKey=key;view='library-guide';render();return}
 if(act==='return-library'||act==='continue-library'){if(view!=='library-guide')return;pauseGuide();libraryGuideKey=null;view='activity';if(act==='continue-library'&&index<items.length-1)index++;render();return}
 if(act==='stop'){stop();return}
 if(act.startsWith('choose:')){if(busy||pending)return;const [,field,value]=act.split(':');cancelVoice();observations[field]=value;if(value==='symptom'){stop();return}render();return}
 if(act==='omit-checkin'){delete observations.tension;delete observations.ease;render();return}
 if(act.startsWith('phase:')){pauseGuide();guideIndex=Number(act.split(':')[1]);render();speakPhase();return}
 if(act==='guide-toggle'){
  if(guideStart!==null){pauseGuide();render();return}
  if(guideElapsed>=phaseEnds.at(-1))resetGuide();
  guideIndex=phaseEnds.findIndex(end=>guideElapsed<end);
  guideStart=performance.now();render();speakPhase();timer=setInterval(tickGuide,250);return;
 }
 if(act==='guide-end'){pauseGuide();observations.performed='yes';if(view==='first-guide')view='finish';render();return}
 if(act==='save'){void save();return}
 if(act==='next'||act==='previous'){
  resetGuide();
  if(view==='first-guide'){view=act==='previous'?'activity':'finish';render();return}
  if(act==='next'&&session===1&&items[index].id==='awareness'){view='first-guide';render();return}
  if(act==='previous')index=Math.max(0,index-1);else if(index<items.length-1)index++;else view='finish';render();}
});
window.addEventListener('spm:pelvic-context',()=>{if(!valid())render()});
window.addEventListener('spm:pelvic-pause',pauseGuide);window.addEventListener('pagehide',pauseGuide);
document.addEventListener('visibilitychange',()=>{if(document.hidden)pauseGuide()});
render();
})();