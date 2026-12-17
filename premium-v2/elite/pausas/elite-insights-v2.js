(function (root) {
  'use strict';
  function plan(total) {
    if (total >= 40) return [1,2,3,4,5,6,7,8];
    if (total >= 32) return [1,2,3,4,5,6,8];
    if (total >= 24) return [1,2,3,4,6,8];
    if (total >= 16) return [1,2,3,5,8];
    return [1,2,5,8];
  }
  function controller(render, stop, warm) {
    const seen = new Set(), answered = new Set();
    let total=42, active=null, generation=0;
    function candidate(seq) {return seq.find(k=>k>Math.max(0,...seen)) }
    function prepare(){const k=candidate(plan(total)); if(k && !active)warm(k)}
    function snapshot(){return {version:1,answered:[...answered],seen:[...seen]}}
    function restore(s) {
      ++generation; active=null; stop(); seen.clear();answered.clear();
      if(s?.version===1){
        for(const k of (Array.isArray(s.seen)?s.seen:[]))if(Number.isInteger(k)&&k>=1&&k<=8)seen.add(k);
        for(const k of (Array.isArray(s.answered)?s.answered:[]))if(typeof k==='string'&&k.length<120)answered.add(k)
      }
      prepare()
    }
    function advance(questionId,next,ctx={}){
      if(active || typeof next!=='function')return;
      if(!questionId || typeof questionId!=='string'){next();return}
      answered.add(questionId);
      if(ctx.editing || seen.has(8)){next();return}
      total=Math.max(1,Math.floor(+ctx.total||answered.size));
      const seq=plan(total), k=ctx.isLast?8:candidate(seq);
      if(!k|| (!ctx.isLast&&(k===8||answered.size<Math.ceil(total*(seq.indexOf(k)+1)/seq.length)))){next();prepare();return}
      const turn=++generation;
      active=k;
      const done=()=>{
        if(turn!==generation||k!==active)return;
        active=null;seen.add(k);stop();next();prepare();
      };
      render(k,ctx.isLast?1:Math.min(.995,ctx.progress??answered.size/total),done);
    }
    return Object.freeze({advance,snapshot,restore,reset(){total=42;restore(null)}});
  }
  if (typeof module !== 'undefined' && module.exports) {module.exports={plan,controller};return;}
  const film=root.film;
  if (!film) return;
  const audioBase=new URL('audio/',document.currentScript.src);
  const audio=new Audio();
  audio.preload='auto';audio.setAttribute('playsinline','');audio.hidden=true;
  let view=null,track=0,frame=0,epoch=0,focus=null,prepared=false;
  const loaded=film.ready().then(()=>{prepared=true;paint()}).catch(()=>{if(view)view.fallback.hidden=false});
  function warm(k){
    if(track===k&&!audio.error)return;
    track=k;audio.src=new URL(film.items[k-1].file,audioBase).href;
    try{audio.load()}catch{}
  }
  function stop(){
    epoch++;cancelAnimationFrame(frame);
    if(!view)return;
    const v=view;view=null;
    audio.pause();try{audio.currentTime=0}catch{}
    v.dialog.close?.();v.dialog.remove();document.documentElement.classList.remove('insight-open');
    if(focus?.isConnected)focus.focus?.({preventScroll:true});
  }
  function duration(){return Number.isFinite(audio.duration)&&audio.duration>0?audio.duration:view.item.duration}
  function paint(){
    const v=view;if(!v||document.hidden)return;
    const length=duration(), t=audio.ended?length:Math.min(length,audio.currentTime||0);
    if(prepared && !v.failed){
      try{
        film.draw(v.ctx,v.item.n,Math.min(t,v.item.duration),false,v.progress);
        v.fallback.hidden=true;v.canvas.hidden=false
      }catch{v.canvas.hidden=true;v.fallback.hidden=false;v.failed=true}
    }
    v.seek.value=String(t/length*1000);
    v.seek.style.setProperty('--played',(t/length*100)+'%');
    v.seek.setAttribute('aria-valuetext',Math.round(t)+' de '+Math.round(length)+' segundos');
    const text='0:'+String(Math.max(0,Math.round(length-t))).padStart(2,'0');
    if(v.clock.textContent!==text)v.clock.textContent=text
  }
  function sync(){
    if(!view)return;
    const state=audio.ended?'replay':audio.paused?'play':'pause';
    view.button.dataset.state=state;
    view.button.setAttribute('aria-label',({play:'Reproducir audio',pause:'Pausar audio',replay:'Repetir audio'})[state]);
    paint()
  }
  function loop(){cancelAnimationFrame(frame);if(!view||audio.paused||audio.ended||document.hidden)return;const now=performance.now();if(!view.last||now-view.last>30){paint();view.last=now}frame=requestAnimationFrame(loop)}
  function note(msg){if(view){view.note.hidden=!msg;view.note.textContent=msg}}
  function start(){
    if(!view)return;
    const token=++epoch;note('');
    if(audio.error)warm(view.item.n);
    if(audio.ended||audio.currentTime>=duration()-.01)try{audio.currentTime=0}catch{}
    function failed(err){if(token!==epoch || !view || err?.name==='AbortError')return;sync();note(err?.name==='NotAllowedError'?'Toca reproducir para escuchar.':'Toca reproducir para volver a cargar el audio.')}
    try{audio.play()?.catch(failed)}catch(err){failed(err)}
  }
  audio.addEventListener('play',sync);
  audio.addEventListener('playing',()=>{note('');sync();loop()});
  audio.addEventListener('timeupdate',paint);audio.addEventListener('seeked',sync);
  audio.addEventListener('pause',()=>{cancelAnimationFrame(frame);sync()});
  audio.addEventListener('ended',sync);
  audio.addEventListener('error',()=>{if(view){note('Toca reproducir para volver a cargar el audio.');sync()}});
  document.addEventListener('visibilitychange',()=>{if(document.hidden)audio.pause();else sync()});
  root.addEventListener('pagehide',()=>audio.pause());
  function show(n,progress,done){
    const item=film.items[n-1];warm(n);
    focus=document.activeElement;
    const dialog=document.createElement('dialog');dialog.className='pauseScreen';dialog.setAttribute('aria-label',item.title);
    dialog.innerHTML='<div class="pauseStage"><canvas width="900" height="1600" aria-hidden="true" hidden></canvas><div class="pauseFallback"><b></b><span></span></div><p class="pauseNote" role="status" hidden></p><div class="pauseBar"><div class="pauseAudio"><button type="button" class="pauseToggle" aria-label="Reproducir audio" data-state="play"><svg viewBox="0 0 24 24" aria-hidden="true"><path class="iPlay" d="M6 3 21 12 6 21Z"/><path class="iPause" d="M5 4h5v16H5zm9 0h5v16h-5Z"/><path class="iReplay" d="M4 5v6h6M4 11a8 8 0 1 1 2 7" fill="none" stroke="currentColor" stroke-width="2.2"/></svg></button><input type="range" min="0" max="1000" step="1" value="0" aria-label="Posición del audio"><time></time></div><button type="button" class="pauseContinue"></button></div><span class="pauseSr"></span></div>';
    const pick=s=>dialog.querySelector(s);
    pick('.pauseFallback b').textContent=item.title;
    pick('.pauseFallback span').textContent=item.audio;
    pick('.pauseSr').textContent=item.audio;
    const next=pick('.pauseContinue');
    next.textContent=n===8?'Revisar respuestas':'Continuar';
    const canvas=pick('canvas');
    const v=view={dialog,item,progress,canvas,ctx:canvas.getContext('2d',{alpha:false}),button:pick('.pauseToggle'),seek:pick('input'),clock:pick('time'),note:pick('.pauseNote'),fallback:pick('.pauseFallback')};
    v.button.onclick=()=>{if(audio.paused||audio.ended)start();else{++epoch;audio.pause()}};
    v.seek.oninput=()=>{try{audio.currentTime=duration()*Number(v.seek.value)/1000;paint()}catch{}};
    next.onclick=()=>{next.disabled=true;done()};
    dialog.addEventListener('cancel',event=>event.preventDefault());
    document.body.append(dialog);document.documentElement.classList.add('insight-open');
    if(dialog.showModal)dialog.showModal();else dialog.setAttribute('open','');
    v.button.focus({preventScroll:true});start();sync()
  }
  root.SPM_ELITE_INSIGHTS=controller(show,stop,warm);
})(globalThis);
