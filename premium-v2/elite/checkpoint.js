(function installEliteCheckpoint(root){
'use strict';
const FIELDS=[['firmness','Firmeza · SCPM 0–4'],['control','Control del momento de eyacular'],['desire','Interés o deseo sexual'],['confidence','Confianza'],['comfort','Comodidad durante la intimidad'],['sleep','Descanso'],['skill','Claridad sobre cómo practicar']];
const KEYS=FIELDS.map(([key])=>key);
const LABELS=['Ausencia','Bajo','Aceptable','Satisfactorio','Sin dificultades'];
const FIRMNESS=[
 ['Sin respuesta','No hubo respuesta eréctil en la experiencia recordada.'],
 ['Aumento de tamaño','Hubo aumento de tamaño, sin aparición de rigidez.'],
 ['Rigidez parcial','Apareció rigidez, pero todavía no permitió la penetración.'],
 ['Firmeza que permite penetrar','Describe una firmeza de la erección que permite la penetración.'],
 ['Erección completa','La erección fue completamente firme y rígida.']
];
const FIRMNESS_REPORT=[
 {label:'Sin respuesta',meaning:'En la experiencia que recordaste no observaste una respuesta eréctil. Este registro describe ese momento y te ayuda a reconocer cómo responde tu cuerpo en distintas situaciones.',focus:'Continúa explorando estímulos agradables y momentos de calma con las prácticas de tu ruta. Registra lo que puedas observar, sin ponerte a prueba.'},
 {label:'Aumento de tamaño',meaning:'Reconociste un aumento de tamaño como parte de tu respuesta sexual. En la experiencia que valoraste todavía no apareció rigidez.',focus:'Retoma las prácticas de respiración y atención a las sensaciones. Observa qué estímulos te resultan agradables y qué condiciones te ayudan a sentir comodidad.'},
 {label:'Rigidez parcial',meaning:'Reconoces una respuesta eréctil con rigidez. En el nivel que elegiste, esa rigidez todavía no permite penetrar. Tu registro ayuda a identificar qué respuesta observas y qué quieres seguir desarrollando.',focus:'Retoma las prácticas de respiración, atención a las sensaciones y estímulos agradables que has entrenado. Observa qué facilita tu respuesta y qué aumenta la presión.'},
 {label:'Firmeza que permite penetrar',meaning:'Tu valoración describe una erección con firmeza que permite la penetración. Es una capacidad funcional que puedes reconocer en la experiencia que valoraste.',focus:'Continúa con las prácticas que te ayudan a mantener la atención en las sensaciones y a sostener una experiencia cómoda, sin convertir la firmeza en un examen.'},
 {label:'Erección completa',meaning:'En la experiencia que valoraste reconoces una erección completamente firme y rígida. Este registro permite identificar las condiciones que acompañaron esa respuesta.',focus:'Conserva las prácticas que favorecen tu comodidad, tu atención y el disfrute. Puedes seguir registrando cómo te resultan en diferentes momentos.'}
];
const eligible=c=>c?.productKey==='elite';
const score=v=>Number.isInteger(v)&&v>=0&&v<=4;
const milestone=d=>d>=14&&d<28?14:d===28?28:null;
const title=m=>m===14?'Mi revisión intermedia · SPM Elite':'Mi revisión de cierre · SPM Elite';
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const finalText='Estos 28 días son el inicio de un proceso. Como en el entrenamiento físico, conocer la técnica es el primer paso. Elige una práctica que te haya servido y decide en qué momento de la semana la repetirás. En la intimidad, vuelve a las sensaciones que disfrutas sin convertir cada encuentro en una prueba.';
const finalConsult='Si las dificultades en tu vida sexual persisten, se repiten o afectan tu bienestar, solicita una valoración profesional en medicina sexual o urología. Lleva tus observaciones sobre lo que cambia de un encuentro a otro. En consulta podrán revisar tus antecedentes y medicamentos y decidir contigo si hacen falta otros estudios o tratamientos.';
const complete=c=>Number(c?.day)===28&&(c?.cycleStatus==='completed'||c?.completed?.includes(28)===true);
const safetyOf=c=>root.SPM_DAILY_PRACTICE?.safety?.(c)||c?.safety||'none';
const motiveList=value=>Array.isArray(value)?value:value?.assessmentData?.motives||value?.motives||[];
function fieldsFor(value){
 const goals=motiveList(value);
 return FIELDS.filter(([key])=>key==='firmness'?goals.includes('erection'):key==='control'?goals.includes('ejaculation'):key==='desire'?goals.includes('desire')||goals.includes('optimization'):true);
}
function valid(record){
 return !!record&&record.checkpointVersion===2&&record.scaleMax===4&&record.eliteAssessment?.version===1&&record.eliteAssessment.firmnessScale==='SCPM-0-4'&&
  [14,28].includes(record.submittedDay)&&record.milestone===record.submittedDay&&record.metrics&&typeof record.metrics==='object'&&!Array.isArray(record.metrics)&&
  KEYS.every(key=>Object.hasOwn(record.metrics,key)&&(record.metrics[key]===null||score(record.metrics[key])))&&
  Object.keys(record.metrics).every(key=>KEYS.includes(key))&&typeof record.reflection==='string'&&record.reflection.length<=2000&&typeof record.continuity==='string'&&record.continuity.length<=2000&&Number.isFinite(Date.parse(record.at));
}
function createRecord(day,draft,context){
 const fields=context?fieldsFor(context):FIELDS;
 if(![14,28].includes(day)||fields.some(([key])=>!Object.hasOwn(draft?.metrics||{},key)||!(draft.metrics[key]===null||score(draft.metrics[key]))))throw Error('checkpoint-invalid');
 const wanted=new Set(fields.map(([key])=>key));
 const record={checkpointVersion:2,scaleMax:4,milestone:day,submittedDay:day,metrics:Object.fromEntries(KEYS.map(key=>[key,wanted.has(key)?draft.metrics[key]:null])),reflection:draft.reflection??'',continuity:draft.continuity??'',eliteAssessment:{version:1,firmnessScale:'SCPM-0-4'},at:new Date().toISOString()};
 if(!valid(record))throw Error('checkpoint-invalid');
 return record;
}
const BASELINE_IDS=['e_init','e_firm','e_maint','ej_control','ej_awareness','d_desire','d_arousal','c_conf','c_fail','c_monitor','w_sat','w_comm','l_sleep','l_energy'];
function baselineFromAssessment(assessmentData,catalog=root.ENGINE?.assessment){
 const answers=assessmentData?.answers,questions=catalog?.questions,scales=catalog?.responseScales;
 if(!answers||!Array.isArray(questions)||!scales)return [];
 const domains=new Set([...motiveList(assessmentData),'lifestyle']);if(domains.has('optimization'))for(const key of ['confidence','desire','wellbeing'])domains.add(key);
 return BASELINE_IDS.flatMap(id=>{
  const q=questions.find(q=>q.id===id),v=answers[id];
  if(!q||!domains.has(q.section)||!q.type?.startsWith('scale5')||!Number.isInteger(v)||v<1||v>5)return [];
  const label=scales[q.response_scale]?.es?.[v-1];
  return typeof label==='string'?[{questionId:id,question:q.prompt_es,response:label,source:'initial-assessment'}]:[];
 });
}
function baselineMarkup(assessmentData,catalog){
 const rows=baselineFromAssessment(assessmentData,catalog);
 if(!rows.length)return '';
 return '<section class="elite-checkpoint-card" data-elite-baseline><h3>Tu evaluación inicial como referencia</h3><p>Estas fueron tus respuestas al comenzar. Tu ruta se preparó a partir de lo que compartiste.</p><dl>'+rows.map(row=>'<dt>'+esc(row.question)+'</dt><dd>'+esc(row.response)+'</dd>').join('')+'</dl><p class="elite-checkpoint-note">Las respuestas iniciales conservan su significado original. Los seguimientos de los días 14 y 28 usan las mismas escalas entre sí para observar tu evolución.</p></section>';
}
function evolution(rows,m,fields=FIELDS){
 const baseline=rows[14],latest=rows[28];
 const pairs=m===28&&valid(baseline)&&baseline.milestone===14&&valid(latest)&&latest.milestone===28?fields.filter(([key])=>score(baseline.metrics[key])&&score(latest.metrics[key])):[];
 const improved=pairs.filter(([key])=>latest.metrics[key]>baseline.metrics[key]).map(([,label])=>label);
 const steady=pairs.filter(([key])=>latest.metrics[key]===baseline.metrics[key]).map(([,label])=>label);
 const lower=pairs.filter(([key])=>latest.metrics[key]<baseline.metrics[key]).map(([,label])=>label);
 const summary=m===14?'Esta revisión reúne lo que reconoces de tus dos primeras semanas y establece una referencia para el cierre.':pairs.length?'Puedes comparar tus valoraciones del cierre con las de la revisión intermedia y elegir qué prácticas quieres mantener.':'Tu informe reúne los registros disponibles y lo que quieres seguir practicando.';
 return {improved,steady,lower,comparable:pairs.length,summary};
}
// The day-end card only invites the reader into the report. The report itself
// belongs to the completed day, never to a history or library projection.
function closingMarkup(){
 const c=root.SPM_RESOURCE_CONTEXT?.();
 return eligible(c)&&complete(c)&&safetyOf(c)!=='urgent'?'<section class="elite-checkpoint-card elite-continuity"><h3>¡Completaste los 28 días de Elite!</h3><p>Tu informe reúne tus registros y las orientaciones para continuar. Puedes volver a consultarlo desde Hoy.</p></section>':'';
}
const LEARNING={
 erection:['Erección y firmeza','Fíjate en qué estímulos te resultan agradables y qué ocurre con la firmeza al cambiar de ritmo, posición o tipo de contacto.'],
 ejaculation:['Control de la eyaculación','Reconoce las primeras señales de que tu excitación está aumentando. ¿En qué momento una pausa o un cambio de ritmo te permite recuperar el control sin perder el disfrute?'],
 desire:['Deseo sexual','Recuerda cuándo aparece el interés sexual. Puede surgir antes del encuentro o despertar con las caricias y los estímulos que disfrutas.'],
 confidence:['Confianza sexual','Observa cuándo empiezas a vigilar tu desempeño. Volver a la respiración y a una sensación agradable puede ayudarte a recuperar la atención en el encuentro.'],
 wellbeing:['Conexión sexual','Identifica qué tipo de contacto te acerca a tu pareja y cómo cambia tu respuesta sexual cuando te sientes en sintonía con ella.'],
 lifestyle:['Bienestar cotidiano','Compara los días en que descansas bien con los de mayor cansancio. ¿Qué notas en tu energía y en tus ganas de tener intimidad?']
};
function guidance(data,final,level){
 const goals=new Set([...motiveList(data),...(data?.route?.supportDomains||[])].map(k=>k==='optimization'?'lifestyle':k));
 const areas=Object.entries(LEARNING).filter(([key])=>goals.has(key)).map(([key,[label,focus]])=>
  '<section data-elite-area="'+key+'"><h4>'+label+'</h4><p>'+focus+'</p></section>').join('');
 const care=data?.answers;
 const followup=care?.h_has_condition===true&&(care.h_cv===true||care.h_metabolic===true)
  ?'<p>Mantén bajo control tu condición de base. Asiste a tus controles médicos y, si te indicaron medicamentos, sigue tomándolos según la prescripción.</p>':'';
 const review=level==='review'||care?.h_has_condition===true&&care.h_control_status==='uncontrolled';
 const next=review?'Antes de aumentar la intensidad, revisa con tu médico qué actividades puedes realizar y cuáles conviene mantener en pausa.':
  final?finalText:'Durante las próximas dos semanas, elige una de estas señales y obsérvala en las prácticas de tu ruta. Anota qué te ayudó y qué quisieras ajustar para el siguiente encuentro.';
 return '<section class="elite-checkpoint-card elite-continuity" '+(final?'data-elite-final-guidance':'data-elite-midpoint')+'><h3>'+(final?'Lo que has aprendido':'Lo que puedes reconocer a mitad del recorrido')+'</h3>'+
  (areas||'<p>Piensa en qué situaciones te resulta más fácil conectar con las sensaciones y disfrutar de la intimidad.</p>')+
  '<h3>Cómo continuar</h3><p>'+esc(next)+'</p><h3>Cuándo consultar</h3><p>'+esc(finalConsult)+'</p>'+followup+'</section>';
}
function weeklyMarkup(rows,checkins,throughDay){
 // Elite integrates weekly reviews into the checkpoints. Voluntary notes
 // come from the current plan's daily records, never from another product.
 const saved=Array.isArray(checkins)?checkins:[];
 const weeks=[7,14,21,28].filter(d=>d<=throughDay).map(day=>{
  const note=saved.find(row=>row?.day_number===day)?.note,record=rows[day];
  const lines=[],seen=new Set();
  for(const [label,value] of [['Lo que reconoces',record?.reflection],['Lo que quieres mantener',record?.continuity],['Tu nota del día',note]]){
   if(typeof value!=='string'||value.length>2000||!value.trim()||seen.has(value.trim()))continue;
   seen.add(value.trim());lines.push('<p><strong>'+label+'</strong><br>'+esc(value.trim())+'</p>');
  }
  return lines.length?'<section><h4>Semana '+day/7+' · Día '+day+'</h4>'+lines.join('')+'</section>':'';
 }).join('');
 return weeks?'<section class="elite-checkpoint-card" data-elite-weekly-history><h3>Reflexiones que guardaste</h3>'+weeks+'</section>':'';
}
function format(record,key){if(!valid(record))return 'Sin seguimiento guardado';const value=record.metrics[key];return value===null?'No evaluable':value+' · '+(key==='firmness'?FIRMNESS_REPORT[value].label:LABELS[value]);}
function firmnessMarkup(record,review){
 if(!valid(record)||!score(record.metrics.firmness))return '';
 const description=FIRMNESS_REPORT[record.metrics.firmness];
 return '<section class="elite-checkpoint-card" data-elite-firmness-report><h3>Qué significa tu valoración de firmeza</h3><p><strong>'+record.metrics.firmness+' · '+esc(description.label)+'</strong></p><p>'+esc(description.meaning)+'</p>'+(review?'':'<h4>Tu siguiente foco de práctica</h4><p>'+esc(description.focus)+'</p>')+'</section>';
}
function reflectionPrompts(m){return m===28?{
 heading:'Integra lo aprendido en tus semanas 3 y 4',
 reflection:'¿Qué cambios, ausencia de cambios o dudas reconoces en las áreas que has entrenado? ¿Qué sigue generando presión o dificultad?',
 continuity:'¿Qué quieres mantener o ajustar en tu siguiente práctica y en qué momento lo harás?'
 }:{heading:'Revisa tus dos primeras semanas',
 reflection:'¿Qué cambios, ausencia de cambios o dudas has notado? ¿Reconoces mejor tus disparadores, momentos de tranquilidad o aspectos por reforzar?',
 continuity:'¿Qué práctica quieres mantener o retomar, qué ajuste harás y cuándo la realizarás durante las próximas dos semanas?'
 };}
function report(rows,day,completed=false,options={}){
 if(!Number.isInteger(day)||day<1||day>28)return '';
 const history=options.history===true,final=!history&&day===28&&completed===true;
 if(!history&&(day!==14&&!final||options.safety==='urgent'))return '';
 const through=history?Math.min(day,27):day,m=milestone(through);
 const data=options.assessmentData,fields=data?fieldsFor(data):FIELDS;
 rows=Object.fromEntries([14,28].filter(d=>d<=through&&valid(rows?.[d])&&rows[d].submittedDay===d).map(d=>[d,rows[d]]));
 const heading=history?(day<14?'Tu evaluación inicial':'Mi evolución · Revisión intermedia'):final?'¡Felicitaciones, completaste tu recorrido!':'¡Vas por buen camino!';
 const intro=history?'Consulta tu punto de partida y las observaciones que has guardado.':final?'Llegaste al final de los 28 días de Elite. Tómate un momento para reconocer qué aprendiste sobre tu respuesta sexual y decidir qué quieres conservar.':'Ya recorriste las dos primeras semanas. Observa qué te ayuda a disfrutar de la intimidad y en qué momentos aún sientes presión.';
 const header='<header class="elite-checkpoint-card"><small>SPM ELITE · '+(history?'MI EVOLUCIÓN':final?'INFORME FINAL · DÍA 28':'DÍA 14')+'</small><h2>'+heading+'</h2><p>'+intro+'</p></header>';
 const trend=evolution(rows,m,fields),parts=[['Valoraciones que aumentaron',trend.improved],['Valoraciones que se mantienen',trend.steady],['Aspectos para revisar y retomar',trend.lower]].filter(([,items])=>items.length);
 const changes=parts.length?'<section class="elite-checkpoint-card"><h3>Del día 14 al día 28</h3>'+parts.map(([label,items])=>'<p><strong>'+esc(label)+'</strong><br>'+items.map(esc).join(', ')+'.</p>').join('')+'</section>':'';
 const days=final?[14,28]:[14];
 const comparison='<div class="elite-checkpoint-table"><table><caption>Tus seguimientos de evolución</caption><thead><tr><th scope="col">Aspecto</th>'+days.map(d=>'<th scope="col">Día '+d+'</th>').join('')+'</tr></thead><tbody>'+fields.map(([key,label])=>'<tr><th scope="row">'+esc(label)+'</th>'+days.map(d=>'<td>'+esc(d>through?'Aún no corresponde':format(rows[d],key))+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>';
 const availability=final&&!trend.comparable?'<p>Para comparar un aspecto necesitamos una valoración de los dos días. Puedes usar tus observaciones como referencia.</p>':'';
 const scores=Object.keys(rows).length?'<section class="elite-checkpoint-card"><h3>Tu evolución percibida</h3>'+comparison+'<p class="elite-checkpoint-note">'+(fields.some(([key])=>key==='firmness')?'La firmeza se valora con la escala SCPM de 0 a 4. ':'')+'«No evaluable» significa que no pudiste observar ese aspecto. No cuenta como cero.</p>'+availability+'</section>':final?'<section class="elite-checkpoint-card"><h3>Tu evolución percibida</h3><p>No guardaste valoraciones de los días 14 y 28. Puedes completar la de hoy si lo deseas.</p></section>':'';
 const baseline=baselineMarkup(data,options.catalog);
 const initial=baseline&&!history?'<details class="elite-start"><summary>Volver a mi punto de partida</summary>'+baseline+'</details>':baseline;
 const notes=weeklyMarkup(rows,options.checkins,through);
 const firmness=fields.some(([key])=>key==='firmness')?firmnessMarkup(rows[m],history||options.safety==='review'||data?.answers?.h_control_status==='uncontrolled'):'';
 return '<section data-elite-report '+(final?'data-elite-final-report ':'')+'class="elite-checkpoint">'+header+changes+scores+firmness+notes+initial+(history?'':guidance(data,final,options.safety))+'</section>';
}
const historyReport=(rows,day,options={})=>report(rows,day,false,{...options,history:true});
const api={FIELDS,KEYS,LABELS,FIRMNESS,FIRMNESS_REPORT,eligible,score,milestone,title,fieldsFor,valid,baselineFromAssessment,baselineMarkup,reflectionPrompts,createRecord,evolution,report,historyReport,closingMarkup,finalText};
if(typeof module==='object'&&module.exports){module.exports=api;return;}
if(root.SPM_ELITE_CHECKPOINT)return;
const ctx=()=>root.SPM_RESOURCE_CONTEXT?.();
const scope=c=>c?.userId&&c?.planId?c.userId+':'+c.planId:'';
let request=0,active=null;
function stop(){root.SPM_CHECKPOINT_AUDIO?.stop(document.getElementById('spmDailyWorkspace'));}
function leave(){stop();request++;active=null;root.SPM_DAILY_PRACTICE?.returnToToday?.();root.SPM_ELITE_SHELL?.home?.();}
async function readRows(captured,day){
 const rows={};
 if(typeof root.SPM_DAILY_RECORDS?.readCheckpoints==='function'){
  const stored=await root.SPM_DAILY_RECORDS.readCheckpoints(captured);
  for(const item of [...stored].sort((a,b)=>a.day_number-b.day_number))if(valid(item.metadata)&&item.day_number===item.metadata.milestone&&item.day_number<=day)rows[item.day_number]=item.metadata;
 }else for(const d of [14,28].filter(d=>d<=day)){const stored=await root.SPM_DAILY_RECORDS.read(captured,d);if(valid(stored?.['program-checkpoint'])&&stored['program-checkpoint'].milestone===d)rows[d]=stored['program-checkpoint'];}
 return rows;
}
function guideFor(fields){
 const items=fields.map(([key,label])=>key==='firmness'?'firmeza':label.toLowerCase());
 const reminder=fields.some(([key])=>key==='firmness')?' Para valorar la firmeza, recuerda una experiencia reciente. No necesitas hacer una prueba.':'';
 return 'Piensa en los últimos siete días. Valora estos aspectos. '+items.join(' y ')+'. Elige una respuesta de cero a cuatro. Si no pudiste observar un aspecto, marca No evaluable.'+reminder;
}
function question([key,label],draft){
 const firmness=key==='firmness';
 const choices=[0,1,2,3,4,null].map(value=>{
  const selected=Object.hasOwn(draft.metrics,key)&&draft.metrics[key]===value;
  const text=value===null?'No evaluable / no lo pude observar':firmness?FIRMNESS[value][0]:LABELS[value];
  return '<button type="button" data-elite-score data-key="'+key+'" data-value="'+(value===null?'na':value)+'" aria-pressed="'+selected+'"'+(value===null?' class="elite-na"':'')+' aria-label="'+esc(label+': '+(value===null?text:value+' · '+text))+'">'+(value===null?'': '<b>'+value+'</b>')+'<span>'+esc(text)+'</span>'+(firmness&&value!==null?'<small>'+esc(FIRMNESS[value][1])+'</small>':'')+'</button>';
 }).join('');
 return '<fieldset class="elite-question"><legend>'+esc(label)+'</legend><div class="elite-scale'+(firmness?' elite-firmness':'')+'">'+choices+'</div></fieldset>';
}
async function open(activity,edit=false){
 const c=ctx(),day=Number(c?.day),m=milestone(day),captured=scope(c);let host=document.getElementById('spmDailyWorkspace');
 if(!eligible(c)||!captured||!host||![14,28].includes(day)||safetyOf(c)==='urgent')return false;
 stop();const token=++request,activityAtOpen=root.SPM_DAILY_PRACTICE?.active?.();active={token,captured,day};
 const same=()=>request===token&&eligible(ctx())&&scope(ctx())===captured&&Number(ctx()?.day)===day&&(!activityAtOpen||root.SPM_DAILY_PRACTICE?.active?.()===activityAtOpen);
 const current=()=>same()&&safetyOf(ctx())!=='urgent'&&host?.isConnected&&document.getElementById('spmDailyWorkspace')===host;
 host.innerHTML='<p role="status">Recuperando tu seguimiento…</p>';
 let rows;
 try{rows=await readRows(captured,day);}catch{if(current())host.innerHTML='<p role="status">No pudimos cargar tu seguimiento. Vuelve a abrir la actividad para reintentar.</p>';return false;}
 if(!current())return false;
 const prior=valid(rows[m])?rows[m]:null;
 const draft={metrics:prior?{...prior.metrics}:{},reflection:prior?.reflection||'',continuity:prior?.continuity||''};
 const visibleFields=fieldsFor(c),steps=Math.ceil(visibleFields.length/2);
 let step=0,saving=false;
 const scroll=()=>{root.SPM_ERECTION_TOUCH_VIEW?.resetScroll?.(host);host.scrollIntoView?.({block:'start'});};
 function showReport(){
  if(!current())return;stop();
  const state=ctx(),pending=m===28&&!complete(state);
  const content=pending?'<section class="elite-checkpoint-card" data-elite-saved><h3>Guardamos tu seguimiento</h3><p>Vuelve a Hoy para terminar la jornada. Al cerrar el día 28 podrás consultar tu informe final.</p></section>':
   report(rows,day,complete(state),{assessmentData:state.assessmentData,catalog:root.ENGINE?.assessment,checkins:state.checkins,safety:safetyOf(state)});
  host.innerHTML=content+'<div class="elite-checkpoint-actions"><button type="button" class="btn pri" data-elite-back>Volver a Hoy</button><button type="button" class="btn sec" data-elite-edit>'+(rows[m]?'Revisar mis respuestas':'Completar la revisión opcional')+'</button></div>';
  host.querySelector('[data-elite-back]').onclick=leave;
  host.querySelector('[data-elite-edit]').onclick=()=>{if(current()){step=0;render();}};
  scroll();
 }
 function render(){
  if(!current())return;stop();
  const fields=visibleFields.slice(step*2,step*2+2),prompts=reflectionPrompts(m);
  const greeting=step===0?(m===14?'<h3>¡Vas muy bien con tu recorrido!</h3><p>Ya estás a mitad de camino. Tu cuerpo está aprendiendo un nuevo lenguaje. Cada práctica te ayuda a reconocer tus sensaciones y a desarrollar nuevas habilidades. Ahora vamos a consolidar lo aprendido y a seguir avanzando hacia una intimidad más natural, segura y placentera.</p>':m===28?'<h3>¡Felicitaciones por llegar al día 28!</h3><p>Observa tu recorrido y elige las prácticas que quieres llevar a tu vida diaria.</p>':'<p>Reconoce cómo te encuentras al comenzar. Este registro te permitirá observar tu evolución.</p>'):'';
  const audio=root.SPM_CHECKPOINT_AUDIO?.markup({text:guideFor(fields)+(step===steps-1?' '+prompts.reflection+' '+prompts.continuity:''),label:'Escuchar guía de este paso'})||'';
  host.innerHTML='<section class="elite-checkpoint" data-elite-checkpoint data-elite-step="'+step+'"><header class="elite-checkpoint-card"><small>SPM ELITE · DÍA '+m+'</small><h2>'+title(m)+'</h2>'+greeting+'<div class="elite-checkpoint-progress" aria-label="Paso '+(step+1)+' de '+steps+'">'+Array.from({length:steps},(_,i)=>i).map(i=>'<i class="'+(i<=step?'on':'')+'"></i>').join('')+'</div><small>Paso '+(step+1)+' de '+steps+'</small>'+audio+'</header><section class="elite-checkpoint-card">'+fields.map(field=>question(field,draft)).join('')+(step===steps-1?'<h3>'+esc(prompts.heading)+'</h3><label class="elite-note">'+esc(prompts.reflection)+' <span>Opcional</span><textarea data-elite-reflection maxlength="2000" rows="3">'+esc(draft.reflection)+'</textarea></label><label class="elite-note">'+esc(prompts.continuity)+' <span>Opcional</span><textarea data-elite-continuity maxlength="2000" rows="3">'+esc(draft.continuity)+'</textarea></label>':'')+'<p role="status" data-elite-status aria-live="polite"></p><div class="elite-checkpoint-actions"><button type="button" class="btn sec" data-elite-prev>'+(step===0?'Volver a Hoy':'Anterior')+'</button><button type="button" class="btn pri" data-elite-forward>'+(step<steps-1?'Continuar':m===28&&complete(ctx())?'Guardar y ver mi informe':'Guardar mi seguimiento')+'</button></div>'+(m===28&&complete(ctx())?'<button type="button" class="btn sec elite-checkpoint-skip" data-elite-show-report>Ver informe con mis registros disponibles</button>':'')+'</section></section>';
  const status=message=>{const node=host.querySelector('[data-elite-status]');if(node)node.textContent=message;};
  const notes=()=>{if(step===steps-1){draft.reflection=host.querySelector('[data-elite-reflection]').value;draft.continuity=host.querySelector('[data-elite-continuity]').value;}};
  host.querySelectorAll('[data-elite-score]').forEach(button=>button.onclick=()=>{
   if(saving||!current())return;
   draft.metrics[button.dataset.key]=button.dataset.value==='na'?null:Number(button.dataset.value);
   button.dispatchEvent(new Event('change',{bubbles:true}));
   host.querySelectorAll('[data-elite-score][data-key="'+button.dataset.key+'"]').forEach(option=>option.setAttribute('aria-pressed',String(option===button)));status('');
  });
  host.querySelector('[data-elite-prev]').onclick=()=>{if(saving||!current())return;notes();if(step===0)leave();else{step--;render();}};
  host.querySelector('[data-elite-show-report]')?.addEventListener('click',()=>{if(!saving&&current()){notes();showReport();}});
  host.querySelector('[data-elite-forward]').onclick=async()=>{
   if(saving||!current())return;notes();
   const missing=fields.find(([key])=>!Object.hasOwn(draft.metrics,key)||!(draft.metrics[key]===null||score(draft.metrics[key])));
   if(missing){status('Selecciona una respuesta o No evaluable para '+missing[1].toLowerCase()+'.');return;}
   if(step<steps-1){step++;render();return;}
   let record;try{record=createRecord(day,draft,c);}catch{status('Revisa tus respuestas antes de guardar.');return;}
   saving=true;host.querySelectorAll('button,textarea').forEach(node=>node.disabled=true);stop();
   try{
    const saved=await root.SPM_DAILY_PRACTICE.saveActivity(activity?.id||'program-checkpoint',record,captured,day);
    if(saved?.ok!==true)throw Error('checkpoint-not-saved');
    if(!same())return;
    rows[m]=record;host=document.getElementById('spmDailyWorkspace');saving=false;
    if(current())showReport();
   }catch{if(current()){saving=false;host.querySelectorAll('button,textarea').forEach(node=>node.disabled=false);status('No se pudo guardar. Tus respuestas siguen aquí; reintenta.');}}
  };
  root.SPM_CHECKPOINT_AUDIO?.bind(host);scroll();
 }
 if(!edit&&(prior||complete(ctx())))showReport();else render();
 return true;
}
function assignment(c,original){
 if(!eligible(c))return original(c);
 if(![14,28].includes(Number(c.day)))return null;
 return {id:'program-checkpoint',kind:'program-checkpoint',title:complete(c)?'Mi informe final · SPM Elite':title(Number(c.day)),summary:'Observa tu evolución en las áreas que has entrenado.',optional:true};
}
function install(){
 const original=root.SPM_PROGRAM_CHECKPOINT;if(!original||original.eliteAdapter)return !!original?.eliteAdapter;
 root.SPM_PROGRAM_CHECKPOINT={...original,eliteAdapter:true,
  open:(activity,edit)=>eligible(ctx())?open(activity,edit):original.open(activity,edit),
  valid:record=>record?.eliteAssessment!==undefined?valid(record):original.valid(record),
  assignment:c=>assignment(c,original.assignment),
  closingMarkup:full=>eligible(ctx())?closingMarkup(full):original.closingMarkup(full)};
 return true;
}
const style=document.createElement('style');style.textContent=`
.elite-checkpoint{display:grid;gap:14px;max-width:760px;margin:14px auto;color:#f0f6f2;min-width:0}.elite-checkpoint-card{min-width:0;background:#123b36;border:1px solid #51776a;border-radius:18px;padding:clamp(16px,4vw,26px);color:#f2f7f4}.elite-checkpoint-card h2,.elite-checkpoint-card h3{margin:6px 0 14px;color:#f2d6a0;line-height:1.25}.elite-checkpoint-card h2{font-size:clamp(23px,5vw,32px)}.elite-checkpoint-card h3{font-size:20px}.elite-checkpoint-card p{color:#dfebe5;line-height:1.6;margin:12px 0}.elite-checkpoint-card>small{color:#d4c090;font-weight:700}.elite-checkpoint-progress{display:flex;gap:6px;margin:14px 0}.elite-checkpoint-progress i{height:5px;flex:1;background:#56756b;border-radius:9px}.elite-checkpoint-progress i.on{background:#d6b77f}.elite-checkpoint .spm-checkpoint-audio{margin:16px 0 0}
.elite-question{min-width:0;border:0;border-top:1px solid #527467;padding:16px 0 0;margin:18px 0 24px}.elite-question legend{font-size:18px;font-weight:650;padding:0 5px 0 0;line-height:1.4;color:#f0f6f2}.elite-scale{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:6px;margin-top:9px}.elite-scale button{color:#edf6f0;background:#193f38;border:1px solid #79958a;border-radius:12px;min-height:64px;padding:10px 3px;font:inherit;text-align:center;cursor:pointer}.elite-scale button[aria-pressed=true]{background:#dbc18d;color:#112f2a;border-color:#f4dba9;font-weight:700}.elite-scale b,.elite-scale span{display:block}.elite-scale b{font-size:22px}.elite-scale span{font-size:12px;overflow-wrap:anywhere;line-height:1.35}.elite-scale .elite-na{grid-column:1/-1;min-height:46px}.elite-scale .elite-na span{font-size:15px}.elite-firmness{grid-template-columns:1fr}.elite-firmness button{display:grid;grid-template-columns:32px 1fr;gap:4px 8px;text-align:left;padding:12px}.elite-firmness button b{grid-row:1/3;align-self:center;text-align:center}.elite-firmness button span{font-size:16px}.elite-firmness button small{grid-column:2;font-weight:400;font-size:13px;line-height:1.45;color:inherit}.elite-firmness .elite-na{display:block}
.elite-note{display:grid;gap:7px;color:#e7f1e9;margin-top:18px;font-size:16px;line-height:1.5}.elite-note>span{color:#cddad2;font-size:12px}.elite-note textarea{box-sizing:border-box;width:100%;min-height:88px;border:1px solid #829d92;background:#0c2825;color:#fff;border-radius:10px;padding:10px;font:inherit}.elite-checkpoint-actions{display:flex;flex-wrap:wrap;gap:9px;max-width:760px;margin:16px auto}.elite-checkpoint-actions button{flex:1;min-height:48px;white-space:normal}.elite-checkpoint-skip{margin-top:10px;width:100%;min-height:46px}.elite-checkpoint button:focus-visible,.elite-checkpoint textarea:focus-visible{outline:3px solid #f7d796;outline-offset:3px}.elite-checkpoint-table{overflow-x:auto}.elite-checkpoint-table table{width:100%;border-collapse:collapse;text-align:left;font-size:14px;line-height:1.5}.elite-checkpoint-table th,.elite-checkpoint-table td{padding:12px 10px;border-bottom:1px solid #5a7b6d;vertical-align:top}.elite-checkpoint-table caption{text-align:left;font-size:18px;font-weight:700;margin:8px 0 16px}.elite-checkpoint-note{font-size:13px}.elite-continuity{border-color:#c5a46c}
.elite-checkpoint-card{overflow-wrap:anywhere}.elite-checkpoint-card h4{font-size:16px;color:#a1ece1;margin:18px 0 4px}.elite-checkpoint-card h4+p{margin-top:4px}.elite-checkpoint-card section+h3,.elite-continuity p+h3{margin-top:24px;padding-top:20px;border-top:1px solid #527467}.elite-start summary{cursor:pointer;padding:14px 0;font-weight:650;color:#a1ece1}.elite-checkpoint-table table{min-width:0;table-layout:fixed}.elite-checkpoint-table th,.elite-checkpoint-table td{padding:10px 5px;overflow-wrap:anywhere}
@media print{[data-elite-report],[data-elite-checkpoint],[data-elite-saved],.elite-checkpoint-actions{display:none!important}}
@media(max-width:380px){.elite-checkpoint-card{padding:14px}.elite-scale span{font-size:10px}.elite-firmness button span{font-size:15px}}`;
document.head.appendChild(style);
function invalidate(){
 stop();request++;active=null;
 const host=document.getElementById('spmDailyWorkspace');
 if(host?.querySelector('[data-elite-report],[data-elite-saved],[data-elite-checkpoint]'))host.replaceChildren();
}
root.addEventListener('spm:session-change',invalidate);
root.addEventListener('spm:resourcecontext',()=>{
 if(!active)return;
 const state=ctx();
 if(scope(state)!==active.captured||Number(state?.day)!==active.day||safetyOf(state)==='urgent'||
   !complete(state)&&document.querySelector('#spmDailyWorkspace [data-elite-final-report]'))invalidate();
});
root.SPM_ELITE_CHECKPOINT={...api,open,readRows,install};
install();
})(typeof window==='undefined'?globalThis:window);
