(function catalogUI(){
'use strict';
const shop=document.getElementById('spm-store-grid'),preview=document.body.dataset.mode==='demo',dialog=document.getElementById('spm-product-dialog'),body=document.getElementById('spm-product-body');
const fmt=p=>'$'+String(p).replace(/\B(?=(\d{3})+(?!\d))/g,'.')+' COP';
const glyph={target:'<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>',activity:'<path d="M2 12h4l3-7 5 14 3-7h5"/>',crown:'<path d="m2 5 5 5 5-7 5 7 5-5-3 14H5Z"/><path d="M5 22h14"/>',book:'<path d="M12 5C8 2 4 2 2 4v16c4-2 7-1 10 1 3-2 6-3 10-1V4c-2-2-6-2-10 1v16"/> '};
shop.innerHTML=window.SPM_CATALOGUE.map(p=>'<article class="store-card"><div class="store-card-head"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+glyph[p.icon]+'</svg><div><h3>'+p.name+'</h3><p>'+p.tag+'</p></div></div><strong class="store-price">'+fmt(p.price)+'</strong><small>'+p.status+'</small><button type="button" class="secondary" data-product="'+p.key+'">'+(p.key==='elite'?'Hacer mi evaluación gratuita →':'Conocer producto →')+'</button></article>').join('');
// The Control PWA also runs on its own domain. Always use the approved public entry.
const links = Object.freeze({
 nutrition: 'https://spmdigitalwellness.lovable.app/catalogo/nutrition',
 control: 'https://spm-control.q4wk2zg4g2.chatgpt.site/',
 vitality: 'https://spm-vitality.q4wk2zg4g2.chatgpt.site/',
 elite: 'https://spm-premium-staging.vercel.app/premium-v2/elite/evaluacion.html'
});
const mode = document.documentElement.dataset;
const live = !preview && (mode.controlRelease==='production' || mode.vitalityMode==='live' || mode.eliteMode==='live');
shop.addEventListener('click', e=>{
 const button = e.target.closest('[data-product]');
 if (!button) return;
 const p = window.SPM_CATALOGUE.find(x=>x.key===button.dataset.product);
 if (!p) return;
 // Each app handles its own product in the capture phase and returns to Hoy.
 if (live && Object.hasOwn(links,p.key)) {
   location.assign(links[p.key]);
   return;
 }
 if (p.key==='elite') {
   location.assign('/premium-v2/elite/evaluacion.html');
   return;
 }
 if (p.key==='vitality' && !preview && mode.vitalityMode!=='review' && mode.eliteMode!=='review') {
   location.assign('/vitality/');
   return;
 }
 body.innerHTML='<span class="eyebrow">SPM DIGITAL WELLNESS</span><h2>'+p.name+'</h2><p>'+p.tag+'</p><strong class="store-price">'+fmt(p.price)+'</strong><p>'+p.status+'</p>'+(p.key==='control'&&preview?'<a class="primary" href="/premium-v2/spm-control-review.html?dia=1">Abrir programa de ejemplo</a>':'')+'<p class="fine">'+(p.key==='nutrition'?'La entrega directa de nuestra tienda está en preparación.':'La compra real no está habilitada en esta versión.')+'</p>';dialog.showModal();
});
document.getElementById('spm-close-product').onclick=()=>dialog.close();
})();
