(function vitalityAdapter(root){
'use strict';
const context=()=>root.SPM_RESOURCE_CONTEXT?.();
const eligible=c=>c?.productKey==='vitality';
const scope=c=>c?c.userId+':'+c.planId:'';
const same=(expected,day)=>eligible(context())&&scope(context())===expected&&Number(context().day)===Number(day);
const wrapped=new WeakSet();
// The full adaptive assessment belongs to Elite. Vitality uses the approved
// module baselines and product follow-ups. Actual flags and each module's
// readiness remain authoritative; missing answers are never changed to No.
function wrapRecovery(){
 const original=root.SPM_PROGRAM_RECOVERY;if(!original||original.vitalityEntry)return;
 root.SPM_PROGRAM_RECOVERY={...original,vitalityEntry:true,
  pending:c=>eligible(c||context())?[]:original.pending(c),
  notice:c=>eligible(c||context())?'':original.notice(c),
  blocks:(c,a)=>eligible(c||context())?false:original.blocks(c,a),
  open:()=>eligible(context())?false:original.open()};
}
function updateToday(){
 if(!eligible(context()))return;
 const intro=document.getElementById('spmDailyLibraryIntro');
 if(intro&&!intro.dataset.vitality){intro.dataset.vitality='true';const h=intro.querySelector('h2'),p=intro.querySelector('p');if(h)h.textContent='Tu biblioteca Vitality';if(p)p.textContent='Deseo, firmeza, confianza y recursos para acompañar tu entrenamiento. Tu práctica asignada está en Hoy.';}
 const nav=document.querySelector('[data-daily-view="library"]');if(nav)nav.textContent='Mi biblioteca';
}
function guard(){
 const daily=root.SPM_DAILY_PRACTICE;if(!daily||wrapped.has(daily))return;wrapped.add(daily);
 const save=daily.saveActivity;
 daily.saveActivity=async function(...args){
  const [id,data,expected,day]=args,c=context(),current=eligible(c)&&same(expected,day);
  const active=current?daily.active?.():null,assignment=current?daily.assignments(c).find(a=>a.id===id):null;
  const kind=assignment?.kind;
  const lab=current&&active?.id===id&&data?.confirmed===true&&((kind==='breathing'&&data.source==='breathing-lab')||(kind==='sensate'&&data.source==='sensate-lab'))?document.querySelector(kind==='breathing'?'.spm-breathing-modal[open]':'.spm-sensate-modal[open]'):null;
  const host=lab?(kind==='breathing'?root.SPM_BREATHING_LAB_HOST:root.SPM_SENSATE_LAB_HOST):null;
  const result=await save.apply(this,args);
  if(result?.ok===true&&current&&host)root.setTimeout(async()=>{
   if(!same(expected,day)||!lab.open||daily.active?.()!==active)return;
   const latest=kind==='breathing'?root.SPM_BREATHING_LAB_HOST:root.SPM_SENSATE_LAB_HOST;
   if(latest!==host||typeof host.close!=='function')return;
   try{if(await host.close()!==false&&same(expected,day))root.SPM_VITALITY_SHELL?.home();}catch{/* The original module retains its retry state. */}
  },0);
  return result;
 };
 root.addEventListener('spm:resourcecontext',updateToday);
 const plan=document.getElementById('plan');if(plan)new MutationObserver(updateToday).observe(plan,{childList:true});
 updateToday();
}
root.SPM_VITALITY_ADAPTER={wrapRecovery,guard,updateToday};
})(window);
