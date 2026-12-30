import {waitUntil} from '@vercel/functions';
import {recordCheckoutDiagnostic} from './checkout-diagnostic.mjs';
// Short diagnostic events for runtime logs. Never include payment URLs, full
// references, cookies, clinical answers, email addresses or contact information.
const client = new Set(['toque_compra','redireccion','alternativa','manual','sigue_en_pagina','cerrar',
  'consultar','salida','salida_antes','regreso','demora','error_red','cancelado']);
export function browserStep(stage){return client.has(stage);}
export async function step(req,product,id,stage,reference=null,amount=null,attribution=null){
 if(typeof id!=='string'||!/^(?:[a-f0-9]{24}|[a-f0-9]{32})$/.test(id)||req.headers.get('dnt')==='1'||req.headers.get('sec-gpc')==='1')return;
 try{
  const ua=req.headers.get('user-agent')||'';
  const device=/Android/i.test(ua)?'Android':/iPhone|iPad|iPod/i.test(ua)?'iOS':'otro';
  const app=/TikTok|musical_ly|trill|ttwebview|bytedance|musically|aweme/i.test(ua+' '+(req.headers.get('x-requested-with')||''))?'TikTok':'otro';
  const order=/^SPM-(?:ELITE|VITALITY)-\d{8}-[A-F0-9]{16}$/.test(reference||'')?reference.slice(-6):'';
  console.info('SPM.checkout',JSON.stringify({product,id,stage,order,device,app}));
 }catch{}
 const normalized=stage==='solicitud'?'inicio':stage==='consulta'?'consulta_estado':stage==='sin_respuesta'?'error_servicio':stage==='error_429'?'error_limite':/^error_4\d\d$/.test(stage)?'error_4xx':/^error_5\d\d$/.test(stage)?'error_5xx':stage;
 return recordCheckoutDiagnostic(req,product,id,normalized,{reference,amount,attribution,source:browserStep(stage)?'browser':'server'});
}

// A purchase response never awaits the diagnostic network call. A standalone
// observation POST may await its own acknowledgment; it is unrelated to checkout.
export function queueStep(req,product,id,stage,reference=null,amount=null,attribution=null, schedule=waitUntil){
 if(process.env.SPM_CHECKOUT_DIAG_ENABLED!=='true'){
   // Preserve the pre-existing scrubbed runtime observation, no remote journal.
   void step(req,product,id,stage,reference,amount,attribution).catch(()=>{});
   return;
 }
 try{schedule(step(req,product,id,stage,reference,amount,attribution).catch(()=>{}));}catch{}
}
