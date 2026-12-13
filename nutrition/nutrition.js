'use strict';
const one=s=>document.querySelector(s),all=s=>Array.from(document.querySelectorAll(s));
const link=new URLSearchParams(location.hash.slice(1)).get('descarga');
const returning=new URLSearchParams(location.search).has('id');
const payment=location.hash==='#comprar';
if(link!==null||returning||payment)history.replaceState(null,'',location.pathname);
const button=one('#download'),retry=one('#retry'),statusText=one('#detail');
const enable=on=>all('.buy').forEach(b=>{b.disabled=!on});
const notice=text=>all('.notice').forEach(node=>{node.textContent=text});
let timer,tries=0;
async function api(op,extra={}){
 const r=await fetch('/api/spm-nutrition',{method:'POST',headers:{'Content-Type':'application/json'},cache:'no-store',credentials:'same-origin',body:JSON.stringify({op,...extra})});
 if(!r.ok)throw new Error(String(r.status));
 return r.json();
}
function panel(title,detail,paid=false,again=false){
 clearTimeout(timer);
 one('#shop').hidden=true;
 const result=one('#result');result.hidden=false;
 one('#message').textContent=title;statusText.textContent=detail;
 button.hidden=!paid;retry.hidden=!again;
 if(tries<2)result.focus({preventScroll:true});
}
function thanks(){
 panel('¡Gracias por tu compra! Tu SPM Nutrition está listo',link?'Tu enlace privado está verificado. Guarda el PDF en tu dispositivo para consultarlo cuando quieras.':'Ya puedes guardar el PDF completo. También recibirás un enlace privado en el correo que usaste en Wompi.',true);
}
function expired(){
 panel('Solicita un nuevo enlace','Verifica tu correo de compra en el formulario de abajo para recibir otro enlace privado.');
}
async function check(){
 try{
  if(link!==null){
   if(!/^[a-f0-9]{64}$/.test(link))return expired();
   const r=await api('inspect',{link});
   return r.state==='paid'?thanks():expired();
  }
  const r=await api('status');
  if(r.state==='paid')return thanks();
  if(r.state==='missing')return panel('Consulta tu correo de compra','Si pagaste desde otro navegador, recibirás el enlace allí. También puedes solicitarlo de nuevo con tu correo.');
  if(r.state==='failed'){
   panel('El pago no fue aprobado','Puedes volver a intentarlo con Wompi.');
   one('#shop').hidden=false;enable(true);return;
  }
  tries++;
  panel('Estamos verificando tu pago',tries<13?'En cuanto Wompi lo confirme, podrás descargar el ebook aquí y te enviaremos el enlace por correo.':'La confirmación sigue pendiente. Puedes cerrar esta página. Cuando el pago se apruebe recibirás el enlace por correo.',false,tries>=13);
  if(tries<13)timer=setTimeout(check,tries<5?3500:9000);
 }catch(e){
  if(e.message==='403')return expired();
  panel('Vuelve a verificar tu compra','No pudimos consultar la confirmación. Si ya pagaste, evita repetir el pago.',false,true);
 }
}
async function buy(){
 enable(false);notice('Abriendo Wompi…');
 try{
  const r=await api('buy');
  if(r.url){location.assign(r.url);return}
  if(r.state==='paid')return thanks();
  await check();
 }catch(e){
  notice(e.message==='429'?'Espera unos minutos antes de volver a intentarlo.':'No pudimos abrir Wompi. Inténtalo de nuevo o escríbenos a Soporte SPM.');enable(true);
 }
}
button.onclick=async()=>{
 button.disabled=true;
 try{
  const r=await api('download',link?{link}:{});
  if(!r.url)throw Error();
  const a=document.createElement('a');a.href=r.url;a.rel='noreferrer';a.download='SPM-Nutrition.pdf';document.body.append(a);a.click();a.remove();
  statusText.textContent='Si el PDF se abre en otra pantalla, usa la opción de guardar o compartir para conservarlo en tu dispositivo.';
 }catch(e){if(e.message==='403')expired();else statusText.textContent='La descarga se interrumpió. Pulsa el botón de nuevo para generar otro enlace.'}
 finally{button.disabled=false}
};
one('#recover').onsubmit=async e=>{
 e.preventDefault();const btn=one('#recover button'),f=one('#feedback');
 btn.disabled=true;f.textContent='Procesando tu solicitud…';
 try{
  await api('recover',{email:one('#email').value.trim()});
  f.textContent='Si el correo corresponde a una compra confirmada, recibirás un enlace en unos minutos. Revisa también la carpeta de spam.';
 }catch(err){f.textContent=err.message==='429'?'Espera unos minutos antes de volver a intentarlo.':'No pudimos procesar la solicitud. Verifica tu correo o contacta a Soporte SPM.'}
 finally{btn.disabled=false}
};
retry.onclick=()=>{tries=0;retry.disabled=true;check().finally(()=>retry.disabled=false)};
all('.buy').forEach(b=>b.onclick=buy);
window.addEventListener('pageshow',e=>{if(e.persisted){enable(true);notice('')}});
if(link!==null||returning){
 panel('Verificando tu compra','Estamos consultando tu pedido de SPM Nutrition.');
 check();
}else if(payment)buy();
else enable(true);
