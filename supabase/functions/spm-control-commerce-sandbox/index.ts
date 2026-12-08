import { createClient } from "jsr:@supabase/supabase-js@2";
import { createHandler, sandboxProjectMatches } from "./handler.mjs";

const env = (name: string) => Deno.env.get(name) ?? "";
const url = env("SUPABASE_URL");
const testRef = env("SPM_CENTRAL_SANDBOX_PROJECT_REF");
const secret = env("SPM_CENTRAL_COMMERCE_SHARED_SECRET");
const audience = env("SPM_CENTRAL_COMMERCE_AUDIENCE");
const namespace = env("SPM_CENTRAL_BUYER_NAMESPACE");
const serviceKey = env("SUPABASE_SERVICE_ROLE_KEY");

if (!sandboxProjectMatches(url, testRef) || !serviceKey || secret.length < 32 ||
    !audience || !namespace) {
  Deno.serve(() => Response.json({ error: "sandbox_unavailable" }, { status: 503 }));
} else {
  const db = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
  async function rpc(name: string, args: Record<string, string | number>) {
    const { data, error } = await db.rpc(name, args);
    if (error) throw Error("Sandbox RPC failed");
    return data;
  }

  Deno.serve(createHandler({
    config: { secret, audience, namespace },
    auth: {
      async resolve(token: string) {
        const { data, error } = await db.auth.getUser(token);
        if (error || !data.user || data.user.is_anonymous) return null;
        const claims = JSON.parse(atob(token.split(".")[1].replaceAll("-", "+").replaceAll("_", "/")));
        if (claims.sub !== data.user.id ||
            claims.iss !== `${url.replace(/\/$/, "")}/auth/v1`) return null;
        return { userId: data.user.id, expiresAt: claims.exp };
      },
    },
    store: {
      claimNonce: (nonce: string) => rpc("spm_sandbox_control_claim_nonce", { p_nonce: nonce }),
      issueCode: ({ codeHash, userId, state, audience, expiresAt }: {
        codeHash: string; userId: string; state: string; audience: string; expiresAt: number;
      }) => rpc("spm_sandbox_control_issue", { p_hash: codeHash, p_user: userId, p_state: state,
        p_audience: audience, p_session_exp: expiresAt }),
      consumeCode: ({ codeHash, state, audience }: { codeHash: string; state: string; audience: string }) =>
        rpc("spm_sandbox_control_consume", { p_hash: codeHash, p_state: state, p_audience: audience }),
      read: (userId: string) => rpc("spm_sandbox_control_read", { p_user: userId }),
      grant: ({ userId, reference, transaction }: { userId: string; reference: string; transaction: string }) =>
        rpc("spm_sandbox_control_grant", { p_user: userId, p_reference: reference, p_transaction: transaction }),
    },
  }));
}
