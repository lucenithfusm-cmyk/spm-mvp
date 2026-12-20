// Short diagnostic events for runtime logs. Never include payment URLs, full
// references, cookies, clinical answers, email addresses or contact information.
const client = new Set(['redireccion','alternativa','manual','sigue_en_pagina','cerrar',
  'consultar','salida','salida_antes','regreso','demora','error_red','cancelado']);
export function browserStep(stage){return client.has(stage);}
export function step(req,product,id,stage,tail=''){
 if(typeof id!=='string'||!/^[a-f0-9]{24}$/.test(id)||req.headers.get('dnt')==='1'||req.headers.get('sec-gpc')==='1')return;
 try{
  const ua=req.headers.get('user-agent')||'';
  const device=/Android/i.test(ua)?'Android':/iPhone|iPad|iPod/i.test(ua)?'iOS':'otro';
  const app=/TikTok|musical_ly|trill|ttwebview|bytedance|musically|aweme/i.test(ua+' '+(req.headers.get('x-requested-with')||''))?'TikTok':'otro';
  const order=/^[0-9A-F]{6}$/.test(tail)?tail:'';
  console.info('SPM.checkout',JSON.stringify({product,id,stage,order,device,app}));
 }catch{}
}
