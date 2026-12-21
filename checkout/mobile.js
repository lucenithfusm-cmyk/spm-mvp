/* SPM checkout. The server validates each signed payment link. Never store or log the link. */
(() => {
  'use strict';
  const dialog = document.getElementById('spm-flow');
  const el = key => document.getElementById('flow-' + key);
  const next = el('next'), cancel = el('close'), check = el('check');
  let timer, state = 'closed', lastFocus, verify, release, leaving = false;
  const product = dialog.dataset.product;
  const endpoint = product === 'nutrition' ? '/api/spm-nutrition' : '/api/spm-' + product + '-checkout';
  let attempt, cancelReturn, memory, lostFocus=false;
  const wait=12000;
  const traceKey='spm.pay.' + product;
  function store(sent) {
    memory={id:attempt,at:Date.now(),sent};
    try { sessionStorage.setItem(traceKey,JSON.stringify(memory)); } catch {}
  }
  function prior() {
    try {
      const v=memory||JSON.parse(sessionStorage.getItem(traceKey));
      if(v && Date.now()-v.at < 24*60*60*1000 && /^[a-f0-9]{24}$/.test(v.id))return v;
    } catch {}
  }
  function start() {
    try {
      attempt=Array.from(crypto.getRandomValues(new Uint8Array(12)),n=>n.toString(16).padStart(2,'0')).join('');
      store(false);
    } catch {}
  }
  function mark(stage) {
    if(!attempt || navigator.doNotTrack==='1'||navigator.globalPrivacyControl)return;
    try {
      const data=JSON.stringify({op:'step',stage,attempt});
      if(navigator.sendBeacon?.(endpoint,new Blob([data],{type:'application/json'})))return;
      fetch(endpoint,{method:'POST',keepalive:true,headers:{'Content-Type':'application/json'},body:data}).catch(()=>{});
    } catch {}
  }
  function render(heading,detail,showLink=false) {
    el('title').textContent=heading;
    el('text').textContent=detail;
    el('spinner').hidden=showLink||state==='return';
    next.hidden=!showLink;
    check.hidden=!(verify&&(showLink||state==='return'||state==='redirect'||state==='manual'));
    check.textContent='Consultar mi pago';
    cancel.textContent=state==='return'?'Volver a la oferta':'Volver a la página';
    if(!dialog.open){
      dialog.hidden=false;
      try { dialog.showModal(); } catch { dialog.setAttribute('open',''); }
    }
    (showLink?next:check.hidden?cancel:check).focus({preventScroll:true});
  }
  function close() {
    clearTimeout(timer);
    state='closed';
    leaving=lostFocus=false;
    next.removeAttribute('href');
    next.removeAttribute('aria-disabled');
    dialog.hidden=true;
    if(dialog.open&&typeof dialog.close==='function')dialog.close();
    else dialog.removeAttribute('open');
    const unlock=release;
    release=verify=cancelReturn=null;
    unlock?.();
    if(lastFocus?.isConnected)lastFocus.focus({preventScroll:true});
    lastFocus=null;
  }
  function dismiss() {
    const resume=cancelReturn;
    mark('cerrar');
    close();
    resume?.();
  }
  cancel.onclick=dismiss;
  dialog.addEventListener('cancel',e=>{e.preventDefault();dismiss();});
  check.onclick=()=>{
    const fn=verify;
    mark('consultar');
    close();
    fn?.();
  };
  function blocked() {
    if(leaving||lostFocus||document.hidden||!['redirect','manual'].includes(state))return;
    clearTimeout(timer);
    const tried=state==='manual';
    state='fallback';
    next.removeAttribute('aria-disabled');
    mark(tried?'sigue_en_pagina':'alternativa');
    if(tried){
      state='return';
      next.removeAttribute('href');
      render('Consulta el estado de tu compra','Si Wompi se abrió en otra ventana, vuelve allí. Antes de intentarlo de nuevo, revisa si hay un pago en curso.');
      return;
    }
    render('Tu enlace de pago está listo','Si sigues en esta pantalla, continúa con el botón. Si ya abriste Wompi, consulta primero tu pago.',true);
    // Do not keep an old signed checkout on screen indefinitely.
    timer=setTimeout(()=>{
      if(state==='fallback'){
        state='return';next.removeAttribute('href');
        render('Retoma tu compra','Consulta el estado antes de continuar.');
      }
    },45000);
  }
  next.onclick=e=>{
    if(state!=='fallback'){e.preventDefault();return;}
    clearTimeout(timer);
    state='manual';
    store(true);
    mark('manual');
    next.setAttribute('aria-disabled','true');
    el('spinner').hidden=false;
    el('title').textContent='Abriendo Wompi…';
    el('text').textContent='Si tu banco te pide confirmar, regresa a la misma pestaña al terminar.';
    timer=setTimeout(blocked,wait);
  };
  function openPayment(raw,amount,unlock,lookup){
    const u=new URL(raw);
    const q=u.searchParams;
    if(u.origin!=='https://checkout.wompi.co'||u.pathname!=='/p/'||u.username||u.password||
      q.get('currency')!=='COP'||!Number.isSafeInteger(amount)||amount<=0||q.get('amount-in-cents')!==String(amount)||
      q.get('redirect-url')!=='https://spm-premium-staging.vercel.app/'+product+'/'||
      !q.get('reference')?.startsWith('SPM-'+product.toUpperCase()+'-'))throw Error('checkout');
    clearTimeout(timer);
    state='redirect';
    store(true);
    next.href=u.href;
    release=unlock;
    verify=lookup;
    render('Abriendo Wompi…','Si necesitas abrir la aplicación del banco, vuelve después a esta misma pestaña.');
    mark('redireccion');
    timer=setTimeout(blocked,wait);
    try { location.assign(u.href); } catch { blocked(); }
  }
  function begin(stop) {
    if(state!=='closed')return false;
    start();
    lastFocus=document.activeElement;
    release=stop;
    state='request';
    render('Estamos preparando tu pago seguro','En unos segundos continuarás en Wompi.');
    timer=setTimeout(()=>{
      if(state==='request')el('text').textContent='Estamos preparando tu orden. Puedes esperar aquí sin volver a pulsar el botón.';
    },5500);
    return true;
  }
  function returned(lookup,back) {
    const last=prior();
    if(!last?.sent)return false;
    attempt=last.id;
    mark('regreso');
    if(typeof lookup==='function'){
      store(false);
      lookup();
    }else{
      cancelReturn=back;
      state='return';
      render('Retoma tu compra','Antes de hacer otro pago, verifica el estado en Wompi.');
    }
    return true;
  }
  window.addEventListener('pagehide',()=>{
    const sent=['redirect','manual','fallback','return'].includes(state);
    if(sent){store(true);mark('salida');}
    else if(state!=='closed')mark('salida_antes');
    if(state!=='closed')close();
    leaving=true;
  });
  window.addEventListener('pageshow',()=>{leaving=false;});
  function foreground(){
    if(leaving||!lostFocus||document.hidden||!['redirect','manual','fallback','return'].includes(state))return;
    const fn=verify;
    lostFocus=false;
    if(typeof fn==='function'){
      mark('regreso');
      close();
      store(false);
      fn();
    }
  }
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden){
      if(['redirect','manual','fallback','return'].includes(state)){
        clearTimeout(timer);lostFocus=true;store(true);
      }
    }else foreground();
  });
  // Some in-app webviews only report blur/focus when opening a bank sheet.
  window.addEventListener('blur',()=>{
    if(['redirect','manual','fallback','return'].includes(state)){
      clearTimeout(timer);
      lostFocus=true;
      store(true);
    }
  });
  window.addEventListener('focus',foreground);
  function browserHelp(button){
    if(!button||!['nutrition','vitality'].includes(product)||document.querySelector('.spm-browser-help'))return;
    const ua=navigator.userAgent||'';
    if(!/Android|iPhone|iPad|iPod|TikTok|musical_ly|ttwebview|FBAN|FBAV|Instagram|ChatGPT/i.test(ua)&&!(navigator.maxTouchPoints>1))return;
    const browser=/iPhone|iPad|iPod/i.test(ua)||(/Macintosh/.test(ua)&&navigator.maxTouchPoints>1)?'Safari':'Chrome';
    const help=document.createElement('details'),toggle=document.createElement('summary'),tip=document.createElement('p'),copy=document.createElement('button'),out=document.createElement('span');
    const url=location.origin+'/'+product+'/';
    help.className='spm-browser-help';
    toggle.textContent='¿Cómo abrir en '+browser+'?';
    tip.textContent='Antes de iniciar el pago, elige «Abrir en '+browser+'» en el menú de la app o copia este enlace y ábrelo allí. Si ya iniciaste el pago, vuelve a la pestaña original y consulta su estado.';
    copy.type='button';
    copy.textContent='Copiar enlace de la página';
    out.setAttribute('role','status');
    copy.addEventListener('click',async()=>{
      try{await navigator.clipboard.writeText(url);out.textContent='Enlace copiado.';}
      catch{out.textContent='Mantén pulsado el enlace para copiarlo. '+url;}
    });
    help.append(toggle,tip,copy,out);button.after(help);
  }
  async function post(path,options,ms=35000) {
    const controller=new AbortController();
    const timeout=setTimeout(()=>controller.abort(),ms);
    try {
      const res=await fetch(path,{...options,signal:controller.signal});
      const json=res.status===204?{}:await res.json();
      return {ok:res.ok,status:res.status,json:async()=>json};
    } finally {clearTimeout(timeout);}
  }
  function complete(stage){
    if(!attempt)attempt=prior()?.id;
    if(attempt)store(false);
    if(stage)mark(stage);
    if(state!=='closed')close();
  }
  window.SPMCheckout={browserHelp,begin,post,openPayment,returned,mark,complete,active:()=>state!=='closed',id:()=>attempt||prior()?.id};
})();
