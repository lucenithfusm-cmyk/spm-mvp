import { createHash, createHmac, randomUUID } from "node:crypto";

const callback = "https://id-preview--bf19ce40-5001-46d8-9ac1-f3baf8d0248a.lovable.app/api/public/control/buyer-handoff";
const allowedState = /^[A-Za-z0-9_-]{43}$/;
const replyHeaders = {
  "Content-Type": "text/html; charset=utf-8", "Cache-Control": "private, no-store",
  "Referrer-Policy": "no-referrer", "X-Robots-Tag": "noindex, nofollow",
  "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'; form-action 'self'; frame-ancestors 'none'; base-uri 'none'",
};

function loginPage(state, message = "") {
  return `<!doctype html><html lang="es"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>SPM Control · Sandbox</title><style>body{font:1rem system-ui;background:#0d2928;color:#fff;max-width:28rem;margin:3rem auto;padding:1.25rem}label,input,button{display:block;margin:1rem 0}input,button{box-sizing:border-box;padding:.8rem;width:100%;font:inherit}button{background:#c5a46c;color:#102522;border:0}</style><main><h1>SPM Control · Sandbox</h1><p>Ingresa con tu cuenta de prueba.</p>${message ? `<p role="alert">${message}</p>` : ""}<form method="post"><input type="hidden" name="state" value="${state}"><label>Correo de prueba<input name="email" type="email" autocomplete="username" required maxlength="254"></label><label>Contraseña<input name="password" type="password" autocomplete="current-password" required maxlength="256"></label><button>Continuar a la tienda</button></form></main></html>`;
}

export async function GET(request) {
  return handle(request);
}

export async function POST(request) {
  return handle(request);
}

// Vercel excludes the Supabase function source from its deployment.
function sandboxProjectMatches(url, ref) {
  return /^[a-z0-9]{20}$/.test(ref ?? "") &&
    !["jogirmziqjlsttbbarcx", "nuuoqazusehzauqpqnpb"].includes(ref) &&
    [`https://${ref}.supabase.co`, `https://${ref}.supabase.co/`].includes(url);
}

async function handle(request) {
  const { VERCEL_ENV, SPM_CENTRAL_SANDBOX_PROJECT_REF: ref,
    SPM_CENTRAL_SANDBOX_SUPABASE_URL: supabase, SPM_CENTRAL_SANDBOX_PUBLISHABLE_KEY: publicKey,
    SPM_CENTRAL_COMMERCE_SHARED_SECRET: secret, SPM_CENTRAL_COMMERCE_AUDIENCE: audience } = process.env;
  if (VERCEL_ENV !== "preview" || !sandboxProjectMatches(supabase, ref) ||
      !publicKey || !secret || secret.length < 32 || !audience) {
    return new Response("Inicio de sesión Sandbox no disponible.", { status: 503, headers: replyHeaders });
  }
  const url = new URL(request.url);
  const state = url.searchParams.get("state") ?? "";
  if (!allowedState.test(state) || url.searchParams.get("return_to") !== callback) {
    return new Response("Solicitud de inicio de sesión inválida.", { status: 400, headers: replyHeaders });
  }
  if (request.method === "GET") return new Response(loginPage(state), { headers: replyHeaders });
  if (request.headers.get("origin") !== url.origin ||
      !request.headers.get("content-type")?.startsWith("application/x-www-form-urlencoded") ||
      Number(request.headers.get("content-length") ?? 0) > 4096) {
    return new Response("Solicitud inválida.", { status: 400, headers: replyHeaders });
  }
  try {
    const form = await request.formData();
    const email = form.get("email"), password = form.get("password");
    if (form.get("state") !== state || typeof email !== "string" || typeof password !== "string" ||
        !email || email.length > 254 || !password || password.length > 256) {
      return new Response("Solicitud inválida.", { status: 400, headers: replyHeaders });
    }
    const authUrl = new URL("/auth/v1/token?grant_type=password", supabase);
    const auth = await fetch(authUrl, { method: "POST", redirect: "error", signal: AbortSignal.timeout(8000),
      headers: { apikey: publicKey, "Content-Type": "application/json" },
      body: JSON.stringify({ email, password }) });
    if (!auth.ok) return new Response(loginPage(state, "No pudimos iniciar sesión con esa cuenta de prueba."),
      { status: auth.status === 429 ? 429 : 401, headers: replyHeaders });
    const { access_token: bearerToken } = await auth.json();
    if (typeof bearerToken !== "string") throw Error("Missing buyer session");
    const raw = JSON.stringify({ version: 1, audience, operation: "IssueBuyerHandoffV1", bearerToken,
      environment: "test", state, returnTo: callback });
    const timestamp = String(Math.floor(Date.now() / 1000));
    const nonce = randomUUID();
    const digest = createHash("sha256").update(raw).digest("hex");
    const signature = createHmac("sha256", secret).update(`${timestamp}.${nonce}.${digest}`).digest("hex");
    const issued = await fetch(new URL("/functions/v1/spm-control-commerce-sandbox", supabase), {
      method: "POST", body: raw, redirect: "error", signal: AbortSignal.timeout(8000),
      headers: { "Content-Type": "application/json", "X-SPM-Service": "spm-commerce-v1",
        "X-SPM-Timestamp": timestamp, "X-SPM-Nonce": nonce, "X-SPM-Signature": signature } });
    if (!issued.ok) throw Error("Handoff unavailable");
    const { code } = await issued.json();
    if (typeof code !== "string" || !/^[a-f0-9]{64}$/.test(code)) throw Error("Invalid code");
    const redirect = new URL(callback);
    redirect.searchParams.set("code", code);
    redirect.searchParams.set("state", state);
    return new Response(null, { status: 303, headers: { ...replyHeaders, Location: redirect.href } });
  } catch {
    return new Response(loginPage(state, "El inicio de sesión de prueba no está disponible. Intenta de nuevo."),
      { status: 503, headers: replyHeaders });
  }
}
