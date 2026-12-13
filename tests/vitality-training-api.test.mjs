import test from 'node:test';
import assert from 'node:assert/strict';
import { POST, GET } from '../api/spm-vitality-training.mjs';
const origin = 'https://spm-premium-staging.vercel.app';
const req = (body = { op: 'read' }, extra = {}) => new Request(origin + '/api/spm-vitality-training', {
  method: 'POST', headers: { 'Content-Type': 'application/json', Origin: origin, ...extra }, body: JSON.stringify(body),
});
function configure(t) {
  const old = { env: process.env.VERCEL_ENV, enabled: process.env.SPM_VITALITY_ENABLED, fetch: globalThis.fetch };
  process.env.VERCEL_ENV = 'production'; process.env.SPM_VITALITY_ENABLED = 'true';
  t.after(() => {
    if (old.env === undefined) delete process.env.VERCEL_ENV; else process.env.VERCEL_ENV = old.env;
    if (old.enabled === undefined) delete process.env.SPM_VITALITY_ENABLED; else process.env.SPM_VITALITY_ENABLED = old.enabled;
    globalThis.fetch = old.fetch;
  });
}
test('production API is disabled until its explicit release flag is set', async t => {
  configure(t); delete process.env.SPM_VITALITY_ENABLED;
  assert.equal((await POST(req())).status, 404);
  assert.equal((await GET()).status, 405);
});
test('same-origin checks and separate cookies exclude Control sessions', async t => {
  configure(t); let calls = 0; globalThis.fetch = async () => { calls++; throw Error('unexpected'); };
  assert.equal((await POST(req({ op: 'read' }, { Origin: 'https://foreign.invalid' }))).status, 403);
  assert.equal((await POST(req({ op: 'read' }, { Cookie: '__Host-spm_control_live_access=a.b.c' }))).status, 401);
  assert.equal(calls, 0);
});
test('login never grants access from successful Auth alone', async t => {
  configure(t); const calls = [];
  globalThis.fetch = async (url, opts) => {
    calls.push({ url, opts });
    return url.includes('/auth/') ? Response.json({ access_token: 'a.b.c', refresh_token: 'refresh1', expires_in: 3600 }) : Response.json({ error: 'vitality_access_required' }, { status: 403 });
  };
  const response = await POST(req({ op: 'login', email: 'review@example.invalid', password: 'test-password' }));
  assert.equal(response.status, 403);
  assert.equal((await response.json()).error, 'vitality_access_required');
  assert.equal(calls.length, 2);
  assert.ok(calls[1].url.endsWith('/spm-vitality-training'));
  assert.match(response.headers.get('set-cookie'), /Max-Age=0/);
});
test('authorized login creates only Vitality HttpOnly cookies', async t => {
  configure(t);
  globalThis.fetch = async url => url.includes('/auth/') ? Response.json({ access_token: 'a.b.c', refresh_token: 'refresh1', expires_in: 3600 }) : Response.json({ productKey: 'vitality', planId: 'plan-a' });
  const response = await POST(req({ op: 'login', email: 'review@example.invalid', password: 'test-password' }));
  assert.equal(response.status, 200);
  const cookies = response.headers.get('set-cookie');
  assert.match(cookies, /__Host-spm_vitality_access=a\.b\.c/);
  assert.match(cookies, /Secure; HttpOnly; SameSite=Lax/);
  assert.equal(cookies.includes('control'), false);
});
test('review and product-spoof parameters cannot reach the training service', async t => {
  configure(t); let calls = 0; globalThis.fetch = async () => { calls++; throw Error('unexpected'); };
  for (const value of [{ op: 'read', review: true }, { op: 'read', productKey: 'control' }]) {
    assert.equal((await POST(req(value, { Cookie: '__Host-spm_vitality_access=a.b.c' }))).status, 400);
  }
  assert.equal(calls, 0);
});
