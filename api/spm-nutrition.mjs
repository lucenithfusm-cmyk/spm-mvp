import {step,queueStep,browserStep} from '../lib/checkout-steps.mjs';
import { randomBytes, createHmac } from 'node:crypto';
const origin='https://spm-premium-staging.vercel.app';
const admin='https://nuuoqazusehzauqpqnpb.supabase.co';
const cookie='__Host-spm_nutrition';
const hex=/^[0-9a-f]{64}$/;
export async function POST(req){
 const h=new Headers({'Content-Type':'application/json; charset=utf-8','Cache-Control':'private, no-store','Referrer-Policy':'no-referrer','X-Content-Type-Options':'nosniff','X-Robots-Tag':'noindex'});
 const reply=(n,x)=>new Response(JSON.stringify(x),{status:n,headers:h});
 const secret=process.env.SPM_NUTRITION_PORTAL;
 if(process.env.VERCEL_ENV!=='production'||!hex.test(secret)||new URL(req.url).origin!==origin)return reply(404,{});
 if(req.headers.get('origin')!==origin||!req.headers.get('content-type')?.startsWith('application/json'))return reply(403,{});
 let b;
 try{
  if(+req.headers.get('content-length')>2048)return reply(413,{});
  const reader=req.body.getReader();let raw='',n=0;const decoder=new TextDecoder('utf-8',{fatal:true});
  while(true){const {done,value}=await reader.read();if(done)break;n+=value.byteLength;if(n>2048)return reply(413,{});raw+=decoder.decode(value,{stream:true})}
  b=JSON.parse(raw+decoder.decode());
 }catch{return reply(400,{})}
  if(b?.diagnosticOptOut!==true&&b?.op==='buy'&&!/^(?:[a-f0-9]{24}|[a-f0-9]{32})$/.test(b.attempt||''))b.attempt=randomBytes(16).toString('hex');
  const log=(stage,reference=null,amount=null)=>b?.diagnosticOptOut===true?undefined:queueStep(req,'nutrition',b?.attempt,stage,reference,amount,b?.attribution);
  if(b?.op==='step'){
    if(!browserStep(b.stage))return reply(400,{error:'input'});
    const recorded=await step(req,'nutrition',b?.attempt,b.stage,null,null,b?.attribution);
    return new Response(null,{status:recorded===false?503:204,headers:h});
  }
  if(b?.op==='buy'){log('solicitud');if(/^(?:[a-f0-9]{24}|[a-f0-9]{32})$/.test(b.previousAttempt||'')&&b.previousAttempt!==b.attempt)log('reintento_solicitado');}
  if(b?.op==='status')log('consulta');
 if(!b||!['buy','status','download','inspect','recover','ready'].includes(b.op))return reply(400,{});
 const token=(req.headers.get('cookie')||'').split(';').map(x=>x.trim()).find(x=>x.startsWith(cookie+'='))?.slice(cookie.length+1);
 const browser=hex.test(token)?token:randomBytes(32).toString('hex');
 if(browser!==token)h.set('Set-Cookie',cookie+'='+browser+'; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age=86400');
 const ip=(req.headers.get('x-vercel-forwarded-for')||req.headers.get('x-forwarded-for')||'unknown').split(',')[0].trim();
 const bucket=createHmac('sha256',secret).update('nutrition/'+ip).digest('hex');
 const data={op:b.op,browser,bucket};
 if(b.op==='recover'){
  if(typeof b.email!=='string'||b.email.length>254)return reply(400,{});
  data.email=b.email.trim().toLowerCase();
 }
 if(['inspect','download'].includes(b.op)&&b.link!==undefined){
  if(typeof b.link!=='string'||!hex.test(b.link))return reply(403,{error:'expired'});
  data.link=b.link;
 }
 try{
  const r=await fetch(admin+'/functions/v1/spm-nutrition-web',{method:'POST',headers:{'Content-Type':'application/json','x-spm-portal':secret},redirect:'error',cache:'no-store',signal:AbortSignal.timeout(30000),body:JSON.stringify(data)});
  const j=await r.json();
  if(!r.ok&&(b.op==='buy'||b.op==='status'))log('error_'+r.status);
  if(!r.ok)return reply(r.status,{error:r.status===403?'expired':r.status===429?'limit':'unavailable'});
  if(j.url){
   const u=new URL(j.url),q=u.searchParams;
   if(b.op==='buy'){
    if(u.origin!=='https://checkout.wompi.co'||u.pathname!=='/p/'||q.get('amount-in-cents')!=='2990000'||q.get('currency')!=='COP'||!q.get('public-key')?.startsWith('pub_prod_')||!hex.test(q.get('signature:integrity'))||!/^SPM-NUTRITION-\d{8}-[A-F0-9]{12}$/.test(q.get('reference'))||q.get('redirect-url')!==origin+'/nutrition/')throw Error();
   }else if(b.op!=='download'||u.origin!==admin||!u.pathname.startsWith('/storage/v1/object/sign/spm-digital-private/spm-nutrition-')||!q.get('token'))throw Error();
   if(b.op==='buy')log('orden_preparada',q.get('reference'),Number(q.get('amount-in-cents')));
      return reply(200,{url:u.href});
  }
  if(b.op==='recover')return reply(200,{ok:j.ok===true});
  if(b.op==='ready')return reply(200,{ready:j.ready===true});
  if(!['missing','new','failed','pending','paid'].includes(j.state))throw Error();
  if(b.op==='status'||b.op==='buy')log('estado_'+j.state);
  return reply(200,{state:j.state,sent:j.sent===true,...(j.state==='pending'&&Number.isInteger(j.retryAfter)&&j.retryAfter>0&&j.retryAfter<=180?{retryAfter:j.retryAfter}:{})});
 }catch{if(b.op==='buy'||b.op==='status')log('sin_respuesta');return reply(503,{error:'unavailable'})}
}
