(()=>{'use strict';
if(window.SPM_RECOVERY_AUDIO_CONTROLLER_V10)return;
window.SPM_RECOVERY_AUDIO_CONTROLLER_V10=true;
window.SPM_RECOVERY_AUDIO_CONTROLLER_V9=true;window.SPM_RECOVERY_AUDIO_CONTROLLER_V8=true;window.SPM_RECOVERY_AUDIO_CONTROLLER_V7=true;
let root=null,audio=null,video=null,cleanup=null,run=0,paused=false,index=-1;
const en=r=>/Listen to story|CASE|HE /i.test((r?.querySelector('.spm-v4-play')?.textContent||'')+' '+(r?.querySelector('.spm-v4-head')?.textContent||''));
const text=(r,es,english)=>en(r)?english:es;
function status(r,message){const s=r?.querySelector('.spm-v4-status');if(s)s.textContent=message;}
function wave(r,on){r?.querySelector('.spm-v4-wave')?.classList.toggle('playing',on);}
function label(r,resume=false){const b=r?.querySelector('.spm-v4-pause');if(b)b.textContent=resume?text(r,'Reanudar audio','Resume audio'):text(r,'Pausar audio','Pause audio');}
function stopVisual(){if(video){try{video.pause();}catch{}video=null;}}
function stop(){run++;const old=root,a=audio;root=null;audio=null;paused=false;index=-1;if(cleanup){cleanup();cleanup=null;}try{a?.pause();}catch{}stopVisual();wave(old,false);label(old);}
function show(r,cards,i){index=i;cards.forEach((c,n)=>c.classList.toggle('active',n===i));const card=cards[i];card?.scrollIntoView?.({behavior:'smooth',block:'nearest',inline:'center'});stopVisual();const v=card?.querySelector('video');if(v&&!paused){v.muted=true;v.defaultMuted=true;v.volume=0;v.loop=true;video=v;try{v.play()?.catch(()=>{});}catch{}}const doctor=card?.classList.contains('doctor');status(r,text(r,(doctor?'Doctora SPM':'Paciente')+': reproduciendo…',(doctor?'Doctor SPM':'Patient')+': playing original Spanish audio…'));}
function play(r){
 stop();if(!r?.isConnected)return;
 const entry=window.SPM_RECOVERY_STORY_AUDIO?.[r.dataset.spmPatientScenario],cards=[...r.querySelectorAll('.spm-v4-card')];
 if(!entry?.src||!Array.isArray(entry.cues)||entry.cues.length!==cards.length||cards.length!==4){status(r,text(r,'No se encontró la grabación original. Puedes leer la historia y reintentar.','Original recording unavailable. Read the story or retry.'));return;}
 window.SPM_VOICE?.cancel();window.SPM_PRACTICE_AUDIO?.stop();window.SPM_PROGRAM_VIDEOS?.pause();
 root=r;const token=run;let a=r.querySelector('audio.spm-recovery-story-audio');
 if(!a){a=document.createElement('audio');a.className='spm-recovery-story-audio';a.hidden=true;a.preload='metadata';r.appendChild(a);}
 if(a.getAttribute('src')!==entry.src)a.src=entry.src;
 audio=a;a.muted=false;a.defaultMuted=false;a.volume=1;a.playbackRate=1;
 const valid=()=>token===run&&root===r&&audio===a&&r.isConnected;
 const fail=()=>{if(!valid())return;stop();status(r,text(r,'No se pudo reproducir la grabación original. Pulsa Escuchar historia para reintentar o lee las escenas.','Original recording could not play. Retry or read the story.'));};
 const update=(force=false)=>{if(!valid()||paused)return;let i=0;for(let n=1;n<entry.cues.length;n++)if(a.currentTime>=entry.cues[n])i=n;if(force||index!==i)show(r,cards,i);};
 const progress=()=>update(),playing=()=>{if(!valid())return;paused=false;label(r);wave(r,true);update(true);};
 const pause=()=>{if(!valid()||a.ended)return;paused=true;stopVisual();wave(r,false);label(r,true);status(r,text(r,'Audio en pausa.','Audio paused.'));};
 const ended=()=>{if(!valid())return;stop();status(r,text(r,'Historia finalizada. Puedes escucharla nuevamente cuando quieras.','Story finished. You can listen again.'));};
 const listeners={timeupdate:progress,playing,pause,ended,error:fail};
 for(const [event,fn] of Object.entries(listeners))a.addEventListener(event,fn);
 cleanup=()=>{for(const [event,fn] of Object.entries(listeners))a.removeEventListener(event,fn);};
 status(r,text(r,'Preparando la grabación original…','Preparing original Spanish audio; translated text is below.'));label(r);
 try{a.currentTime=0;a.play()?.catch(fail);}catch{fail();}
}
function toggle(r){if(root!==r||!audio)return;const a=audio,token=run;if(!paused){paused=true;a.pause();stopVisual();wave(r,false);label(r,true);status(r,text(r,'Audio en pausa.','Audio paused.'));return;}paused=false;label(r);const fail=()=>{if(token!==run)return;stop();status(r,text(r,'No se pudo reanudar la grabación. Pulsa Escuchar historia para reintentar.','Could not resume. Retry the story.'));};try{a.play()?.catch(fail);}catch{fail();}}
document.addEventListener('click',e=>{const p=e.target.closest?.('.spm-v4-play'),q=e.target.closest?.('.spm-v4-pause');if(p){e.preventDefault();e.stopImmediatePropagation();play(p.closest('.spm-v4'));return;}if(q){e.preventDefault();e.stopImmediatePropagation();toggle(q.closest('.spm-v4'));return;}if(e.target.closest?.('[data-scenario],[data-sr-close]'))stop();},true);
for(const event of ['pagehide','spm:session-change','spm:resourcecontext','spm:day-change','popstate'])window.addEventListener(event,stop);
document.addEventListener('visibilitychange',()=>{if(document.hidden)stop();});
document.addEventListener('close',e=>{if(root?.closest('dialog')===e.target)stop();},true);
document.addEventListener('play',e=>{if(audio&&e.target!==audio&&e.target?.matches?.('audio,video')&&!e.target.muted&&e.target.volume!==0)stop();},true);
new MutationObserver(()=>{if(root&&!root.isConnected)stop();}).observe(document.documentElement,{childList:true,subtree:true});
window.SPM_RECOVERY_AUDIO={play,toggle,stop};
})();
