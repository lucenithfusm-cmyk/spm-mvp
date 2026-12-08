const SKU = "SPM-CONTROL";
const uuid = /^[a-f0-9]{8}-[a-f0-9]{4}-[1-8][a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i;
const nonceV4 = /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i;
const orderReference = /^SPM-CONTROL-\d{8}-[A-F0-9]{12}$/i;
const transactionId = /^[A-Za-z0-9_-]{1,128}$/;
const encoder = new TextEncoder();
const handoffState = /^[A-Za-z0-9_-]{43}$/;
const callback = "https://id-preview--bf19ce40-5001-46d8-9ac1-f3baf8d0248a.lovable.app/api/public/control/buyer-handoff";

function reply(status, body) {
  return Response.json(body, { status, headers: { "Cache-Control": "private, no-store" } });
}

function exact(value, keys) {
  return value && typeof value === "object" && !Array.isArray(value) &&
    Object.keys(value).length === keys.length && keys.every(key => Object.hasOwn(value, key));
}

function hex(bytes) {
  return Array.from(new Uint8Array(bytes), byte => byte.toString(16).padStart(2, "0")).join("");
}

async function requestBody(request) {
  if (!request.body) return null;
  const reader = request.body.getReader();
  const chunks = [];
  let size = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > 16384) {
        await reader.cancel();
        return null;
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }
  const bytes = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return bytes;
}

function fromHex(value) {
  return Uint8Array.from(value.match(/../g), byte => parseInt(byte, 16));
}

export function sandboxProjectMatches(url, testRef) {
  if (!/^[a-z0-9]{20}$/.test(testRef) || testRef === "jogirmziqjlsttbbarcx" ||
      testRef === "nuuoqazusehzauqpqnpb") return false;
  return url === `https://${testRef}.supabase.co` || url === `https://${testRef}.supabase.co/`;
}

