import assert from "node:assert/strict";
import { createHash, createHmac, randomUUID } from "node:crypto";
import { test } from "node:test";
import { createHandler, sandboxProjectMatches } from "./handler.mjs";

const config = { secret: "unit-test-secret-for-request-signatures", audience: "test", namespace: "sandbox" };
const userId = "00000000-0000-4000-8000-000000000001";
const identity = { userId, namespace: config.namespace };
const epoch = 1796749400;

function fixture() {
  const seen = new Set();
  const calls = [];
  const codes = new Map();
  const handler = createHandler({ config, clock: () => epoch * 1000,
    auth: { resolve: async token => token === "stub.jwt.token" ? { userId, expiresAt: epoch + 100 } : null },
    store: {
      claimNonce: async nonce => seen.has(nonce) ? false : Boolean(seen.add(nonce)),
      issueCode: async entry => codes.set(entry.codeHash, entry),
      consumeCode: async ({ codeHash, state, audience }) => {
        const entry = codes.get(codeHash);
        if (!entry || entry.state !== state || entry.audience !== audience) return null;
        codes.delete(codeHash);
        return entry;
      },
      read: async user => user === userId ? "active" : "pending",
      grant: async args => { calls.push(args); return "entitlement"; },
    } });
  function request(body, { nonce = randomUUID(), timestamp = epoch, bad = false } = {}) {
    const raw = JSON.stringify({ version: 1, audience: config.audience, ...body });
    const digest = createHash("sha256").update(raw).digest("hex");
    const signature = createHmac("sha256", config.secret).update(`${timestamp}.${nonce}.${digest}`).digest("hex");
    return handler(new Request("https://sandbox.invalid", { method: "POST", body: raw, headers: {
      "X-SPM-Service": "spm-commerce-v1", "X-SPM-Timestamp": String(timestamp), "X-SPM-Nonce": nonce,
      "X-SPM-Signature": bad ? "0".repeat(64) : signature,
    } }));
  }
  return { request, calls };
}

const resolve = { operation: "ResolveBuyerIdentityV1", bearerToken: "stub.jwt.token", environment: "test" };
const read = { operation: "ReadProductAccessV1", identity, sku: "SPM-CONTROL", environment: "test" };
const grant = {
  operation: "GrantProductAccessV1", identity, sku: "SPM-CONTROL", orderReference: "SPM-CONTROL-20261208-112233ABCDEF",
  idempotencyKey: "fulfilment:wompi:test:tx1", preserveProgress: true,
  payment: { transactionId: "tx1", environment: "test", amountInCents: 12900000, currency: "COP", provider: "wompi" },
};

test("isolates the project and rejects Premium and Admin", () => {
  for (const ref of ["jogirmziqjlsttbbarcx", "nuuoqazusehzauqpqnpb"]) {
    assert.equal(sandboxProjectMatches(`https://${ref}.supabase.co`, ref), false);
  }
  assert.equal(sandboxProjectMatches("https://testonlytestonlytest.supabase.co", "testonlytestonlytest"), true);
  assert.equal(sandboxProjectMatches("https://example.org", "testonlytestonlytest"), false);
});
test("resolves a buyer and denies an invalid session", async () => {
  const { request } = fixture();
  const response = await request(resolve);
  assert.equal(response.status, 200);
  assert.deepEqual((await response.json()).identity, identity);
  assert.equal((await request({ ...resolve, bearerToken: "bad.jwt.token" })).status, 401);
});
test("rejects bad signatures, stale timestamps and nonce replays", async () => {
  const { request } = fixture();
  const nonce = randomUUID();
  assert.equal((await request(read, { bad: true })).status, 401);
  assert.equal((await request(read, { timestamp: epoch - 301 })).status, 401);
  assert.equal((await request(read, { nonce })).status, 200);
  assert.equal((await request(read, { nonce })).status, 409);
});
test("grants only the correct sandbox SKU, amount and currency", async () => {
  const { request, calls } = fixture();
  for (const patch of [{ environment: "prod" }, { amountInCents: 1 }, { currency: "USD" }]) {
    assert.equal((await request({ ...grant, payment: { ...grant.payment, ...patch } })).status, 400);
  }
  assert.equal((await request({ ...grant, sku: "OTHER" })).status, 400);
  assert.equal((await request({ ...grant, preserveProgress: false })).status, 400);
  assert.equal(calls.length, 0);
  const response = await request(grant);
  assert.equal(response.status, 200);
  assert.equal((await response.json()).progressPreserved, true);
  assert.equal(calls.length, 1);
});


test("only the exact Lovable callback can issue an opaque, single-use code bound to state", async () => {
  const { request } = fixture();
  const state = "a".repeat(43);
  const issue = { operation: "IssueBuyerHandoffV1", bearerToken: resolve.bearerToken, state, environment: "test",
    returnTo: "https://id-preview--bf19ce40-5001-46d8-9ac1-f3baf8d0248a.lovable.app/api/public/control/buyer-handoff" };
  assert.equal((await request({ ...issue, returnTo: issue.returnTo + "?other=1" })).status, 400);
  const issued = await request(issue);
  assert.equal(issued.status, 200);
  const { code } = await issued.json();
  assert.match(code, /^[a-f0-9]{64}$/);
  const exchange = { operation: "ExchangeBuyerHandoffV1", code, state, environment: "test" };
  assert.equal((await request({ ...exchange, state: "b".repeat(43) })).status, 401);
  const exchanged = await request(exchange);
  assert.equal(exchanged.status, 200);
  assert.deepEqual((await exchanged.json()).identity, identity);
  assert.equal((await request(exchange)).status, 401);
});

test("buyer login is visible only on preview and accepts only the exact Lovable callback", async () => {
  const { GET } = await import("../../../api/spm-control-sandbox-login.mjs");
  const env = {
    VERCEL_ENV: "production", SPM_CENTRAL_SANDBOX_PROJECT_REF: "testonlytestonlytest",
    SPM_CENTRAL_SANDBOX_SUPABASE_URL: "https://testonlytestonlytest.supabase.co",
    SPM_CENTRAL_SANDBOX_PUBLISHABLE_KEY: "test-key", SPM_CENTRAL_COMMERCE_SHARED_SECRET: config.secret,
    SPM_CENTRAL_COMMERCE_AUDIENCE: config.audience,
  };
  const originals = Object.fromEntries(Object.keys(env).map(key => [key, process.env[key]]));
  const request = new Request("https://preview.invalid/api/spm-control-sandbox-login?" + new URLSearchParams({
    state: "a".repeat(43),
    return_to: "https://id-preview--bf19ce40-5001-46d8-9ac1-f3baf8d0248a.lovable.app/api/public/control/buyer-handoff",
  }));
  try {
    Object.assign(process.env, env);
    assert.equal((await GET(request)).status, 503);
    process.env.VERCEL_ENV = "preview";
    assert.equal((await GET(new Request(request.url.replace("lovable.app", "invalid.test")))).status, 400);
    const result = await GET(request);
    assert.equal(result.status, 200);
    assert.match(await result.text(), /Ingresa con tu cuenta de prueba/);
  } finally {
    for (const [key, value] of Object.entries(originals)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  }
});
