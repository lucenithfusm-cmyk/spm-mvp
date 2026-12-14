import { createClient } from "npm:@supabase/supabase-js@2.119.0";
const project="https://jogirmziqjlsttbbarcx.supabase.co";
const ledgerUrl="https://nuuoqazusehzauqpqnpb.supabase.co/functions/v1/spm-elite-ledger";
const returnUrl="https://spm-premium-staging.vercel.app/elite/";
const api="https://production.wompi.co/v1/transactions";
const reference=/^SPM-ELITE-\d{8}-[A-F0-9]{16}$/;
const id=/^[A-Za-z0-9-]{5,100}$/;
const hex=/^[0-9a-f]{64}$/;
const answer=(status:number,body:object)=>Response.json(body,{status,headers:{"Cache-Control":"private, no-store","Referrer-Policy":"no-referrer"}});
async function boundedBody(req:Request) {
 const reader=req.body?.getReader();if(!reader)throw Error("input");
 const chunks:Uint8Array[]=[];let size=0;
 while(true){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>4096){await reader.cancel();throw Error("size");}chunks.push(value);}
 const bytes=new Uint8Array(size);let offset=0;for(const chunk of chunks){bytes.set(chunk,offset);offset+=chunk.byteLength;}
 return JSON.parse(new TextDecoder("utf-8",{fatal:true}).decode(bytes));
}
async function sha(s:string) {
 const hash=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(s));
 return Array.from(new Uint8Array(hash),v=>v.toString(16).padStart(2,"0")).join("");
}
function approved(tx:any,ref:string,amount:number) {
 return typeof tx?.id==="string" && id.test(tx.id) && tx.reference===ref && reference.test(ref) &&
   tx.status==="APPROVED" && tx.currency==="COP" && Number.isSafeInteger(amount) && amount>0 && tx.amount_in_cents===amount && !tx.payment_link_id &&
   typeof tx.customer_email==="string" && tx.customer_email.length<=254 &&
   /^[^\s,;<>@()]+@[^\s,;<>@()]+\.[^\s,;<>@()]+$/.test(tx.customer_email);
}
Deno.serve(async req=>{
 if(req.method!=="POST")return answer(405,{error:"method"});
 const svc=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY"),anon=Deno.env.get("SUPABASE_ANON_KEY"),
  priv=Deno.env.get("WOMPI_PROD_PRIVATE_KEY"),pub=Deno.env.get("WOMPI_PROD_PUBLIC_KEY"),secret=Deno.env.get("WOMPI_PROD_INTEGRITY_SECRET");
 if(Deno.env.get("SUPABASE_URL")!==project||!svc||!anon||!priv?.startsWith("prv_prod_")||!pub?.startsWith("pub_prod_")||!secret?.startsWith("prod_integrity_"))return answer(503,{error:"configuration"});
 const auth={persistSession:false,autoRefreshToken:false};
 const db=createClient(project,svc,{auth});
 async function rpc(name:string,params:object={}) {
   const {data,error}=await db.rpc(name,params);
   if(error)throw Error("storage");
   return data;
 }
 const commerce=(op:string,data:object={})=>rpc("spm_elite_commerce",{p:{...data,op}});
 async function official(path:string) {
   const res=await fetch(api+path,{headers:{Authorization:"Bearer "+priv},redirect:"error",signal:AbortSignal.timeout(8500)});
   if(res.status===404&&path.startsWith("/"))return null;
   if(!res.ok)throw Error("merchant");
   return (await res.json()).data;
 }
 try {
  let b;
  try{b=await boundedBody(req);}catch(e){return answer(e instanceof Error&&e.message==="size"?413:400,{error:"input"});}
  if(!b||typeof b!=="object"||Array.isArray(b))return answer(400,{error:"input"});
  let browser="",queue:string[]=[],assessmentContext:any=null;
  if(b.op==="sync"){
    const key=req.headers.get("x-spm-dispatch")||"";
    if(!hex.test(key))return answer(401,{error:"scheduler"});
    const q=await commerce("sync",{key});
    if(!Array.isArray(q))return answer(401,{error:"scheduler"});
    queue=q;
  }else{
    const key=req.headers.get("x-spm-portal")||"";
    if(!hex.test(key))return answer(401,{error:"portal"});
    const gate=await commerce("portal",{hash:await sha(key)});
    if(!gate)return answer(401,{error:"portal"});
    if(!["ready","buy","status","code","activate"].includes(b.op)||!hex.test(b.browser)||!hex.test(b.bucket))return answer(400,{error:"input"});
    if(!await rpc("spm_guest_rate",{p_bucket:b.bucket}))return answer(429,{error:"rate"});
    if(b.op==="buy"||b.op==="ready"){
      if(!gate.ready||!Number.isSafeInteger(gate.amountInCents)||gate.amountInCents<=0||gate.currency!=="COP")return answer(503,{error:"checkout_unavailable"});
      if(!hex.test(b.assessmentHash||""))return answer(428,{error:"assessment_required"});
      assessmentContext=await commerce("assessment",{assessmentHash:b.assessmentHash});
      if(!assessmentContext||!assessmentContext.assessmentId)return answer(428,{error:"assessment_required"});
      if(!Number.isSafeInteger(assessmentContext.amountInCents)||assessmentContext.amountInCents<=0||assessmentContext.currency!=="COP")return answer(503,{error:"checkout_unavailable"});
    }
    browser=await sha("elite/"+b.browser);
  }
  const service=await rpc("spm_control_live_service_credential");
  async function ledger(op:string,o:any={},tx?:any){
    const data={op,reference:o.reference,purchase:o.purchase,transaction:tx?.id||o.transaction||undefined,account:o.account||undefined,
      amount:tx?.amount_in_cents??o.amountInCents,currency:tx?.currency??o.currency??"COP",...(tx?{status:tx.status}:{})};
    const res=await fetch(ledgerUrl,{method:"POST",headers:{"Content-Type":"application/json","X-SPM-Control-Service":service},
      body:JSON.stringify(data),redirect:"error",signal:AbortSignal.timeout(9500)});
    if(!res.ok)throw Error("ledger");
    const a=await res.json();
    if(!a.accepted||a.reference!==data.reference||a.purchase!==data.purchase||a.transaction!==data.transaction)throw Error("receipt");
  }
  async function attempts(ref:string) {
    const list=await official("?reference="+encodeURIComponent(ref));
    if(!Array.isArray(list))throw Error("lookup");
    return list.filter(t=>t.reference===ref);
  }
  async function settle(o:any,known?:any){
    if(!o||!reference.test(o.reference))return null;
    if(!Number.isSafeInteger(o.amountInCents)||o.amountInCents<=0||o.currency!=="COP"||!o.assessmentId)throw Error("order");
    if(!o.transaction){
      let tx=known;
      if(tx?.status!=="APPROVED"){
        const list=await attempts(o.reference);
        const paid=list.filter(t=>t.status==="APPROVED");
        if(!paid.length){
          const all=known?[...list,known]:list;
          return {...o,state:!all.length?"new":all.every(t=>["VOIDED","DECLINED","ERROR"].includes(t.status))?"failed":"pending"};
        }
        if(paid.length!==1||!id.test(paid[0].id))throw Error("ambiguous");
        tx=await official("/"+encodeURIComponent(paid[0].id));
        if(tx?.id!==paid[0].id)throw Error("transaction");
      }
      if(!approved(tx,o.reference,o.amountInCents))throw Error("payment");
      await ledger("record",o,tx);
      if(!await commerce("paid",{reference:o.reference,transaction:tx.id,email:tx.customer_email,
         amount:tx.amount_in_cents,status:tx.status,currency:tx.currency}))throw Error("receipt");
      o=await commerce("lookup",{reference:o.reference});
    }
    if(o.account&&!o.finished){
      try{
       await ledger("finish",o);
       if(!await commerce("finish",o))throw Error("delivery");
      }catch{if(b.op==="sync")throw Error("retry");}
    }
    return {...o,state:o.account?"active":"paid"};
  }
  if(b.op==="sync"){
    const results=await Promise.allSettled(queue.map(async ref=>settle(await commerce("lookup",{reference:ref}))));
    const failed=results.filter(r=>r.status==="rejected").length;
    return answer(failed?503:200,{checked:results.length,failed});
  }
  if(b.op==="ready"){
    await Promise.all([ledger("ready",assessmentContext),attempts("SPM-ELITE-00000000-0000000000000000")]);
    return answer(200,{ready:true,product:"SPM-ELITE",currency:"COP",amountInCents:assessmentContext.amountInCents});
  }
  if(b.op==="buy"){
    let o=await commerce("buy",{browser,assessmentHash:b.assessmentHash});
    if(!o||!reference.test(o.reference)||!Number.isSafeInteger(o.amountInCents)||o.amountInCents<=0||o.currency!=="COP"||!o.assessmentId)throw Error("unavailable");
    if(o.transaction)return answer(200,{state:o.account?"active":"paid"});
    await ledger("reserve",o);
    const current=await settle(o);
    if(current.state!=="new"&&current.state!=="failed")return answer(200,{state:current.state});
    const until=new Date(o.until).toISOString();
    const signature=await sha(o.reference+o.amountInCents+"COP"+until+secret);
    const url=new URL("https://checkout.wompi.co/p/");
    url.search=new URLSearchParams({"public-key":pub,"amount-in-cents":String(o.amountInCents),currency:"COP",reference:o.reference,
      "signature:integrity":signature,"expiration-time":until,"redirect-url":returnUrl}).toString();
    return answer(200,{url:url.href,amountInCents:o.amountInCents,currency:"COP",product:"SPM-ELITE"});
  }
  let known, order;
  if(b.transaction){
    if(typeof b.transaction!=="string"||!id.test(b.transaction))return answer(400,{error:"transaction"});
    known=await official("/"+b.transaction);
    if(known?.id!==b.transaction||!reference.test(known.reference))return answer(404,{error:"order"});
    order=await commerce("lookup",{reference:known.reference});
  }else order=await commerce("lookup",{browser});
  const o=await settle(order,known);
  if(!o)return answer(404,{error:"order"});
  if(b.op==="status"||o.state!=="paid")return answer(200,{state:o.state});
  if(b.op==="code"){
    const queued=await commerce("resend",{reference:o.reference});
    return answer(200,{state:queued?"queued":"wait"});
  }
  if(typeof b.password!=="string"||b.password.length<8||b.password.length>128||typeof b.code!=="string"||!/^\d{8}$/.test(b.code))return answer(400,{error:"credentials"});
  const digest=await rpc("spm_guest_code_digest",{p_ref:o.reference,p_code:b.code});
  const email=await commerce("check",{reference:o.reference,digest});
  if(!email)return answer(403,{error:"code"});
  const client=createClient(project,anon,{auth});
  const creds={email,password:b.password};
  let sign=await client.auth.signInWithPassword(creds);
  if(!sign.data.session){
    const created=await db.auth.admin.createUser({...creds,email_confirm:true});
    if(created.error)return answer(409,{error:"account_password"});
    sign=await client.auth.signInWithPassword(creds);
  }
  const s=sign.data.session;
  if(!s?.user?.email_confirmed_at||s.user.is_anonymous||s.user.email?.toLowerCase()!==email)return answer(403,{error:"account"});
  if(!await commerce("activate",{reference:o.reference,digest,email,account:s.user.id}))return answer(409,{error:"activation"});
  try{await settle(await commerce("lookup",{reference:o.reference}));}catch{}
  return answer(200,{state:"active",session:{access_token:s.access_token,refresh_token:s.refresh_token,expires_in:s.expires_in}});
 }catch{return answer(503,{error:"unavailable"});}
});
