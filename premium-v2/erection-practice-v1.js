(()=>{
'use strict';
if(window.SPM_ERECTION_PRACTICE)return;

const scripts={
 1:'Puedes reconocer tu punto de partida sin provocar una erección ni hacer una prueba. La valoración de firmeza es voluntaria. Si decides responder, recuerda una experiencia que ya hayas vivido y elige la descripción de la lámina. Cero indica que no hubo respuesta; No evaluable indica que no puedes valorar una experiencia; Continuar sin puntuar registra que prefieres omitir esta medición. El dibujo es orientativo: el ángulo no determina tu nivel. Después revisa los tres pasos de atención, que puedes practicar a tu ritmo. Indica si mantuviste la atención, volviste al estímulo, te costó volver o preferiste omitir la práctica. Confirma tu decisión y pulsa Guardar mi registro y continuar. Una práctica omitida no se cuenta como realizada.',
 2:'Hoy vas a reconocer en qué contextos cambia tu respuesta. Primero, recuerda únicamente situaciones que ya hayas vivido: una erección espontánea o al despertar, una experiencia de masturbación o autoestimulación y una experiencia sexual con pareja. Para cada contexto, elige si la respuesta apareció con facilidad, fue variable, hubo dificultad o no puedes evaluarla. Si ese contexto no se presentó, marca «No evaluable». No necesitas buscar una experiencia nueva para responder. Después, elige qué aspecto reconoces más: iniciar la erección, mantenerla, recuperarla, ninguna dificultad o no evaluable. Estas observaciones sirven para conocerte; por sí solas no establecen una causa. Cuando termines, confirma que revisaste tus contextos y pulsa «Guardar práctica y continuar».',
 3:'Vamos a notar la tensión y volver a una sensación cómoda. Primero, siéntate o recuéstate con apoyo y deja que tu respiración siga su ritmo natural. Observa si estás apretando la mandíbula, elevando los hombros o tensando el abdomen. Marca lo que notes; también puedes indicar que no identificas tensión. Después, afloja con suavidad donde te resulte cómodo, sin empujar ni hacer fuerza. Elige un apoyo para tu atención: el contacto de tus manos, el peso del cuerpo sobre la superficie o un sonido del ambiente. Quédate con esa sensación y vuelve a ella cuando aparezca una preocupación por tu respuesta. No busques provocar una erección. El cronómetro es opcional y no hay un tiempo mínimo para guardar. Si aparece dolor, mareo o malestar, detén la práctica. Al terminar, confirma que practicaste a tu ritmo y pulsa «Guardar práctica y continuar».',
 4:"Hoy vas a practicar cómo volver a las sensaciones cuando aparezca la necesidad de comprobar tu respuesta. Busca un momento tranquilo. Elige un contacto cómodo, por ejemplo una mano sobre el antebrazo; si participas con pareja, acuerden juntos lo que resulta agradable. Después, elige en pantalla dónde pondrás la atención: temperatura, contacto o ritmo. Explora esa sensación a tu ritmo. Si aparece «¿cómo estoy respondiendo?», reconoce el pensamiento y vuelve suavemente a lo que sientes. No necesitas provocar una erección ni conseguir una firmeza determinada. Al terminar, indica si pudiste volver a la sensación, si te costó o si no apareció una comprobación. El cronómetro es opcional. Si algo incomoda, puedes detenerte. Confirma que realizaste la práctica y pulsa «Guardar práctica y continuar».",
 5:"Hoy vas a reconocer qué facilita tu respuesta y qué suele frenarla. Usa experiencias que ya hayas vivido; no necesitas hacer una prueba. Primero, elige hasta tres facilitadores que reconozcas, como un contacto agradable, un ritmo cómodo, privacidad o conexión. Después, marca hasta dos factores que suelen dificultarte la experiencia, como prisa, cansancio, estrés o presión por responder. Si todavía no identificas alguno de estos grupos, elige «Aún no lo identifico». No tienes que llenar todas las opciones. Por último, escoge un solo ajuste pequeño para una próxima ocasión. Puede ser disponer de privacidad, dar más tiempo o expresar una preferencia. Si aún no lo sabes, elige seguir observando sin forzar. Confirma que revisaste tu mapa y pulsa «Guardar práctica y continuar».",
 6:"Hoy identificarás qué estímulos suelen favorecer tu excitación y tu respuesta sexual. Cada persona responde de manera diferente, y no necesitas provocar una erección ni medir su firmeza para completar esta actividad. Recuerda experiencias que ya hayas vivido y selecciona los estímulos que más te han ayudado: contacto piel a piel, una voz que te atraiga, una mirada, privacidad, fantasías sexuales u otros estímulos que reconozcas. Puedes elegir varios. En una próxima experiencia, elige uno de esos estímulos y observa cómo se relaciona con tu excitación. Puedes mantenerlo, ajustar el contexto o cambiar de estímulo según tu comodidad. Si compartes la experiencia con otra persona, acuerden lo que ambos disfrutan. Cuando estés listo, guarda tu selección y continúa con tu ruta de hoy.",
 7:"Revisa qué reconoces de esta semana sin evaluar tu firmeza. Marca únicamente los cambios que identifiques; si todavía no identificas cambios, puedes elegir Aún estoy empezando. Después elige una idea que quieras tener presente y un siguiente paso para una experiencia voluntaria. No necesitas confirmar una mejora. Guarda tus tres respuestas y regresa a Hoy.",
 8:"En una próxima experiencia íntima voluntaria, mantén el contacto o el estímulo que disfrutas y reconoce cómo adaptarlo si varía tu firmeza. Puedes ajustar solo una variable o hacer una pausa. Recuerda posiciones que te resultan cómodas, identifica si alguna favorece tu respuesta y elige una estrategia. No es necesario provocar una erección ni medirla hoy. El cronómetro es opcional. Si alguna postura produce dolor, detente.",
 9:"Si durante una experiencia íntima disminuye la firmeza, recuerda que la respuesta puede fluctuar. Evita convertir la variación en una prueba. Conserva la calma; ajusta una sola cosa del estímulo, prueba una posición que te resulte cómoda o haz una pausa. Retoma únicamente si te sientes cómodo y lo deseas. Elige una estrategia para tu próxima experiencia y guárdala sin evaluar hoy tu firmeza.",
 10:"Después de una experiencia sexual difícil, reconoce si temes que se repita, vigilas demasiado tu erección, evitas nuevas experiencias o sientes que debes demostrar algo. También puedes marcar que no identificas ninguna señal. No necesitas provocar una erección ni hacer una prueba. Elige una única estrategia flexible para tu próxima experiencia, o recuerda que consultar a un profesional es apropiado si una dificultad aparece de forma nueva o persiste. Guarda tu plan y regresa a Hoy."
};
const definitions={
 1:{title:'Reconoce tu punto de partida',summary:'Registra tu decisión sobre la práctica de atención. La valoración de firmeza es voluntaria: puedes puntuar, elegir «No evaluable» o continuar sin puntuar.'},
 2:{title:'Reconoce tus contextos',summary:'Reconoce cómo cambia tu respuesta en situaciones que ya has vivido.'},
 3:{title:'Reconoce y suelta la tensión',summary:'Observa la tensión, suelta con suavidad y elige una sensación para tu atención.'},
 4:{title:'Vuelve a las sensaciones',summary:'Elige una sensación y vuelve a ella cuando notes que estás comprobando tu respuesta.'},
 5:{title:'Reconoce lo que te ayuda',summary:'Reconoce facilitadores e inhibidores y elige un ajuste pequeño para una próxima ocasión.'},
 6:{title:'Explora tu respuesta a los estímulos',summary:'Recuerda estímulos que te resulten agradables y elige cuáles te gustaría considerar en una próxima experiencia voluntaria.'},
 7:{title:'Revisa tu experiencia y tu siguiente paso',summary:'Registra los cambios que reconozcas o que aún estás empezando. Elige una idea y un siguiente paso sin medir la firmeza ni confirmar una mejoría.'},
 8:{title:'Sostener la erección sin perseguir firmeza constante',summary:'Reconoce posiciones favorables, adapta una condición sin presión y elige una estrategia para una próxima experiencia.'},
 9:{title:'Qué hacer cuando disminuye la firmeza',summary:'Practica una secuencia de ajustes simples, sin presión, y elige tu estrategia cuando la firmeza fluctúe.'},
 10:{title:'Prevención después de una caída',summary:'Identifica señales de preocupación o evitación y elige una herramienta para afrontar futuros cambios de firmeza.'}
};
const contexts=['spontaneous','solo','partner'];
const contextValues=['easy','variable','difficult','not_evaluable'];
const aspects=['initiate','maintain','recover','none','not_evaluable'];
const areas=['jaw','shoulders','abdomen','none'];
const anchors=['hands','support','sound','unknown'];
const senses=['temperature','contact','rhythm'];
const experiences=['returned','difficult','no_checking'];
const facilitators=['contact','imagination','anticipation','novelty','rhythm','privacy','connection','solo','unknown'];
const inhibitors=['pressure','rush','fatigue','stress','privacy','unknown'];
const adjustments=['privacy','time','rhythm','communicate','observe'];
const stimuli=['contacto','audio','visual','ambiente','fantasias','otros'];
const progressMarkers=['contextos','tension','ayuda','estimulos','empezando'];
const confidenceIdeas=['sin_perfeccion','calma','entrenarse','condiciones','presion'];
const nextSteps=['repetir_contexto','mas_tiempo','menos_estres','mantener_estimulo','observar_patron'];
const positions=['tu_encima','pareja_encima','de_lado','sentado','de_pie','otra'];
const positionStrategies=['maintain_stimulus','favor_position','switch_position','pause','observe'];
const responseStrategies=['calm','stimulus','position','pause','sequence'];
const preventionSignals=['fear_repeat','checking','avoidance','pressure','none'];
const preventionStrategies=['reframe','refocus','reconnect','consult','maintain'];
// En la ruta nueva, la sesión aprobada depende del día del calendario y no de
// la numeración antigua del archivo visual.
const approvedDays=new Map([[1,1],[3,2],[6,3],[9,4],[12,5],[15,6],[18,7],[21,8],[24,9],[27,10]]);
const practiceDays=new Set(approvedDays.keys());
const lessonOf=day=>approvedDays.get(Number(day))||null;
const esc=value=>String(value??'').replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
const scope=c=>typeof c?.userId==='string'&&c.userId&&typeof c.planId==='string'&&c.planId?c.userId+':'+c.planId:'';
const context=()=>window.SPM_RESOURCE_CONTEXT?.();
let current=null,sequence=0;

function definition(day){
 const lesson=lessonOf(day),item=lesson?definitions[lesson]:null;
 return item?{...item,erectionLesson:lesson,calendarDay:Number(day),
  script:scripts[lesson],audioSrc:lesson===1?'/premium-v2/assets/audio/erection/erection-day-1-ehs-20261113.mp3':[6,7,8,9,10].includes(lesson)?null:'/premium-v2/assets/audio/erection/erection-day-'+lesson+'-20261113.mp3'}:null;
}
function supports(c,a){return c?.primary==='erection'&&a?.id==='main'&&a.kind==='erection'&&practiceDays.has(Number(c.day))&&(!a.erectionLesson||a.erectionLesson===lessonOf(c.day));}
function score(value){return value===null||Number.isInteger(value)&&value>=0&&value<=10;}
function selection(value,options,max){return Array.isArray(value)&&value.length>0&&value.length<=max&&new Set(value).size===value.length&&value.every(item=>options.includes(item))&&(!value.includes('unknown')||value.length===1);}
function reflection(record){return typeof record.finalFeeling==='string'&&record.finalFeeling.length<=1000&&(record.seconds===null||Number.isSafeInteger(record.seconds)&&record.seconds>=0);}
function valid(record,day){
 const lesson=lessonOf(day);
 if(!record||Array.isArray(record)||!lesson||record.erectionPracticeVersion!==1||record.day!==Number(day)||record.confirmed!==true||!score(record.anxiety)||!score(record.confidence))return false;
 // Día 1 conserva el registro histórico EHS. Los días reubicados exigen el
 // identificador de sesión para no atribuirles resultados de otras prácticas.
 if(lesson===1){
  if(record.erectionLesson!=null&&record.erectionLesson!==1)return false;
  const omitted=record.ehsStatus==='omitted'&&record.ehsOmitted===true&&record.ehs===null&&record.ehsEvaluable===null;
  const notEvaluable=record.ehs===null&&record.ehsEvaluable===false&&record.ehsOmitted!==true&&(record.ehsStatus==null||record.ehsStatus==='not_evaluable');
  const measured=Number.isInteger(record.ehs)&&record.ehs>=0&&record.ehs<=4&&record.ehsEvaluable===true&&record.ehsOmitted!==true&&(record.ehsStatus==null||record.ehsStatus==='recorded');
  if(!omitted&&!notEvaluable&&!measured)return false;
  // Los registros históricos siguen siendo legibles. La versión con salida
  // voluntaria valida por separado la conclusión y la realización física.
  if(record.completionAccepted===true||record.ehsStatus!=null){
   if(record.completionAccepted!==true||!['maintained','returned','difficult','omitted'].includes(record.attentionPracticeOutcome))return false;
   const practiced=record.attentionPracticeOutcome!=='omitted';
   return record.attentionPracticeCompleted===practiced&&record.completed===practiced&&record.activityStatus===(practiced?'completed':'omitted');
  }
  return true;
 }
 if(record.erectionLesson!==lesson)return false;
 if(lesson===2)return !!record.contexts&&contexts.every(key=>contextValues.includes(record.contexts[key]))&&aspects.includes(record.responseAspect);
 if(lesson===3)return Array.isArray(record.tensionAreas)&&record.tensionAreas.length>0&&new Set(record.tensionAreas).size===record.tensionAreas.length&&record.tensionAreas.every(area=>areas.includes(area))&&(!record.tensionAreas.includes('none')||record.tensionAreas.length===1)&&anchors.includes(record.sensoryAnchor)&&reflection(record);
 if(lesson===4)return senses.includes(record.attentionSense)&&experiences.includes(record.practiceExperience)&&reflection(record);
  if(lesson===5)return selection(record.erectionFacilitators,facilitators,3)&&selection(record.erectionInhibitors,inhibitors,2)&&adjustments.includes(record.microAdjustment);
 if(lesson===6)return Array.isArray(record.erectionStimuli)&&record.erectionStimuli.length>=1&&record.erectionStimuli.length<=6&&new Set(record.erectionStimuli).size===record.erectionStimuli.length&&record.erectionStimuli.every(value=>stimuli.includes(value));
 if(lesson===7)return Array.isArray(record.erectionProgress)&&record.erectionProgress.length>=1&&record.erectionProgress.length<=4&&new Set(record.erectionProgress).size===record.erectionProgress.length&&record.erectionProgress.every(value=>progressMarkers.includes(value))&&(!record.erectionProgress.includes('empezando')||record.erectionProgress.length===1)&&confidenceIdeas.includes(record.erectionConfidenceStatement)&&nextSteps.includes(record.erectionNextStep);
 if(lesson===8)return Array.isArray(record.erectionFavorablePositions)&&record.erectionFavorablePositions.length>=1&&record.erectionFavorablePositions.length<=6&&new Set(record.erectionFavorablePositions).size===record.erectionFavorablePositions.length&&record.erectionFavorablePositions.every(value=>positions.includes(value)||value==='no_evaluable')&&(!record.erectionFavorablePositions.includes('no_evaluable')||record.erectionFavorablePositions.length===1)&&(record.erectionLessFavorablePosition==null||record.erectionLessFavorablePosition==='no_identificada'||positions.includes(record.erectionLessFavorablePosition))&&positionStrategies.includes(record.erectionChosenStrategy)&&(record.erectionPracticeStarted==null||typeof record.erectionPracticeStarted==='boolean')&&(record.erectionOptionalTimerSeconds==null||Number.isSafeInteger(record.erectionOptionalTimerSeconds)&&record.erectionOptionalTimerSeconds>=0);
 if(lesson===9)return responseStrategies.includes(record.erectionResponseStrategy)&&Array.isArray(record.erectionPlanStepsHeard)&&record.erectionPlanStepsHeard.length<=4&&new Set(record.erectionPlanStepsHeard).size===record.erectionPlanStepsHeard.length&&record.erectionPlanStepsHeard.every(n=>Number.isInteger(n)&&n>=0&&n<=3);
 if(lesson===10)return Array.isArray(record.warningSignals)&&record.warningSignals.length>=1&&record.warningSignals.length<=4&&new Set(record.warningSignals).size===record.warningSignals.length&&record.warningSignals.every(v=>preventionSignals.includes(v))&&(!record.warningSignals.includes('none')||record.warningSignals.length===1)&&preventionStrategies.includes(record.preventionStrategy);
 return false;
}
function assignment(c){try{return window.SPM_DAILY_PRACTICE?.assignments(c)?.find(a=>a.id==='main');}catch{return null;}}
function allowed(c,a){try{return typeof window.SPM_DAILY_PRACTICE?.restricted==='function'&&!window.SPM_DAILY_PRACTICE.restricted(c,a);}catch{return false;}}
function matches(s,dom=true){
 if(current!==s||s.token!==sequence)return false;
 const c=context(),a=assignment(c),api=window.SPM_DAILY_PRACTICE;
 if(scope(c)!==s.scope||Number(c?.day)!==s.day||!supports(c,a)||!allowed(c,a))return false;
 if(typeof api?.active==='function'){
  const active=api.active();
  if(!active||active.id!=='main'||active.scope!==s.scope||Number(active.day)!==s.day)return false;
 }
 return !dom||s.host.isConnected&&document.getElementById('spmDailyWorkspace')===s.host&&s.panel?.isConnected&&s.host.contains(s.panel);
}
function elapsed(s){return s.clock.total+(s.clock.started===null?0:Math.max(0,performance.now()-s.clock.started));}
function drawTimer(s){
 const output=s.panel?.querySelector('[data-erection-time]');if(!output)return;
 const seconds=Math.floor(elapsed(s)/1000);output.textContent=String(Math.floor(seconds/60)).padStart(2,'0')+':'+String(seconds%60).padStart(2,'0');
 const button=s.panel.querySelector('[data-erection-timer-toggle]');if(button)button.textContent=s.clock.started!==null?'Pausar':s.clock.used?'Continuar':'Iniciar';
}
function pauseTimer(s){
 if(s.clock.started!==null){s.clock.total=elapsed(s);s.clock.started=null;}
 if(s.clock.interval!==null){clearInterval(s.clock.interval);s.clock.interval=null;}
 drawTimer(s);
}
function stopAudio(s){window.SPM_CHECKPOINT_AUDIO?.stop(s?.panel||s?.host);}
function pause(){if(current){pauseTimer(current);stopAudio(current);}}
function stop(){const previous=current;current=null;sequence++;if(previous){pauseTimer(previous);stopAudio(previous);}}
function message(s,text){const target=s.panel?.querySelector('[data-erection-status]');if(target)target.textContent=text;}
function returnToToday(s){if(!matches(s))return;stop();window.SPM_DAILY_PRACTICE?.open();}
function shell(s,content){
 const item=definition(s.day);
 s.host.innerHTML='<section class="spm-erection-practice" data-erection-practice data-day="'+s.day+'" aria-labelledby="spmErectionPracticeTitle"><header><span class="spm-erection-eyebrow">DÍA '+s.day+' · ERECCIÓN Y FIRMEZA</span><h2 id="spmErectionPracticeTitle">'+esc(item.title)+'</h2></header>'+content+'</section>';
 s.panel=s.host.firstElementChild;
 s.panel.querySelector('[data-erection-back]')?.addEventListener('click',()=>returnToToday(s));
}
const back='<button type="button" class="btn sec" data-erection-back>Volver a mis actividades</button>';
const timerMarkup='<section class="spm-erection-timer" aria-label="Cronómetro opcional"><div><h3>Tu tiempo, a tu ritmo</h3><p>Opcional · sin tiempo mínimo</p></div><output data-erection-time aria-label="Tiempo de práctica">00:00</output><div class="spm-erection-timer-actions"><button type="button" class="btn sec" data-erection-timer-toggle>Iniciar</button><button type="button" class="btn sec" data-erection-timer-reset>Reiniciar</button></div></section>';
function choices(name,options,type='radio'){
 return '<div class="spm-erection-options">'+options.map(([value,label])=>'<label class="spm-erection-option"><input type="'+type+'" name="'+name+'" value="'+value+'"><span>'+label+'</span></label>').join('')+'</div>';
}
function task(day){
 if(day===1)return '<fieldset><legend>¿Qué firmeza recuerdas? · valoración voluntaria</legend><p class="spm-erection-hint">Usa una experiencia que ya hayas vivido o elige continuar sin puntuar.</p>'+(window.SPM_FIRMNESS_GUIDE?.html()||'')+choices('ehs',[
  ['4','<b>4</b> Erección completa'],['3','<b>3</b> Erección incompleta, pero permite penetración'],['2','<b>2</b> Hay rigidez, pero no es suficiente para la penetración'],['1','<b>1</b> Aumento de tamaño, pero no es una erección']
 ])+'<div class="spm-erection-alternatives">'+choices('ehs',[
  ['0','Sin respuesta eréctil'],['na','No evaluable'],['omitted','Continuar sin puntuar']
 ])+'</div></fieldset><details><summary>Leer práctica de atención</summary><ol><li>Busca privacidad. Elige una sensación, un recuerdo o un contacto que te resulte agradable y seguro. No necesitas conseguir una erección.</li><li>Observa un detalle del estímulo: su textura, temperatura, ritmo o la sensación que despierta. Deja que tu respiración siga su ritmo natural. No compruebes la firmeza.</li><li>Si aparece la idea de evaluar cómo respondes, reconócela y dirige tu atención otra vez al estímulo. Puedes hacer una pausa, cambiarlo o terminar cuando lo desees.</li></ol></details><fieldset><legend>Tu decisión sobre la práctica de atención</legend>'+choices('attentionPracticeOutcome',[
  ['maintained','Pude mantener la atención'],['returned','Me distraje y volví'],['difficult','Me costó volver'],['omitted','Preferí omitir la práctica']
 ])+'</fieldset>';
 if(day===2)return '<fieldset><legend>1. Recuerda tus contextos</legend><div class="spm-erection-contexts">'+[['spontaneous','Espontánea o al despertar'],['solo','Experiencia individual'],['partner','Experiencia con pareja']].map(([key,label])=>'<label><span>'+label+'</span><select name="context-'+key+'" required><option value="">Elige una opción</option><option value="easy">Con facilidad</option><option value="variable">Variable</option><option value="difficult">Con dificultad</option><option value="not_evaluable">No evaluable</option></select></label>').join('')+'</div></fieldset><fieldset><legend>2. ¿Qué aspecto reconoces más?</legend>'+choices('responseAspect',[
  ['initiate','Iniciar la erección'],['maintain','Mantenerla'],['recover','Recuperarla'],['none','Ninguna dificultad'],['not_evaluable','No evaluable']
 ])+'</fieldset>';
 if(day===4)return '<fieldset><legend>1. Elige dónde poner tu atención</legend>'+choices('attentionSense',[
  ['temperature','Temperatura'],['contact','Contacto'],['rhythm','Ritmo']
 ])+'</fieldset>'+timerMarkup+'<fieldset><legend>2. ¿Qué ocurrió al practicar?</legend>'+choices('practiceExperience',[
  ['returned','Pude volver a la sensación'],['difficult','Me costó volver'],['no_checking','No apareció una comprobación']
 ])+'</fieldset>';
 if(day===5)return '<fieldset><legend>1. ¿Qué suele ayudarte?</legend><p class="spm-erection-hint">Elige hasta 3 facilitadores.</p>'+choices('erectionFacilitators',[
  ['contact','Contacto agradable'],['imagination','Imaginación o fantasía'],['anticipation','Anticipación'],['novelty','Novedad acordada'],['rhythm','Un ritmo cómodo'],['privacy','Privacidad'],['connection','Conexión emocional'],['solo','Exploración individual'],['unknown','Aún no lo identifico']
 ],'checkbox')+'</fieldset><fieldset><legend>2. ¿Qué suele dificultarte la experiencia?</legend><p class="spm-erection-hint">Elige hasta 2 inhibidores.</p>'+choices('erectionInhibitors',[
  ['pressure','Presión por responder'],['rush','Prisa'],['fatigue','Cansancio'],['stress','Estrés'],['privacy','Falta de privacidad'],['unknown','Aún no lo identifico']
 ],'checkbox')+'</fieldset><fieldset><legend>3. Elige un ajuste pequeño</legend>'+choices('microAdjustment',[
  ['privacy','Buscar privacidad'],['time','Darme más tiempo'],['rhythm','Ajustar el ritmo'],['communicate','Expresar una preferencia'],['observe','Seguir observando sin forzar']
 ])+'</fieldset>';
 return '<fieldset><legend>1. Nota dónde hay tensión</legend>'+choices('tensionArea',[
  ['jaw','Mandíbula'],['shoulders','Hombros'],['abdomen','Abdomen'],['none','No identifico tensión']
 ],'checkbox')+'</fieldset><fieldset><legend>2. Suelta con suavidad y elige tu ancla</legend>'+choices('sensoryAnchor',[
  ['hands','El contacto de mis manos'],['support','El apoyo de mi cuerpo'],['sound','Un sonido del ambiente']
 ])+'</fieldset>'+timerMarkup;
}
function optional(day){
 const options='<option value="">Sin registrar</option>'+Array.from({length:11},(_,n)=>'<option value="'+n+'">'+n+'</option>').join('');
 return '<details class="spm-erection-optional"><summary>Cómo te sentiste · opcional</summary><div><label><span>Presión por responder · 0–10</span><select name="anxiety">'+options+'</select></label><label><span>Confianza · 0–10</span><select name="confidence">'+options+'</select></label>'+([3,4].includes(day)?'<label class="spm-erection-full"><span>¿Qué notaste al terminar?</span><textarea name="finalFeeling" maxlength="1000" rows="3"></textarea></label>':'')+'</div></details>';
}
function restore(s,form){
 const prior=s.prior;
 for(const key of ['anxiety','confidence'])if(prior[key]!==null&&score(prior[key]))form.elements.namedItem(key).value=String(prior[key]);
 if(s.lesson===1){
  const value=prior.ehsStatus==='omitted'&&prior.ehsOmitted===true&&prior.ehs===null&&prior.ehsEvaluable===null?'omitted':prior.ehsEvaluable===true&&Number.isInteger(prior.ehs)&&prior.ehs>=0&&prior.ehs<=4?String(prior.ehs):prior.erectionPracticeVersion===1&&prior.ehs===null&&prior.ehsEvaluable===false?'na':null;
  if(value!==null)form.querySelector('[name="ehs"][value="'+value+'"]').checked=true;
  if(['maintained','returned','difficult','omitted'].includes(prior.attentionPracticeOutcome))form.querySelector('[name="attentionPracticeOutcome"][value="'+prior.attentionPracticeOutcome+'"]').checked=true;
 }else if(s.lesson===2){
  for(const key of contexts)if(contextValues.includes(prior.contexts?.[key]))form.elements.namedItem('context-'+key).value=prior.contexts[key];
  if(aspects.includes(prior.responseAspect))form.querySelector('[name="responseAspect"][value="'+prior.responseAspect+'"]').checked=true;
 }else if(s.lesson===3){
  if(Array.isArray(prior.tensionAreas)&&prior.tensionAreas.every(area=>areas.includes(area))&&(!prior.tensionAreas.includes('none')||prior.tensionAreas.length===1))for(const area of prior.tensionAreas)form.querySelector('[name="tensionArea"][value="'+area+'"]').checked=true;
  if(anchors.includes(prior.sensoryAnchor))form.querySelector('[name="sensoryAnchor"][value="'+prior.sensoryAnchor+'"]').checked=true;
 }else if(s.lesson===4){
  if(senses.includes(prior.attentionSense))form.querySelector('[name="attentionSense"][value="'+prior.attentionSense+'"]').checked=true;
  if(experiences.includes(prior.practiceExperience))form.querySelector('[name="practiceExperience"][value="'+prior.practiceExperience+'"]').checked=true;
 }else if(s.lesson===5){
  // New selections never infer a category from the mixed legacy stimuli list.
  for(const [name,options,max] of [['erectionFacilitators',facilitators,3],['erectionInhibitors',inhibitors,2]])if(selection(prior[name],options,max))for(const value of prior[name])form.querySelector('[name="'+name+'"][value="'+value+'"]').checked=true;
  if(adjustments.includes(prior.microAdjustment))form.querySelector('[name="microAdjustment"][value="'+prior.microAdjustment+'"]').checked=true;
 }
 if([3,4].includes(s.lesson)){
  if(typeof prior.finalFeeling==='string'&&prior.finalFeeling.length<=1000)form.elements.namedItem('finalFeeling').value=prior.finalFeeling;
  if((s.lesson===3||prior.erectionPracticeVersion===1)&&Number.isSafeInteger(prior.seconds)&&prior.seconds>=0){s.clock.total=prior.seconds*1000;s.clock.used=true;}
  drawTimer(s);
 }
 // Confirmation always belongs to this deliberate save, even on reopening.
 form.elements.namedItem('confirmed').checked=false;
}
function recordFrom(s,form){
 const number=name=>{const value=form.elements.namedItem(name).value;return value===''?null:/^(?:[0-9]|10)$/.test(value)?Number(value):undefined;};
 const checked=name=>form.querySelector('[name="'+name+'"]:checked')?.value;
 const selected=name=>[...form.querySelectorAll('[name="'+name+'"]:checked')].map(input=>input.value);
 const record={...s.prior,source:'erection-practice-v1',erectionPracticeVersion:1,day:s.day,erectionLesson:s.lesson,activity:definition(s.day).title,confirmed:form.elements.namedItem('confirmed').checked,anxiety:number('anxiety'),confidence:number('confidence'),date:new Date().toISOString()};
 if(s.lesson===1){
  const value=checked('ehs'),outcome=checked('attentionPracticeOutcome'),practiced=['maintained','returned','difficult'].includes(outcome);
  record.ehs=value==='na'||value==='omitted'?null:/^[0-4]$/.test(value||'')?Number(value):undefined;
  record.ehsEvaluable=value==='omitted'?null:value==='na'?false:value===undefined?undefined:true;
  record.ehsOmitted=value==='omitted';record.ehsStatus=value==='omitted'?'omitted':value==='na'?'not_evaluable':value===undefined?undefined:'recorded';
  record.attentionPracticeOutcome=outcome;record.attentionPracticeCompleted=practiced;record.attentionPracticeSeconds=null;
  record.completionAccepted=true;record.completed=practiced;record.activityStatus=practiced?'completed':'omitted';record.erectionLesson=1;
 }
 else if(s.lesson===2){record.contexts=Object.fromEntries(contexts.map(key=>[key,form.elements.namedItem('context-'+key).value]));record.responseAspect=checked('responseAspect');}
 else if(s.lesson===3){record.tensionAreas=selected('tensionArea');record.sensoryAnchor=checked('sensoryAnchor');}
 else if(s.lesson===4){record.attentionSense=checked('attentionSense');record.practiceExperience=checked('practiceExperience');}
 else if(s.lesson===5){record.erectionFacilitators=selected('erectionFacilitators');record.erectionInhibitors=selected('erectionInhibitors');record.microAdjustment=checked('microAdjustment');}
 if([3,4].includes(s.lesson)){record.finalFeeling=form.elements.namedItem('finalFeeling').value.trim();record.seconds=s.clock.used?Math.floor(elapsed(s)/1000):null;}
 return record;
}
function limitMessage(form){
 const manyFacilitators=form.querySelectorAll('[name="erectionFacilitators"]:checked').length>3,manyInhibitors=form.querySelectorAll('[name="erectionInhibitors"]:checked').length>2;
 return manyFacilitators&&manyInhibitors?'Elige como máximo 3 facilitadores y 2 inhibidores. Desmarca alguna opción para guardar.':manyFacilitators?'Elige como máximo 3 facilitadores. Desmarca alguna opción para guardar.':manyInhibitors?'Elige como máximo 2 inhibidores. Desmarca alguna opción para guardar.':'';
}
async function save(s,form){
 if(s.saving||!matches(s))return;
 const record=recordFrom(s,form);
 const limit=s.lesson===5?limitMessage(form):'';
 if(limit){message(s,limit);return;}
 if(!valid(record,s.day)){message(s,s.lesson===1?'Elige puntuar, No evaluable o Continuar sin puntuar; registra tu decisión sobre la atención y confírmala.':s.lesson===5?'Elige tus factores o «Aún no lo identifico» en cada grupo, selecciona un ajuste y confirma que revisaste tu mapa.':s.lesson===4?'Elige una sensación, registra qué ocurrió y confirma que realizaste la práctica.':'Elige tus respuestas y confirma que realizaste la observación. Puedes usar «No evaluable» cuando corresponda.');form.reportValidity();return;}
 s.saving=true;const button=form.querySelector('[data-erection-save]');button.disabled=true;message(s,'Guardando tu práctica…');pauseTimer(s);stopAudio(s);
 try{
  // There is no asynchronous work between this final check and the scoped save.
  if(!matches(s))return;
  await window.SPM_DAILY_PRACTICE.saveActivity('main',record,s.scope,s.day);
  if(matches(s)){s.prior=record;message(s,record.activityStatus==='omitted'?'Decisión guardada. La práctica omitida no se cuenta como realizada.':'Registro guardado.');button.textContent='Registro guardado ✓';}
 }catch{
  if(!matches(s))return;
  s.saving=false;button.disabled=false;message(s,'No pudimos guardar. Tus respuestas siguen aquí; reintenta. El día no ha avanzado.');
 }
}
function render(s){
 const item=definition(s.day),player=window.SPM_CHECKPOINT_AUDIO?.markup({src:item.audioSrc,text:item.script,label:'Escuchar guía'})||'<details><summary>Leer indicaciones</summary><p>'+esc(item.script)+'</p></details>';
 const confirmation={1:'Confirmo que estas respuestas reflejan mi decisión de hoy.',2:'Confirmo que revisé los contextos que he vivido.',3:'Confirmo que practiqué a mi ritmo, sin forzar.',4:'Confirmo que realicé la práctica a mi ritmo.',5:'Confirmo que revisé mi mapa y elegí un ajuste.'}[s.lesson];
 shell(s,'<form data-erection-form>'+player+task(s.lesson)+optional(s.lesson)+'<label class="spm-erection-confirm"><input type="checkbox" name="confirmed" required><span>'+confirmation+'</span></label><div class="spm-erection-actions"><button type="submit" class="btn pri" data-erection-save>'+(s.lesson===1?'Guardar mi registro y continuar':'Guardar práctica y continuar')+'</button>'+back+'</div><p data-erection-status role="status" aria-live="polite"></p></form>');
 const form=s.panel.querySelector('form');restore(s,form);
 const transcript=form.querySelector('[data-checkpoint-audio-transcript]>summary');if(transcript)transcript.textContent='Leer indicaciones';
 window.SPM_CHECKPOINT_AUDIO?.bind(form);
 window.SPM_FIRMNESS_GUIDE?.bind(form);
 form.addEventListener('submit',event=>{event.preventDefault();save(s,form);});
 if(s.lesson===3){
  form.querySelectorAll('[name="tensionArea"]').forEach(input=>input.addEventListener('change',()=>{
   if(!input.checked)return;
   if(input.value==='none')form.querySelectorAll('[name="tensionArea"]').forEach(other=>{if(other!==input)other.checked=false;});
   else form.querySelector('[name="tensionArea"][value="none"]').checked=false;
  }));
 }
 if(s.lesson===5)for(const name of ['erectionFacilitators','erectionInhibitors'])form.querySelectorAll('[name="'+name+'"]').forEach(input=>input.addEventListener('change',()=>{
  if(input.checked){
   if(input.value==='unknown')form.querySelectorAll('[name="'+name+'"]').forEach(other=>{if(other!==input)other.checked=false;});
   else form.querySelector('[name="'+name+'"][value="unknown"]').checked=false;
  }
  message(s,limitMessage(form));
 }));
 if([3,4].includes(s.lesson)){
  form.querySelector('[data-erection-timer-toggle]').addEventListener('click',()=>{
   if(!matches(s)||s.saving)return;
   if(s.clock.started!==null)pauseTimer(s);
   else{s.clock.used=true;s.clock.started=performance.now();s.clock.interval=setInterval(()=>{if(!matches(s)){stop();return;}drawTimer(s);},1000);drawTimer(s);}
  });
  form.querySelector('[data-erection-timer-reset]').addEventListener('click',()=>{if(!matches(s)||s.saving)return;pauseTimer(s);s.clock.total=0;s.clock.used=false;drawTimer(s);});
 }
 s.panel.tabIndex=-1;s.panel.focus({preventScroll:true});s.panel.scrollIntoView?.({block:'start'});
}
async function load(s){
 if(!matches(s,false))return false;
 const request=++s.request;
 shell(s,'<p role="status" aria-busy="true">Recuperando tu práctica…</p>'+back);
 try{
  const rows=await window.SPM_DAILY_RECORDS.read(s.scope,s.day);
  if(request!==s.request||!matches(s))return false;
  const prior=rows?.main;s.prior=prior&&typeof prior==='object'&&!Array.isArray(prior)?{...prior}:{};
  render(s);return true;
 }catch{
  if(request!==s.request||!matches(s))return false;
  shell(s,'<p role="alert">No pudimos recuperar tu práctica. Reintenta antes de guardar; tus registros se conservan.</p><div class="spm-erection-actions"><button type="button" class="btn pri" data-erection-retry>Reintentar carga</button>'+back+'</div>');
  s.panel.querySelector('[data-erection-retry]').addEventListener('click',()=>{if(matches(s))load(s);});return false;
 }
}
async function open(a){
 stop();const c=context(),actual=assignment(c),host=document.getElementById('spmDailyWorkspace');
 if(!scope(c)||!supports(c,a)||!supports(c,actual)||!allowed(c,actual)||!host?.isConnected)return false;
 // The preserved inline form covers sessions 1–5. Sessions 6–10 must use their approved touch controller.
 if(lessonOf(c.day)>5)return false;
 styles();
 const s={token:sequence,scope:scope(c),day:Number(c.day),lesson:lessonOf(c.day),host,panel:null,prior:{},request:0,saving:false,clock:{total:0,started:null,interval:null,used:false}};
 current=s;if(!matches(s,false)){stop();return false;}return load(s);
}
function styles(){
 if(document.getElementById('spmErectionPracticeStyle'))return;
 const style=document.createElement('style');style.id='spmErectionPracticeStyle';style.textContent=`
.spm-erection-practice{max-width:860px;margin:24px auto;padding:clamp(22px,4vw,40px);border:1px solid #c5a46c66;border-radius:24px;background:linear-gradient(145deg,#102d45,#091e29);color:#f3f6f7;font-family:inherit;font-size:18px;line-height:1.65;font-weight:400;box-sizing:border-box}
.spm-erection-practice *{box-sizing:border-box}.spm-erection-practice header{margin-bottom:26px}.spm-erection-eyebrow{font-size:13px;font-weight:750;letter-spacing:.12em;color:#dfc18f}.spm-erection-practice h2{margin:10px 0 0;font-size:clamp(28px,4.5vw,38px);line-height:1.2;letter-spacing:-.02em;color:#fff}.spm-erection-practice form{display:grid;gap:30px}.spm-erection-practice fieldset{min-width:0;margin:0;padding:0;border:0}.spm-erection-practice legend{width:100%;padding:0;margin-bottom:18px;font-size:23px;font-weight:700;line-height:1.35;color:#f3e6c7}.spm-erection-practice .spm-erection-hint{font-size:17px;margin:0 0 18px;color:#c1d2da}
.spm-erection-options{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:14px}.spm-erection-option{display:flex;align-items:center;gap:13px;min-height:78px;padding:18px;border:1px solid #4d6674;border-radius:16px;background:#0a2432;cursor:pointer;font-size:18px;line-height:1.5}.spm-erection-option:has(input:checked){border-color:#e5c58a;background:#24413e;box-shadow:0 0 0 1px #e5c58a}.spm-erection-option input,.spm-erection-confirm input{width:22px;height:22px;flex:0 0 22px;margin:0;accent-color:#dfbf83}.spm-erection-option b{display:block;color:#edcf92;font-size:25px;line-height:1.2;margin-bottom:7px}.spm-erection-option:focus-within{outline:3px solid #dfbf83;outline-offset:4px}
.spm-erection-alternatives{margin-top:22px;padding-top:22px;border-top:1px solid #4d6674}.spm-erection-alternatives .spm-erection-option{min-height:66px}
.spm-erection-contexts{display:grid;gap:22px}.spm-erection-contexts label,.spm-erection-optional label{display:grid;gap:9px;font-size:18px}.spm-erection-practice select,.spm-erection-practice textarea{width:100%;min-height:56px;padding:14px;border:1px solid #5c7481;border-radius:12px;background:#091e2b;color:#fff;font:inherit;font-size:18px;line-height:1.5}.spm-erection-practice textarea{resize:vertical}.spm-erection-practice select:focus-visible,.spm-erection-practice textarea:focus-visible,.spm-erection-practice button:focus-visible,.spm-erection-practice summary:focus-visible{outline:3px solid #dfbf83;outline-offset:4px}
.spm-erection-optional{border-top:1px solid #476270;padding-top:20px}.spm-erection-optional summary{width:fit-content;min-height:48px;padding:8px 0;color:#e1c48c;font-size:19px;cursor:pointer}.spm-erection-optional>div{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:20px;margin-top:20px}.spm-erection-full{grid-column:1/-1}.spm-erection-confirm{display:flex;align-items:flex-start;gap:14px;padding:20px;border:1px solid #567267;border-radius:16px;background:#15302f;font-size:18px;line-height:1.6}.spm-erection-confirm input{margin-top:4px}
.spm-erection-actions,.spm-erection-timer-actions{display:flex;flex-wrap:wrap;gap:14px}.spm-erection-practice .btn{min-height:56px;padding:14px 20px;font-size:18px;line-height:1.45;white-space:normal}.spm-erection-practice .btn.pri{background:#d7b879;color:#112736;border-color:#d7b879}.spm-erection-practice .btn.sec{background:#102b3c;border:1px solid #617987;color:#f0f4f5}.spm-erection-practice [data-erection-status]{margin:0;font-size:17px;color:#e5d2a5}.spm-erection-practice [data-erection-status]:empty{display:none}
.spm-erection-timer{display:flex;align-items:center;flex-wrap:wrap;gap:20px;padding:22px;border:1px solid #496775;border-radius:18px;background:#0a2331}.spm-erection-timer h3{margin:0;font-size:21px;color:#f0e0bc}.spm-erection-timer p{margin:5px 0 0;font-size:16px;color:#bfd0d9}.spm-erection-timer output{font-size:34px;line-height:1.2;font-variant-numeric:tabular-nums;color:#edcf92}.spm-erection-practice .spm-checkpoint-audio{margin:0;max-width:none}.spm-erection-practice .spm-checkpoint-audio-transcript{font-size:18px!important;line-height:1.75!important}
@media(max-width:540px){.spm-erection-practice{padding:24px 18px;border-radius:20px}.spm-erection-options,.spm-erection-optional>div{grid-template-columns:1fr}.spm-erection-practice legend{font-size:21px}.spm-erection-actions{display:grid}.spm-erection-actions .btn{width:100%}.spm-erection-timer{padding:18px}.spm-erection-option{min-height:72px}}
`;
 document.head.appendChild(style);
}
const checkContext=()=>{if(current&&!matches(current))stop();};
window.addEventListener('spm:resourcecontext',checkContext);
window.addEventListener('spm:session-change',checkContext);
new MutationObserver(checkContext).observe(document.body,{childList:true,subtree:true});
window.SPM_ERECTION_PRACTICE={supports,definition,open,valid,pause,stop};
})();
