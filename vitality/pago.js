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
const transaction=new URL(location.href).searchParams.get('id')||undefined;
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
  if(data.ready){show('offer');return;}
  if(data.state==='active'){notice('Tu acceso ya está activo','Entra a tu programa con el correo de tu compra y tu contraseña SPM.');return;}
  if(data.state==='paid'){show('activation');return;}
  if(data.state==='wait'||data.state==='queued'){
   message(data.state==='queued'?'Solicitamos tu nuevo código. Usa el último que recibas.':'Revisa tu correo. Espera un minuto antes de solicitar otro código.');return;
  }
  if(data.state==='failed'){
   notice('El pago no se completó','Wompi no aprobó este intento. Puedes elegir otro medio de pago.','Volver a la compra',()=>location.replace('/vitality/'));return;
  }
  if(data.state==='new'&&!transaction){
   notice('Sin pago confirmado','Si pagaste desde otro navegador, abre el enlace enviado al correo de tu compra.','Volver a la compra',()=>perform('ready'));return;
  }
  notice('Estamos verificando tu pago','Cuando se apruebe recibirás un código en el correo que usaste en Wompi. No necesitas pagar de nuevo.','Volver a verificar',()=>perform('status'));
  if(++rounds<=8)timer=setTimeout(()=>perform('status'),12000);
 }catch(e){
  if(current!==epoch)return;
  if(op==='buy')flow.complete(e.name==='AbortError'?'demora':'error_red');
  const msg={code:'El código es incorrecto o venció. Comprueba el último correo o pide otro código.',
   account_password:'Si ya tienes una cuenta SPM, usa tu contraseña actual. Si es nueva, prueba con una contraseña más segura.',
   credentials:'Revisa los 8 dígitos y tu contraseña.',rate:'Has hecho varios intentos. Espera unos minutos antes de continuar.',
   activation_unavailable:'La activación por correo no está disponible en este momento. Vuelve a intentarlo en unos minutos.'}[e.message];
  if(e.message==='order'){
   notice('Verifica tu compra','No encontramos una compra de Vitality con estos datos. Si pagaste, abre el enlace del correo de activación o contacta con soporte.','Volver a verificar',()=>perform('status'));
  }else if(op==='ready'||op==='status'){
   notice(op==='ready'?'Compra no disponible':'Verificación pendiente',msg||(op==='ready'?'Inténtalo de nuevo en unos minutos.':'Vuelve a verificar en unos minutos. Si ya pagaste, no repitas el pago.'),'Reintentar',()=>perform(op));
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
window.addEventListener('pagehide',()=>{++epoch;clearTimeout(timer);});
function boot(){
 if(!transaction&&flow.returned(lookup,()=>{
   if(!busy&&$('offer').hidden)perform('ready');
 }))return;
 perform(transaction?'status':'ready');
}
window.addEventListener('pageshow',e=>{if(e.persisted){release();boot();}});
boot();
