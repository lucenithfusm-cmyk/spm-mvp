/* SPM · puente aislado de Deseo, Día 2. Mantiene las otras rutas intactas.
 * Se monta DESPUÉS del puente de Día 1 para conservarlo.
 */
(()=>{
  'use strict';
  if(window.SPM_DESIRE_DAY2_BRIDGE)return;
  const current=window.SPM_DESIRE_LAB,touch=window.SPM_DESIRE_DAY2_TOUCH;
  if(!current||!touch)return;
  const oldOpen=current.open.bind(current),oldClose=current.close.bind(current);
  const ctx=()=>window.SPM_RESOURCE_CONTEXT?.();
  const scopeOf=c=>c?.userId&&c?.planId?`${c.userId}:${c.planId}`:'';
  const main=c=>{const daily=window.SPM_DAILY_PRACTICE;return typeof daily?.contentAssignment==='function'?daily.contentAssignment('desire',c):daily?.assignments?.(c)?.find(a=>a?.kind==='desire');};
const matchesAssignment=(c,o)=>{const a=main(c),requested=o?.activity;if(!c?.userId||!c?.planId||a?.kind!=='desire')return false;return !requested||(requested.kind==='desire'&&requested.id===a.id&&Number(requested.sourceDay||c.day)===Number(a.sourceDay||c.day)&&(requested.assignmentId||null)===(a.assignmentId||null));};
  const eligible=(c,opts)=>opts?.origin==='dailyPlan'&&matchesAssignment(c,opts)&&Number(main(c)?.sourceDay||c.day)===2;
  let owns=null;
  function permitted(scope,binding){
    const c=ctx(),a=main(c);
    if(!eligible(c,{origin:'dailyPlan'})||scopeOf(c)!==scope||a?.kind!=='desire')return false;
    if(binding&&((c.scheduleVersion||'legacy')!==binding.scheduleVersion||Number(c.day)!==binding.scheduledDay||a.id!==binding.activityId||(a.assignmentId||null)!==binding.assignmentId))return false;
    if(window.SPM_DAILY_PRACTICE?.restricted?.(c,a))return false;
    const act=window.SPM_DAILY_PRACTICE?.active?.();
    return !act||(act.id===a.id&&act.scope===scope&&Number(act.day)===Number(c.day));
  }
  async function open(opts={}){
    const c=ctx();if(!eligible(c,opts))return oldOpen(opts);
    const scope=scopeOf(c),scheduledDay=Number(c.day),activityId=main(c).id,host=document.getElementById('spmDailyWorkspace');
    if(!scope||!host?.isConnected||!permitted(scope))return false;
    if(document.querySelector('.spm-desire-modal[open]')&&await oldClose()===false)return false;
    touch.stop();const binding={scope,host,scheduledDay,activityId,assignmentId:main(c).assignmentId||null,scheduleVersion:c.scheduleVersion||'legacy'};owns=binding;
    const onBack=()=>{
      touch.stop();owns=null;
      // El guardado central puede haber reconstruido Hoy; no duplicar el retorno.
      if(host.isConnected&&host.querySelector('[data-ds2-page]'))window.SPM_DAILY_PRACTICE?.open?.({focus:false});
    };
    return touch.mount({host,valid:()=>permitted(scope,binding)&&host.isConnected,
      storage:{read:()=>window.SPM_DESIRE_RECORDS.read(scope),save:value=>{if(!permitted(scope,binding))return Promise.reject(Error('La sesión o su versión cambiaron.'));return window.SPM_DESIRE_RECORDS.save(value,scope,scheduledDay);}},
      onBack,onCompleted:r=>window.SPM_DAILY_PRACTICE.saveActivity(activityId,r,scope,scheduledDay)});
  }
  async function close(){if(owns){if(touch.close)return touch.close();touch.stop();owns=null;window.SPM_DAILY_PRACTICE?.open?.({focus:false});return true;}return oldClose();}
  function stop(){touch.stop();owns=null;}
  window.SPM_DESIRE_LAB={...current,open,close};
  window.SPM_DESIRE_DAY2_BRIDGE={open,close,stop,eligible,permitted};
})();
