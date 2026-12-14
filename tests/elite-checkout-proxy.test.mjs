import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { POST, GET } from '../api/spm-elite-checkout.mjs';

const ORIGIN = 'https://spm-premium-staging.vercel.app';
const token = 'b'.repeat(64), buyer = 'c'.repeat(64), testPrice = 12765400;
const request = (body, extra = {}) => new Request(ORIGIN + '/api/spm-elite-checkout', {
  method: 'POST', headers: { origin: ORIGIN, 'content-type': 'application/json', cookie: '__Host-spm_elite_assessment=' + token + '; __Host-spm_elite_checkout=' + buyer, ...extra }, body: JSON.stringify(body),
});
function configure(t) {
  const original = { env: process.env.VERCEL_ENV, enabled: process.env.SPM_ELITE_ENABLED, secret: process.env.SPM_ELITE_PORTAL_SECRET, fetch: globalThis.fetch };
  process.env.VERCEL_ENV = 'production'; process.env.SPM_ELITE_ENABLED = 'true'; process.env.SPM_ELITE_PORTAL_SECRET = 'a'.repeat(64);
  t.after(() => {
    for (const [key, value] of [['VERCEL_ENV', original.env], ['SPM_ELITE_ENABLED', original.enabled], ['SPM_ELITE_PORTAL_SECRET', original.secret]]) {
      if (value === undefined) delete process.env[key]; else process.env[key] = value;
    }
    globalThis.fetch = original.fetch;
  });
}
function checkout(amount = testPrice, patch = {}) {
  const url = new URL('https://checkout.wompi.co/p/');
  url.search = new URLSearchParams({ 'public-key': 'pub_prod_TEST_ONLY', 'amount-in-cents': String(amount), currency: 'COP', reference: 'SPM-ELITE-20261213-0123456789ABCDEF', 'signature:integrity': 'd'.repeat(64), 'redirect-url': ORIGIN + '/elite/' }).toString();
  return { url: url.href, amountInCents: amount, currency: 'COP', product: 'SPM-ELITE', ...patch };
}

test('checkout stays unavailable until the release flag and same-origin checks pass', async t => {
  configure(t); let calls = 0; globalThis.fetch = async () => { calls++; throw Error('unexpected'); };
  delete process.env.SPM_ELITE_ENABLED;
  assert.equal((await POST(request({ op: 'ready' }))).status, 404);
  process.env.SPM_ELITE_ENABLED = 'true';
  assert.equal((await POST(request({ op: 'ready' }, { origin: 'https://foreign.invalid' }))).status, 403);
  assert.equal((await POST(request({ op: 'sync' }))).status, 400);
  assert.equal((await GET()).status, 405);
  assert.equal(calls, 0);
});

test('ready and buy require the Elite assessment cookie and forward its server-derived hash only', async t => {
  configure(t); const calls = [];
  globalThis.fetch = async (url, options) => {
    calls.push({ url, options, body: JSON.parse(options.body) });
    return Response.json({ ready: true, amountInCents: testPrice, currency: 'COP', product: 'SPM-ELITE' });
  };
  for (const op of ['ready', 'buy']) assert.equal((await POST(request({ op }, { cookie: '__Host-spm_vitality_checkout=' + buyer }))).status, 428);
  assert.equal(calls.length, 0);
  const response = await POST(request({ op: 'ready', assessmentHash: 'FORGED', assessmentId: 'PRIVATE-ID', answers: { health: 'PRIVATE-HEALTH' }, amount: 1, account: 'FORGED', browser: 'FORGED' }));
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { ready: true, amountInCents: testPrice, currency: 'COP' });
  const sent = calls[0].body;
  assert.equal(sent.assessmentHash, createHash('sha256').update('elite-assessment/' + token).digest('hex'));
  assert.equal(sent.browser, buyer);
  assert.deepEqual(Object.keys(sent).sort(), ['assessmentHash', 'browser', 'bucket', 'op']);
  assert.doesNotMatch(JSON.stringify(sent), /PRIVATE-|FORGED/);
  assert.ok(calls[0].url.endsWith('/spm-elite-checkout'));
});

test('dynamic server price must exactly match the verified Wompi URL and Elite identity', async t => {
  configure(t);
  for (const bad of [checkout(testPrice, { amountInCents: testPrice + 1 }), checkout(testPrice, { product: 'SPM-CONTROL' }), checkout(testPrice, { currency: 'USD' }), checkout(testPrice, { amountInCents: null })]) {
    globalThis.fetch = async () => Response.json(bad);
    assert.equal((await POST(request({ op: 'buy' }))).status, 503);
  }
  const wrong = checkout(); wrong.url = wrong.url.replace('SPM-ELITE-', 'SPM-VITALITY-');
  globalThis.fetch = async () => Response.json(wrong);
  assert.equal((await POST(request({ op: 'buy' }))).status, 503);
  for (const price of [testPrice, testPrice + 21900]) {
    globalThis.fetch = async () => Response.json(checkout(price));
    const response = await POST(request({ op: 'buy' }));
    assert.equal(response.status, 200);
    assert.equal(new URL((await response.json()).url).searchParams.get('amount-in-cents'), String(price));
  }
});

test('verified activation sets only Elite HttpOnly cookies without exposing tokens', async t => {
  configure(t);
  globalThis.fetch = async () => Response.json({ state: 'active', session: { access_token: 'aaa.bbb.ccc', refresh_token: 'refresh-token', expires_in: 3600 } });
  const response = await POST(request({ op: 'activate', password: 'test-password', code: '12345678' }, { cookie: '' }));
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { state: 'active', signedIn: true });
  const cookies = response.headers.getSetCookie();
  assert.equal(cookies.length, 3);
  for (const cookie of cookies) { assert.match(cookie, /__Host-spm_elite_/); assert.match(cookie, /Secure; HttpOnly; SameSite=Lax/); }
  assert.doesNotMatch(cookies.join(' '), /control|vitality/);
  assert.match(response.headers.get('cache-control'), /private, no-store/);
});

test('missing price or disabled upstream readiness never creates an offer', async t => {
  configure(t);
  globalThis.fetch = async () => Response.json({ ready: true, amountInCents: null, product: 'SPM-ELITE', currency: 'COP' });
  assert.equal((await POST(request({ op: 'ready' }))).status, 503);
  globalThis.fetch = async () => Response.json({ error: 'checkout_unavailable' }, { status: 503 });
  const response = await POST(request({ op: 'ready' }));
  assert.equal(response.status, 503);
  assert.deepEqual(await response.json(), { error: 'checkout_unavailable' });
});
