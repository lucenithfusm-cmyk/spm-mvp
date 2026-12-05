(function menu(root,doc,nav){
'use strict';
const $=id=>doc.getElementById(id),home=$('spm-home-panel'),store=$('tienda'),share=$('compartir-spm'),install=$('spm-install-panel');
if(!home||!store||!share||!install)return;
const installed=()=>root.matchMedia?.('(display-mode: standalone)')?.matches||nav.standalone===true;
function render(scroll){
 const hash=root.location.hash,active=hash==='#tienda'?'tienda':hash==='#compartir-spm'?'compartir-spm':'inicio';
 home.hidden=active!=='inicio';store.hidden=active!=='tienda';share.hidden=active!=='compartir-spm';
 install.hidden=active!=='inicio'||installed();
 for(const a of doc.querySelectorAll('.spm-main-menu a')){
  if(a.getAttribute('href')==='#'+active)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current');
 }
 if(scroll)root.scrollTo(0,0);
}
root.addEventListener('hashchange',()=>render(true));
root.addEventListener('appinstalled',()=>render(false));
root.addEventListener('pageshow',()=>render(false));
render(true);
})(window,document,navigator);
