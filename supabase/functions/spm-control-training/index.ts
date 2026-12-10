import {createClient} from 'npm:@supabase/supabase-js@2.119.0';
import {mutate,normalizeSnapshot} from '../spm-control-training-sandbox/training-policy.mjs';
const url=Deno.env.get('SUPABASE_URL')||'',key=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')||'';
const expected='https://jogirmziqjlsttbbarcx.supabase.co';
const reply=(status:number,value:unknown)=>Response.json(value,{status,headers:{'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'}});
const db=url.replace(/\/$/,'')===expected&&key?createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false}}):null;
Deno.serve(async(req:Request)=>{
 if(!db)return reply(503,{error:'control_unavailable'});
 if(req.method!=='POST')return reply(405,{error:'method_not_allowed'});
 const token=req.headers.get('authorization')?.match(/^Bearer ([\w-]+\.[\w-]+\.[\w-]+)$/)?.[1];
 if(!token||token.length>8192)return reply(401,{error:'sign_in_required'});
 try{
  const {data,error}=await db.auth.getUser(token);
  if(error||!data.user||data.user.is_anonymous)return reply(401,{error:'sign_in_required'});
  const uid=data.user.id,reader=req.body?.getReader();if(!reader)return reply(400,{error:'invalid_request'});
  let size=0;const chunks:Uint8Array[]=[];while(true){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>524288){await reader.cancel();return reply(413,{error:'too_large'});}chunks.push(value);}
  const buf=new Uint8Array(size);let offset=0;for(const x of chunks){buf.set(x,offset);offset+=x.byteLength;}
  let body;try{body=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(buf));}catch{return reply(400,{error:'invalid_request'});}
  if(!body||typeof body.op!=='string')return reply(400,{error:'invalid_request'});
  const read=await db.rpc('spm_control_live_training_read',{p_user:uid});if(read.error)return reply(503,{error:'storage_unavailable'});
  if(!read.data)return reply(403,{error:'control_access_required'});
  const now=new Date();
  if(body.op==='read')return reply(200,normalizeSnapshot(read.data,now));
  let state;try{state=mutate(read.data,body,now)}catch(e){return reply(409,{error:e instanceof Error?e.message:'invalid_record'});}
  const saved=await db.rpc('spm_control_live_training_write',{p_user:uid,p_revision:read.data.revision,p_state:state});
  if(saved.error)return reply(503,{error:'storage_unavailable'});
  if(!saved.data)return reply(403,{error:'control_access_required'});
  if(saved.data.conflict)return reply(409,{error:'conflict'});
  return reply(200,normalizeSnapshot(saved.data,now));
 }catch{return reply(503,{error:'control_unavailable'});}
});
