import {step,queueStep,browserStep} from '../lib/checkout-steps.mjs';
import { randomBytes, createHmac } from 'node:crypto';
const BASE = 'https://jogirmziqjlsttbbarcx.supabase.co';
const BUYER = '__Host-spm_vitality_checkout';
const ORIGIN = 'https://spm-premium-staging.vercel.app';
const COOKIE = { access: '__Host-spm_vitality_access', refresh: '__Host-spm_vitality_refresh' };
const headers = () => new Headers({ 'Content-Type': 'application/json; charset=utf-8',
  'Cache-Control': 'private, no-store, max-age=0', 'Referrer-Policy': 'no-referrer',
  'X-Content-Type-Options': 'nosniff', 'X-Robots-Tag': 'noindex, nofollow' });
const cookies = req => Object.fromEntries((req.headers.get('cookie') || '').split(';')
  .map(x => x.trim().split(/=(.*)/s).slice(0, 2)).filter(x => x.length === 2));
function put(h, key, value, age) { h.append('Set-Cookie', COOKIE[key] + '=' + value + '; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age=' + age); }
function session(h, s) {
  if (typeof s.access_token !== 'string' || !/^[-\w]+\.[-\w]+\.[-\w]+$/.test(s.access_token) ||
      typeof s.refresh_token !== 'string' || !/^[-\w]+$/.test(s.refresh_token)) throw Error('invalid_session');
  put(h, 'access', s.access_token, Math.max(1, Math.min(3600, Number(s.expires_in) || 3600)));
  put(h, 'refresh', s.refresh_token, 2592000);
}
async function boundedBody(req) {
  const reader = req.body?.getReader();
  if (!reader) throw Error('invalid_request');
  let size = 0; const chunks = [];
  while (true) {
    const { done, value } = await reader.read(); if (done) break;
    size += value.byteLength;
    if (size > 4096) { await reader.cancel(); throw Error('too_large'); }
    chunks.push(value);
  }
  const bytes = new Uint8Array(size); let at = 0;
  for (const chunk of chunks) { bytes.set(chunk, at); at += chunk.byteLength; }
  return JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes));
}

export async function POST(req) {
  const h=headers();
  let log=()=>{};let operation;
  const reply=(status,v)=>{if(status>=400&&['buy','status'].includes(operation))log('error_'+status); return new Response(JSON.stringify(v),{status,headers:h});};
  const secret=process.env.SPM_VITALITY_PORTAL;
  if (process.env.VERCEL_ENV!=='production'||process.env.SPM_VITALITY_ENABLED!=='true'||new URL(req.url).origin!==ORIGIN||
      !secret||!/^[0-9a-f]{64}$/.test(secret)) return reply(404,{error:'not_found'});
  if (req.headers.get('origin')!==ORIGIN || !req.headers.get('content-type')?.startsWith('application/json')) return reply(403,{error:'origin'});
  let b;
  try{ b=await boundedBody(req); }catch{ return reply(400,{error:'input'}); }
  operation=b?.op;
  if(b?.diagnosticOptOut!==true&&operation==='buy'&&!/^(?:[a-f0-9]{24}|[a-f0-9]{32})$/.test(b.attempt||''))b.attempt=randomBytes(16).toString('hex');
  log=(stage,reference=null,amount=null)=>b?.diagnosticOptOut===true?undefined:queueStep(req,'vitality',b?.attempt,stage,reference,amount,b?.attribution);
  if(b?.op==='step'){
    if(!browserStep(b.stage))return reply(400,{error:'input'});
    const recorded=await step(req,'vitality',b?.attempt,b.stage,null,null,b?.attribution);
    return new Response(null,{status:recorded===false?503:204,headers:h});
  }
  if(b?.op==='buy'){log('solicitud');if(/^(?:[a-f0-9]{24}|[a-f0-9]{32})$/.test(b.previousAttempt||'')&&b.previousAttempt!==b.attempt)log('reintento_solicitado');}
  if(b?.op==='status')log('consulta');
  if(!b||!['ready','buy','status','code','activate'].includes(b.op))return reply(400,{error:'input'});
  const browser=cookies(req)[BUYER]||'';
  const valid=/^[0-9a-f]{64}$/.test(browser);
  const value=valid?browser:randomBytes(32).toString('hex');
  if(!valid)h.append('Set-Cookie',BUYER+'='+value+'; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age=2592000');
  const ip=(req.headers.get('x-vercel-forwarded-for')||req.headers.get('x-forwarded-for')||value).split(',')[0].trim();
  const bucket=createHmac('sha256',secret).update('vitality/'+(b.op==='buy'?'buy/':'flow/')+ip).digest('hex');
  // Restore this browser's known transaction on a fresh page, without creating an order.
  const resume=valid&&b.op==='ready';
  const body={op:resume?'status':b.op,browser:value,bucket};
  if(b.transaction!==undefined){
    if(typeof b.transaction!=='string'||!/^[A-Za-z0-9-]{5,100}$/.test(b.transaction))return reply(400,{error:'transaction'});
    if(b.op!=='buy'&&b.op!=='ready')body.transaction=b.transaction;
  }
  if(b.op==='activate'){body.password=b.password;body.code=b.code;}
  try{
    const r=await fetch(BASE+'/functions/v1/spm-vitality-checkout',{method:'POST',redirect:'error',cache:'no-store',
      signal:AbortSignal.timeout(45000),headers:{'Content-Type':'application/json','x-spm-portal':secret},body:JSON.stringify(body)});
    const data=await r.json();
    if(resume&&r.status===404&&data.error==='order')return reply(200,{ready:true});
    if(resume&&r.ok&&data.state==='new')return reply(200,{ready:true});
    if(!r.ok)return reply(r.status,{error:data.error||'unavailable'});
    if(data.session&&data.state==='active'&&b.op==='activate'){
      session(h,data.session);
      return reply(200,{state:'active',signedIn:true});
    }
    if(data.url&&b.op==='buy'){
      const u=new URL(data.url),q=u.searchParams;
      if(u.origin!=='https://checkout.wompi.co'||u.pathname!=='/p/'||q.get('amount-in-cents')!=='10900000'||
        q.get('currency')!=='COP'||!q.get('public-key')?.startsWith('pub_prod_')||!/^SPM-VITALITY-\d{8}-[A-F0-9]{16}$/.test(q.get('reference'))||
        q.get('redirect-url')!==ORIGIN+'/vitality/'||!/^[a-f0-9]{64}$/.test(q.get('signature:integrity')))throw Error('checkout');
      log('orden_preparada',q.get('reference'),Number(q.get('amount-in-cents')));
      return reply(200,{url:u.href});
    }
    if(b.op==='ready'&&data.ready&&data.amountInCents===10900000&&data.currency==='COP')return reply(200,{ready:true});
    if(typeof data.state!=='string')throw Error('response');
    if(['buy','status'].includes(b.op)&&['new','pending','failed','paid','active','retry_wait'].includes(data.state))log('estado_'+data.state);
    return reply(200,{state:data.state});
  }catch{if(b.op==='buy'||b.op==='status')log('sin_respuesta');return reply(503,{error:'unavailable'});}
}
export function GET(){return new Response(null,{status:405,headers:headers()});}
