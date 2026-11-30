import { useEffect, useRef, useState } from 'react';
import source from '@/assets/SPM_Respiracion_Lenny_Audio_Corregido.mp4.asset.json';
import poster from '@/assets/spm-final-demo-poster.jpg.asset.json';
import { FINAL_TRANSCRIPT } from '@/lib/final-demo-scenes';
import { claimPlayback, registerPlayback } from '@/lib/breath-playback';

export function FinalDeviceDemo() {
 const video=useRef<HTMLVideoElement>(null), owner=useRef({}), [failed,setFailed]=useState(false);
 useEffect(()=>{
  const element=video.current, pause=()=>element?.pause(), release=registerPlayback(owner.current,pause);
  const hide=()=>{if(document.hidden)pause();};
  document.addEventListener('visibilitychange',hide);window.addEventListener('pagehide',pause);
  return()=>{pause();release();document.removeEventListener('visibilitychange',hide);window.removeEventListener('pagehide',pause);};
 },[]);
 return <figure className="bl-video">
  <video ref={video} src={source.url} poster={poster.url} controls playsInline preload="metadata" className="!aspect-[512/910] max-h-[65vh]" aria-label="Respiración diafragmática · demostración original SPM"
   onPlay={()=>{claimPlayback(owner.current);setFailed(false);}} onError={()=>setFailed(true)} />
  {failed&&<div role="status"><p>No se pudo cargar el video. Puedes reintentar o leer la transcripción.</p><button type="button" className="bl-btn" onClick={()=>{setFailed(false);video.current?.load();}}>Reintentar video</button></div>}
  <figcaption>Respiración diafragmática · demostración original SPM</figcaption>
  <details className="px-4 pb-4 text-sm text-muted-foreground"><summary className="min-h-11 cursor-pointer content-center text-spm-gold">Transcripción del video</summary><p>{FINAL_TRANSCRIPT}</p></details>
 </figure>;
}
