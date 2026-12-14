import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { stripTypeScriptTypes } from 'node:module';
import { createHash } from 'node:crypto';

const source = fs.readFileSync(new URL('../supabase/functions/spm-elite-checkout/index.ts', import.meta.url), 'utf8');
const code = stripTypeScriptTypes(source.replace(/^import .*\n/, ''), { mode: 'strip' });
const ref = 'SPM-ELITE-20261213-0123456789ABCDEF', transaction = 'test-transaction-123';
const price = 12765400, hex = 'a'.repeat(64), assessmentHash = 'b'.repeat(64);
const env = { SUPABASE_URL: 'https://jogirmziqjlsttbbarcx.supabase.co', SUPABASE_SERVICE_ROLE_KEY: 'SERVICE_TEST', SUPABASE_ANON_KEY: 'ANON_TEST', WOMPI_PROD_PRIVATE_KEY: 'prv_prod_TEST', WOMPI_PROD_PUBLIC_KEY: 'pub_prod_TEST', WOMPI_PROD_INTEGRITY_SECRET: 'prod_integrity_TEST' };
const request = (body, extra = {}) => new Request('https://example.invalid/checkout', { method: 'POST', headers: { 'x-spm-portal': hex, 'content-type': 'application/json', ...extra }, body: JSON.stringify({ browser: 'c'.repeat(64), bucket: 'd'.repeat(64), assessmentHash, ...body }) });

function harness(options = {}) {
  const order = { reference: ref, purchase: 'purchase-test', amountInCents: price, currency: 'COP', assessmentId: 'assessment-private', until: '2030-12-14T15:00:00.000Z', transaction: null, account: null, finished: false, ...options.order };
  const gate = { ready: true, amountInCents: price, currency: 'COP', ...options.gate };
  const tx = { id: transaction, reference: ref, status: 'APPROVED', currency: 'COP', amount_in_cents: order.amountInCents, customer_email: 'buyer@example.invalid', ...options.tx };
  const calls = { commerce: [], merchant: [], ledger: [], auth: [] };
  const session = { access_token: 'aaa.bbb.ccc', refresh_token: 'refresh-test', expires_in: 3600, user: { id: 'user-test', email: 'buyer@example.invalid', email_confirmed_at: '2026-12-13', is_anonymous: false, ...options.sessionUser } };
  const createClient = () => ({
    rpc: async (name, args = {}) => {
      if (name === 'spm_guest_rate') return { data: true };
      if (name === 'spm_control_live_service_credential') return { data: 'LEDGER_TEST' };
      if (name === 'spm_guest_code_digest') return { data: 'DIGEST_TEST' };
      assert.equal(name, 'spm_elite_commerce'); const p = args.p; calls.commerce.push(p);
      let data;
      if (p.op === 'portal') data = gate;
      else if (p.op === 'assessment') data = options.assessment === false ? null : { assessmentId: order.assessmentId, amountInCents: gate.amountInCents, currency: 'COP', answers: 'PRIVATE-HEALTH-NOT-FOR-PAYMENT' };
      else if (p.op === 'buy' || p.op === 'lookup') data = { ...order };
      else if (p.op === 'paid') { order.transaction = p.transaction; data = true; }
      else if (p.op === 'check') data = options.code === false ? null : 'buyer@example.invalid';
      else if (p.op === 'activate') { data = options.activation !== false; if (data) order.account = p.account; }
      else if (p.op === 'finish') { order.finished = true; data = true; }
      else if (p.op === 'resend') data = true;
      else if (p.op === 'sync') data = [];
      else throw Error('Unexpected commerce ' + p.op);
      return { data };
    },
    auth: { signInWithPassword: async credentials => { calls.auth.push(credentials); return { data: { session } }; }, admin: { createUser: async () => { throw Error('Unexpected user creation'); } } },
  });
  const fetch = async (url, init = {}) => {
    if (url.includes('production.wompi.co')) { calls.merchant.push({ url, init }); return Response.json({ data: url.includes('?') ? (options.attempts || []) : tx }); }
    assert.ok(url.endsWith('/spm-elite-ledger'));
    const p = JSON.parse(init.body); calls.ledger.push(p);
    return Response.json({ accepted: true, reference: p.reference, purchase: p.purchase, transaction: p.transaction });
  };
  let handler;
  new Function('createClient', 'Deno', 'fetch', code)(createClient, { env: { get: key => env[key] }, serve: fn => { handler = fn; } }, fetch);
  return { handler, calls, order, tx };
}

