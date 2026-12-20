/* Read-only commercial motion. These short excerpts show the interface, not lessons:
   no real session, practice input, patient information, audio, or saved progress. */
const frames = [...document.querySelectorAll('[data-commercial-reel]')];
const visible = new Set();
const animationState = new WeakMap();
const colors = ['#14976e','#1aa580','#31b68e','#50bd94','#8ac86c','#d5d866','#f7d25f','#f3b94e','#ed8153','#e95b4c'];
const pos = (i,radius) => [150 + radius*Math.cos((180-i*18)*Math.PI/180),151-radius*Math.sin((180-i*18)*Math.PI/180)];
const dial = (frame) => {
  const container=frame.querySelector('[data-gauge-dial]');
  if (!container) return;
  const arcs=colors.map((color,i)=>{
    const [x1,y1]=pos(i,113),[x2,y2]=pos(i+1,113);
    return '<path d="M'+x1+' '+y1+' A113 113 0 0 1 '+x2+' '+y2+'" stroke="'+color+'" stroke-width="27" fill="none"/>';
  }).join('');
  const labels=Array.from({length:11},(_,i)=>{
    const [x,y]=pos(i,139);
    return '<text x="'+x+'" y="'+(y+5)+'" fill="'+(i>=8?'#aa3229':'#0d615d')+'" font-size="12.5" font-weight="800" text-anchor="middle">'+i+'</text>';
  }).join('');
  container.innerHTML='<svg viewBox="0 0 300 178" aria-hidden="true">'+arcs+labels+'<line data-gauge-needle x1="150" y1="151" x2="150" y2="58" stroke="#0f2e4f" stroke-width="5.5" stroke-linecap="round"/><circle cx="150" cy="151" r="11" fill="#d1a650" stroke="#fff" stroke-width="3"/></svg>';
};
const setText=(frame,selector,value)=>{
  const el=frame.querySelector(selector);
  if(el && el.textContent!==value)el.textContent=value;
};
const pauseVideo=frame=>{const v=frame.querySelector('video');if(v&&!v.paused)v.pause()};
function playVideo(frame,run,cycle){
  const video=frame.querySelector('video');if(!video)return;
  const state=animationState.get(frame);
  if(state.cycle!==cycle){
    state.cycle=cycle;
    if(video.readyState>0)video.currentTime=0;
  }
  if(run){
    if(video.paused&&!state.playing&&!video.ended){
      state.playing=true;
      let task;
      try{task=video.play()}catch{state.playing=false;return}
      Promise.resolve(task).catch(()=>{}).finally(()=>{state.playing=false;if(document.hidden||!visible.has(frame))pauseVideo(frame)});
    }
  }else pauseVideo(frame);
}
function draw(frame,ms,run){
  const type=frame.dataset.commercialReel;
  const period=type==='pelvic'?4800:type==='story'?9600:type==='breath'?7600:7200;
  const cycle=Math.floor(ms/period),t=ms%period;
  const isPaused=(type==='breath'||type==='control') && t>=2800 && t<4100;
  const shown=t<2800?t:t<4100?2800:t-1300;
  const sec=18+Math.floor(shown/1000);
  const elapsed='00:'+String(sec).padStart(2,'0');
  frame.dataset.paused=String(isPaused);
  if(type==='story'){
    playVideo(frame,run,cycle);
    const video=frame.querySelector('video');
    const turn=Math.min(3,Math.floor((video?.currentTime||0)/2.4));
    setText(frame,'[data-story-speaker]',['Él cuenta','Dra. SPM responde','Él pregunta','Dra. SPM orienta'][turn]);
    for(const beat of frame.querySelectorAll('[data-story-beat]')) beat.dataset.active=String(Number(beat.dataset.storyBeat)===turn);
  }else if(type==='control'){
    const n=5+Math.min(2,Math.floor(Math.min(shown,3700)/1400));
    const needle=frame.querySelector('[data-gauge-needle]');
    const [x,y]=pos(n,95);
    needle?.setAttribute('x2',String(x));needle?.setAttribute('y2',String(y));
    setText(frame,'[data-control-level]',n+'/10');
    setText(frame,'[data-reel-clock]',elapsed);
    setText(frame,'[data-reel-state]',isPaused?'En pausa':'En curso');
  }else if(type==='breath'){
    setText(frame,'[data-reel-clock]',elapsed);
    setText(frame,'[data-reel-state]',isPaused?'En pausa':'En curso');
    const halo=frame.querySelector('[data-breath-halo]');
    halo?.style.setProperty('--halo-scale',String(.72+.25*Math.sin(Math.min(shown,5900)/5900*Math.PI)));
    frame.style.setProperty('--reel-progress',(32+shown/6300*16)+'%');
    playVideo(frame,run&&!isPaused,cycle);
  }else if(type==='pelvic'){
    frame.style.setProperty('--reel-progress',(31+t/period*13)+'%');
    playVideo(frame,run,cycle);
  }
}
frames.forEach(frame=>{
  animationState.set(frame,{start:null,cycle:-1,playing:false});
  dial(frame);draw(frame,0,false);
});
function stopAll(){
  frames.forEach(frame=>{pauseVideo(frame);const state=animationState.get(frame);state.start=null;state.cycle=-1;});
}
function render(now){
  if(!document.hidden){
    for(const frame of visible){
      const state=animationState.get(frame);
      if(state.start===null)state.start=now;
      draw(frame,now-state.start,true);
    }
  }
  requestAnimationFrame(render);
}
if('IntersectionObserver' in window){
  const observer=new IntersectionObserver(entries=>{
    entries.forEach(entry=>{
      const f=entry.target,state=animationState.get(f);
      if(entry.isIntersecting){visible.add(f);state.start=null}
      else{visible.delete(f);pauseVideo(f);state.start=null;state.cycle=-1}
    });
  },{threshold:.18});
  frames.forEach(f=>observer.observe(f));
}else{
  // Start the automatic commercial previews in browsers without viewport observation.
  frames.forEach(f=>visible.add(f));
}
document.addEventListener('visibilitychange',()=>{if(document.hidden)stopAll()});
window.addEventListener('pagehide',stopAll);
requestAnimationFrame(render);

