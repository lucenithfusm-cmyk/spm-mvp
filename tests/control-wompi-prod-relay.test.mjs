import test from "node:test";
import assert from "node:assert/strict";
import { createHash, createHmac, webcrypto } from "node:crypto";
import { forwardVerifiedControlTransaction as forward } from "../supabase/functions/_shared/control-wompi-relay.mjs";

globalThis.crypto ??= webcrypto;

const transaction = {
  id: "123456-1234567890-34567", reference: "SPM-CONTROL-20261208-54AAD533BEEF",
  status: "APPROVED", amount_in_cents: 12_900_000, currency: "COP", customer_email: "ignored@example.com",
};
const config = { enabled: "true", secret: "a-local-test-secret-of-at-least-32-chars" };

test("ignores Premium, unrelated references, Sandbox and the default disabled relay", async t => {
  const fetch = t.mock.method(globalThis, "fetch");
  assert.equal(await forward({ ...transaction, reference: "SPM28-existing-order" }, "prod", config), false);
  assert.equal(await forward({ ...transaction, reference: transaction.reference + "-extra" }, "prod", config), false);
  assert.equal(await forward(transaction, "test", config), false);
  assert.equal(await forward(transaction, "prod", { enabled: undefined }), false);
  assert.equal(fetch.mock.calls.length, 0);
});

test("signs only verified product fields, on the exact destination, without redirects", async t => {
  const fetch = t.mock.method(globalThis, "fetch", async () => Response.json({
    version: 1, accepted: true, transactionId: transaction.id, reference: transaction.reference,
  }));
  assert.equal(await forward(transaction, "prod", config), true);
  const [url, req] = fetch.mock.calls[0].arguments;
  assert.equal(url, "https://spmdigitalwellness.lovable.app/api/public/webhooks/wompi-forward");
  assert.equal(req.method, "POST");
  assert.equal(req.redirect, "error");
  const body = JSON.parse(req.body);
  assert.deepEqual(body, {
    version: 1, transactionId: transaction.id, reference: transaction.reference, amountInCents: 12_900_000,
    currency: "COP", environment: "prod", status: "APPROVED",
  });
  const digest = createHash("sha256").update(req.body).digest("hex");
  const message = ["spm-control-wompi-prod-v1", req.headers["X-SPM-Timestamp"], req.headers["X-SPM-Nonce"], digest].join(".");
  assert.equal(req.headers["X-SPM-Signature"], createHmac("sha256", config.secret).update(message).digest("hex"));
});

test("a malformed or mispriced transaction fails closed before contacting the store", async t => {
  const fetch = t.mock.method(globalThis, "fetch");
  await assert.rejects(forward(transaction, "prod", { enabled: "true" }), /not configured/);
  await assert.rejects(forward({ ...transaction, amount_in_cents: 129000 }, "prod", config), /Invalid verified/);
  await assert.rejects(forward({ ...transaction, currency: "USD" }, "prod", config), /Invalid verified/);
  assert.equal(fetch.mock.calls.length, 0);
});

test("returns an error when the receiving store cannot durably accept the transaction", async t => {
  t.mock.method(globalThis, "fetch", async () => new Response("", { status: 503 }));
  await assert.rejects(forward(transaction, "prod", config), /relay failed/);
});

test("does not accept success HTML or an acknowledgment for a different order", async t => {
  const fetch = t.mock.method(globalThis, "fetch", async () => new Response("<html>Ok</html>"));
  await assert.rejects(forward(transaction, "prod", config), /Invalid Control event acknowledgment/);
  fetch.mock.mockImplementation(async () => Response.json({
    version: 1, accepted: true, transactionId: transaction.id, reference: "another-order",
  }));
  await assert.rejects(forward(transaction, "prod", config), /Invalid Control event acknowledgment/);
});
