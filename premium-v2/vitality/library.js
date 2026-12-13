(function installVitalityLibrary(root){
'use strict';
if(root.SPM_VITALITY_LIBRARY)return;
const ctx=()=>root.SPM_RESOURCE_CONTEXT?.();
const eligible=c=>root.SPM_VITALITY_CHECKPOINT?.eligible(c)===true;
const scope=c=>c?.userId&&c?.planId?c.userId+':'+c.planId:'';
const originalHub=new WeakMap();
let dialog=null,active=null,request=0,lastFocus=null;
function refresh(){
 const hub=root.document?.getElementById('srHub');if(!hub)return;
 const label=hub.querySelector('.sr-kicker'),response=hub.querySelector('[data-sr-open="response"]');
 if(eligible(ctx())){
  if(!originalHub.has(hub))originalHub.set(hub,{label:label?.textContent,responseHidden:response?.hidden===true});
  hub.dataset.vitalityLibrary='true';
  if(label&&label.textContent!=='SPM VITALITY')label.textContent='SPM VITALITY';
  if(response)response.hidden=true;
 }else{
  const prior=originalHub.get(hub);if(!prior)return;
  delete hub.dataset.vitalityLibrary;
  if(label&&label.textContent!==prior.label)label.textContent=prior.label;
  if(response)response.hidden=prior.responseHidden;
  originalHub.delete(hub);
 }
}
function close(restoreFocus=true){
 request++;active=null;
 if(dialog){const prior=dialog;dialog=null;prior.close?.();prior.remove();}
 if(restoreFocus&&lastFocus?.isConnected)lastFocus.focus?.();
 lastFocus=null;
}
async function open(){
 const c=ctx(),captured=scope(c),day=Number(c?.day),checkpoint=root.SPM_VITALITY_CHECKPOINT;
 if(!eligible(c)||!captured||!Number.isInteger(day)||day<1||day>28)return false;
 // Shared resources keep their own close/focus lifecycle. Trigger that public
 // control before opening the scoped Vitality report from a nested link.
 document.querySelector('dialog.sr-dialog [data-sr-close]')?.click();
 close(false);lastFocus=document.activeElement;
 const token=++request;
 const owned=document.createElement('dialog');dialog=owned;active={captured,day};
 owned.className='vitality-evolution-dialog';owned.dataset.vitalityEvolution='true';
 owned.setAttribute('aria-labelledby','spmVitalityEvolutionTitle');
 owned.innerHTML='<header class="vitality-evolution-head"><h2 id="spmVitalityEvolutionTitle">Mi evolución · Vitality</h2><button type="button" class="btn sec" data-vitality-evolution-close aria-label="Cerrar mi evolución">Cerrar</button></header><div data-vitality-evolution-content><p role="status">Recuperando tus seguimientos…</p></div>';
 document.body.appendChild(owned);
 owned.querySelector('[data-vitality-evolution-close]').onclick=()=>close();
 owned.addEventListener('cancel',event=>{event.preventDefault();close();});
 owned.addEventListener('click',event=>{if(event.target===owned)close();});
 owned.showModal();
 const same=()=>request===token&&dialog===owned&&owned.isConnected&&eligible(ctx())&&scope(ctx())===captured&&Number(ctx()?.day)===day;
 try{
  const rows=await checkpoint.readRows(captured,day);
  if(!same()){if(dialog===owned)close(false);return false;}
  owned.querySelector('[data-vitality-evolution-content]').innerHTML=checkpoint.historyReport(rows,day)+'<div class="vitality-checkpoint-actions"><button type="button" class="btn sec" data-vitality-evolution-copy>Copiar mi informe</button></div><p role="status" aria-live="polite" data-vitality-evolution-status></p>';
  owned.querySelector('[data-vitality-evolution-copy]').onclick=async()=>{
   if(!same())return;
   const report=owned.querySelector('[data-vitality-report]');
   try{await navigator.clipboard.writeText(report.innerText||report.textContent);if(same())owned.querySelector('[data-vitality-evolution-status]').textContent='Informe copiado.';}
   catch{if(same())owned.querySelector('[data-vitality-evolution-status]').textContent='Puedes seleccionar y copiar el texto del informe.';}
  };
  return true;
 }catch{
  if(same())owned.querySelector('[data-vitality-evolution-content]').innerHTML='<p role="status">No pudimos recuperar tus seguimientos. Cierra este informe y vuelve a abrir Mi evolución para reintentar.</p>';
  else if(dialog===owned)close(false);
  return false;
 }
}
function install(){
 const original=root.SPM_RESOURCES;
 if(original&&!original.vitalityLibraryAdapter)root.SPM_RESOURCES={...original,vitalityLibraryAdapter:true,open:function(kind,...args){return kind==='history'&&eligible(ctx())?open():original.open.call(original,kind,...args);}};
 refresh();
}
// The shared resource click handler uses a lexical open(), so intercept the
// history action before its bubble listener. Every other resource is unchanged.
document.addEventListener('click',event=>{
 if(!eligible(ctx()))return;
 const button=event.target.closest?.('[data-sr-open="history"]');if(!button)return;
 event.preventDefault();event.stopImmediatePropagation();void open();
},true);
root.addEventListener('spm:resourcecontext',()=>{if(active&&(!eligible(ctx())||scope(ctx())!==active.captured||Number(ctx()?.day)!==active.day))close(false);install();});
root.addEventListener('spm:session-change',()=>{close(false);refresh();});
const observer=new MutationObserver(refresh);observer.observe(document.body,{childList:true,subtree:true});
const style=document.createElement('style');style.textContent=`
#srHub[data-vitality-library="true"] [data-sr-open="response"]{display:none!important}
.vitality-evolution-dialog{box-sizing:border-box;width:min(900px,calc(100% - 24px));max-height:92vh;max-height:92dvh;overflow:auto;margin:auto;background:#0c2825;color:#f2f7f4;border:1px solid #79958a;border-radius:20px;padding:clamp(12px,3vw,24px)}.vitality-evolution-dialog::backdrop{background:rgba(4,20,18,.75)}.vitality-evolution-head{display:flex;gap:16px;align-items:center;justify-content:space-between}.vitality-evolution-head h2{font-size:20px;line-height:1.3;color:#f2d6a0;margin:0}.vitality-evolution-head button{min-height:44px;flex-shrink:0}.vitality-evolution-dialog .vitality-checkpoint{margin:16px auto}.vitality-checkpoint-availability{padding-left:22px;line-height:1.7}.vitality-evolution-dialog [role="status"]{line-height:1.6}.vitality-evolution-dialog button:focus-visible{outline:3px solid #f7d796;outline-offset:3px}`;
document.head.appendChild(style);
root.SPM_VITALITY_LIBRARY={open,close,refresh,install};
install();
})(window);