// The floating CTA appears only after the initial purchase button has
// passed the top of the viewport, and hands off at the final purchase button. Eligibility and checkout itself remain in the landing controller.
const stickyPurchase = document.querySelector('.ec-purchase-sticky');
const finalPurchase = document.querySelector('[data-final-purchase]');
if(stickyPurchase && finalPurchase){
  let queued=false;
  const update=()=>{
    queued=false;
    let finalVisible=false, initialPassed=false;
    const initialPurchase=document.querySelector('[data-report-container] [data-report-action="continue"]');
    if(!stickyPurchase.hidden && !finalPurchase.hidden &&
       !finalPurchase.disabled && stickyPurchase.getClientRects().length &&
       finalPurchase.getClientRects().length){
      const rect=finalPurchase.getBoundingClientRect();
      const bar=stickyPurchase.getBoundingClientRect();
      const initial=initialPurchase?.getBoundingClientRect();
      initialPassed=Boolean(initial&&initial.height>0&&initial.bottom<=0);
      finalVisible=rect.height>0&&rect.bottom<=bar.top-8;
    }
    stickyPurchase.dataset.initialPassed=String(initialPassed);
    stickyPurchase.dataset.finalVisible=String(finalVisible);
  };
  const schedule=()=>{
    if(!queued){queued=true;requestAnimationFrame(update);}
  };
  window.addEventListener('scroll',schedule,{passive:true});
  window.addEventListener('resize',schedule,{passive:true});
  window.visualViewport?.addEventListener('resize',schedule,{passive:true});
  stickyPurchase.addEventListener('focusout',schedule);
  if('MutationObserver' in window){
    const observer=new MutationObserver(schedule);
    for(const el of [stickyPurchase,finalPurchase,finalPurchase.closest('[data-offer]'),document.querySelector('[data-free-page]')]){
      if(el)observer.observe(el,{attributes:true,attributeFilter:['hidden','disabled']});
    }
  }
  if('ResizeObserver' in window){
    const observer=new ResizeObserver(schedule);
    observer.observe(document.querySelector('[data-elite-landing]')||document.body);
    observer.observe(stickyPurchase);
    observer.observe(finalPurchase);
  }
  schedule();
}

// Start the two pulses only when the visitor reaches the commercial section.
const helpRow = document.querySelector('[data-commercial] .spm-help-row');
if (helpRow) {
  const root = helpRow.closest('[data-elite-landing]');
  const reveal = () => {
    if (root?.getAttribute('aria-busy') === 'true') return;
    ready?.disconnect();
    if (!('IntersectionObserver' in window)) {
      helpRow.classList.add('is-seen');
      return;
    }
    const seen = new IntersectionObserver(entries => {
      if (!entries.some(entry => entry.isIntersecting && entry.intersectionRatio >= .95)) return;
      seen.disconnect();
      helpRow.classList.add('is-seen');
    }, { threshold: .95, rootMargin: '0px 0px -112px 0px' });
    seen.observe(helpRow);
  };
  const ready = root && 'MutationObserver' in window ? new MutationObserver(reveal) : null;
  ready?.observe(root, { attributes: true, attributeFilter: ['aria-busy'] });
  reveal();
}
