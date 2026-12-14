(()=>{
'use strict';
// The same approved insights are also opened from nested product entries.
const insightScript=document.currentScript||document.querySelector('script[data-spm-insight-audio]');
const recordedAutoplay=insightScript?.dataset.spmInsightAudio==='recorded-autoplay';
const resourceBase=new URL('.',insightScript?.src||new URL('/premium-v2/evaluation-refresh-v1.js',window.location.href));
const resource=path=>new URL(path,resourceBase).href;
const MOMENTS=[
{at:4,n:1,es:{k:'INSIGHT 1 DE 4',t:'Tu patrón empieza a tomar forma.',b:'No estamos mirando una respuesta aislada. Estamos conectando señales para entender qué áreas merecen mayor atención.',micro:'Tus respuestas orientan las áreas que puedes explorar.'},en:{k:'INSIGHT 1 OF 4',t:'Your Performance Starts in Your Mind',b:'Confidence, focus and control are not just mental — they directly influence your sexual performance. When you manage stress and train your mindset, your body responds.',micro:'A calmer mind builds a stronger you.'}},
{at:8,n:2,es:{k:'INSIGHT 2 DE 4',t:'Lo que ocurre fuera también cuenta.',b:'Sueño, estrés, actividad física y salud general pueden influir en distintos componentes de tu rendimiento.',micro:'Lo que registres ayuda a elegir qué hábitos y recursos revisar.'},en:{k:'INSIGHT 2 OF 4',t:'Better Blood Flow, Better Performance',b:'Healthy circulation is key to stronger erections, greater stamina and a more satisfying response. Exercise, breathing and healthy habits can naturally support blood flow and sexual response.',micro:'Your body performs better when it flows.'}},
{at:12,n:3,es:{k:'INSIGHT 3 DE 4',t:'Tus respuestas orientan la ruta.',b:'SPM usa tus respuestas para seleccionar una ruta y recursos según las áreas que aparecen como prioritarias en tu evaluación.',micro:'La ruta parte de la información que registraste.'},en:{k:'INSIGHT 3 OF 4',t:'Less Anxiety, More Connection',b:'When you reduce anxiety and stay present, you can enjoy intimacy more, feel more secure and connect more deeply with your partner. Regulation techniques help you stay in control when it matters most.',micro:'Calm leads to control. Control leads to freedom.'}},
{at:16,n:4,es:{k:'INSIGHT 4 DE 4',t:'Tu Performance Map™ está casi listo.',b:'Estamos conectando las piezas para mostrarte tu punto de partida y las áreas que conviene fortalecer.',micro:'El mapa resume las respuestas disponibles y orienta qué puedes trabajar.'},en:{k:'INSIGHT 4 OF 4',t:'Small Changes Create Big Results',b:'Better sleep, regular exercise, healthy nutrition and consistent habits can significantly improve sexual performance and overall well-being. You do not need to be perfect — just consistent.',micro:'Consistency today creates a stronger tomorrow.'}}
];
const IMAGES={es:{1:'assets/insights/insight-1-es.png?v=20260912b',2:'assets/insights/insight-2-es.png?v=20260912b',3:'assets/insights/insight-3-es.png?v=20260912b',4:'assets/insights/insight-4-es.png?v=20260912b'},en:{1:'assets/insights/insight-1-en.png?v=20260912b',2:'assets/insights/insight-2-en.png?v=20260912b',3:'assets/insights/insight-3-en.png?v=20260912b',4:'assets/insights/insight-4-en.png?v=20260912b'}};
const seen=new Set(),answered=new Set();let layer=null,player=null,audioTimer=null,returnFocus=null,onContinue=null;
// One media element survives all four cards. The next recording loads while
// the person answers the next questions, without waiting inside the Play gesture.
const recording=recordedAutoplay?new Audio():null;
const warmedImages=new Map();
if(recording){recording.preload='auto';recording.playsInline=true;recording.hidden=true;recording.className='spmInsightAudio';recording.setAttribute('aria-hidden','true');recording.setAttribute('playsinline','');}
function lang(){const v=((recordedAutoplay&&document.documentElement.lang)||window.SPM_LANG||localStorage.getItem('spm_lang')||document.documentElement.lang||'es').toLowerCase();return v.startsWith('en')?'en':'es'}
function tx(es,en){return lang()==='en'?en:es}
function warmImage(n){
 if(!recordedAutoplay)return;
 const path=IMAGES[lang()]?.[n];if(!path)return;
 const src=resource(path);if(warmedImages.has(src))return;
 const img=new Image();img.decoding='async';img.src=src;warmedImages.set(src,img);
}
function prepareRecording(n){
 if(!recording)return null;
 const path=window.SPM_INSIGHT_AUDIO?.[lang()]?.[n];if(!path)return null;
 const src=resource(path);
 if(recording.src!==src||recording.error){recording.src=src;recording.load();}
 warmImage(n);return recording;
}
function prepareNext(){if(recordedAutoplay){const next=MOMENTS.find(x=>!seen.has(x.n));if(next)prepareRecording(next.n);}}
function addCSS(){if(document.getElementById('spmRefreshCSS'))return;const s=document.createElement('style');s.id='spmRefreshCSS';s.textContent=`
.spmRefresh{position:fixed;inset:0;z-index:99999;box-sizing:border-box;height:100vh;height:100dvh;background:#041318;display:flex;align-items:center;justify-content:center;color:#f7fbfb;overflow:hidden;padding:env(safe-area-inset-top) 0 env(safe-area-inset-bottom)}
.spmPosterWrap{position:relative;width:min(100%,520px);height:100%;max-height:100%;margin:auto;background:#071c22;box-shadow:0 24px 90px rgba(0,0,0,.55);display:flex;flex-direction:column;overflow:hidden}.spmPosterViewport{flex:1;min-height:0;overflow:auto;overscroll-behavior:contain;touch-action:pan-y pinch-zoom;display:flex;flex-direction:column}.spmPosterMedia{position:relative;flex:0 0 auto;width:100%;margin:auto 0}
.spmPoster{display:block;width:100%;height:auto;min-height:1px}.spmPosterPlay{position:absolute;z-index:4;border:0;background:transparent;color:transparent;cursor:pointer;-webkit-tap-highlight-color:transparent;touch-action:manipulation;left:9%;top:76%;width:20%;height:10%;border-radius:50%}.spmPosterWrap[data-insight="1"][data-lang="es"] .spmPosterPlay{left:20%;top:75%;width:15%;height:10%}
.spmRecordedInsight .spmPosterPlay,.spmRecordedInsight .spmPosterWrap[data-insight="1"][data-lang="es"] .spmPosterPlay{left:8%;top:75%;width:84%;height:13%;border-radius:18px}
.spmPosterControls{flex:0 0 auto;position:relative;z-index:5;padding:14px 16px 12px;background:#08252c;border-top:1px solid #79cabb55;box-shadow:0 -8px 28px #04131866}.spmPosterActions{display:grid;grid-template-columns:minmax(96px,1fr) minmax(0,2fr);gap:10px}.spmPosterActions button{position:static;min-height:56px;border-radius:15px;font:850 15px/1.2 system-ui,-apple-system,Segoe UI,sans-serif;padding:12px 10px;cursor:pointer;touch-action:manipulation}.spmInsightListen{border:1px solid #70bdad;background:#12363d;color:#dcfff4}.spmPosterContinue{border:0;background:#93e4cf;color:#06252a}.spmPosterActions button:focus-visible{outline:3px solid white;outline-offset:2px}.spmPosterHint{margin:9px 0 0;color:#a6c9c5;text-align:center;font:400 11px/1.4 system-ui,-apple-system,Segoe UI,sans-serif}.spmPosterState{min-height:14px;margin-top:5px;text-align:center;font:700 11px/1.3 system-ui,-apple-system,Segoe UI,sans-serif;color:#a3eedb}
.spmEnglishCard{width:min(560px,100%);min-height:100vh;box-sizing:border-box;background:linear-gradient(180deg,#08273a 0,#061b2a 50%,#04131d 100%);padding:28px 22px 34px;display:flex;flex-direction:column;justify-content:center}.spmEnglishHero{min-height:360px;border-radius:26px;background:linear-gradient(180deg,rgba(3,20,32,.08),rgba(3,20,32,.9)),url('${resource('spm-mountain-refresh-bg.svg')}') center/cover no-repeat;padding:24px;display:flex;flex-direction:column;justify-content:flex-end;border:1px solid rgba(54,205,244,.25);box-shadow:inset 0 0 70px rgba(0,0,0,.2)}.spmEnglishTag{display:inline-flex;align-self:flex-start;padding:8px 12px;border-radius:99px;background:#38c9f2;color:#031a29;font:950 12px system-ui;letter-spacing:.07em}.spmEnglishCard h2{font:850 39px/1.02 system-ui,-apple-system,Segoe UI,sans-serif;letter-spacing:-.04em;margin:18px 0 12px}.spmEnglishCard p{font:400 17px/1.5 system-ui;color:#dce9f0;margin:0}.spmEnglishMicro{margin-top:18px;border-left:3px solid #38c9f2;background:rgba(56,201,242,.08);padding:14px;border-radius:0 14px 14px 0;color:#c6dce7;font:750 14px/1.45 system-ui;font-style:italic}.spmEnglishActions{display:grid;grid-template-columns:1fr 58px;gap:10px;margin-top:22px}.spmEnglishActions button{min-height:54px;border-radius:16px;font:900 15px system-ui}.spmEnglishContinue{border:0;background:linear-gradient(90deg,#0f76a9,#20bde9);color:white}.spmEnglishListen{border:1px solid rgba(56,201,242,.5);background:#082b40;color:#55d7fa}.spmEnglishState{min-height:18px;margin-top:9px;color:#69d9f7;font:700 11px/1.3 system-ui}@media(min-width:620px){.spmRefresh{padding:24px}.spmPosterWrap,.spmEnglishCard{border-radius:28px;overflow:hidden;min-height:auto}}
`;document.head.appendChild(s)}
function cancelAudioTimer(){if(audioTimer){clearTimeout(audioTimer);audioTimer=null}}
function audioButtons(playing){layer?.querySelectorAll('.spmInsightListen,.spmEnglishListen').forEach(btn=>{btn.textContent=playing?tx('■ Detener','■ Stop'):tx('▶ Escuchar','▶ Listen');btn.setAttribute('aria-pressed',String(playing))})}
function stopAudio(){
 const previous=player;player=null;
 if(recording){
  recording.onplaying=recording.onwaiting=recording.onended=recording.onerror=null;
  recording.pause();try{recording.currentTime=0}catch(e){}
 }else if(previous)window.SPM_VOICE?.cancel();
 audioButtons(false);
}
function playRecording(n,state){
 const host=layer;if(!host)return;
 stopAudio();const media=prepareRecording(n);
 if(!media){state.textContent=tx('No pudimos cargar el audio. Pulsa Escuchar para reintentar.','Audio could not load. Tap Listen to retry.');return;}
 host.appendChild(media);
 const record={media,phase:'loading'};player=record;
 const active=()=>player===record&&layer===host;
 const status=(phase,text)=>{if(!active())return;record.phase=phase;host.dataset.audioState=phase;state.textContent=text;};
 const playing=()=>{if(!active())return;status('playing',tx('Reproduciendo el insight.','Playing the insight.'));audioButtons(true);};
 const fail=error=>{
  if(!active())return;
  const blocked=error?.name==='NotAllowedError';
  status(blocked?'blocked':'error',blocked?tx('Pulsa Escuchar para iniciar el audio.','Tap Listen to start the audio.'):tx('No pudimos cargar el audio. Pulsa Escuchar para reintentar.','Audio could not load. Tap Listen to retry.'));
  player=null;media.pause();audioButtons(false);
 };
 media.onplaying=playing;
 media.onwaiting=()=>{if(!active())return;status('loading',tx('Cargando el audio…','Loading audio…'));audioButtons(false);};
 media.onended=()=>{if(!active())return;status('ended',tx('Insight finalizado. Continúa cuando quieras.','Insight finished. Continue when you are ready.'));player=null;audioButtons(false);};
 media.onerror=()=>fail(media.error);
 status('loading',tx('Preparando el audio…','Preparing audio…'));
 // This call must stay synchronous with the valid Next/Play click. Waiting for
 // a timer or canplay event first loses the direct gesture on some browsers.
 try{const pending=media.play();if(pending?.then)pending.then(()=>{if(active()&&!media.paused)playing();},fail);}catch(error){fail(error);}
}
function play(n,btn,state){
 if(recordedAutoplay){playRecording(n,state);return;}
 cancelAudioTimer();const host=layer;if(!host)return;stopAudio();
 const moment=MOMENTS.find(item=>item.n===n),copy=moment?.[lang()];if(!copy)return;
 const text=[copy.t,copy.b,copy.micro].join(' '),record={};player=record;
 if(!window.SPM_VOICE){state.textContent=tx('Voz no disponible. Puedes leer el mensaje y continuar.','Voice unavailable. Read the message and continue.');return;}
 window.SPM_VOICE.listen(text,{owner:host,lang:lang()==='en'?'en-US':'es-CO',onstate:({state:phase,message})=>{if(player!==record||layer!==host)return;audioButtons(phase==='playing'||phase==='preparing');state.textContent=message||tx('Puedes continuar cuando quieras.','Continue whenever you are ready.');},onend:()=>{if(player===record){player=null;audioButtons(false);}},oncancel:()=>{if(player===record){player=null;audioButtons(false);}}});
}
function close(advance=true){const next=onContinue;onContinue=null;cancelAudioTimer();stopAudio();layer?.remove();layer=null;const focus=returnFocus;returnFocus=null;if(focus?.isConnected)focus.focus?.({preventScroll:true});if(advance&&next)next();if(advance)prepareNext();}
function showPoster(x,img){
 const language=lang(),isEn=language==='en',copy=isEn?x.en:x.es;returnFocus=document.activeElement;layer=document.createElement('div');layer.className='spmRefresh'+(recordedAutoplay?' spmRecordedInsight':'');
 layer.innerHTML=`<section class="spmPosterWrap" data-insight="${x.n}" data-lang="${language}" role="dialog" aria-modal="true" aria-label="SPM Insight ${x.n}"><div class="spmPosterViewport"><div class="spmPosterMedia"><img class="spmPoster" src="${img}" alt="${copy.t}"><button class="spmPosterPlay" type="button" aria-hidden="true" tabindex="-1">Audio</button></div></div><div class="spmPosterControls"><div class="spmPosterActions"><button class="spmInsightListen" type="button" aria-label="${isEn?'Play or stop message':'Escuchar o detener mensaje'}" aria-pressed="false">${isEn?'▶ Listen':'▶ Escuchar'}</button><button class="spmPosterContinue" type="button" aria-label="${isEn?'Continue my assessment':'Continuar mi evaluación'}">${isEn?'Continue →':'Continuar →'}</button></div><p class="spmPosterHint">${isEn?'Listen if you wish, or continue when ready.':'Escucha si lo deseas y continúa cuando quieras.'}</p><details><summary>${isEn?'Read message':'Leer mensaje'}</summary><p>${copy.t} ${copy.b} ${copy.micro}</p></details><div class="spmPosterState" aria-live="polite"></div></div></section>`;
 document.body.appendChild(layer);const host=layer,state=host.querySelector('.spmPosterState');
 const toggle=e=>{e.preventDefault();e.stopPropagation();cancelAudioTimer();if(player&&(!recordedAutoplay||player.phase==='playing')){stopAudio();host.dataset.audioState='paused';state.textContent=tx('Audio detenido. Puedes continuar cuando quieras.','Audio stopped. Continue whenever you are ready.')}else play(x.n,null,state)};
 host.querySelector('.spmPosterPlay').onclick=toggle;host.querySelector('.spmInsightListen').onclick=toggle;host.querySelector('.spmPosterContinue').onclick=()=>close(true);
 let pointer=null;host.addEventListener('pointerdown',e=>{pointer={x:e.clientX,y:e.clientY}});
 host.addEventListener('click',e=>{if(recordedAutoplay||e.target.closest('button,a,input,select,textarea,audio,video,details,summary'))return;if(pointer&&Math.hypot(e.clientX-pointer.x,e.clientY-pointer.y)>12){pointer=null;return}pointer=null;e.preventDefault();e.stopPropagation();close()});
 host.addEventListener('keydown',e=>{if(e.key==='Escape'){e.preventDefault();close()}});
 host.querySelector('.spmPosterContinue').focus({preventScroll:true});
 if(recordedAutoplay){host.querySelector('.spmPosterHint').textContent=tx('El audio comienza al entrar. Continúa cuando quieras.','Audio starts when you enter. Continue when you are ready.');play(x.n,null,state);warmImage(x.n+1);}
}
function showEnglish(x){const z=x.en;layer=document.createElement('div');layer.className='spmRefresh';layer.innerHTML=`<section class="spmEnglishCard" role="dialog" aria-modal="true" aria-label="SPM Insight ${x.n}"><div class="spmEnglishHero"><span class="spmEnglishTag">${z.k}</span><h2>${z.t}</h2><p>${z.b}</p></div><div class="spmEnglishMicro">“${z.micro}”</div><div class="spmEnglishActions"><button class="spmEnglishContinue" type="button">Continue my assessment</button><button class="spmEnglishListen" type="button" aria-label="Play or stop message">▶</button></div><div class="spmEnglishState" aria-live="polite"></div></section>`;document.body.appendChild(layer);const btn=layer.querySelector('.spmEnglishListen'),state=layer.querySelector('.spmEnglishState');btn.onclick=()=>{if(player){stopAudio();btn.textContent='▶';state.textContent='Audio stopped.'}else play(x.n,btn,state)};layer.querySelector('.spmEnglishContinue').onclick=close;}
function show(x){addCSS();const img=IMAGES[lang()]?.[x.n]||'';if(img)showPoster(x,resource(img));else showEnglish(x)}
// Progress is driven by validated Next actions, never by polling a rendered counter.
window.SPM_INSIGHT_FLOW={
 reset(){close(false);seen.clear();answered.clear();prepareNext()},
 restore(saved){
  close(false);seen.clear();answered.clear();
  if(saved?.version!==1){prepareNext();return;}
  for(const id of Array.isArray(saved.answered)?saved.answered:[])if(typeof id==='string'&&id.length<120)answered.add(id);
  for(const n of Array.isArray(saved.seen)?saved.seen:[])if(MOMENTS.some(x=>x.n===n))seen.add(n);
  prepareNext();
 },
 snapshot(){return {version:1,answered:[...answered],seen:[...seen]}},
 advance(questionId,next){
  if(layer||document.querySelector('.spmJourney,.spmGate'))return;
  answered.add(questionId);
  const item=MOMENTS.find(x=>answered.size>=x.at&&!seen.has(x.n));
  if(!item){next();return}
  onContinue=()=>{seen.add(item.n);next()};show(item);
 }
};
window.SPM_INSIGHTS_PREVIEW={open(n){if(onContinue)return;const item=MOMENTS.find(x=>x.n===Number(n));if(!item)return;close(false);show(item)},close:()=>close(false)};
window.addEventListener('spm:languagechange',()=>{
 if(!layer)return;
 const n=Number(layer.querySelector('[data-insight]')?.dataset.insight),item=MOMENTS.find(x=>x.n===n),next=onContinue;
 close(false);if(item){onContinue=next;show(item)}
});
prepareNext();
})();
