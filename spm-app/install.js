(()=>{'use strict';
let promptEvent=null;
const $=id=>document.getElementById(id);
const isInstalled=()=>window.matchMedia?.('(display-mode: standalone)').matches||navigator.standalone===true;
function render(){const installed=isInstalled();$('installed-state').hidden=!installed;$('install-app').hidden=installed||!promptEvent;$('install-help').open=!installed;}
window.addEventListener('beforeinstallprompt',event=>{event.preventDefault();promptEvent=event;render();});
window.addEventListener('appinstalled',()=>{promptEvent=null;render();});
$('install-app').addEventListener('click',async()=>{const current=promptEvent;if(!current)return;promptEvent=null;render();try{await current.prompt();await current.userChoice}catch{}render();});
render();
if('serviceWorker' in navigator&&window.isSecureContext)navigator.serviceWorker.register('/spm-app/sw.js',{scope:'/spm-app/',updateViaCache:'none'}).catch(()=>{});
})();