'use strict';
const $=id=>document.getElementById(id);
const flow=window.SPMCheckout;
let epoch=0, amount=10900000;
const lookup=()=>perform('status');
function release(){
 ++epoch;
 busy=false; message('');
 document.querySelectorAll('button').forEach(b=>b.disabled=false);
}
const entryURL=new URL(location.href);
let transaction=entryURL.searchParams.get('id')||undefined;
// A fragment is set only by the commercial landing's explicit purchase click.
// Consume it immediately, so refresh, history and payment return never start another order.
let directIntent=!transaction&&entryURL.hash==='#comprar';
if(entryURL.hash==='#comprar'){
 entryURL.hash='';history.replaceState(null,'',entryURL.pathname+entryURL.search);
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
 const r=await flow.post('/api/spm-vitality-checkout',{method:'POST',credentials:'same-origin',cache:'no-store',
   headers:{'Content-Type':'application/json'},body:JSON.stringify({op,transaction,...extra,...(['buy','status'].includes(op)?{attempt:flow.id()}: {})})},60000);
 const data=await r.json();
 if(!r.ok)throw Error(data.error||'unavailable');
 return data;
}
function retryPurchase(){
  clearTimeout(timer);rounds=0;
  // A bank callback with a known transaction has to be reconciled by ID first.
  if(transaction)return perform('status');
  transaction=undefined;history.replaceState(null,'','/vitality/');
  perform('buy');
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
    flow.openPayment(data.url,amount,release,lookup);
    leaving=true;
    return;
  }
  if(op==='buy'||op==='status')flow.complete();
  if(data.signedIn){leaving=true;location.replace($('login').href);return;}
  if(data.ready){
   const go=op==='ready'&&directIntent;directIntent=false;
   show('offer');
   // Wait until finally releases ready's lock. Never create a payment in a hidden/prerendered tab.
   if(go&&!document.hidden&&!document.prerendering)queueMicrotask(()=>{
    if(!busy&&!flow.active()&&!document.hidden&&!document.prerendering)perform('buy');
   });
   return;
  }
  if(op==='ready')directIntent=false;
  if(data.state==='retry_wait'){
   notice('Puedes volver a intentarlo','Si no autorizaste el pago, reintenta. SPM verificará si hay un pago en curso.',transaction?'Consultar estado':'Intentar pago',retryPurchase);
   return;
  }
  if(data.state==='active'){notice('Tu acceso ya está activo','Entra a tu programa con el correo de tu compra y tu contraseña SPM.');return;}
  if(data.state==='paid'){show('activation');return;}
  if(data.state==='wait'||data.state==='queued'){
   message(data.state==='queued'?'Solicitamos tu nuevo código. Usa el último que recibas.':'Revisa tu correo. Espera un minuto antes de solicitar otro código.');return;
  }
  if(data.state==='failed'){
   notice('El pago no se completó','Wompi confirmó que este intento no se aprobó. Puedes volver a intentarlo o elegir otro medio de pago.','Volver a Wompi',()=>{
    transaction=undefined;
    history.replaceState(null,'','/vitality/');
    rounds=0;
    perform('buy');
   });return;
  }
  if(data.state==='new'&&!transaction){
   show('offer');message('Aún no hay un pago registrado. Si ya autorizaste la compra, consulta el estado antes de pagar de nuevo.');return;
  }
  notice('Pago aún sin confirmar','Si ya autorizaste el pago, revisa tu correo o vuelve a la pestaña de Wompi. Si no lo autorizaste, puedes intentar de nuevo.',transaction?'Consultar estado':'Intentar pago',retryPurchase);
 }catch(e){
  if(current!==epoch)return;
  if(op==='ready')directIntent=false;
  if(op==='buy')flow.complete(e.name==='AbortError'?'demora':'error_red');
  const msg={code:'El código es incorrecto o venció. Comprueba el último correo o pide otro código.',
   account_password:'Si ya tienes una cuenta SPM, usa tu contraseña actual. Si es nueva, prueba con una contraseña más segura.',
   credentials:'Revisa los 8 dígitos y tu contraseña.',rate:'Has hecho varios intentos. Espera unos minutos antes de continuar.',
   activation_unavailable:'La activación por correo no está disponible en este momento. Vuelve a intentarlo en unos minutos.'}[e.message];
  if(op==='status'&&e.message==='order'&&!transaction){show('offer');message('No encontramos una compra en este navegador. Si pagaste, revisa tu correo de activación antes de intentarlo de nuevo.');}else if(e.message==='order'){
   notice('Verifica tu compra','No encontramos una compra de Vitality con estos datos. Si pagaste, abre el enlace del correo de activación o contacta con soporte.','Volver a verificar',()=>perform('status'));
  }else if(op==='ready'||op==='status'){
   notice(op==='ready'?'Compra no disponible':'Verificación pendiente',msg||(op==='ready'?'Inténtalo de nuevo.':'Consulta el estado de tu pago. Si ya pagaste, revisa tu correo.'),'Reintentar',()=>perform(op));
  }else if(op==='buy'){
   message(msg||(navigator.onLine===false?'Revisa tu conexión y vuelve a intentarlo.':'No pudimos abrir Wompi. Vuelve a intentarlo. Si ya pagaste, consulta tu compra.'));
   $('message').scrollIntoView({block:'nearest'});
  }else message(msg||'No pudimos completar el paso. Intenta de nuevo o contacta con soporte.');
 }finally{
  if(!leaving&&current===epoch){busy=false;document.querySelectorAll('button').forEach(b=>b.disabled=false);}
 }
}
$('buy').onclick=()=>perform('buy');
$('paid').onclick=()=>perform('status');
$('resend').onclick=()=>perform('code');
$('form').onsubmit=event=>{event.preventDefault();const password=$('password').value;$('password').value='';perform('activate',{code:$('code').value,password});};
flow.browserHelp?.($('buy'));
window.addEventListener('pagehide',()=>{directIntent=false;++epoch;busy=false;clearTimeout(timer);});
document.addEventListener('visibilitychange',()=>{
 if(!document.hidden&&!busy&&!flow.active()&&!$('notice').hidden&&rounds>0)lookup();
});
function boot(){
 if(!transaction&&flow.returned(()=>{directIntent=false;lookup();},()=>{
   directIntent=false;
   if(!busy&&$('offer').hidden)perform('ready');
 }))return;
 perform(transaction?'status':'ready');
}
window.addEventListener('pageshow',e=>{if(e.persisted){release();boot();}});
boot();
