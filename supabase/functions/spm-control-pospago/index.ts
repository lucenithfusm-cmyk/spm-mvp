import { createClient } from "npm:@supabase/supabase-js@2.119.0";
import { createRemoteJWKSet, jwtVerify } from "npm:jose@5.10.0";
import { controlLedger } from "../_shared/control-live-ledger.ts";

const base = "https://jogirmziqjlsttbbarcx.supabase.co";
const transactions = "https://production.wompi.co/v1/transactions";
const returnUrl = "https://spm-control.q4wk2zg4g2.chatgpt.site/activar";
const sender = "spm.sexology@gmail.com";
const keys = createRemoteJWKSet(new URL("https://www.googleapis.com/oauth2/v3/certs"));
const hex64 = /^[a-f0-9]{64}$/;
const txId = /^[A-Za-z0-9-]{5,100}$/;
const refPattern = /^SPM-CONTROL-\d{8}-[A-F0-9]{12}$/;
const json = (status:number,body:object) => Response.json(body,{status,headers:{"Cache-Control":"private, no-store","Referrer-Policy":"no-referrer"}});
async function sha(value:string) {
  const bytes = new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(value)));
  return Array.from(bytes,n=>n.toString(16).padStart(2,"0")).join("");
}
Deno.serve(async req => {
  if(req.method!=="POST")return json(405,{error:"method"});
  if(Deno.env.get("SUPABASE_URL")!==base)return json(503,{error:"configuration"});
  const db = createClient(base,Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,{auth:{persistSession:false,autoRefreshToken:false}});
  async function rpc(name:string,params:Record<string,unknown>={}) {
    const {data,error}=await db.rpc(name,params);
    if(error)throw Error("storage");
    return data;
  }
  try {
    const raw=await req.text();
    if(raw.length>3600)return json(413,{error:"input"});
    const b=JSON.parse(raw);
    if(b.op==="mail_claim"||b.op==="mail_ack"){
      const token=req.headers.get("x-spm-google")||"";
      if(!token||token.length>9000)return json(401,{error:"sender"});
      const cfg=await rpc("spm_guest_mail_config");
      if(!cfg?.aud||!cfg.sub)return json(403,{error:"sender_setup"});
      try {
        const {payload}=await jwtVerify(token,keys,{algorithms:["RS256"],issuer:["accounts.google.com","https://accounts.google.com"],audience:cfg.aud,requiredClaims:["iat","exp","sub"]});
        if(payload.sub!==cfg.sub||payload.email!==sender||payload.email_verified!==true)throw Error();
      }catch{return json(403,{error:"sender_identity"});}
      if(b.op==="mail_claim"){
        if(!Number.isInteger(b.capacity)||b.capacity<0||b.capacity>10000)return json(400,{error:"capacity"});
        const control=await rpc("spm_guest_mail_claim",{p_capacity:b.capacity});
        if(control || b.capacity<1)return json(200,{job:control});
        const vitality=await rpc("spm_vitality_commerce",{p:{op:"claim"}});
        if(vitality)return json(200,{job:vitality});
        return json(200,{job:await rpc("spm_elite_commerce",{p:{op:"claim"}})});
      }
      if(!hex64.test(b.ticket)||typeof b.id!=="string"||!/^[\da-f-]{36}$/i.test(b.id))return json(400,{error:"receipt"});
      const ok=await rpc("spm_guest_mail_ack",{p_id:b.id,p_ticket:b.ticket}) ||
        await rpc("spm_vitality_commerce",{p:{op:"ack",id:b.id,ticket:b.ticket}}) ||
        await rpc("spm_elite_commerce",{p:{op:"ack",id:b.id,ticket:b.ticket}});
      return json(ok?200:409,{ok});
    }
    const privateKey=Deno.env.get("WOMPI_PROD_PRIVATE_KEY"),pub=Deno.env.get("WOMPI_PROD_PUBLIC_KEY"),integrity=Deno.env.get("WOMPI_PROD_INTEGRITY_SECRET");
    if(!privateKey?.startsWith("prv_prod_")||!pub?.startsWith("pub_prod_")||!integrity?.startsWith("prod_integrity_"))return json(503,{error:"merchant_configuration"});
    async function official(suffix:string){
      const res=await fetch(transactions+suffix,{headers:{Authorization:"Bearer "+privateKey},redirect:"error",signal:AbortSignal.timeout(8000)});
      if(!res.ok)throw Error("merchant");
      return (await res.json()).data;
    }
    async function lookup(reference:string|null,browser:string|null=null){
      return await rpc("spm_guest_lookup",{p_browser:browser,p_ref:reference});
    }
    const sync=b.op==="sync";
    let browser:string|null=null,ready=false;
    if(sync){
      const key=req.headers.get("x-spm-dispatch")||"";
      if(!hex64.test(key)||!await rpc("spm_guest_consume_ticket",{p_token:key}))return json(401,{error:"scheduler"});
    }else{
      const key=req.headers.get("x-spm-portal")||"";
      if(!hex64.test(key))return json(401,{error:"portal"});
      const gate=await rpc("spm_guest_gateway",{p_token:key});
      if(!gate?.portal)return json(401,{error:"portal"});
      ready=gate.mailer===true;
      if(b.op==="ready")return json(200,{ready});
      if(!["buy","status","code","activate"].includes(b.op)||!hex64.test(b.browser)||!hex64.test(b.bucket))return json(400,{error:"input"});
      if(!await rpc("spm_guest_rate",{p_bucket:b.bucket}))return json(429,{error:"rate"});
      browser=await sha(b.browser);
    }
    const service=await rpc("spm_control_live_service_credential");
    async function ledger(op:string,o:any,tx?:any){
      const data={op,reference:o.reference,userId:o.purchase,...(tx?{transactionId:tx.id,amount:tx.amount_in_cents,currency:tx.currency,status:tx.status}:{}),...(op==="guest_finish"?{transactionId:o.tx,accountId:o.uid}:{})};
      const ack=await controlLedger(service,data);
      if(ack.reference!==o.reference||ack.userId!==o.purchase||(op!=="guest_reserve"&&(!ack.accepted||ack.transactionId!==data.transactionId)))throw Error("ledger");
    }
    async function settle(o:any,known?:any){
      if(!o)return null;
      if(!o.tx){
        let tx=known?.reference===o.reference&&known.status==="APPROVED"?known:undefined;
        if(!tx){
          const list=await official("?reference="+encodeURIComponent(o.reference));
          if(!Array.isArray(list))throw Error("merchant");
          const attempts=list.filter(t=>t.reference===o.reference);
          const matches=attempts.filter(t=>t.status==="APPROVED");
          if(matches.length===0){
            // A previous failed attempt must not hide a newer pending or approved retry.
            const failed=attempts.length>0&&attempts.every(t=>["DECLINED","VOIDED","ERROR"].includes(t.status));
            return {...o,payment_state:failed?"failed":"pending"};
          }
          if(matches.length!==1||!txId.test(matches[0].id))throw Error("ambiguous");
          tx=await official("/"+encodeURIComponent(matches[0].id));
          if(tx?.id!==matches[0].id)throw Error("transaction");
        }
        if(tx?.reference!==o.reference||tx.status!=="APPROVED")return o;
        if(!txId.test(tx.id)||tx.amount_in_cents!==12900000||tx.currency!=="COP"||tx.payment_link_id||typeof tx.customer_email!=="string"||tx.customer_email.length>254||!/^[^\s,;<>@]+@[^\s,;<>@]+\.[^\s,;<>@]+$/.test(tx.customer_email))throw Error("payment_data");
        await ledger("guest_reserve",o);
        await ledger("guest_record",o,tx);
        if(!await rpc("spm_guest_register_payment",{p_ref:o.reference,p_tx:tx.id,p_email:tx.customer_email}))throw Error("payment_record");
        o=await lookup(o.reference);
      }
      if(o?.uid&&!o.finished){
        await ledger("guest_finish",o);
        if(!await rpc("spm_guest_delivered",{p_ref:o.reference,p_tx:o.tx,p_uid:o.uid}))throw Error("receipt");
      }
      return o;
    }
    if(sync){
      const orders=await rpc("spm_guest_due");
      const results=await Promise.allSettled(orders.map(async (row:any)=>settle(await lookup(row.ref))));
      const failed=results.filter(r=>r.status==="rejected").length;
      return json(failed?503:200,{checked:results.length,failed});
    }
    if(b.op==="buy"){
      if(!ready||!await rpc("spm_control_live_sales_ready"))return json(503,{error:"activation_unavailable"});
      const o=await rpc("spm_guest_purchase",{p_browser:browser});
      if(o.paid)return json(200,{activate:true});
      await ledger("guest_reserve",o);
      const url=new URL("https://checkout.wompi.co/p/");
      const signature=await sha(o.reference+"12900000COP"+integrity);
      url.search=new URLSearchParams({"public-key":pub,currency:"COP","amount-in-cents":"12900000",reference:o.reference,"signature:integrity":signature,"redirect-url":returnUrl}).toString();
      return json(200,{url:url.href});
    }
    let o=await lookup(null,browser),known;
    if(b.transaction){
      if(!txId.test(b.transaction))return json(400,{error:"reference"});
      known=await official("/"+encodeURIComponent(b.transaction));
      if(known?.id!==b.transaction||!refPattern.test(known.reference))return json(404,{error:"unknown_order"});
      o=await lookup(known.reference);
    }
    if(!o)return json(404,{error:"unknown_order"});
    o=await settle(o,known);
    if(!o.tx)return json(200,{state:o.payment_state==="failed"?"failed":"pending"});
    if(o.uid)return json(200,{state:"active"});
    if(b.op==="status")return json(200,{state:"paid"});
    if(b.op==="code"){
      await rpc("spm_guest_mail_enqueue",{p_ref:o.reference,p_automatic:false});
      return json(200,{state:"queued"});
    }
    if(!/^\d{8}$/.test(b.code)||typeof b.password!=="string"||b.password.length<8||b.password.length>128)return json(400,{error:"credentials"});
    const digest=await rpc("spm_guest_code_digest",{p_ref:o.reference,p_code:b.code});
    const email=await rpc("spm_guest_check_code",{p_ref:o.reference,p_digest:digest});
    if(!email)return json(403,{error:"code"});
    const userClient=createClient(base,Deno.env.get("SUPABASE_ANON_KEY")!,{auth:{persistSession:false,autoRefreshToken:false}});
    const credentials={email,password:b.password};
    let sign=await userClient.auth.signInWithPassword(credentials);
    if(!sign.data.session){
      const created=await db.auth.admin.createUser({...credentials,email_confirm:true});
      if(created.error)return json(409,{error:"account_password"});
      sign=await userClient.auth.signInWithPassword(credentials);
    }
    const session=sign.data.session;
    if(!session?.user?.email_confirmed_at||session.user.email?.toLowerCase()!==email)return json(403,{error:"account"});
    if(!await rpc("spm_guest_activate",{p_ref:o.reference,p_digest:digest,p_user:session.user.id}))return json(409,{error:"activation"});
    // Admin acknowledgement is retried by the scheduler if accounting is temporarily unavailable.
    try{await settle(await lookup(o.reference));}catch{}
    return json(200,{state:"active",session:{access_token:session.access_token,refresh_token:session.refresh_token,expires_in:session.expires_in}});
  }catch{return json(503,{error:"temporarily_unavailable"});}
});
