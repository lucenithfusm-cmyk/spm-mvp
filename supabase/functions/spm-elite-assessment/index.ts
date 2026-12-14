import {createClient} from 'npm:@supabase/supabase-js@2.119.0';
import {createAssessmentHandler} from './handler.mjs';
const expected='https://jogirmziqjlsttbbarcx.supabase.co';
const url=Deno.env.get('SUPABASE_URL')||'';
const key=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')||'';
const db=url.replace(/\/$/,'')===expected&&key?createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false}}):null;
const sha=async(value:string)=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(value))),x=>x.toString(16).padStart(2,'0')).join('');
const reply=(status:number,error:string)=>Response.json({error},{status,headers:{'Cache-Control':'private, no-store'}});
async function rpc(op:string,data:object={}){
  const {data:result,error}=await db!.rpc('spm_elite_assessment',{p:{op,...data}});
  if(error)throw Error('storage');return result;
}
const handler=createAssessmentHandler({
  save:(browserHash:string,record:unknown)=>rpc('store',{browserHash,record}),
  read:(browserHash:string)=>rpc('read',{browserHash}),
  bridge:(op:string,data:object)=>rpc(op,data),
  checkout:async({assessmentId,browserHash}:any)=>{
    const ready=await rpc('checkout',{assessmentId,browserHash});
    return ready?{checkoutUrl:'https://spm-premium-staging.vercel.app/elite/'}:null;
  },
});
Deno.serve(async req=>{
  if(!db)return reply(503,'assessment_unavailable');
  const portal=req.headers.get('x-spm-portal')||'';
  if(!/^[a-f0-9]{64}$/.test(portal))return reply(401,'invalid_portal');
  try{
    if(!await rpc('portal',{hash:await sha(portal)}))return reply(401,'invalid_portal');
    const bucket=req.headers.get('x-spm-bucket')||'';
    if(!/^[a-f0-9]{64}$/.test(bucket))return reply(400,'invalid_request');
    const {data:allowed,error}=await db.rpc('spm_guest_rate',{p_bucket:bucket});
    if(error||allowed!==true)return reply(429,'rate_limited');
    return handler(req);
  }catch{return reply(503,'assessment_unavailable');}
});
