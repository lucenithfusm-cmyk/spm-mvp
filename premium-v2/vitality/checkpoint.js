(function installVitalityCheckpoint(root){
'use strict';
const FIELDS=[['firmness','Firmeza · SCPM 0–4'],['desire','Interés o deseo sexual'],['confidence','Confianza'],['comfort','Comodidad durante la intimidad'],['sleep','Descanso'],['skill','Claridad sobre cómo practicar']];
const KEYS=['firmness','control','desire','confidence','comfort','sleep','skill'];
const LABELS=['Ausencia','Bajo','Aceptable','Satisfactorio','Sin dificultades'];
// Exact descriptions from the approved Erección y firmeza day-one touch screen.
const FIRMNESS=[['Sin respuesta','No hubo respuesta eréctil en la experiencia recordada.'],['Aumento de tamaño','Hubo aumento de tamaño, sin rigidez suficiente para considerarlo una erección.'],['Rigidez insuficiente','Apareció rigidez, pero no fue suficiente para la penetración.'],['Rigidez incompleta','La firmeza permitió penetración, aunque no fue completa.'],['Erección completa','La firmeza fue completa durante la experiencia que recuerdas.']];
const eligible=c=>c?.productKey==='vitality'&&c?.primary==='erection';
const score=v=>Number.isInteger(v)&&v>=0&&v<=4;
const milestone=d=>d>=14&&d<28?14:d===28?28:null;
const title=m=>m===1?'Mi punto de partida · Vitality':m===14?'Mi revisión intermedia · Vitality':'Mi evaluación e informe final';
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const finalText='Piensa en el entrenamiento físico: aprender la técnica es el primer paso; practicarla con constancia ayuda a incorporarla a tu vida diaria. Este recorrido es el inicio de un proceso. Conserva las prácticas que te resultaron útiles y sigue desarrollando tus habilidades a tu ritmo.';
function valid(record){
 return record?.checkpointVersion===2&&record.scaleMax===4&&record.vitalityAssessment?.version===1&&record.vitalityAssessment.firmnessScale==='SCPM-0-4'&&Number.isInteger(record.submittedDay)&&record.milestone!==null&&milestone(record.submittedDay)===record.milestone&&[14,28].includes(record.milestone)&&record.metrics?.control===null&&FIELDS.every(([key])=>Object.hasOwn(record.metrics||{},key)&&(record.metrics[key]===null||score(record.metrics[key])))&&typeof record.reflection==='string'&&record.reflection.length<=2000&&typeof record.continuity==='string'&&record.continuity.length<=2000;
}
const ATTENTION_LABELS={maintained:'Pude mantener la atención',returned:'Me distraje y volví',difficult:'Me costó volver',omitted:'Preferí omitir la práctica'};
// Read-only projection of the approved day-one practice. It is never saved as
// another checkpoint and never supplies responses that this practice did not ask.
function baselineFromPractice(record){
 if(!record||Array.isArray(record)||record.source!=='erection-practice-v1'||record.erectionPracticeVersion!==1||record.day!==1||record.confirmed!==true||record.erectionLesson!=null&&record.erectionLesson!==1)return null;
 const omitted=record.ehsStatus==='omitted'&&record.ehsOmitted===true&&record.ehs===null&&record.ehsEvaluable===null;
 const unknown=record.ehs===null&&record.ehsEvaluable===false&&record.ehsOmitted!==true&&(record.ehsStatus==null||record.ehsStatus==='not_evaluable');
 const measured=score(record.ehs)&&record.ehsEvaluable===true&&record.ehsOmitted!==true&&(record.ehsStatus==null||record.ehsStatus==='recorded');
 if(!omitted&&!unknown&&!measured)return null;
 const outcome=Object.hasOwn(ATTENTION_LABELS,record.attentionPracticeOutcome)?record.attentionPracticeOutcome:null;
 if(record.completionAccepted===true||record.ehsStatus!=null){
  if(record.completionAccepted!==true||!outcome)return null;
  const practiced=outcome!=='omitted';
  if(record.attentionPracticeCompleted!==practiced||record.completed!==practiced||record.activityStatus!==(practiced?'completed':'omitted'))return null;
 }
 return {vitalityBaselineVersion:1,source:'erection-practice-v1',milestone:1,submittedDay:1,metrics:{firmness:record.ehs},firmnessStatus:omitted?'omitted':unknown?'not_evaluable':'recorded',attentionPracticeOutcome:outcome};
}
function validBaseline(record){return record?.vitalityBaselineVersion===1&&record.source==='erection-practice-v1'&&record.milestone===1&&record.submittedDay===1&&(record.firmnessStatus==='recorded'?score(record.metrics?.firmness):['not_evaluable','omitted'].includes(record.firmnessStatus)&&record.metrics?.firmness===null)&&(record.attentionPracticeOutcome===null||Object.hasOwn(ATTENTION_LABELS,record.attentionPracticeOutcome));}
const validRow=(record,day)=>day===1?validBaseline(record):valid(record)&&record.milestone===day;
function createRecord(day,draft){
 const record={checkpointVersion:2,scaleMax:4,milestone:milestone(day),submittedDay:day,metrics:Object.fromEntries(KEYS.map(key=>[key,key==='control'?null:draft.metrics?.[key]])),reflection:draft.reflection??'',continuity:draft.continuity??'',vitalityAssessment:{version:1,firmnessScale:'SCPM-0-4'},at:new Date().toISOString()};
 if(!valid(record))throw Error('checkpoint-invalid');
 return record;
}
function evolution(rows,m){
 const baseline=rows[1],latest=rows[m],pairs=m!==1&&validBaseline(baseline)&&valid(latest)&&score(baseline.metrics.firmness)&&score(latest.metrics.firmness)?FIELDS.filter(([key])=>key==='firmness'):[];
 const improved=pairs.filter(([key])=>latest.metrics[key]>baseline.metrics[key]).map(([,label])=>label);
 const steady=pairs.filter(([key])=>latest.metrics[key]===baseline.metrics[key]).map(([,label])=>label);
 const lower=pairs.filter(([key])=>latest.metrics[key]<baseline.metrics[key]).map(([,label])=>label);
 const summary=improved.length?'Tu valoración de firmeza aumentó respecto a la práctica inicial. Reconoce lo que te ha ayudado.':lower.length?'Tu valoración de firmeza es menor que en la práctica inicial. Revisa qué prácticas te resultaron útiles y qué deseas retomar.':pairs.length?'Tu valoración de firmeza se mantiene respecto a la práctica inicial. Tus registros te ayudan a elegir qué habilidades seguir practicando.':m===1?'La práctica «Reconoce tu punto de partida» aporta tu evaluación inicial de firmeza. Podrás compararla con los seguimientos de los días 14 y 28.':'Tu informe reúne lo que has podido observar. La comparación con el inicio utiliza la firmeza registrada en «Reconoce tu punto de partida».';
 return {improved,steady,lower,comparable:pairs.length,summary};
}
function closingMarkup(){return '<section class="vitality-checkpoint-card vitality-continuity"><h3>El entrenamiento continúa contigo</h3><p>'+finalText+'</p></section>';}
function format(record,key,day){if(day===1){if(key!=='firmness')return 'No evaluado en la práctica inicial';if(!validBaseline(record))return 'Sin registro';if(record.firmnessStatus==='omitted')return 'Valoración omitida';if(record.firmnessStatus==='not_evaluable')return 'No evaluable';return record.metrics.firmness+' · '+FIRMNESS[record.metrics.firmness][0];}if(!valid(record))return 'Sin registro';const value=record.metrics[key];return value===null?'No evaluable':value+' · '+(key==='firmness'?FIRMNESS[value][0]:LABELS[value]);}
function report(rows,day,completed=false,options={}){
 const history=options.history===true;
 if(!Number.isInteger(day)||day<1||day>28)return '';
 const m=history?(day>=28?28:day>=14?14:1):milestone(day);if(m===null)return '';
 // A review can revisit an earlier day. Never expose a future response or
 // compare a legacy scale as a Vitality answer in that earlier context.
 rows=Object.fromEntries([1,14,28].filter(d=>d<=day&&validRow(rows?.[d],d)&&rows[d].submittedDay<=day).map(d=>[d,rows[d]]));
 const heading=history?(day===1?'Mi punto de partida':day<14?'Mi evolución hasta hoy':day<28?'Mi evolución · Revisión intermedia':'Mi evolución · Día 28'):m===28?(completed?'¡Felicitaciones, completaste tu recorrido!':'¡Felicitaciones por llegar al día 28!'):m===14?'¡Vas por buen camino!':'Tu punto de partida';
 const intro=history?'Consulta tu evaluación inicial y los seguimientos que has guardado en este recorrido. Cada columna muestra tus respuestas disponibles para esa etapa.':m===28?(completed?'Culminaste tu recorrido de 28 días. Ahora puedes reconocer lo aprendido y elegir cómo continuar.':'Has llegado a la última jornada. Revisa tus registros y lo que quieres seguir practicando.'):m===14?'Has llegado a la mitad de tu recorrido. Observa lo que reconoces de tu deseo, tu firmeza y tu confianza.':'Reconocer cómo te encuentras es el primer paso de tu recorrido.';
 const comparison='<div class="vitality-checkpoint-table"><table><caption>Tu evolución percibida</caption><thead><tr><th scope="col">Aspecto</th>'+[1,14,28].map(d=>'<th scope="col">Día '+d+'</th>').join('')+'</tr></thead><tbody>'+FIELDS.map(([key,label])=>'<tr><th scope="row">'+esc(label)+'</th>'+[1,14,28].map(d=>'<td>'+esc(history&&d>day?'Aún no corresponde':format(rows[d],key,d))+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>';
 const current=validRow(rows[m],m)?rows[m]:null;
 const late=[1,14,28].filter(d=>valid(rows[d])&&rows[d].submittedDay!==d).map(d=>'<p>Seguimiento del día '+d+', registrado en la jornada '+rows[d].submittedDay+'.</p>').join('');
 const availability=history?'<ul class="vitality-checkpoint-availability">'+[1,14,28].map(d=>'<li>Día '+d+': '+(d>day?'aún no corresponde.':d===1?(rows[d]?'evaluación inicial guardada en «Reconoce tu punto de partida».':'sin registro de la práctica inicial.'):(rows[d]?'seguimiento guardado.':'sin seguimiento guardado.'))+'</li>').join('')+'</ul>':'';
 const summary=history&&!rows[m]?(m===1?'La evaluación inicial se toma del registro de «Reconoce tu punto de partida».':'Todavía no hay un seguimiento guardado para esta etapa. Los registros disponibles aparecen en la tabla.'):evolution(rows,m).summary;
 const attention=rows[1]?.attentionPracticeOutcome?'<p>Registro de atención del día 1: '+esc(ATTENTION_LABELS[rows[1].attentionPracticeOutcome])+'.</p>':'';
 return '<section data-vitality-report class="vitality-checkpoint"><header class="vitality-checkpoint-card"><small>SPM VITALITY · DÍA '+(history?day:m)+'</small><h2>'+heading+'</h2><p>'+intro+'</p></header><section class="vitality-checkpoint-card"><h3>Tu informe de evolución</h3><p>'+esc(summary)+'</p>'+availability+comparison+'<p class="vitality-checkpoint-note">Firmeza: escala SCPM 0–4. La evaluación inicial proviene de «Reconoce tu punto de partida»; los otros aspectos se registran en los seguimientos. No evaluable y valoración omitida son distintos de cero.</p>'+attention+late+(current?.reflection?'<h3>Lo que reconoces de tu proceso</h3><p>'+esc(current.reflection)+'</p>':'')+(current?.continuity?'<h3>Lo que quieres seguir practicando</h3><p>'+esc(current.continuity)+'</p>':'')+'</section>'+(!history&&m===28?closingMarkup():'')+'</section>';
}
const historyReport=(rows,day)=>report(rows,day,false,{history:true});
function selectActivities(rows,c,original){const selected=typeof original==='function'?original(rows,c):rows;return eligible(c)&&Number(c.day)===1?(Array.isArray(selected)?selected:rows).filter(a=>a.kind!=='program-checkpoint'):selected;}
const api={FIELDS,KEYS,LABELS,FIRMNESS,eligible,score,milestone,title,valid,baselineFromPractice,validBaseline,createRecord,evolution,report,historyReport,selectActivities,closingMarkup,finalText};
if(typeof module==='object'&&module.exports){module.exports=api;return;}
if(root.SPM_VITALITY_CHECKPOINT)return;
const ctx=()=>root.SPM_RESOURCE_CONTEXT?.();
const scope=c=>c?.userId&&c?.planId?c.userId+':'+c.planId:'';
let request=0,active=null;
function stop(){root.SPM_CHECKPOINT_AUDIO?.stop(document.getElementById('spmDailyWorkspace'));}
function leave(){stop();request++;active=null;root.SPM_DAILY_PRACTICE?.returnToToday?.();root.SPM_VITALITY_SHELL?.home?.();}
async function readRows(captured,day){
 const rows={};
 if(typeof root.SPM_DAILY_RECORDS?.readCheckpoints==='function'){
  const stored=await root.SPM_DAILY_RECORDS.readCheckpoints(captured);
  for(const item of [...stored].sort((a,b)=>a.day_number-b.day_number)){
   const record=item.metadata,m=record?.milestone||item.day_number;
   if([14,28].includes(m)&&Number(item.day_number)<=day)rows[m]=record;
  }
 }else for(const d of [14,28].filter(d=>d<=day)){const stored=await root.SPM_DAILY_RECORDS.read(captured,d);if(stored['program-checkpoint'])rows[d]=stored['program-checkpoint'];}
 if(day>=1&&typeof root.SPM_DAILY_RECORDS?.read==='function'){
  const initial=await root.SPM_DAILY_RECORDS.read(captured,1),baseline=baselineFromPractice(initial?.main);
  if(baseline)rows[1]=baseline;
 }
 return rows;
}
const complete=c=>c?.cycleStatus==='completed'||c?.completed?.includes(28)===true;
const guides=[
 'Piensa en una experiencia reciente para registrar tu firmeza con la escala SCPM de cero a cuatro. Elige la descripción que corresponde a lo que observaste. Si no pudiste valorarla, marca No evaluable. Después registra tu interés o deseo sexual durante los últimos siete días. No necesitas realizar una prueba nueva para responder.',
 'Piensa en los últimos siete días. Registra tu confianza y tu comodidad durante la intimidad con la escala de cero a cuatro: cero, ausencia; uno, bajo; dos, aceptable; tres, satisfactorio; cuatro, sin dificultades. Si no pudiste observar un aspecto, elige No evaluable.',
 'Revisa tu descanso y la claridad que tienes sobre cómo practicar. Elige una respuesta de cero a cuatro o No evaluable. Si quieres, escribe lo que te ha resultado útil y qué deseas seguir practicando. Guarda al terminar para conservar este registro en tu informe.'
];
function question([key,label],draft){
 const firmness=key==='firmness';
 const choices=[0,1,2,3,4,null].map(value=>{
  const selected=Object.hasOwn(draft.metrics,key)&&draft.metrics[key]===value;
  const text=value===null?'No evaluable / no lo pude observar':firmness?FIRMNESS[value][0]:LABELS[value];
  return '<button type="button" data-vitality-score data-key="'+key+'" data-value="'+(value===null?'na':value)+'" aria-pressed="'+selected+'"'+(value===null?' class="vitality-na"':'')+' aria-label="'+esc(label+': '+(value===null?text:value+' · '+text))+'">'+(value===null?'': '<b>'+value+'</b>')+'<span>'+esc(text)+'</span>'+(firmness&&value!==null?'<small>'+esc(FIRMNESS[value][1])+'</small>':'')+'</button>';
 }).join('');
 return '<fieldset class="vitality-question"><legend>'+esc(label)+'</legend><div class="vitality-scale'+(firmness?' vitality-firmness':'')+'">'+choices+'</div></fieldset>';
}
async function open(activity,edit=false){
 const c=ctx(),day=Number(c?.day),m=milestone(day),captured=scope(c);let host=document.getElementById('spmDailyWorkspace');
 if(!eligible(c)||!captured||!host||m===null)return false;
 stop();const token=++request,activityAtOpen=root.SPM_DAILY_PRACTICE?.active?.();active={token,captured,day};
 const same=()=>request===token&&eligible(ctx())&&scope(ctx())===captured&&Number(ctx()?.day)===day&&(!activityAtOpen||root.SPM_DAILY_PRACTICE?.active?.()===activityAtOpen);
 const current=()=>same()&&host?.isConnected&&document.getElementById('spmDailyWorkspace')===host;
 host.innerHTML='<p role="status">Recuperando tu seguimiento…</p>';
 let rows;
 try{rows=await readRows(captured,day);}catch{if(current())host.innerHTML='<p role="status">No pudimos cargar tu seguimiento. Vuelve a abrir la actividad para reintentar.</p>';return false;}
 if(!current())return false;
 const prior=valid(rows[m])?rows[m]:null;
 const draft={metrics:prior?{...prior.metrics}:{},reflection:prior?.reflection||'',continuity:prior?.continuity||''};
 let step=0,saving=false;
 const scroll=()=>{root.SPM_ERECTION_TOUCH_VIEW?.resetScroll?.(host);host.scrollIntoView?.({block:'start'});};
 function showReport(){
  if(!current())return;stop();
  host.innerHTML=report(rows,day,complete(ctx()))+'<div class="vitality-checkpoint-actions"><button type="button" class="btn pri" data-vitality-back>Volver a Hoy</button><button type="button" class="btn sec" data-vitality-edit>Completar o revisar evaluación</button><button type="button" class="btn sec" data-vitality-copy>Copiar mi informe</button></div><p role="status" data-vitality-status></p>';
  host.querySelector('[data-vitality-back]').onclick=leave;
  host.querySelector('[data-vitality-edit]').onclick=()=>{if(current()){step=0;render();}};
  host.querySelector('[data-vitality-copy]').onclick=async()=>{try{await navigator.clipboard.writeText(host.querySelector('[data-vitality-report]').innerText);if(current())host.querySelector('[data-vitality-status]').textContent='Informe copiado.';}catch{if(current())host.querySelector('[data-vitality-status]').textContent='Puedes seleccionar y copiar el texto del informe.';}};
  scroll();
 }
 function render(){
  if(!current())return;stop();
  const fields=FIELDS.slice(step*2,step*2+2);
  const greeting=step===0?(m===14?'<h3>¡Vas por buen camino!</h3><p>Has llegado a la mitad de tu recorrido. Revisa cómo te encuentras y qué quieres seguir trabajando.</p>':m===28?'<h3>¡Felicitaciones por llegar al día 28!</h3><p>Observa tu recorrido y elige las prácticas que quieres llevar a tu vida diaria.</p>':'<p>Reconoce cómo te encuentras al comenzar. Este registro te permitirá observar tu evolución.</p>'):'';
  const audio=root.SPM_CHECKPOINT_AUDIO?.markup({text:guides[step],label:'Escuchar guía de este paso'})||'';
  host.innerHTML='<section class="vitality-checkpoint" data-vitality-checkpoint data-vitality-step="'+step+'"><header class="vitality-checkpoint-card"><small>SPM VITALITY · DÍA '+m+'</small><h2>'+title(m)+'</h2>'+greeting+'<div class="vitality-checkpoint-progress" aria-label="Paso '+(step+1)+' de 3">'+[0,1,2].map(i=>'<i class="'+(i<=step?'on':'')+'"></i>').join('')+'</div><small>Paso '+(step+1)+' de 3</small>'+audio+'</header><section class="vitality-checkpoint-card">'+fields.map(field=>question(field,draft)).join('')+(step===2?'<label class="vitality-note">¿Qué te ha resultado útil o qué deseas recordar? <span>Opcional</span><textarea data-vitality-reflection maxlength="2000" rows="3">'+esc(draft.reflection)+'</textarea></label><label class="vitality-note">¿Qué práctica quieres continuar y en qué momento? <span>Opcional</span><textarea data-vitality-continuity maxlength="2000" rows="3">'+esc(draft.continuity)+'</textarea></label>':'')+'<p role="status" data-vitality-status aria-live="polite"></p><div class="vitality-checkpoint-actions"><button type="button" class="btn sec" data-vitality-prev>'+(step===0?'Volver a Hoy':'Anterior')+'</button><button type="button" class="btn pri" data-vitality-forward>'+(step<2?'Continuar':m===28?'Guardar y ver mi informe':'Guardar mi seguimiento')+'</button></div>'+(m===28?'<button type="button" class="btn sec vitality-checkpoint-skip" data-vitality-show-report>Ver informe con mis registros disponibles</button>':'')+'</section></section>';
  const status=message=>{const node=host.querySelector('[data-vitality-status]');if(node)node.textContent=message;};
  const notes=()=>{if(step===2){draft.reflection=host.querySelector('[data-vitality-reflection]').value;draft.continuity=host.querySelector('[data-vitality-continuity]').value;}};
  host.querySelectorAll('[data-vitality-score]').forEach(button=>button.onclick=()=>{
   if(saving||!current())return;
   draft.metrics[button.dataset.key]=button.dataset.value==='na'?null:Number(button.dataset.value);
   host.querySelectorAll('[data-vitality-score][data-key="'+button.dataset.key+'"]').forEach(option=>option.setAttribute('aria-pressed',String(option===button)));status('');
  });
  host.querySelector('[data-vitality-prev]').onclick=()=>{if(saving||!current())return;notes();if(step===0)leave();else{step--;render();}};
  host.querySelector('[data-vitality-show-report]')?.addEventListener('click',()=>{if(!saving&&current()){notes();showReport();}});
  host.querySelector('[data-vitality-forward]').onclick=async()=>{
   if(saving||!current())return;notes();
   const missing=fields.find(([key])=>!Object.hasOwn(draft.metrics,key)||!(draft.metrics[key]===null||score(draft.metrics[key])));
   if(missing){status('Selecciona una respuesta o No evaluable para '+missing[1].toLowerCase()+'.');return;}
   if(step<2){step++;render();return;}
   let record;try{record=createRecord(day,draft);}catch{status('Revisa tus respuestas antes de guardar.');return;}
   // Preserve any earlier non-Vitality schema without treating its scales as comparable.
   if(rows[m]&&!valid(rows[m]))record.previousCheckpoint=rows[m];
   else if(prior?.previousCheckpoint)record.previousCheckpoint=prior.previousCheckpoint;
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
 if(prior&&!edit||m===28&&!edit)showReport();else render();
 return true;
}
function assignment(c,original){if(eligible(c)&&Number(c.day)===1)return null;const item=original(c);if(!item||!eligible(c))return item;return {...item,title:Number(c.day)>14&&Number(c.day)<28?'Recordatorio · Revisión intermedia Vitality':title(milestone(Number(c.day))),summary:'Observa tu deseo, tu firmeza, tu confianza y lo que has aprendido.'};}
function install(){
 // The approved agenda exposes this selector before hydrating its manifest.
 // Delegate the existing Control selector, then remove only Vitality's retired
 // day-one support so hydrate() never tries to load the removed assignment.
 const selector=root.SPM_CONTROL_CHECKPOINT;
 if(!selector?.vitalitySelectionAdapter)root.SPM_CONTROL_CHECKPOINT={...selector,vitalitySelectionAdapter:true,selectActivities:(rows,c)=>selectActivities(rows,c,selector?.selectActivities?.bind(selector))};
 const original=root.SPM_PROGRAM_CHECKPOINT;if(!original||original.vitalityAdapter)return !!original?.vitalityAdapter;
 root.SPM_PROGRAM_CHECKPOINT={...original,vitalityAdapter:true,
  open:(activity,edit)=>eligible(ctx())?open(activity,edit):original.open(activity,edit),
  valid:record=>record?.vitalityAssessment!==undefined?valid(record):original.valid(record),
  assignment:c=>assignment(c,original.assignment),
  closingMarkup:full=>eligible(ctx())?closingMarkup(full):original.closingMarkup(full)};
 return true;
}
const style=document.createElement('style');style.textContent=`
.vitality-checkpoint{display:grid;gap:14px;max-width:760px;margin:14px auto;color:#f0f6f2;min-width:0}.vitality-checkpoint-card{min-width:0;background:#123b36;border:1px solid #51776a;border-radius:18px;padding:clamp(16px,4vw,26px);color:#f2f7f4}.vitality-checkpoint-card h2,.vitality-checkpoint-card h3{margin:6px 0 14px;color:#f2d6a0;line-height:1.25}.vitality-checkpoint-card h2{font-size:clamp(23px,5vw,32px)}.vitality-checkpoint-card h3{font-size:20px}.vitality-checkpoint-card p{color:#dfebe5;line-height:1.6;margin:12px 0}.vitality-checkpoint-card>small{color:#d4c090;font-weight:700}.vitality-checkpoint-progress{display:flex;gap:6px;margin:14px 0}.vitality-checkpoint-progress i{height:5px;flex:1;background:#56756b;border-radius:9px}.vitality-checkpoint-progress i.on{background:#d6b77f}.vitality-checkpoint .spm-checkpoint-audio{margin:16px 0 0}
.vitality-question{min-width:0;border:0;border-top:1px solid #527467;padding:16px 0 0;margin:18px 0 24px}.vitality-question legend{font-size:18px;font-weight:650;padding:0 5px 0 0;line-height:1.4;color:#f0f6f2}.vitality-scale{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:6px;margin-top:9px}.vitality-scale button{color:#edf6f0;background:#193f38;border:1px solid #79958a;border-radius:12px;min-height:64px;padding:10px 3px;font:inherit;text-align:center;cursor:pointer}.vitality-scale button[aria-pressed=true]{background:#dbc18d;color:#112f2a;border-color:#f4dba9;font-weight:700}.vitality-scale b,.vitality-scale span{display:block}.vitality-scale b{font-size:22px}.vitality-scale span{font-size:12px;overflow-wrap:anywhere;line-height:1.35}.vitality-scale .vitality-na{grid-column:1/-1;min-height:46px}.vitality-scale .vitality-na span{font-size:15px}.vitality-firmness{grid-template-columns:1fr}.vitality-firmness button{display:grid;grid-template-columns:32px 1fr;gap:4px 8px;text-align:left;padding:12px}.vitality-firmness button b{grid-row:1/3;align-self:center;text-align:center}.vitality-firmness button span{font-size:16px}.vitality-firmness button small{grid-column:2;font-weight:400;font-size:13px;line-height:1.45;color:inherit}.vitality-firmness .vitality-na{display:block}
.vitality-note{display:grid;gap:7px;color:#e7f1e9;margin-top:18px;font-size:16px;line-height:1.5}.vitality-note>span{color:#cddad2;font-size:12px}.vitality-note textarea{box-sizing:border-box;width:100%;min-height:88px;border:1px solid #829d92;background:#0c2825;color:#fff;border-radius:10px;padding:10px;font:inherit}.vitality-checkpoint-actions{display:flex;flex-wrap:wrap;gap:9px;max-width:760px;margin:16px auto}.vitality-checkpoint-actions button{flex:1;min-height:48px;white-space:normal}.vitality-checkpoint-skip{margin-top:10px;width:100%;min-height:46px}.vitality-checkpoint button:focus-visible,.vitality-checkpoint textarea:focus-visible{outline:3px solid #f7d796;outline-offset:3px}.vitality-checkpoint-table{overflow-x:auto}.vitality-checkpoint-table table{width:100%;min-width:500px;border-collapse:collapse;text-align:left;font-size:14px;line-height:1.5}.vitality-checkpoint-table th,.vitality-checkpoint-table td{padding:12px 10px;border-bottom:1px solid #5a7b6d;vertical-align:top}.vitality-checkpoint-table caption{text-align:left;font-size:18px;font-weight:700;margin:8px 0 16px}.vitality-checkpoint-note{font-size:13px}.vitality-continuity{border-color:#c5a46c}
@media(max-width:380px){.vitality-checkpoint-card{padding:14px}.vitality-scale span{font-size:10px}.vitality-firmness button span{font-size:15px}}`;
document.head.appendChild(style);
root.addEventListener('spm:session-change',()=>{stop();request++;active=null;});
root.addEventListener('spm:resourcecontext',()=>{if(active&&(scope(ctx())!==active.captured||Number(ctx()?.day)!==active.day)){stop();request++;active=null;}});
root.SPM_VITALITY_CHECKPOINT={...api,open,readRows,install};
install();
})(typeof window==='undefined'?globalThis:window);
