(function shellUI(root){
'use strict';
const $=id=>document.getElementById(id),shell=$('control-shell'),program=$('control-program'),store=$('tienda'),share=$('compartir-spm');
let active=false;
function render(scroll=false){
 if(!active)return;
 const tab=location.hash==='#tienda'?'tienda':location.hash==='#compartir-spm'?'compartir-spm':'inicio';
 program.hidden=tab!=='inicio';store.hidden=tab!=='tienda';share.hidden=tab!=='compartir-spm';
 shell.dataset.tab=tab;for(const a of shell.querySelectorAll('.spm-main-menu a')){if(a.getAttribute('href')==='#'+tab)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current');}
 if(scroll)root.scrollTo(0,0);
}
function home(){if(location.hash!=='#inicio')history.replaceState(null,'',location.pathname+location.search+'#inicio');render(true);}
function activate(){
 active=true;shell.hidden=false;
 const owned=store.querySelector('[data-product="control"]');
 if(owned){owned.textContent='Continuar mi entrenamiento →';const card=owned.closest('.store-card');const label=card?.querySelector('small');if(label)label.textContent='Programa adquirido';}
 home();
}
function hide(){active=false;shell.hidden=true;program.hidden=true;store.hidden=true;share.hidden=true;$('spm-product-dialog')?.close?.();}
root.addEventListener('hashchange',()=>render(true));
store.addEventListener('click',e=>{if(!active||!e.target.closest('[data-product="control"]'))return;e.preventDefault();e.stopImmediatePropagation();home();},true);
root.SPM_CONTROL_SHELL={activate,hide,home};
})(window);
