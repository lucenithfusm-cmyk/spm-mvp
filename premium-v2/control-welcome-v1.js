(function install(root){
'use strict';
const title='Bienvenido a SPM Control';
const intro='Hoy comienzas un recorrido de 28 días para conocer mejor tu respuesta sexual, reconocer las señales de excitación y entrenar el control eyaculatorio con mayor confianza.';
const rhythm='Cada día, en Hoy, encontrarás tu entrenamiento: prácticas guiadas, audios y recursos que te ayudarán a avanzar a tu ritmo.';
const repetition='Cada semana incorpora nuevas habilidades. Algunas prácticas se repiten para que reconozcas mejor tus sensaciones, afines la técnica y consolides el aprendizaje.';
const support='La respiración, el trabajo de conciencia pélvica, la focalización sensorial y la confianza acompañarán tu entrenamiento.';
const checkins='Registra tu punto de partida y, si lo deseas, revisa tu evolución en los días 14 y 28.';
const closing='Como en cualquier entrenamiento, la constancia hace la diferencia. Empieza hoy, un paso a la vez.';
const weeks=[['01','Reconoce','Stop–Squeeze'],['02','Regula','Stop–Start'],['03','Integra','Técnica combinada'],['04','Consolida','Repaso y evolución']];
const narration=[title,intro,rhythm,repetition,support,'La primera semana comenzarás con Stop Squeeze. La segunda, con Stop Start. En la tercera integrarás las técnicas y en la cuarta reforzarás lo aprendido.',checkins,closing].join(' ');
const eligible=c=>c?.productKey==='control'&&c?.primary==='ejaculation'&&typeof c.userId==='string'&&!!c.userId&&typeof c.planId==='string'&&!!c.planId;
const first=c=>eligible(c)&&Number(c.day)===1&&!(c.completed||[]).length&&!(c.closures||[]).length&&c.cycleStatus!=='completed'&&c.safety==='none';
const key=c=>'spm_control_welcome_seen_v1:'+c.userId+':'+c.planId;
const alreadySeen=(c,storage)=>{try{return storage?.getItem(key(c))==='1'}catch{return false}};
const shouldOffer=(c,storage)=>first(c)&&!alreadySeen(c,storage);
if(typeof module==='object'&&module.exports){module.exports={title,intro,rhythm,repetition,support,checkins,closing,weeks,narration,eligible,first,key,alreadySeen,shouldOffer};return;}
if(root.SPM_CONTROL_WELCOME)return;
let dialog=null,dialogScope='',onStart=null,trigger=null;
const context=()=>root.SPM_RESOURCE_CONTEXT?.();
const scope=c=>c?c.userId+':'+c.planId:'';
const safeStore=()=>{try{return root.localStorage}catch{return null}};
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const icon='<svg viewBox="0 0 48 48" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="24" cy="24" r="20"/><circle cx="24" cy="24" r="12"/><circle cx="24" cy="24" r="4"/><path d="M24 24 43 5m-8 0h8v8"/></svg>';
const startRoute="<svg viewBox=\"0 0 320 76\" aria-hidden=\"true\" xmlns=\"http://www.w3.org/2000/svg\"><path d=\"M22 48 C57 48 62 22 102 27 S146 57 188 39 S250 9 295 22\" fill=\"none\" stroke=\"#91b09e\" stroke-width=\"2.5\" stroke-linecap=\"round\" stroke-dasharray=\"4 6\"/><path d=\"M22 48 C57 48 62 22 102 27\" fill=\"none\" stroke=\"#d9bd83\" stroke-width=\"3.4\" stroke-linecap=\"round\"/><circle cx=\"22\" cy=\"48\" r=\"10\" fill=\"#d9bd83\" fill-opacity=\".16\"/><circle cx=\"22\" cy=\"48\" r=\"5\" fill=\"#dec38c\" stroke=\"#fff1d2\" stroke-width=\"1.8\"/><circle cx=\"102\" cy=\"27\" r=\"3\" fill=\"#92b4a0\"/><circle cx=\"188\" cy=\"39\" r=\"3\" fill=\"#92b4a0\"/><path d=\"M295 31V9m0 1h15l-5 6 5 6h-15\" stroke=\"#dec38c\" fill=\"none\" stroke-width=\"1.7\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/><text x=\"22\" y=\"70\" text-anchor=\"start\" fill=\"#e2c68f\" font-size=\"10\" font-weight=\"700\">DÍA 1</text><text x=\"295\" y=\"53\" text-anchor=\"end\" fill=\"#d4e3d7\" font-size=\"10\">DÍA 28</text></svg>";
const weekSymbols=["<circle cx=\"12\" cy=\"12\" r=\"7\"/><circle cx=\"12\" cy=\"12\" r=\"3\"/><path d=\"M12 2v3m0 14v3M2 12h3m14 0h3\"/>","<path d=\"M5 3v18m7-18v18m7-18v18\"/><rect x=\"2.5\" y=\"7\" width=\"5\" height=\"4\" rx=\"1.5\" fill=\"#10332e\"/><rect x=\"9.5\" y=\"13\" width=\"5\" height=\"4\" rx=\"1.5\" fill=\"#10332e\"/><rect x=\"16.5\" y=\"6\" width=\"5\" height=\"4\" rx=\"1.5\" fill=\"#10332e\"/>","<path d=\"m12 3 9 5-9 5-9-5 9-5Zm-9 9 9 5 9-5m-18 4 9 5 9-5\"/>","<path d=\"m3 18 6-6 4 4 8-9m-6 0h6v6\"/>"];
function weekSymbol(n){return '<svg class="control-week-symbol" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.55" stroke-linecap="round" stroke-linejoin="round">'+(weekSymbols[Number(n)-1]||'')+'</svg>';}
function close({seen=false,start=false}={}){
 if(!dialog)return;
 const c=context(),same=eligible(c)&&scope(c)===dialogScope,cb=onStart,old=dialog;
 if(seen&&same)try{safeStore()?.setItem(key(c),'1')}catch{}
 dialog=null;dialogScope='';onStart=null;
 root.SPM_CHECKPOINT_AUDIO?.stop(old);root.SPM_PRACTICE_AUDIO?.stop(old);
 if(old.open)old.close();old.remove();
 if(start&&same)cb?.();else if(trigger?.isConnected)trigger.focus();
 trigger=null;
}
function open({force=false,start}={}){
 const c=context();
 if(!eligible(c)||(!force&&!shouldOffer(c,safeStore()))||dialog)return false;
 if(!document.body||document.querySelector('dialog[open]'))return false;
 trigger=document.activeElement;dialogScope=scope(c);onStart=typeof start==='function'?start:null;
 const d=document.createElement('dialog');dialog=d;d.className='spm-control-welcome';d.setAttribute('aria-labelledby','control-welcome-title');
 const audio=root.SPM_CHECKPOINT_AUDIO?.markup({text:narration,label:'Escuchar bienvenida'})||root.SPM_PRACTICE_AUDIO?.button(narration,'Escuchar bienvenida')||'';
 d.innerHTML='<div class="control-welcome-inner"><header><div class="control-welcome-mark">'+icon+'</div><div class="control-welcome-brand">SPM <span>DIGITAL WELLNESS</span></div><small>TU ENTRENAMIENTO · 28 DÍAS</small><h1 id="control-welcome-title">'+title+'</h1><div class="control-welcome-route">'+startRoute+'</div><p>'+intro+'</p></header><section class="control-welcome-audio">'+audio+'</section><section><h2>Tu entrenamiento, día a día</h2><p>'+rhythm+'</p><p>'+repetition+'</p><div class="control-welcome-weeks" aria-label="Las cuatro semanas del programa">'+weeks.map(([n,t,detail])=>'<article>'+weekSymbol(n)+'<small>SEMANA '+n+'</small><strong>'+esc(t)+'</strong><span>'+esc(detail)+'</span></article>').join('')+'</div><p>'+support+'</p></section><section class="control-welcome-progress"><h2>Observa tu evolución</h2><div aria-label="Días de seguimiento"><b>Día 1</b><span>·</span><b>Día 14</b><span>·</span><b>Día 28</b></div><p>'+checkins+'</p></section><footer><p>'+closing+'</p><button type="button" class="control-welcome-start">Comenzar mi entrenamiento <span aria-hidden="true">→</span></button></footer></div>';
 d.querySelector('.control-welcome-start').onclick=()=>close({seen:true,start:true});
 d.addEventListener('cancel',e=>{e.preventDefault();close({seen:true,start:true});});
 document.body.append(d);root.SPM_CHECKPOINT_AUDIO?.bind(d);
 try{d.showModal()}catch{close();return false}
 return true;
}
const style=document.createElement('style');style.textContent=`
.spm-control-welcome{box-sizing:border-box;width:min(100%,620px);max-width:100%;height:100dvh;max-height:100dvh;margin:auto;padding:0;border:0;background:#10342f;color:#f2f5ed;overflow:auto;overscroll-behavior:contain}
.spm-control-welcome::backdrop{background:#071e1bee}.control-welcome-inner{box-sizing:border-box;max-width:590px;margin:auto;padding:clamp(22px,5vw,38px) clamp(18px,5vw,36px) calc(24px + env(safe-area-inset-bottom));display:grid;gap:18px}
.control-welcome-inner header{text-align:center;padding-top:env(safe-area-inset-top)}.control-welcome-mark{width:64px;height:64px;margin:0 auto 15px;border:1px solid #bca36c;border-radius:50%;color:#e1c68e;background:#1c453b;display:grid;place-items:center}.control-welcome-mark svg{width:40px;height:40px}
.control-welcome-brand{color:#e0c18a;font-size:27px;font-weight:800;letter-spacing:.035em;margin-bottom:18px}.control-welcome-brand span{display:block;font-size:10px;letter-spacing:.2em;color:#d3ded5;font-weight:600;margin-top:2px}.control-welcome-inner small{color:#ddc492;font-weight:650;font-size:11px;letter-spacing:.065em}
.control-welcome-inner h1{margin:8px 0 14px;color:#fff;font-size:clamp(30px,7vw,42px);line-height:1.12;letter-spacing:-.025em}.control-welcome-inner h2{margin:0 0 10px;color:#f0d6a4;font-size:20px;line-height:1.25}.control-welcome-inner p{color:#e1ebe3;font-size:15px;line-height:1.55;margin:8px 0}.control-welcome-inner>section:not(.control-welcome-audio){padding:16px;border:1px solid #4e7166;border-radius:16px;background:#163d35}
.control-welcome-audio{display:flex;justify-content:center;align-items:center}.control-welcome-audio:empty{display:none}.control-welcome-audio button{max-width:100%}
.control-welcome-weeks{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;margin:14px 0}.control-welcome-weeks article{display:grid;gap:4px;border:1px solid #638177;border-radius:12px;padding:12px;background:#10332e;min-width:0}.control-welcome-weeks strong{color:#f1f7ef;font-size:17px}.control-welcome-weeks span{color:#d6e4dc;font-size:12px;overflow-wrap:anywhere}.control-week-symbol{width:27px;height:27px;color:#e0c18a;margin-bottom:4px}.control-welcome-route{max-width:320px;margin:2px auto 12px}.control-welcome-route svg{display:block;width:100%;height:auto}
.control-welcome-progress>div{display:flex;justify-content:space-between;align-items:center;gap:6px;color:#e4ca96;background:#10332e;border-radius:10px;padding:10px;font-size:13px}
.control-welcome-inner footer{text-align:center}.control-welcome-inner footer p{font-weight:650;color:#e6c993;font-size:17px;margin:0 0 14px}.control-welcome-start{width:100%;min-height:54px;padding:12px;background:#d9bd83;color:#102e28;border:0;border-radius:13px;font:inherit;font-size:16px;font-weight:800;cursor:pointer}.control-welcome-start:focus-visible{outline:3px solid #fff;outline-offset:4px}
@media(min-width:650px){.spm-control-welcome{height:auto;max-height:94dvh;border:1px solid #718c7d;border-radius:22px}}`;
document.head.appendChild(style);
root.addEventListener('spm:session-change',()=>close());root.addEventListener('spm:resourcecontext',()=>{if(dialog&&scope(context())!==dialogScope)close()});
root.SPM_CONTROL_WELCOME={eligible,shouldOffer:c=>shouldOffer(c,safeStore()),open,close};
})(typeof window==='undefined'?globalThis:window);