export function createHandler({ config, store, auth, clock = Date.now }) {
  const key = crypto.subtle.importKey("raw", encoder.encode(config.secret),
    { name: "HMAC", hash: "SHA-256" }, false, ["verify"]);

  return async request => {
    if (request.method !== "POST") return reply(405, { error: "method_not_allowed" });
    const timestamp = request.headers.get("X-SPM-Timestamp") ?? "";
    const nonce = request.headers.get("X-SPM-Nonce") ?? "";
    const signature = request.headers.get("X-SPM-Signature") ?? "";
    const now = Math.floor(clock() / 1000);
    if (request.headers.get("X-SPM-Service") !== "spm-commerce-v1" ||
        !/^\d{10}$/.test(timestamp) || Math.abs(now - Number(timestamp)) > 300 ||
        !nonceV4.test(nonce) || !/^[a-f0-9]{64}$/.test(signature)) {
      return reply(401, { error: "unauthorized" });
    }
    try {
      const raw = await requestBody(request);
      if (!raw) return reply(413, { error: "payload_too_large" });
      const digest = hex(await crypto.subtle.digest("SHA-256", raw));
      const verified = await crypto.subtle.verify("HMAC", await key, fromHex(signature),
        encoder.encode(`${timestamp}.${nonce}.${digest}`));
      if (!verified) return reply(401, { error: "unauthorized" });
      let body;
      try { body = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(raw)); } catch { return reply(400, { error: "invalid_request" }); }
      if (body?.version !== 1 || body.audience !== config.audience) {
        return reply(401, { error: "unauthorized" });
      }
      if (!await store.claimNonce(nonce)) return reply(409, { error: "replay" });
      const { operation, identity } = body;
      const common = ["version", "audience", "operation"];
      if (operation === "ExchangeBuyerHandoffV1") {
        if (!exact(body, [...common, "code", "state", "environment"]) || body.environment !== "test" ||
            typeof body.state !== "string" || !handoffState.test(body.state) ||
            typeof body.code !== "string" || !/^[a-f0-9]{64}$/.test(body.code)) {
          return reply(400, { error: "invalid_request" });
        }
        const codeHash = hex(await crypto.subtle.digest("SHA-256", encoder.encode(body.code)));
        const buyer = await store.consumeCode({ codeHash, state: body.state, audience: config.audience });
        if (!buyer || !uuid.test(buyer.userId) || !Number.isSafeInteger(buyer.expiresAt) ||
            buyer.expiresAt <= now) return reply(401, { error: "unauthorized" });
        return reply(200, { version: 1, operation, identity: { userId: buyer.userId,
          namespace: config.namespace }, environment: "test", expiresAt: buyer.expiresAt });
      }
      if (operation === "ResolveBuyerIdentityV1" || operation === "IssueBuyerHandoffV1") {
        const issue = operation === "IssueBuyerHandoffV1";
        if (issue && (body.returnTo !== callback || typeof body.state !== "string" || !handoffState.test(body.state))) {
          return reply(400, { error: "invalid_request" });
        }
        if (!exact(body, [...common, "bearerToken", "environment", ...(issue ? ["state", "returnTo"] : [])]) || body.environment !== "test" ||
            typeof body.bearerToken !== "string" || body.bearerToken.length > 8192 ||
            !/^[\w-]+\.[\w-]+\.[\w-]+$/.test(body.bearerToken)) {
          return reply(401, { error: "unauthorized" });
        }
        const buyer = await auth.resolve(body.bearerToken);
        if (!buyer || !uuid.test(buyer.userId) || !Number.isSafeInteger(buyer.expiresAt) ||
            buyer.expiresAt <= now) return reply(401, { error: "unauthorized" });
        if (issue) {
          const code = hex(crypto.getRandomValues(new Uint8Array(32)));
          const codeHash = hex(await crypto.subtle.digest("SHA-256", encoder.encode(code)));
          await store.issueCode({ codeHash, userId: buyer.userId, state: body.state,
            audience: config.audience, expiresAt: Math.min(buyer.expiresAt, now + 900) });
          return reply(200, { version: 1, operation, code });
        }
        return reply(200, { version: 1, operation,
          identity: { userId: buyer.userId, namespace: config.namespace },
          environment: "test", expiresAt: buyer.expiresAt });
      }

      if (!exact(identity, ["userId", "namespace"]) || typeof identity.userId !== "string" || !uuid.test(identity.userId) ||
          identity.namespace !== config.namespace || body.sku !== SKU) {
        return reply(400, { error: "invalid_request" });
      }
      if (operation === "ReadProductAccessV1" &&
          exact(body, [...common, "identity", "sku", "environment"]) && body.environment === "test") {
        const state = await store.read(identity.userId);
        if (!["pending", "active", "revoked"].includes(state)) throw Error("Invalid state");
        return reply(200, { version: 1, operation, identity, sku: SKU, state });
      }
      const { payment } = body;
      if (operation !== "GrantProductAccessV1" ||
          !exact(body, [...common, "identity", "sku", "idempotencyKey", "orderReference", "preserveProgress", "payment"]) ||
          body.preserveProgress !== true || typeof body.orderReference !== "string" ||
          !orderReference.test(body.orderReference) ||
          !exact(payment, ["provider", "transactionId", "environment", "amountInCents", "currency"]) ||
          payment.provider !== "wompi" || payment.environment !== "test" ||
          payment.amountInCents !== 12900000 || payment.currency !== "COP" ||
          typeof payment.transactionId !== "string" || !transactionId.test(payment.transactionId) ||
          body.idempotencyKey !== `fulfilment:wompi:test:${payment.transactionId}`) {
        return reply(400, { error: "invalid_request" });
      }
      const result = await store.grant({ userId: identity.userId, reference: body.orderReference,
        transaction: payment.transactionId });
      if (!result) return reply(409, { error: "grant_conflict" });
      return reply(200, { version: 1, idempotencyKey: body.idempotencyKey, entitlementId: result,
        identity, sku: SKU, state: "active", progressPreserved: true });
    } catch {
      return reply(503, { error: "sandbox_unavailable" });
    }
  };
}
