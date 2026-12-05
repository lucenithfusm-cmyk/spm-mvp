(function installShare(root,doc,nav){
'use strict';
const BASE='https://spmdigitalwellness.lovable.app/?utm_source=spm_app&utm_medium=';
const LINKS=Object.freeze({qr:BASE+'qr',whatsapp:BASE+'whatsapp',copy:BASE+'copy',share:BASE+'share'});
const MESSAGE='Descubre SPM Digital Wellness, una nueva forma de entrenar tu bienestar';
const get=id=>doc.getElementById(id);
const copyButton=get('spm-share-copy'),shareButton=get('spm-share-native'),wa=get('spm-share-whatsapp'),status=get('spm-share-status'),manual=get('spm-share-manual'),field=get('spm-share-url');
if(!copyButton||!shareButton||!wa||!status||!manual||!field)return;
wa.href='https://wa.me/?text='+encodeURIComponent(MESSAGE+'\n'+LINKS.whatsapp);
function notice(text){status.textContent=text;status.hidden=false;}
function clear(){status.textContent='';status.hidden=true;manual.hidden=true;field.value='';}
function manualCopy(url){manual.hidden=false;field.value=url;try{field.focus({preventScroll:true});field.select();field.setSelectionRange(0,url.length);}catch{}}
async function copy(url){
 if(nav.clipboard&&typeof nav.clipboard.writeText==='function'){try{await nav.clipboard.writeText(url);return true;}catch{}}
 // Best-effort browser fallback. Only report success if the browser confirms it.
 manualCopy(url);
 try{if(typeof doc.execCommand==='function'&&doc.execCommand('copy')===true){manual.hidden=true;field.value='';return true;}}catch{}
 return false;
}
copyButton.addEventListener('click',async()=>{clear();if(await copy(LINKS.copy))notice('Enlace copiado. Ya puedes compartirlo.');else notice('Selecciona y copia el enlace manualmente.');});
shareButton.addEventListener('click',async()=>{
 clear();
 const payload={title:'SPM Digital Wellness',text:MESSAGE,url:LINKS.share};
 if(typeof nav.share==='function'){
  try{await nav.share(payload);return;}
  catch(error){if(error&&error.name==='AbortError')return;}
 }
 if(await copy(LINKS.share))notice('Tu dispositivo no abrió el menú de compartir. Copiamos el enlace para que puedas pegarlo en otra aplicación.');
 else notice('El menú de compartir no está disponible. Copia este enlace y pégalo en la aplicación que prefieras.');
});
field.addEventListener('click',()=>{try{field.select();}catch{}});
})(window,document,navigator);
