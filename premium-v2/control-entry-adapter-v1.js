(function adapter(root){
'use strict';
const rules=root.SPM_CONTROL_ENTRY_SAFETY,ctx=()=>root.SPM_RESOURCE_CONTEXT?.();
const isControl=c=>c?.productKey==='control';
const esc=s=>String(s).replace(/[&<>"]/g,x=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[x]));
let dialog=null,saving=false;
function state(c=ctx()){return c?{answers:c.answers,safety:c.safety,flags:c.flags,checkins:c.checkins}:null;}
function shouldScreen(a,c=ctx()){return isControl(c)&&c.safety==='none'&&rules.needs(state(c),a);}
function show(a,after){
 const c=ctx();if(!shouldScreen(a,c)||dialog)return false;
 const captured=c.userId+':'+c.planId,day=c.day,s=state(c),pending=rules.missing(s),motion=rules.movement(a)&&rules.motionMissing(s);
 const d=document.createElement('dialog');dialog=d;d.id='spmControlSafetyDialog';d.setAttribute('aria-labelledby','control-safety-title');
 const field=q=>'<fieldset><legend>'+esc(q.prompt)+'</legend><label><input type="radio" name="'+esc(q.id)+'" value="false" required> No</label><label><input type="radio" name="'+esc(q.id)+'" value="true" required> Sí</label></fieldset>';
 const hasBool=k=>typeof c.answers[k]==='boolean';
 d.innerHTML='<small>SPM CONTROL</small><h2 id="control-safety-title">Antes de tu primera práctica</h2><p>Confirma estas señales de seguridad. Se guardarán en tu cuenta y no tendrás que repetirlas.</p><form>'+ (pending.length?'<div class="control-safety-questions">'+pending.map(field).join('')+'</div><button class="btn sec" type="button" data-none>Confirmo que ninguna de estas señales pendientes me aplica</button>':'')+(motion?'<section><h3>Para tu actividad física</h3>'+(!hasBool('h_has_condition')?field({id:'h_has_condition',prompt:'¿Tienes actualmente alguna condición de salud diagnosticada?'}):'')+'<div data-motion-follow hidden>'+(!hasBool('h_cv')?field({id:'h_cv',prompt:'¿Alguna de tus condiciones es cardiovascular?'}):'')+(!['controlled','partial','uncontrolled','unsure'].includes(c.answers.h_control_status)?'<label>¿Cómo está controlada tu condición?<select name="h_control_status" required><option value="">Selecciona</option><option value="controlled">Bien controlada, con seguimiento</option><option value="partial">Parcialmente controlada</option><option value="uncontrolled">No está bien controlada</option><option value="unsure">No estoy seguro</option></select></label>':'')+'</div></section>':'')+'<p role="status" data-status></p><button class="btn pri" type="submit">Guardar y continuar →</button><button class="btn sec" type="button" data-cancel>Volver a Hoy</button></form>';
 const form=d.querySelector('form'),msg=d.querySelector('[data-status]');
 function close(){if(saving)return;dialog=null;d.close();d.remove();}
 function motionFields(){const follow=d.querySelector('[data-motion-follow]');if(!follow)return;const yes=c.answers.h_has_condition===true||form.elements.namedItem('h_has_condition')?.value==='true';follow.hidden=!yes;follow.querySelectorAll('input,select').forEach(el=>el.disabled=!yes);}
 d.querySelector('[data-none]')?.addEventListener('click',()=>{for(const q of pending){const group=form.elements.namedItem(q.id);if(group?.value==='true')continue;form.querySelector('input[name="'+q.id+'"][value="false"]').checked=true;}});
 form.addEventListener('change',motionFields);motionFields();
 d.querySelector('[data-cancel]').onclick=close;d.addEventListener('cancel',e=>{e.preventDefault();close();});
 form.onsubmit=async e=>{
  e.preventDefault();if(saving||!form.reportValidity())return;
  const current=ctx();if(!current||current.userId+':'+current.planId!==captured||current.day!==day){msg.textContent='Tu jornada cambió. Vuelve a Hoy.';return;}
  const patch={};for(const [k,v] of new FormData(form))patch[k]=k==='h_control_status'?v:v==='true';
  saving=true;form.querySelectorAll('button').forEach(b=>b.disabled=true);msg.textContent='Guardando…';
  try{await root.SPM_CONTROL_SAVE_SAFETY(patch,captured);saving=false;close();const latest=ctx();
   if(latest?.safety==='none'&&!rules.denied(state(latest),a)&&latest.day===day)after?.();
   else root.SPM_DAILY_PRACTICE?.open({focus:false});
  }catch(e){saving=false;form.querySelectorAll('button').forEach(b=>b.disabled=false);msg.textContent=e.message||'No se pudo guardar. Reintenta.';}
 };
 document.body.append(d);d.showModal();return true;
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
   // Preserve the approved daily restriction; do not allow a direct library technique to bypass it.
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
}
root.SPM_CONTROL_ENTRY_ADAPTER={wrapRecovery,guard,shouldScreen};
})(window);