test('readiness requires configured sales and an unexpired completed assessment before merchant calls', async () => {
  for (const gate of [{ ready: false }, { amountInCents: null }, { amountInCents: 0 }]) {
    const h = harness({ gate }); const response = await h.handler(request({ op: 'ready' }));
    assert.equal(response.status, 503); assert.equal(h.calls.merchant.length, 0); assert.equal(h.calls.ledger.length, 0);
  }
  const missing = harness({ assessment: false });
  assert.equal((await missing.handler(request({ op: 'buy' }))).status, 428);
  assert.equal(missing.calls.merchant.length, 0);
  const h = harness(); const response = await h.handler(request({ op: 'ready' }));
  assert.deepEqual(await response.json(), { ready: true, product: 'SPM-ELITE', currency: 'COP', amountInCents: price });
  assert.equal(h.calls.ledger[0].amount, price);
  assert.equal(h.calls.commerce.find(p => p.op === 'assessment').assessmentHash, assessmentHash);
});

test('buy signs the immutable order amount and never sends assessment or health information to payment services', async () => {
  const h = harness(); const response = await h.handler(request({ op: 'buy', amount: 1, answers: { health: 'FORGED' } }));
  assert.equal(response.status, 200);
  const body = await response.json(), url = new URL(body.url);
  assert.equal(body.amountInCents, price);
  assert.equal(url.searchParams.get('amount-in-cents'), String(price));
  assert.equal(url.searchParams.get('reference'), ref);
  assert.equal(url.searchParams.get('redirect-url'), 'https://spm-premium-staging.vercel.app/elite/');
  const signature = createHash('sha256').update(ref + price + 'COP' + h.order.until + env.WOMPI_PROD_INTEGRITY_SECRET).digest('hex');
  assert.equal(url.searchParams.get('signature:integrity'), signature);
  assert.equal(h.calls.ledger[0].amount, price);
  assert.equal(h.calls.commerce.find(p => p.op === 'buy').assessmentHash, assessmentHash);
  assert.doesNotMatch(JSON.stringify([...h.calls.ledger, ...h.calls.merchant]), /assessment-private|PRIVATE-HEALTH|assessmentHash|FORGED/);
});

test('server verification refuses wrong amount, currency, reference, payment-link or product transactions', async () => {
  for (const tx of [{ amount_in_cents: price + 100 }, { currency: 'USD' }, { reference: 'SPM-CONTROL-20261213-0123456789ABCDEF' }, { payment_link_id: 'OTHER_LINK' }, { customer_email: 'invalid' }]) {
    const h = harness({ tx }); const response = await h.handler(request({ op: 'status', transaction }));
    assert.notEqual(response.status, 200);
    assert.equal(h.calls.ledger.some(p => p.op === 'record'), false);
    assert.equal(h.calls.commerce.some(p => p.op === 'paid'), false);
  }
  const pending = harness({ tx: { status: 'PENDING' } });
  const response = await pending.handler(request({ op: 'status', transaction }));
  assert.equal((await response.json()).state, 'pending');
  assert.equal(pending.calls.commerce.some(p => p.op === 'paid'), false);
});

test('a later price change does not reprice a paid historical order', async () => {
  const historical = price - 120000, h = harness({ order: { amountInCents: historical }, gate: { amountInCents: price + 300000 } });
  const response = await h.handler(request({ op: 'status', transaction }));
  assert.equal(response.status, 200); assert.equal((await response.json()).state, 'paid');
  assert.equal(h.calls.ledger.find(p => p.op === 'record').amount, historical);
  assert.equal(h.calls.commerce.find(p => p.op === 'paid').amount, historical);
});

test('activation requires buyer code and assessment-bound commerce approval before returning a session', async () => {
  for (const options of [{ code: false }, { activation: false }]) {
    const h = harness({ order: { transaction }, ...options });
    const response = await h.handler(request({ op: 'activate', code: '12345678', password: 'test-password' }));
    assert.notEqual(response.status, 200); assert.equal((await response.json()).session, undefined);
  }
  const h = harness({ order: { transaction } });
  const response = await h.handler(request({ op: 'activate', code: '12345678', password: 'test-password' }));
  assert.equal(response.status, 200); assert.equal((await response.json()).state, 'active');
  assert.deepEqual(h.calls.commerce.find(p => p.op === 'activate'), { op: 'activate', reference: ref, digest: 'DIGEST_TEST', email: 'buyer@example.invalid', account: 'user-test' });
  assert.equal(h.calls.ledger.find(p => p.op === 'finish').amount, price);
});

test('edge rejects missing portal credential and oversized input', async () => {
  const h = harness();
  assert.equal((await h.handler(request({ op: 'ready' }, { 'x-spm-portal': '' }))).status, 401);
  assert.equal((await h.handler(request({ op: 'ready', oversized: 'x'.repeat(5000) }))).status, 413);
  assert.equal(h.calls.merchant.length, 0);
});

test('only the confirmed authenticated buyer account reaches SQL activation', async () => {
  for (const sessionUser of [{ email: 'another@example.invalid' }, { email_confirmed_at: null }, { is_anonymous: true }]) {
    const h = harness({ order: { transaction }, sessionUser });
    const response = await h.handler(request({ op: 'activate', code: '12345678', password: 'test-password' }));
    assert.equal(response.status, 403);
    assert.equal((await response.json()).session, undefined);
    assert.equal(h.calls.commerce.some(p => p.op === 'activate'), false);
  }
});
