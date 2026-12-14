import {createClient} from "npm:@supabase/supabase-js@2.119.0";
const project="https://nuuoqazusehzauqpqnpb.supabase.co";
const response=(status:number,body:object)=>Response.json(body,{status,headers:{"Cache-Control":"private, no-store"}});
Deno.serve(async req=>{
 if(req.method!=="POST")return response(405,{error:"method_not_allowed"});
 const key=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
 if(!key||Deno.env.get("SUPABASE_URL")!==project)return response(503,{error:"configuration"});
 const token=req.headers.get("x-spm-control-service")||"";
 if(!/^[0-9a-f]{64}$/.test(token))return response(401,{error:"unauthorized"});
 const digest=Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(token))),n=>n.toString(16).padStart(2,"0")).join("");
 if(digest!=="c13545b2195cce942bf7549468aaa6c79133d04c9c560bb6131acdb13782cce7")return response(401,{error:"unauthorized"});
 const db=createClient(project,key,{auth:{persistSession:false,autoRefreshToken:false}});
 try {
   const b=await req.json();
   if(!["ready","reserve","record","finish"].includes(b?.op))return response(400,{error:"invalid_request"});
   const result=await db.rpc("spm_elite_sale",{p:b});
   if(result.error||result.data!==true)return response(409,{accepted:false});
   return response(200,{accepted:true,reference:b.reference,purchase:b.purchase,transaction:b.transaction});
 }catch{return response(503,{error:"ledger_unavailable"});}
});
