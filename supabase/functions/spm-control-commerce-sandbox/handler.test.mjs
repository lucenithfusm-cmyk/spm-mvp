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
  const handler = createHandler({ config, clock: () => epoch * 1000,
    auth: { resolve: async token => token === "stub.jwt.token" ? { userId, expiresAt: epoch + 100 } : null },
    store: {
      claimNonce: async nonce => seen.has(nonce) ? false : Boolean(seen.add(nonce)),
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
