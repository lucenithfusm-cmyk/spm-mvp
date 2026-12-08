(function controlEntry(root){
'use strict';
const ctx=()=>root.SPM_RESOURCE_CONTEXT?.();
const isControl=c=>c?.productKey==='control';
const scope=c=>c?c.userId+':'+c.planId:'';
const same=(c,expected,day)=>isControl(c)&&scope(c)===expected&&Number(c.day)===Number(day);
const wrapped=new WeakSet();
const views={squeeze:['spmSqueezeV1','SPM_SQUEEZE_V1'],startstop:['spmStartStopV2','SPM_STARTSTOP_V2'],combined:['spmCombinedV1','SPM_COMBINED_V1']};
let returnNotice=null;
function clearNotice(force=false){
 if(!returnNotice)return;
 if(force||!same(ctx(),returnNotice.scope,returnNotice.day)){returnNotice.element.remove();returnNotice=null;}
}
// The general Elite intake is not an enrollment or activity prerequisite for Control.
// Missing answers remain missing; real recorded clinical flags are preserved.
function wrapRecovery(){
 const original=root.SPM_PROGRAM_RECOVERY;if(!original||original.controlEntry)return;
 root.SPM_PROGRAM_RECOVERY={...original,controlEntry:true,
 pending:c=>isControl(c||ctx())?[]:original.pending(c),
 notice:c=>isControl(c||ctx())?'':original.notice(c),
 blocks:(c,a)=>isControl(c||ctx())?false:original.blocks(c,a),
 open:()=>isControl(ctx())?false:original.open()};
}
function prepareWelcome(){return true;}
function shouldScreen(){return false;}
function updateToday(){document.getElementById('control-initial-check')?.remove();clearNotice();}
// Only a confirmed final daily write may trigger navigation. The modules
// retain their own validation, records, voice, instructions and close APIs.
function guard(){
 const daily=root.SPM_DAILY_PRACTICE;
 if(!daily||typeof daily.saveActivity!=='function'||wrapped.has(daily))return;
 wrapped.add(daily);const save=daily.saveActivity;
 daily.saveActivity=async function(...args){
  const [id,data,expected,day]=args,c=ctx(),current=same(c,expected,day),view=views[data?.tech];
  const host=current&&id==='main'&&view?document.getElementById(view[0]):null;
  const button=host&&!host.hidden?host.shadowRoot?.querySelector('#saveBtn'):null;
  const active=current?daily.active?.():null;
  const assignment=current?daily.assignments?.(c)?.find(a=>a.id===id):null;
  const kind=assignment?.kind;
  const lab=current&&active?.id===id&&data?.confirmed===true&&((kind==='breathing'&&data.source==='breathing-lab')||(kind==='sensate'&&data.source==='sensate-lab'))?document.querySelector(kind==='breathing'?'.spm-breathing-modal[open]':'.spm-sensate-modal[open]'):null;
  const labHost=lab?(kind==='breathing'?root.SPM_BREATHING_LAB_HOST:root.SPM_SENSATE_LAB_HOST):null;
  const result=await save.apply(this,args);
  if(result?.ok!==true||!current||(!button&&!labHost))return result;
  // Let the module finish its own successful-save continuation before closing.
  root.setTimeout(async()=>{
   if(!same(ctx(),expected,day)||document.body.dataset.controlPhase!=='today')return;
   if(button){
    if(host.hidden||host.shadowRoot?.querySelector('#saveBtn')!==button||button.textContent!=='✓ Sesión guardada'||(active&&daily.active?.()&&daily.active()!==active))return;
    const api=root[view[1]];if(typeof api?.close!=='function')return;
    const guidance=data.tech==='combined'&&data.discomfort==='dolor'?host.shadowRoot.querySelector('#saveStatus')?.textContent:'';
    api.close();
    daily.returnToToday?.();root.SPM_CONTROL_SHELL?.home();
    if(guidance){const program=document.getElementById('control-program');if(program){clearNotice(true);const element=document.createElement('p');element.className='notice';element.setAttribute('role','status');element.textContent=guidance;program.prepend(element);returnNotice={element,scope:expected,day:Number(day)};}}
   }else if(labHost){
    const currentHost=kind==='breathing'?root.SPM_BREATHING_LAB_HOST:root.SPM_SENSATE_LAB_HOST;
    if(!lab?.open||currentHost!==labHost||typeof labHost.close!=='function'||daily.active?.()!==active)return;
    try{if(await labHost.close()===false)return;if(same(ctx(),expected,day))root.SPM_CONTROL_SHELL?.home();}catch{/* module keeps its retry status; do not force-close */}
   }
  },0);
  return result;
 };
 document.addEventListener('click',e=>{
  if(!isControl(ctx())||!e.target.closest?.('[data-daily-safety-map]'))return;
  e.preventDefault();e.stopImmediatePropagation();const box=document.querySelector('[data-daily-safety] details');if(box){box.open=true;box.scrollIntoView({block:'center'});}
 },true);
 root.addEventListener('spm:resourcecontext',updateToday);
 root.addEventListener('spm:session-change',()=>clearNotice(true));
 updateToday();
}
root.SPM_CONTROL_ENTRY_ADAPTER={wrapRecovery,guard,shouldScreen,prepareWelcome,updateToday};
})(window);
