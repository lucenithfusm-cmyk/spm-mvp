import {randomBytes,createHash,createHmac} from 'node:crypto';
const BASE='https://jogirmziqjlsttbbarcx.supabase.co/functions/v1/spm-elite-assessment';
const ORIGIN='https://spm-premium-staging.vercel.app';
const COOKIE='__Host-spm_elite_assessment';
const hex=/^[a-f0-9]{64}$/;
const headers=()=>new Headers({'Content-Type':'application/json; charset=utf-8','Cache-Control':'private, no-store','Referrer-Policy':'no-referrer','X-Content-Type-Options':'nosniff'});
const hash=value=>createHash('sha256').update(value).digest('hex');
async function bodyOf(req){
 const reader=req.body?.getReader();if(!reader)throw Error('input');let size=0;const chunks=[];
 while(true){const c=await reader.read();if(c.done)break;size+=c.value.byteLength;if(size>32768){await reader.cancel();throw Error('size');}chunks.push(c.value);}
 return JSON.parse(Buffer.concat(chunks).toString('utf8'));
}
export async function POST(req){
 const h=headers(),reply=(status,body)=>new Response(JSON.stringify(body),{status,headers:h});
 if(process.env.VERCEL_ENV!=='production'||process.env.SPM_ELITE_ENABLED!=='true'||new URL(req.url).origin!==ORIGIN)return reply(404,{error:'not_found'});
 if(req.headers.get('origin')!==ORIGIN||!req.headers.get('content-type')?.startsWith('application/json'))return reply(403,{error:'invalid_origin'});
 const portal=process.env.SPM_ELITE_PORTAL_SECRET;
 if(!hex.test(portal||''))return reply(503,{error:'assessment_unavailable'});
 try{
  const b=await bodyOf(req);
  if(!b||Array.isArray(b)||!['submit','preview','checkout'].includes(b.op))return reply(400,{error:'invalid_request'});
  const old=(req.headers.get('cookie')||'').split(';').map(c=>c.trim()).find(c=>c.startsWith(COOKIE+'='))?.slice(COOKIE.length+1);
  const token=b.op==='submit'?randomBytes(32).toString('hex'):old;
  if(!hex.test(token||''))return reply(404,{error:'assessment_not_found'});
  const browserHash=hash('elite-assessment/'+token);
  const bucket=createHmac('sha256',portal).update('elite-assessment/'+(req.headers.get('x-vercel-forwarded-for')||req.headers.get('x-forwarded-for')||'unknown').split(',')[0]).digest('hex');
  const payload={op:b.op,browserHash,...(b.op==='submit'?{motives:b.motives,answers:b.answers,consent:b.consent}: {})};
  const res=await fetch(BASE,{method:'POST',headers:{'Content-Type':'application/json','X-SPM-Portal':portal,'X-SPM-Bucket':bucket},body:JSON.stringify(payload),redirect:'error',signal:AbortSignal.timeout(20000)});
  const value=await res.json();
  if(res.ok&&b.op==='submit'){
   h.append('Set-Cookie',COOKIE+'='+token+'; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age=604800');
   // Enable the external destination only after the report component is mounted
   // on the real store landing. Until then the connected hosted landing works.
   if(process.env.SPM_ELITE_LANDING_URL==='https://spmdigitalwellness.lovable.app/catalogo/elite'){
    try{
     const transfer=await fetch(BASE,{method:'POST',headers:{'Content-Type':'application/json','X-SPM-Portal':portal,'X-SPM-Bucket':bucket},
      body:JSON.stringify({op:'handoff',browserHash}),redirect:'error',signal:AbortSignal.timeout(10000)});
     const issued=await transfer.json();
     if(transfer.ok&&hex.test(issued.ticket||''))value.landingUrl=process.env.SPM_ELITE_LANDING_URL+'#spm_elite='+issued.ticket;
    }catch{}
   }
  }
  return reply(res.status,value);
 }catch(error){return reply(error.message==='size'?413:503,{error:error.message==='size'?'too_large':'assessment_unavailable'});}
}
export async function GET(){return new Response(JSON.stringify({error:'method_not_allowed'}),{status:405,headers:headers()});}
