import { createClient } from "npm:@supabase/supabase-js@2.119.0";
import { controlLedger } from "../_shared/control-live-ledger.ts";

const project = "https://jogirmziqjlsttbbarcx.supabase.co";
const wompi = "https://production.wompi.co/v1/transactions";
const reply = (status:number, body:object) => Response.json(body,{status,headers:{"Cache-Control":"private, no-store"}});
async function official(url:string,key:string) {
  const r = await fetch(url,{headers:{Authorization:"Bearer " + key,Accept:"application/json"},
    redirect:"error",signal:AbortSignal.timeout(8000)});
  if (!r.ok) throw new Error("merchant_unavailable");
  return (await r.json()).data;
}
Deno.serve(async req => {
  if (req.method !== "POST") return reply(405,{error:"method_not_allowed"});
  const svc=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY"), privateKey=Deno.env.get("WOMPI_PROD_PRIVATE_KEY");
  if (Deno.env.get("SUPABASE_URL") !== project || !svc || !privateKey?.startsWith("prv_prod_")) return reply(503,{error:"merchant_configuration_required"});
  const db=createClient(project,svc,{auth:{persistSession:false,autoRefreshToken:false}});
  const credential = req.headers.get("x-spm-dispatch") || "";
  if (credential.length!==64) return reply(401,{error:"unauthorized"});
  const scope = new URL(req.url).searchParams.get("check") === "merchant" ? "merchant" : "orders";
  const auth = await db.rpc("spm_control_live_authorize_dispatch",{p_token:credential,p_scope:scope});
  if (auth.error || auth.data!==true) return reply(401,{error:"unauthorized"});
  try {
    const credential = await db.rpc("spm_control_live_service_credential");
    if (credential.error || !credential.data) return reply(503,{error:"ledger_configuration"});
    const serviceToken=credential.data;
    // A unique, non-order reference checks read access without creating a payment or exposing customer data.
    if (new URL(req.url).searchParams.get("check")==="merchant") {
      const result=await official(wompi+"?reference=SPM-CONTROL-PREFLIGHT-"+crypto.randomUUID(),privateKey);
      const admin=await controlLedger(serviceToken,{op:"ready"});
      return Array.isArray(result) && result.length===0 && admin.ready===true ? reply(200,{merchantLookup:true,adminLedger:true}) : reply(503,{error:"connections_unverified"});
    }
    const {data:orders,error}=await db.rpc("spm_control_live_claim_reconciliation");
    if (error || !Array.isArray(orders)) return reply(503,{error:"queue_unavailable"});
    const results=await Promise.allSettled(orders.map(async ({reference,user_id:userId,transaction_id:paidId})=>{
      let transactionId=paidId;
      if(!transactionId){
        const list=await official(wompi+"?reference="+encodeURIComponent(reference),privateKey);
        if(!Array.isArray(list)) throw new Error("invalid_list");
        const approved=list.filter(tx=>tx.reference===reference && tx.status==="APPROVED");
        if(approved.length===0) return false;
        if(approved.length!==1)throw new Error("unresolved_payment");
        transactionId=approved[0].id;
      }
      if(!/^[a-zA-Z0-9-]{5,100}$/.test(transactionId))throw new Error("invalid_transaction");
      const tx=await official(wompi+"/"+encodeURIComponent(transactionId),privateKey);
      if(tx?.id!==transactionId || tx.reference!==reference || tx.status!=="APPROVED" ||
        tx.amount_in_cents!==12900000 || tx.currency!=="COP" || tx.payment_link_id) throw new Error("unmatched_payment");
      const receipt={reference,userId,transactionId};
      const acknowledged=(ack:any)=>ack.accepted===true && ack.reference===reference && ack.userId===userId && ack.transactionId===transactionId;
      const recorded=await controlLedger(serviceToken,{op:"record",...receipt,amount:tx.amount_in_cents,currency:tx.currency,status:tx.status});
      if(!acknowledged(recorded)) throw new Error("ledger_mismatch");
      const grant=await db.rpc("spm_control_live_deliver",{p_user:userId,p_reference:reference,p_transaction:transactionId,p_amount:tx.amount_in_cents,p_currency:tx.currency});
      if(grant.error||!grant.data) throw new Error("grant_pending");
      const finished=await controlLedger(serviceToken,{op:"finish",...receipt});
      if(!acknowledged(finished))throw new Error("receipt_pending");
      const done=await db.rpc("spm_control_live_confirm_delivery",{p_reference:reference,p_transaction:transactionId,p_user:userId});
      if(done.error||done.data!==true)throw new Error("receipt_pending");
      return true;
    }));
    const failed=results.filter(r=>r.status==="rejected").length;
    return reply(failed?503:200,{checked:results.length,failed});
  } catch {return reply(503,{error:"merchant_lookup_unavailable"});}
});
