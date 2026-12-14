(function installEliteWelcome(root){
'use strict';
const title='Bienvenido a SPM Elite';
const intro='Durante 28 días seguirás un recorrido construido a partir de tu evaluación, con prácticas y recursos de SPM Control y SPM Vitality.';
const rhythm='En Hoy encontrarás tu práctica y los recursos que la acompañan. Tus avances quedan guardados para continuar desde donde vas.';
const support='Tu guía reúne las áreas que seleccionaste y recursos compartidos como respiración, Pelvic Floor Lab y focalización sensorial.';
const checkins='Tu evaluación inicial define tu punto de partida. Revisa tu evolución en los días 14 y 28.';
const closing='Un día a la vez, a tu ritmo.';
const narration=[title+'.',intro,rhythm,support,checkins,closing].join('\n');
const eligible=c=>c?.productKey==='elite'&&!!c?.assessmentData&&typeof c.userId==='string'&&!!c.userId&&typeof c.planId==='string'&&!!c.planId;
const first=c=>eligible(c)&&Number(c.day)===1&&!(c.completed||[]).length&&!(c.closures||[]).length&&c.cycleStatus!=='completed';
const key=c=>'spm_elite_welcome_seen_v1:'+c.userId+':'+c.planId;
const alreadySeen=(c,storage)=>{try{return storage?.getItem(key(c))==='1';}catch{return false;}};
const shouldOffer=(c,storage)=>first(c)&&!alreadySeen(c,storage);
const api={title,intro,rhythm,support,checkins,closing,narration,eligible,first,key,alreadySeen,shouldOffer};
if(typeof module==='object'&&module.exports){module.exports=api;return;}
if(root.SPM_ELITE_WELCOME)return;
let dialog=null,dialogScope='',onStart=null,trigger=null;
const context=()=>root.SPM_RESOURCE_CONTEXT?.();
const scope=c=>c?c.userId+':'+c.planId:'';
const storage=()=>{try{return root.localStorage;}catch{return null;}};
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
// The approved Control route illustration is reused without a new media file.
const route='<svg viewBox="0 0 320 76" aria-hidden="true"><path d="M22 48 C57 48 62 22 102 27 S146 57 188 39 S250 9 295 22" fill="none" stroke="#91b09e" stroke-width="2.5" stroke-linecap="round" stroke-dasharray="4 6"/><path d="M22 48 C57 48 62 22 102 27" fill="none" stroke="#d9bd83" stroke-width="3.4" stroke-linecap="round"/><circle cx="22" cy="48" r="10" fill="#d9bd83" fill-opacity=".16"/><circle cx="22" cy="48" r="5" fill="#dec38c" stroke="#fff1d2" stroke-width="1.8"/><circle cx="102" cy="27" r="3" fill="#92b4a0"/><circle cx="188" cy="39" r="3" fill="#92b4a0"/><path d="M295 31V9m0 1h15l-5 6 5 6h-15" stroke="#dec38c" fill="none" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/><text x="22" y="70" fill="#e2c68f" font-size="10" font-weight="700">DÍA 1</text><text x="295" y="53" text-anchor="end" fill="#d4e3d7" font-size="10">DÍA 28</text></svg>';
function close({seen=false,start=false}={}){
 if(!dialog)return;
 const c=context(),same=eligible(c)&&scope(c)===dialogScope,callback=onStart,old=dialog;
 if(seen&&same)try{storage()?.setItem(key(c),'1');}catch{}
 dialog=null;dialogScope='';onStart=null;
 root.SPM_CHECKPOINT_AUDIO?.stop(old);root.SPM_PRACTICE_AUDIO?.stop(old);
 if(old.open)old.close();old.remove();
 if(start&&same)callback?.();else if(trigger?.isConnected)trigger.focus();
 trigger=null;
}
function open({force=false,start}={}){
 const c=context();
 if(!eligible(c)||dialog||(!force&&!shouldOffer(c,storage()))||!document.body||document.querySelector('dialog[open]'))return false;
 trigger=document.activeElement;dialogScope=scope(c);onStart=typeof start==='function'?start:null;
 const d=document.createElement('dialog');dialog=d;d.className='spm-elite-welcome';d.setAttribute('aria-labelledby','elite-welcome-title');
 const audio=root.SPM_CHECKPOINT_AUDIO?.markup({text:narration,label:'Escuchar bienvenida'})||'';
 d.innerHTML='<div class="elite-welcome-inner"><header><div class="elite-welcome-brand">SPM <span>DIGITAL WELLNESS</span></div><small>TU RECORRIDO · 28 DÍAS</small><h1 id="elite-welcome-title">'+title+'</h1><div class="elite-welcome-route">'+route+'</div><p>'+intro+'</p></header><section class="elite-welcome-audio">'+audio+'</section><section class="elite-welcome-card"><h2>Tu práctica de hoy</h2><p>'+rhythm+'</p><div class="elite-welcome-focus">'+(c.assessmentData.route.motives||[]).map(key=>'<span>'+esc(({erection:'Firmeza',ejaculation:'Control',desire:'Deseo',confidence:'Confianza',wellbeing:'Conexión',lifestyle:'Bienestar'})[key]||key)+'</span>').join('')+'</div><p>'+support+'</p></section><section class="elite-welcome-card"><h2>Observa tu evolución</h2><div class="elite-welcome-milestones" aria-label="Días de seguimiento"><b>Evaluación inicial</b><span>·</span><b>Día 14</b><span>·</span><b>Día 28</b></div><p>'+esc(checkins)+'</p></section><footer><p>'+closing+'</p><button type="button" data-elite-welcome-start>Ver mi informe completo <span aria-hidden="true">→</span></button></footer></div>';
 d.querySelector('[data-elite-welcome-start]').onclick=()=>close({seen:true,start:true});
 d.addEventListener('cancel',event=>{event.preventDefault();close({seen:true,start:true});});
 document.body.append(d);root.SPM_CHECKPOINT_AUDIO?.bind(d);
 try{d.showModal();}catch{close();return false;}
 return true;
}
const style=document.createElement('style');style.textContent=`
.spm-elite-welcome{box-sizing:border-box;width:min(100%,620px);max-width:100%;height:100dvh;max-height:100dvh;margin:auto;padding:0;border:0;background:#10342f;color:#f2f5ed;overflow:auto;overscroll-behavior:contain}
.spm-elite-welcome::backdrop{background:#071e1bee}.elite-welcome-inner{box-sizing:border-box;max-width:590px;margin:auto;padding:clamp(22px,5vw,38px) clamp(18px,5vw,36px) calc(24px + env(safe-area-inset-bottom));display:grid;gap:14px}
.elite-welcome-inner header{text-align:center;padding-top:env(safe-area-inset-top)}.elite-welcome-brand{color:#e0c18a;font-size:29px;font-weight:800;letter-spacing:.035em;margin-bottom:22px}.elite-welcome-brand span{display:block;font-size:10px;letter-spacing:.2em;color:#d3ded5;font-weight:600;margin-top:2px}.elite-welcome-inner small{color:#ddc492;font-weight:650;font-size:11px;letter-spacing:.065em}
.elite-welcome-inner h1{margin:9px 0 14px;color:#fff;font-size:clamp(30px,7vw,42px);line-height:1.12;letter-spacing:-.025em}.elite-welcome-inner h2{margin:0 0 10px;color:#f0d6a4;font-size:20px;line-height:1.25}.elite-welcome-inner p{color:#e1ebe3;font-size:16px;line-height:1.55;margin:8px 0}.elite-welcome-card{padding:17px;border:1px solid #4e7166;border-radius:16px;background:#163d35}.elite-welcome-audio:empty{display:none}.elite-welcome-audio .spm-checkpoint-audio{margin:0}
.elite-welcome-focus{display:flex;flex-wrap:wrap;gap:8px;margin:14px 0}.elite-welcome-focus span{border:1px solid #638177;border-radius:9px;padding:9px 12px;background:#10332e;color:#f1f7ef;font-size:14px}.elite-welcome-route{max-width:320px;margin:2px auto 12px}.elite-welcome-route svg{display:block;width:100%;height:auto}.elite-welcome-milestones{display:flex;justify-content:space-between;align-items:center;gap:6px;color:#e4ca96;background:#10332e;border-radius:10px;padding:10px;font-size:13px}
.elite-welcome-inner footer{text-align:center}.elite-welcome-inner footer p{font-weight:650;color:#e6c993;font-size:17px;margin:2px 0 14px}.elite-welcome-inner [data-elite-welcome-start]{width:100%;min-height:54px;padding:12px;background:#d9bd83;color:#102e28;border:0;border-radius:13px;font:inherit;font-size:16px;font-weight:800;cursor:pointer}.elite-welcome-inner button:focus-visible{outline:3px solid #fff;outline-offset:4px}
@media(min-width:650px){.spm-elite-welcome{height:auto;max-height:94dvh;border:1px solid #718c7d;border-radius:22px}}`;
document.head.appendChild(style);
root.addEventListener('spm:session-change',()=>close());
root.addEventListener('spm:resourcecontext',()=>{if(dialog&&scope(context())!==dialogScope)close();});
root.SPM_ELITE_WELCOME={...api,shouldOffer:c=>shouldOffer(c,storage()),open,close};
})(typeof window==='undefined'?globalThis:window);
