import { createClient } from "npm:@supabase/supabase-js@2.119.0";
import { controlLedger } from "../_shared/control-live-ledger.ts";
const project="https://jogirmziqjlsttbbarcx.supabase.co";
const store="https://spmdigitalwellness.lovable.app";
const clinical="https://spm-control.q4wk2zg4g2.chatgpt.site";
Deno.serve(async req=>{
  const origin=req.headers.get("origin");
  const allowed=origin===store || origin===clinical;
  const headers:Record<string,string>={"Cache-Control":"private, no-store","Vary":"Origin"};
  if(allowed){
    headers["Access-Control-Allow-Origin"]=origin!;
    headers["Access-Control-Allow-Methods"]="GET,POST,OPTIONS";
    headers["Access-Control-Allow-Headers"]="authorization,apikey,content-type,x-client-info";
  }
  const reply=(status:number,v:object)=>Response.json(v,{status,headers});
  if(origin&&!allowed)return reply(403,{error:"origin"});
  if(req.method==="OPTIONS")return new Response(null,{status:204,headers});
  const svc=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY"), anon=Deno.env.get("SUPABASE_ANON_KEY");
  const pub=Deno.env.get("WOMPI_PROD_PUBLIC_KEY"), integrity=Deno.env.get("WOMPI_PROD_INTEGRITY_SECRET");
  if(Deno.env.get("SUPABASE_URL")!==project||!svc||!anon||!pub?.startsWith("pub_prod_")||!integrity?.startsWith("prod_integrity_"))return reply(503,{error:"merchant_configuration"});
  const db=createClient(project,svc,{auth:{persistSession:false,autoRefreshToken:false}});
  try {
    const release=await db.rpc("spm_control_live_sales_ready");
    if(release.error||release.data!==true)return reply(503,{ready:false});
    if(req.method==="GET")return reply(200,{ready:true});
    if(req.method!=="POST")return reply(405,{error:"method_not_allowed"});
    const auth=req.headers.get("authorization")||"";
    if(!auth.startsWith("Bearer ")||auth.length>8200)return reply(401,{error:"sign_in_required"});
    const user=createClient(project,anon,{global:{headers:{Authorization:auth}},auth:{persistSession:false,autoRefreshToken:false}});
    const viewer=await user.auth.getUser(auth.slice(7));
    if(viewer.error||!viewer.data.user?.email_confirmed_at||viewer.data.user.is_anonymous)return reply(401,{error:"verified_account_required"});
    const uid=viewer.data.user.id;
    const order=await user.rpc("spm_control_live_reserve");
    if(order.error || typeof order.data!=="string")return reply(409,{error:"reservation_unavailable"});
    const ref=order.data;
    const credential=await db.rpc("spm_control_live_service_credential");
    if(credential.error||!credential.data)return reply(503,{error:"ledger_configuration"});
    const ack=await controlLedger(credential.data,{op:"reserve",reference:ref,userId:uid});
    if(ack.reference!==ref||ack.userId!==uid)return reply(503,{error:"unconfirmed_order"});
    const saved=await db.rpc("spm_control_live_confirm_reservation",{p_reference:ref,p_user:uid});
    if(saved.error||saved.data!==true)return reply(503,{error:"reservation_unavailable"});
    const digest=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(ref+"12900000COP"+integrity));
    const signature=Array.from(new Uint8Array(digest),v=>v.toString(16).padStart(2,"0")).join("");
    const url=new URL("https://checkout.wompi.co/p/");
    url.search=new URLSearchParams({"public-key":pub,currency:"COP","amount-in-cents":"12900000",reference:ref,"signature:integrity":signature,"redirect-url":clinical+"/pago/resultado"}).toString();
    return reply(200,{url:url.href});
  }catch{return reply(503,{error:"checkout_unavailable"});}
});
