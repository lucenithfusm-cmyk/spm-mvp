'use strict';
const $=id=>document.getElementById(id);
const flow=window.SPMCheckout;
let epoch=0, amount=null;
let pending=false;
const lookup=()=>perform('status');
function refreshPending(){
 if(pending&&!document.hidden&&!busy&&!flow.active())lookup();
}
document.addEventListener('visibilitychange',refreshPending);
window.addEventListener('online',refreshPending);
function release(){
 ++epoch;
 busy=false; message('');
 document.querySelectorAll('button').forEach(b=>b.disabled=false);
}
const currentURL=new URL(location.href);
let transaction=currentURL.searchParams.get('id')||undefined;
const handoffTicket=new URLSearchParams(currentURL.hash.slice(1)).get('spm_elite');
// Consume the one-use handoff before any request. It never enters a query URL,
// payment metadata, browser storage, or a referrer.
if(currentURL.hash)history.replaceState(null,'',currentURL.pathname+currentURL.search);
const assessmentURL='/premium-v2/elite/evaluacion.html';
const priceFormat=new Intl.NumberFormat('es-CO',{minimumFractionDigits:0,maximumFractionDigits:2});
let claimTask;
async function claimAssessment(){
 if(!handoffTicket)return;
 if(!/^[a-f0-9]{64}$/.test(handoffTicket))throw Error('assessment_required');
 if(!claimTask)claimTask=(async()=>{
  const response=await flow.post('/api/spm-elite-bridge',{method:'POST',credentials:'same-origin',cache:'no-store',headers:{'Content-Type':'application/json'},body:JSON.stringify({op:'claim',ticket:handoffTicket})});
  if(!response.ok)throw Error('assessment_required');
 })();
 return claimTask;
}
let busy=false, rounds=0, timer;
const message=text=>{$('message').textContent=text};
function show(panel){
 for(const id of ['offer','activation','notice'])$(id).hidden=id!==panel;
 message('');
}
function notice(title,description,action='',fn=null){
 show('notice'); $('heading').textContent=title; $('detail').textContent=description;
 $('retry').hidden=!fn; $('retry').textContent=action; $('retry').onclick=fn;
}
async function request(op,extra={}){
 const r=await flow.post('/api/spm-elite-checkout',{method:'POST',credentials:'same-origin',cache:'no-store',
   headers:{'Content-Type':'application/json'},body:JSON.stringify({op,transaction,...extra,...(['buy','status'].includes(op)?{attempt:flow.id()}: {})})},60000);
 const data=await r.json();
 if(!r.ok)throw Error(data.error||'unavailable');
 return data;
}
function retryPurchase(){
  clearTimeout(timer);rounds=0;
  // A bank callback with a known transaction has to be reconciled by ID first.
  if(transaction)return perform('status');
  transaction=undefined;history.replaceState(null,'','/elite/');
  return perform('buy');
}
async function perform(op,extra={}){
 if(busy||flow.active())return;
 if(op==='buy'&&!flow.begin(release))return;
 const current=++epoch;
 clearTimeout(timer);busy=true;
 document.querySelectorAll('main button').forEach(b=>b.disabled=true);
 message(({buy:'Abriendo Wompi…',status:'Verificando tu pago…',activate:'Activando tu acceso…',code:'Solicitando un código…'})[op]||'Conectando con SPM…');
 let leaving=false;
 try{
  const data=await request(op,extra);
  if(current!==epoch)return;
  if(data.url&&op==='buy'){
    // The existing API verifies Elite product, amount, currency and signed URL.
    // On return from the bank, the offer price may not have been loaded in this tab.
    const signedAmount=Number(new URL(data.url).searchParams.get('amount-in-cents'));
    const expectedAmount=Number.isSafeInteger(amount)&&amount>0?amount:signedAmount;
    if(!Number.isSafeInteger(expectedAmount)||expectedAmount<=0||signedAmount!==expectedAmount)throw Error('checkout');
    flow.openPayment(data.url,expectedAmount,release,lookup);
    leaving=true;
    return;
  }
  if(op==='buy'||op==='status')flow.complete();
  if(data.signedIn){leaving=true;location.replace($('login').href);return;}
  if(data.ready&&Number.isSafeInteger(data.amountInCents)&&data.amountInCents>0&&data.currency==='COP'){amount=data.amountInCents;$('price').textContent='$'+priceFormat.format(data.amountInCents/100);show('offer');return;}
  pending=['pending','retry_wait'].includes(data.state);
  if(data.state==='active'){notice('Tu acceso ya está activo','Entra a tu programa con el correo de tu compra y tu contraseña SPM.');return;}
  if(data.state==='paid'){show('activation');return;}
  if(data.state==='wait'||data.state==='queued'){
   message(data.state==='queued'?'Solicitamos tu nuevo código. Usa el último que recibas.':'Revisa tu correo. Espera un minuto antes de solicitar otro código.');return;
  }
  if(data.state==='failed'){
   notice('El pago no se completó','Puedes volver a intentarlo o elegir otro medio de pago.','Volver a Wompi',()=>{transaction=undefined;retryPurchase()});return;
  }
  if(data.state==='retry_wait'){
   notice('Puedes volver a intentarlo','Si no autorizaste el pago, reintenta. SPM comprobará el estado antes de abrir Wompi.',transaction?'Consultar estado':'Intentar pago',retryPurchase);
   return;
  }
  if(data.state==='new'&&!transaction){
   notice('Continúa con tu compra','Puedes abrir Wompi para realizar el pago. Si ya pagaste desde otro navegador, revisa tu correo.','Intentar pago',retryPurchase);return;
  }
  notice('Pago aún sin confirmar','Si ya autorizaste el pago, revisa tu correo o vuelve a la pestaña de Wompi. Si no lo autorizaste, puedes intentar de nuevo.',transaction?'Consultar estado':'Intentar pago',retryPurchase);
 }catch(e){
  if(current!==epoch)return;
  if(op==='buy')flow.complete(e.name==='AbortError'?'demora':'error_red');
  const msg={code:'El código es incorrecto o venció. Comprueba el último correo o pide otro código.',
   account_password:'Si ya tienes una cuenta SPM, usa tu contraseña actual. Si es nueva, prueba con una contraseña más segura.',
   credentials:'Revisa los 8 dígitos y tu contraseña.',rate:'Has hecho varios intentos. Espera unos minutos antes de continuar.',
   activation_unavailable:'La activación por correo no está disponible en este momento. Vuelve a intentarlo en unos minutos.',checkout_unavailable:'La compra de SPM Elite todavía no está disponible. Tu evaluación sigue siendo la puerta de entrada al programa.'}[e.message];
  if(e.message==='assessment_required'){
   notice('Primero, tu evaluación gratuita','SPM Elite organiza tu recorrido a partir de tus respuestas. Completa la evaluación para ver tu informe inicial y continuar.','Hacer mi evaluación',()=>location.assign(assessmentURL));
  }else if(e.message==='order'){
   notice('Verifica tu compra','No encontramos una compra de Elite con estos datos. Si pagaste, abre el enlace del correo de activación o contacta con soporte.',transaction?'Volver a verificar':'Volver a la oferta',transaction?lookup:()=>perform('ready'));
  }else if(op==='ready'||op==='status'){
   notice(op==='ready'?'No pudimos conectar':'No pudimos consultar tu pago',msg||(op==='ready'?'Inténtalo de nuevo.':'Si ya pagaste, revisa tu correo. Si no, puedes intentar el pago.'),op==='status'&&!transaction?'Intentar pago':'Reintentar',op==='status'&&!transaction?retryPurchase:()=>perform(op));
  }else if(op==='buy'){
   notice('No pudimos abrir Wompi',msg||(navigator.onLine===false?'Comprueba tu conexión e inténtalo de nuevo.':'Inténtalo de nuevo. Si ya pagaste, revisa tu correo.'),transaction?'Consultar estado':'Intentar pago',retryPurchase);
  }else message(msg||'No pudimos completar el paso. Intenta de nuevo o contacta con soporte.');
 }finally{
  if(!leaving&&current===epoch){busy=false;document.querySelectorAll('button').forEach(b=>b.disabled=false);}
 }
}
$('copy-eval').onclick=async()=>{
 const publicPage=new URL(assessmentURL,location.origin).href;
 try{await navigator.clipboard.writeText(publicPage);$('copy-note').textContent='Enlace de evaluación copiado.';}
 catch{$('copy-note').textContent=publicPage;$('copy-note').style.overflowWrap='anywhere';}
};
$('buy').onclick=()=>perform('buy');
$('paid').onclick=()=>perform('status');
$('resend').onclick=()=>perform('code');
$('form').onsubmit=event=>{event.preventDefault();const password=$('password').value;$('password').value='';perform('activate',{code:$('code').value,password});};
async function start(){
 try{await claimAssessment();await perform(transaction?'status':'ready');}
 catch{notice('Retoma tu evaluación','Este enlace de evaluación no está disponible o ya fue utilizado. Vuelve a la evaluación para continuar con tu informe inicial.','Ir a mi evaluación',()=>location.assign(assessmentURL));}
}
window.addEventListener('pagehide',()=>{++epoch;busy=false;clearTimeout(timer);});
function boot(){
 if(!transaction&&flow.returned(lookup,()=>{
   if(!busy&&$('offer').hidden)perform('ready');
 }))return;
 start();
}
window.addEventListener('pageshow',e=>{if(e.persisted){release();boot();}});
boot();
