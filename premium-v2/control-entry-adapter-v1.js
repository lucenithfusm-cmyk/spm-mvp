(function compactScreen(root){
'use strict';
const rules=root.SPM_CONTROL_ENTRY_SAFETY,ctx=()=>root.SPM_RESOURCE_CONTEXT?.();
const isControl=c=>c?.productKey==='control';
const esc=s=>String(s).replace(/[&<>"]/g,x=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[x]));
const concise={
 h_cv_event:'Antecedente de infarto, angina, stent, cirugía cardíaca, ACV u otro evento cardiovascular importante.',
 s_cardiac:'Dolor en el pecho, desmayo o falta de aire intensa e inexplicada, recientes durante el sexo o esfuerzo moderado.',
 s_priapism:'Erección actual o reciente de cuatro horas o más.',
 s_neuro:'Cambio súbito de la función sexual con debilidad, adormecimiento, caída facial, dificultad para hablar u otros síntomas neurológicos súbitos.',
 s_testis:'Dolor testicular intenso y súbito o aumento rápido del volumen escrotal, actualmente.',
 s_penile:'Dolor peneano nuevo, curvatura nueva importante, área dura palpable o lesión reciente del pene.',
 s_blood:'Sangre inexplicada reciente en orina o semen, o dolor genital persistente.',
 s_sudden:'Cambio abrupto y persistente de la función sexual sin explicación temporal evidente.'
};
let screen=null,saving=false;
function state(c=ctx()){return c?{answers:c.answers,safety:c.safety,flags:c.flags,checkins:c.checkins}:null;}
function shouldScreen(a,c=ctx()){return isControl(c)&&c.safety==='none'&&rules.needs(state(c),a);}
function updateToday(){
 const card=document.getElementById('control-initial-check'),c=ctx();
 if(!card)return;
 const needed=isControl(c)&&c.safety==='none'&&rules.missing(state(c)).length>0;
 card.hidden=!needed&&!screen?.closest('#control-initial-check');
 const opener=document.getElementById('control-check-opener');
 if(opener)opener.hidden=!!screen?.closest('#control-initial-check');
}
function show(a,after,options={}){
 const c=ctx();if(!shouldScreen(a,c))return false;
 if(screen){screen.scrollIntoView({block:'nearest'});return true;}
 const captured=c.userId+':'+c.planId,day=c.day,s=state(c),pending=rules.missing(s),motion=rules.movement(a)&&rules.motionMissing(s);
 const host=options.host||document.getElementById('control-check-body');
 if(!host)return false;
 const card=options.host?null:document.getElementById('control-initial-check');
 if(card)card.hidden=false;
 const d=document.createElement('section');screen=d;d.className='control-safety-inline';d.setAttribute('aria-labelledby','control-safety-title');
 const field=q=>'<fieldset><legend>'+esc(q.prompt)+'</legend><label><input type="radio" name="'+esc(q.id)+'" value="false" required> No</label><label><input type="radio" name="'+esc(q.id)+'" value="true" required> Sí</label></fieldset>';
 const hasBool=k=>typeof c.answers[k]==='boolean';
 const checkList=pending.map(q=>'<label class="control-safety-item"><input type="checkbox" name="'+esc(q.id)+'" value="true"><span>'+esc(concise[q.id]||q.prompt)+'</span></label>').join('');
 d.innerHTML='<h3 id="control-safety-title">'+(motion&&!pending.length?'Prepara tu actividad física':'Una confirmación antes de comenzar')+'</h3><p>'+(pending.length?'Revisa estas situaciones. Marca únicamente las que te aplican. Lo confirmarás una sola vez para tu recorrido.':'Confirma la información necesaria para esta actividad opcional.')+'</p><form>'+
 (pending.length?'<div class="control-safety-list">'+checkList+'</div>':'')+
 (motion?'<section class="control-motion-fields">'+(!hasBool('h_has_condition')?field({id:'h_has_condition',prompt:'¿Tienes actualmente alguna condición de salud diagnosticada?'}):'')+'<div data-motion-follow hidden>'+(!hasBool('h_cv')?field({id:'h_cv',prompt:'¿Alguna de tus condiciones es cardiovascular?'}):'')+(!['controlled','partial','uncontrolled','unsure'].includes(c.answers.h_control_status)?'<label>¿Cómo está controlada tu condición?<select name="h_control_status" required><option value="">Selecciona</option><option value="controlled">Bien controlada, con seguimiento</option><option value="partial">Parcialmente controlada</option><option value="uncontrolled">No está bien controlada</option><option value="unsure">No estoy seguro</option></select></label>':'')+'</div></section>':'')+
 '<p role="status" data-status hidden></p><div class="control-safety-actions">'+(pending.length?'<button class="btn pri" type="button" data-none>Ninguna aplica · Continuar →</button><button class="btn pri" type="button" data-selected hidden>Confirmo solo las seleccionadas · Continuar →</button>':'<button class="btn pri" type="button" data-motion-save>Guardar y continuar →</button>')+'<button class="btn sec" type="button" data-cancel>Volver</button></div></form>';
 const form=d.querySelector('form'),msg=d.querySelector('[data-status]');
 function close(){if(saving)return;screen=null;d.remove();options.restore?.();updateToday();}
 function motionFields(){const follow=d.querySelector('[data-motion-follow]');if(!follow)return;const yes=c.answers.h_has_condition===true||form.elements.namedItem('h_has_condition')?.value==='true';follow.hidden=!yes;follow.querySelectorAll('input,select').forEach(el=>el.disabled=!yes);}
 function selected(){return pending.filter(q=>form.elements.namedItem(q.id)?.checked===true);}
 function reflect(){motionFields();const any=selected().length>0;if(pending.length){d.querySelector('[data-none]').hidden=any;d.querySelector('[data-selected]').hidden=!any;}}
 form.addEventListener('change',reflect);form.onsubmit=e=>e.preventDefault();reflect();
 d.querySelector('[data-cancel]').onclick=close;
 async function save(mode){
  if(saving||!form.reportValidity())return;
  const current=ctx();if(!current||current.userId+':'+current.planId!==captured||current.day!==day){msg.hidden=false;msg.textContent='Tu jornada cambió. Vuelve a Hoy.';return;}
  const chosen=selected();if((mode==='none'&&chosen.length)||(mode==='selected'&&!chosen.length))return;
  // Explicit user confirmation only. Never auto-fill or infer a negative answer.
  const patch=Object.fromEntries(pending.map(q=>[q.id,chosen.some(x=>x.id===q.id)]));
  for(const [k,v] of new FormData(form))if(['h_has_condition','h_cv','h_control_status'].includes(k))patch[k]=k==='h_control_status'?v:v==='true';
  saving=true;form.querySelectorAll('button').forEach(b=>b.disabled=true);msg.hidden=false;msg.textContent='Guardando…';
  try{
   await root.SPM_CONTROL_SAVE_SAFETY(patch,captured);saving=false;close();
   const latest=ctx();if(!latest||latest.day!==day)return;
   if(options.continueOnRisk||latest.safety==='none'&&!rules.denied(state(latest),a))after?.();
   else root.SPM_DAILY_PRACTICE?.open({focus:false});
   updateToday();
  }catch(e){saving=false;form.querySelectorAll('button').forEach(b=>b.disabled=false);msg.textContent=e.message||'No se pudo guardar. Reintenta.';}
 }
 d.querySelector('[data-none]')?.addEventListener('click',()=>void save('none'));
 d.querySelector('[data-selected]')?.addEventListener('click',()=>void save('selected'));
 d.querySelector('[data-motion-save]')?.addEventListener('click',()=>void save('motion'));
 host.append(d);updateToday();d.scrollIntoView({block:'nearest'});return true;
}
function prepareWelcome(){
 const welcome=document.querySelector('dialog.spm-control-welcome'),start=welcome?.querySelector('.control-welcome-start'),footer=start?.parentElement;
 if(!start||!footer)return false;
 const a={kind:'ejaculation'};
 function enter(e){
  if(!shouldScreen(a))return;
  e.preventDefault();e.stopImmediatePropagation();
  start.hidden=true;
  show(a,()=>start.click(),{host:footer,continueOnRisk:true,restore:()=>{start.hidden=false;}});
 }
 start.addEventListener('click',enter,true);welcome.addEventListener('cancel',enter,true);return true;
}
function wrapRecovery(){
 const original=root.SPM_PROGRAM_RECOVERY;if(!original||original.controlEntry)return;
 root.SPM_PROGRAM_RECOVERY={...original,controlEntry:true,
 pending:c=>isControl(c||ctx())?[]:original.pending(c),
 notice:c=>isControl(c||ctx())?'':original.notice(c),
 blocks:(c,a)=>isControl(c)?false:original.blocks(c,a),
 open:()=>isControl(ctx())?show({kind:'ejaculation'}):original.open()};
}
function guard(){
 const wrapped=new WeakMap();
 function wrap(api,key,activity){
  const object=root[api];if(!object||typeof object[key]!=='function')return;
  let keys=wrapped.get(object);if(!keys){keys=new Set();wrapped.set(object,keys);}if(keys.has(key))return;keys.add(key);
  const original=object[key];object[key]=function(...args){
   const a=typeof activity==='function'?activity(args):activity,c=ctx();
   if(a&&shouldScreen(a,c)){show(a,()=>original.apply(this,args));return false;}
   if(isControl(c)&&a?.kind==='ejaculation'&&c.safety!=='none'){root.SPM_DAILY_PRACTICE?.open({focus:false});return false;}
   return original.apply(this,args);
  };
 }
 for(const [name,kind] of Object.entries({SPM_EJACULATORY_CONTROL:'ejaculation',SPM_SQUEEZE_V1:'ejaculation',SPM_STARTSTOP_V2:'ejaculation',SPM_COMBINED_V1:'ejaculation',SPM_PELVIC_LAB:'pelvic',SPM_PELVIC_V2:'pelvic',SPM_BREATHING_LAB:'breathing',SPM_SENSATE_LAB:'sensate',SPM_DESIRE_LAB:'desire'})){wrap(name,'open',{kind});if(name==='SPM_PELVIC_LAB')wrap(name,'openScheduled',{kind});}
 wrap('SPM_RESOURCES','open',args=>args[0]==='movement'?{kind:'wellness',id:'wellness-movement'}:null);
 wrap('SPM_DAILY_PRACTICE','launch',args=>root.SPM_DAILY_PRACTICE.assignments(ctx()).find(a=>a.id===args[0]));
 document.addEventListener('click',e=>{
  if(!isControl(ctx()))return;
  const target=e.target.closest?.('[data-daily-open],[data-daily-confirm],[data-daily-resource],[data-sr-open="movement"],[data-daily-safety-map]');
  if(!target)return;
  if(target.hasAttribute('data-daily-safety-map')){e.preventDefault();e.stopImmediatePropagation();const box=document.querySelector('[data-daily-safety] details');if(box){box.open=true;box.scrollIntoView({block:'center'});}return;}
  const id=target.dataset.dailyOpen||target.dataset.dailyConfirm||target.dataset.dailyResource;
  const a=id?root.SPM_DAILY_PRACTICE?.assignments(ctx()).find(x=>x.id===id):{kind:'wellness',id:'wellness-movement'};
  if(!a||!shouldScreen(a))return;
  e.preventDefault();e.stopImmediatePropagation();
  show(a,()=>{if(id){const attr=target.hasAttribute('data-daily-confirm')?'data-daily-confirm':target.hasAttribute('data-daily-resource')?'data-daily-resource':'data-daily-open';const next=[...document.querySelectorAll('['+attr+']')].find(b=>b.getAttribute(attr)===id);if(next)next.click();else root.SPM_DAILY_PRACTICE.launch(id);}else root.SPM_RESOURCES?.open('movement',ctx().day,{origin:'library'});});
 },true);
 document.getElementById('control-check-opener')?.addEventListener('click',()=>show({kind:'ejaculation'},()=>root.SPM_DAILY_PRACTICE?.open({focus:false})));
 root.addEventListener('spm:resourcecontext',updateToday);root.addEventListener('spm:session-change',()=>{screen?.remove();screen=null;saving=false;updateToday();});updateToday();
}
root.SPM_CONTROL_ENTRY_ADAPTER={wrapRecovery,guard,shouldScreen,prepareWelcome,updateToday};
})(window);
