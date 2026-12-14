import {randomBytes,createHash,createHmac} from 'node:crypto';
const ORIGIN='https://spm-premium-staging.vercel.app';
const STORE='https://spmdigitalwellness.lovable.app';
const ENDPOINT='https://jogirmziqjlsttbbarcx.supabase.co/functions/v1/spm-elite-assessment';
const HEX=/^[a-f0-9]{64}$/;
const COOKIE='__Host-spm_elite_assessment';
async function boundedBody(req){
 const reader=req.body?.getReader();if(!reader)throw Error('input');let size=0;const chunks=[];
 while(true){const part=await reader.read();if(part.done)break;size+=part.value.byteLength;
  if(size>2048){await reader.cancel();throw Error('too_large');}chunks.push(part.value);}
 return JSON.parse(Buffer.concat(chunks).toString('utf8'));
}
function headers(origin){const h=new Headers({'Content-Type':'application/json','Cache-Control':'private, no-store','Referrer-Policy':'no-referrer','Vary':'Origin'});
 if(origin===STORE){h.set('Access-Control-Allow-Origin',STORE);h.set('Access-Control-Allow-Methods','POST, OPTIONS');h.set('Access-Control-Allow-Headers','Content-Type');}return h;}
export async function OPTIONS(req){return new Response(null,{status:req.headers.get('origin')===STORE?204:403,headers:headers(req.headers.get('origin'))});}
export async function POST(req){
 const origin=req.headers.get('origin'),h=headers(origin),reply=(status,value)=>new Response(JSON.stringify(value),{status,headers:h});
 if(process.env.VERCEL_ENV!=='production'||process.env.SPM_ELITE_ENABLED!=='true'||new URL(req.url).origin!==ORIGIN)return reply(404,{error:'not_found'});
 if(![ORIGIN,STORE].includes(origin)||!req.headers.get('content-type')?.startsWith('application/json'))return reply(403,{error:'invalid_origin'});
 const portal=process.env.SPM_ELITE_PORTAL_SECRET;
 if(!HEX.test(portal||''))return reply(503,{error:'assessment_unavailable'});
 try{
  const b=await boundedBody(req);
  if(!['exchange','claim'].includes(b?.op)||!HEX.test(b.ticket||'')||b.op==='claim'&&origin!==ORIGIN)return reply(400,{error:'invalid_request'});
  const token=randomBytes(32).toString('hex');
  const browserHash=createHash('sha256').update('elite-assessment/'+token).digest('hex');
  const bucket=createHmac('sha256',portal).update('elite-bridge/'+(req.headers.get('x-vercel-forwarded-for')||req.headers.get('x-forwarded-for')||'unknown').split(',')[0]).digest('hex');
  const r=await fetch(ENDPOINT,{method:'POST',headers:{'Content-Type':'application/json','X-SPM-Portal':portal,'X-SPM-Bucket':bucket},
   body:JSON.stringify({op:b.op,browserHash,ticket:b.ticket}),redirect:'error',signal:AbortSignal.timeout(15000)});
  const value=await r.json();
  if(!r.ok)return reply(r.status,{error:value.error||'assessment_unavailable'});
  if(b.op==='claim'){
   if(value.claimed!==true)throw Error('claim');
   h.append('Set-Cookie',COOKIE+'='+token+'; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age=604800');
   return reply(200,{claimed:true});
  }
  if(!HEX.test(value.checkoutTicket||''))throw Error('ticket');
  return reply(200,{assessmentId:value.assessmentId,report:value.report,expiresAt:value.expiresAt,
   checkoutUrl:ORIGIN+'/elite/#spm_elite='+value.checkoutTicket});
 }catch(error){return reply(error.message==='too_large'?413:503,{error:error.message==='too_large'?'too_large':'assessment_unavailable'});}
}
