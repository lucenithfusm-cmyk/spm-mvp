import { normalizeAttribution } from './checkout-attribution.mjs';
// Server only: scoped journal credential, no service-role key on Vercel.
// Disabled unless expressly opted in. Never send clinical, contact or payment data.
const ADMIN='https://nuuoqazusehzauqpqnpb.supabase.co';
const PUBLIC='sb_publishable_N8uOrY5SVhBUqbTbGiLqjA_1g2oDDMX';
const products=new Set(['elite','vitality','nutrition']);
const serverStages=new Set(['inicio','orden_preparada','consulta_estado','estado_new','estado_missing','estado_pending','estado_failed','estado_paid','estado_active','estado_retry_wait','error_4xx','error_5xx','error_limite','error_activacion','error_servicio','error_consulta','redireccion_303','reintento_solicitado']);
const browserStages=new Set(['toque_compra','redireccion','alternativa','manual','sigue_en_pagina','cerrar','consultar','salida','salida_antes','regreso','demora','error_red','cancelado']);
export const validAttempt=id=>typeof id==='string'&&/^(?:[a-f0-9]{24}|[a-f0-9]{32})$/.test(id);
export async function recordCheckoutDiagnostic(req,product,id,stage,{reference=null,amount=null,attribution=null,source='server',env=process.env,fetchImpl=fetch}={}){
 if(env.SPM_CHECKOUT_DIAG_ENABLED!=='true'||!products.has(product)||!validAttempt(id)||
   req.headers.get('dnt')==='1'||req.headers.get('sec-gpc')==='1')return null;
 const secret=env['SPM_CHECKOUT_DIAG_'+product.toUpperCase()+'_KEY'];
 if(!/^[a-f0-9]{64}$/.test(secret||''))return false;
 if(!(source==='server'?serverStages:source==='browser'?browserStages:new Set()).has(stage))return false;
 const ref=new RegExp('^SPM-'+product.toUpperCase()+'-\\d{8}-[A-F0-9]{'+(product==='nutrition'?12:16)+'}$');
 if((stage==='orden_preparada'&&(source!=='server'||!ref.test(reference||'')||!Number.isSafeInteger(amount)||amount<=0||(product==='vitality'&&amount!==10900000)||(product==='nutrition'&&amount!==2990000)))||(stage!=='orden_preparada'&&(reference!==null||amount!==null)))return false;
 const ua=req.headers.get('user-agent')||'';
 const platform=/Android/i.test(ua)?'Android':/iPhone|iPad|iPod/i.test(ua)?'iOS':'otro';
 const appHint=/TikTok|musical_ly|trill|ttwebview|bytedance|musically|aweme/i.test(ua+' '+(req.headers.get('x-requested-with')||''))?'TikTok':/Instagram/i.test(ua)?'Instagram':/FBAN|FBAV/i.test(ua)?'Facebook':null;
 const attr=normalizeAttribution(attribution,appHint);
 const event={product,attempt:id,stage,source,platform,channel:attr.channel,evidence:attr.evidence,reference,amount};
 try{
   const response=await fetchImpl(ADMIN+'/rest/v1/rpc/spm_checkout_diag_record_v1',{
    method:'POST',redirect:'error',cache:'no-store',signal:AbortSignal.timeout(2500),
    headers:{apikey:PUBLIC,'Content-Type':'application/json','X-SPM-Diagnostic-Key':secret},
    body:JSON.stringify({p_event:event})});
   return response.ok&&(await response.json())===true;
 }catch{return false;}
}
