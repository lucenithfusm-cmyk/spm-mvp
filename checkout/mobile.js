/* SPM checkout. The server validates each signed payment link. Never store or log the link. */
(() => {
  'use strict';
  const dialog = document.getElementById('spm-flow');
  const el = key => document.getElementById('flow-' + key);
  const next = el('next'), cancel = el('close'), check = el('check');
  let timer, state = 'closed', lastFocus, verify, release, leaving = false;
  const product = dialog.dataset.product;
  const endpoint = product === 'nutrition' ? '/api/spm-nutrition' : '/api/spm-' + product + '-checkout';
  let attempt, cancelReturn, memory;
  const traceKey='spm.pay.' + product;
  function store(sent) {
    memory={id:attempt,at:Date.now(),sent};
    try { sessionStorage.setItem(traceKey,JSON.stringify(memory)); } catch {}
  }
  function prior() {
    try {
      const v=memory||JSON.parse(sessionStorage.getItem(traceKey));
      if(v && Date.now()-v.at < 30*60*1000 && /^[a-f0-9]{24}$/.test(v.id))return v;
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
    check.hidden=!(verify&&(showLink||state==='return'));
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
    leaving=false;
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
    if(leaving||document.hidden||!['redirect','manual'].includes(state))return;
    clearTimeout(timer);
    const tried=state==='manual';
    state='fallback';
    next.removeAttribute('aria-disabled');
    mark(tried?'sigue_en_pagina':'alternativa');
    render('¿Wompi no se abrió?',tried?'Usa el menú de la aplicación para abrir la página en Safari o Chrome. Si ya pagaste, consulta tu pago antes de volver a intentarlo.':'Continúa con la misma orden. Para pagar con Nequi o PSE, elige «Transferencia» en Wompi.',true);
  }
  next.onclick=e=>{
    if(state!=='fallback'){e.preventDefault();return;}
    state='manual';
    mark('manual');
    next.setAttribute('aria-disabled','true');
    el('spinner').hidden=false;
    el('title').textContent='Abriendo pago seguro con Wompi…';
    timer=setTimeout(blocked,4000);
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
    next.href=u.href;
    release=unlock;
    verify=lookup;
    mark('redireccion');
    timer=setTimeout(blocked,4000);
    try { location.assign(u.href); } catch { blocked(); }
  }
  function begin(stop) {
    if(state!=='closed')return false;
    start();
    lastFocus=document.activeElement;
    release=stop;
    state='request';
    render('Abriendo pago seguro con Wompi…','Nequi, PSE y tarjetas de crédito o débito.');
    timer=setTimeout(()=>{
      if(state==='request')el('text').textContent='Estamos preparando tu orden. Puedes esperar aquí sin volver a pulsar el botón.';
    },5500);
    return true;
  }
  function returned(lookup,back) {
    const last=prior();
    if(!last?.sent)return false;
    attempt=last.id;
    store(false);
    mark('regreso');
    verify=lookup;
    cancelReturn=back;
    state='return';
    render('¿Ya realizaste el pago?','Consulta el estado antes de volver a pagar. Si aún no pagaste, puedes volver a la oferta.');
    return true;
  }
  window.addEventListener('pagehide',()=>{
    const sent=['redirect','manual'].includes(state);
    if(sent){store(true);mark('salida');}
    else if(state!=='closed')mark('salida_antes');
    if(state!=='closed')close();
    leaving=true;
  });
  window.addEventListener('pageshow',()=>{leaving=false;});
  document.addEventListener('visibilitychange',()=>{
    if(!document.hidden&&!leaving&&['redirect','manual'].includes(state)){
      clearTimeout(timer); timer=setTimeout(blocked,4000);
    }
  });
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
  window.SPMCheckout={begin,post,openPayment,returned,mark,complete,active:()=>state!=='closed',id:()=>attempt||prior()?.id};
})();
