'use strict';
const one=s=>document.querySelector(s),all=s=>Array.from(document.querySelectorAll(s));
const flow=window.SPMCheckout;
let busy=false, epoch=0;
const link=new URLSearchParams(location.hash.slice(1)).get('descarga');
const returning=new URLSearchParams(location.search).has('id');
const payment=location.hash==='#comprar';
if(link!==null||returning||payment)history.replaceState(null,'',location.pathname);
const button=one('#download'),retry=one('#retry'),statusText=one('#detail');
const enable=on=>all('.buy').forEach(b=>{b.disabled=!on});
const notice=text=>all('.notice').forEach(node=>{node.textContent=text});
let timer,tries=0;
async function api(op,extra={}){
 const r=await flow.post('/api/spm-nutrition',{method:'POST',headers:{'Content-Type':'application/json'},cache:'no-store',credentials:'same-origin',body:JSON.stringify({op,...extra,...(['buy','status'].includes(op)?{attempt:flow.id()}: {})})});
 if(!r.ok)throw new Error(String(r.status));
 return r.json();
}
function panel(title,detail,paid=false,again=false,back=false){
 one('#back-offer').hidden=!back;
 clearTimeout(timer);
 one('#shop').hidden=true;
 const result=one('#result');result.hidden=false;
 one('#message').textContent=title;statusText.textContent=detail;
 button.hidden=!paid;retry.hidden=!again;
 if(tries<2){result.focus({preventScroll:true});result.scrollIntoView({block:'start'});}
}
function thanks(){
 panel('¡Gracias por tu compra! Tu SPM Nutrition está listo',link?'Tu enlace privado está verificado. Guarda el PDF en tu dispositivo para consultarlo cuando quieras.':'Ya puedes guardar el PDF completo. También recibirás un enlace privado en el correo que usaste en Wompi.',true);
}
function expired(){
 panel('Solicita un nuevo enlace','Verifica tu correo de compra en el formulario de abajo para recibir otro enlace privado.');
}
async function check(){
 clearTimeout(timer);
 const current=++epoch;
 try{
  if(link!==null){
   if(!/^[a-f0-9]{64}$/.test(link))return expired();
   const r=await api('inspect',{link});if(current!==epoch)return;
   return r.state==='paid'?thanks():expired();
  }
  const r=await api('status');if(current!==epoch)return;
  flow.complete();
  if(r.state==='paid')return thanks();
  if(['missing','new'].includes(r.state))return panel('Sin pago confirmado','Si ya pagaste, consulta tu correo o verifica de nuevo. Si aún no has pagado, puedes volver a la oferta.',false,true,true);
  if(r.state==='failed'){
   return panel('El pago no fue aprobado','Puedes volver a la oferta y elegir otro medio de pago.',false,false,true);
  }
  tries++;
  panel('Estamos verificando tu pago',tries<13?'En cuanto Wompi lo confirme, podrás descargar el ebook aquí y te enviaremos el enlace por correo.':'La confirmación sigue pendiente. Puedes cerrar esta página. Cuando el pago se apruebe recibirás el enlace por correo.',false,tries>=13);
  if(tries<13)timer=setTimeout(check,tries<5?3500:9000);
 }catch(e){
  if(current!==epoch)return;
  if(e.message==='403')return expired();
  panel('Vuelve a verificar tu compra','No pudimos consultar la confirmación. Si ya pagaste, evita repetir el pago.',false,true);
 }
}
function release(){
 ++epoch;
 busy=false;
 enable(true);
 notice('');
}
function verify(){
 tries=0;
 panel('Verificando tu compra','Estamos consultando tu pedido de SPM Nutrition.');
 check();
}
one('#back-offer').onclick=()=>{
 clearTimeout(timer);release();
 one('#result').hidden=true;one('#shop').hidden=false;
 one('.buy').focus();
};
async function buy(){
 if(busy||flow.active()||!flow.begin(release))return;
 const current=++epoch;
 busy=true;enable(false);notice('Abriendo pago seguro con Wompi…');
 try{
  const r=await api('buy');
  if(current!==epoch)return;
  if(r.url){flow.openPayment(r.url,2990000,release,verify);return;}
  flow.complete();
  if(r.state==='paid')return thanks();
  verify();
 }catch(e){
  if(current!==epoch)return;
  flow.complete(e.name==='AbortError'?'demora':'error_red');
  notice(e.message==='429'?'Espera unos minutos antes de volver a intentarlo.':navigator.onLine===false?'Revisa tu conexión y vuelve a intentarlo.':'No pudimos abrir Wompi. Inténtalo de nuevo. Si ya pagaste, consulta el correo de tu compra.');
  if(payment)one('.buy').scrollIntoView({block:'center'});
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
window.addEventListener('pagehide',()=>{++epoch;clearTimeout(timer);});
window.addEventListener('pageshow',e=>{
 if(!e.persisted)return;
 release();
 if(link!==null||returning)return verify();
 if(!flow.returned(verify)&&!one('#result').hidden&&button.hidden)verify();
});
if(link!==null||returning)verify();
else{
 enable(true);
 if(!flow.returned(verify)&&payment)buy();
}
