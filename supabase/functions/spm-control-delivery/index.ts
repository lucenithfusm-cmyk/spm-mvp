import { createClient } from "npm:@supabase/supabase-js@2.119.0";

const project = "https://jogirmziqjlsttbbarcx.supabase.co";
const namespace = "jogirmziqjlsttbbarcx";
const encoder = new TextEncoder();
const reply = (status: number, value: object) => Response.json(value, {
  status, headers: { "Cache-Control": "private, no-store" },
});
const hex = (buffer: ArrayBuffer) => Array.from(new Uint8Array(buffer), n => n.toString(16).padStart(2, "0")).join("");

Deno.serve(async request => {
  if (request.method !== "POST") return reply(405, { error: "method_not_allowed" });
  const secret = Deno.env.get("SPM_CONTROL_WOMPI_PROD_RELAY_SECRET")?.trim();
  const privateKey = Deno.env.get("WOMPI_PROD_PRIVATE_KEY");
  const serviceRole = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (Deno.env.get("SUPABASE_URL") !== project || !serviceRole || !privateKey?.startsWith("prv_prod_") || !secret || secret.length < 32) {
    return reply(503, { error: "not_configured" });
  }
  const timestamp = request.headers.get("x-spm-timestamp") ?? "";
  const signature = request.headers.get("x-spm-signature") ?? "";
  if (!/^\d{10}$/.test(timestamp) || Math.abs(Date.now()/1000 - Number(timestamp)) > 300 ||
      !/^[a-f0-9]{64}$/.test(signature)) return reply(401, { error: "unauthorized" });
  try {
    const reader = request.body?.getReader();
    if (!reader) return reply(400,{error:"missing_body"});
    const bytes = new Uint8Array(1024);
    let size = 0;
    while (true) {
      const {value,done} = await reader.read();
      if (done) break;
      if (size + value.length > bytes.length) {
        await reader.cancel();
        return reply(413,{error:"too_large"});
      }
      bytes.set(value,size);
      size += value.length;
    }
    const raw = bytes.subarray(0,size);
    const digest = hex(await crypto.subtle.digest("SHA-256",raw));
    const key = await crypto.subtle.importKey("raw",encoder.encode(secret),{name:"HMAC",hash:"SHA-256"},false,["verify"]);
    const mac = Uint8Array.from(signature.match(/../g)!, v => parseInt(v,16));
    const authenticated = await crypto.subtle.verify("HMAC",key,mac,encoder.encode(["spm-control-delivery-v1",timestamp,digest].join(".")));
    if (!authenticated) return reply(401,{error:"unauthorized"});
    const claim = JSON.parse(new TextDecoder().decode(raw));
    if (claim.version !== 1 || claim.namespace !== namespace ||
        !/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(claim.userId) ||
        !/^SPM-CONTROL-\d{8}-[A-F0-9]{12}$/.test(claim.reference) ||
        !/^[A-Za-z0-9-]{5,100}$/.test(claim.transactionId)) return reply(422,{error:"invalid_claim"});
    const verification = await fetch("https://production.wompi.co/v1/transactions/" + claim.transactionId, {
      headers: {Authorization:"Bearer " + privateKey, Accept:"application/json"},
      redirect:"error",signal:AbortSignal.timeout(8000),
    });
    if (!verification.ok) return reply(503,{error:"verification_pending"});
    const tx = (await verification.json()).data;
    if (tx?.id !== claim.transactionId || tx.reference !== claim.reference || tx.amount_in_cents !== 12900000 ||
        tx.currency !== "COP" || tx.status !== "APPROVED" || tx.payment_link_id) return reply(409,{error:"payment_mismatch"});
    const db = createClient(project,serviceRole,{auth:{persistSession:false,autoRefreshToken:false}});
    const grant = await db.rpc("spm_control_live_deliver",{
      p_user:claim.userId,p_reference:claim.reference,p_transaction:tx.id,
      p_amount:tx.amount_in_cents,p_currency:tx.currency,
    });
    if (grant.error || !grant.data) return reply(503,{error:"delivery_pending"});
    return reply(200,{version:1,active:true,reference:claim.reference,transactionId:tx.id,userId:claim.userId});
  } catch {
    return reply(503,{error:"delivery_unavailable"});
  }
});
