import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { JSDOM } = require('jsdom');
const html = fs.readFileSync(new URL('../elite/index.html', import.meta.url), 'utf8');
const script = fs.readFileSync(new URL('../elite/pago.js', import.meta.url), 'utf8');
const flush = async () => { for (let i = 0; i < 5; i++) await new Promise(resolve => setImmediate(resolve)); };

function page(t, fragment = '', responder = () => Response.json({ ready: true, amountInCents: 9999900, currency: 'COP' })) {
  const dom = new JSDOM(html, { url: 'https://spm-premium-staging.vercel.app/elite/' + fragment, runScripts: 'outside-only' });
  const calls = [];
  dom.window.fetch = async (url, options) => { const call = { url, body: JSON.parse(options.body), hash: dom.window.location.hash }; calls.push(call); return responder(call); };
  t.after(() => dom.window.close());
  dom.window.eval(script);
  return { window: dom.window, calls, get: id => dom.window.document.getElementById(id) };
}

test('checkout removes and claims a one-use evaluation ticket before requesting the offer', async t => {
  const ticket = 'a'.repeat(64);
  const p = page(t, '#spm_elite=' + ticket, call => call.url.endsWith('bridge') ? Response.json({ claimed: true }) : Response.json({ ready: true, amountInCents: 9999900, currency: 'COP' }));
  await flush();
  assert.equal(p.window.location.hash, '');
  assert.equal(p.calls.length, 2);
  assert.deepEqual(p.calls[0], { url: '/api/spm-elite-bridge', body: { op: 'claim', ticket }, hash: '' });
  assert.equal(p.calls[1].body.op, 'ready');
  assert.equal(p.calls[1].body.ticket, undefined);
  assert.equal(p.calls[1].hash, '');
  assert.equal(p.get('offer').hidden, false);
  assert.match(p.get('price').textContent, /99\.999/);
  assert.equal(p.window.sessionStorage.length, 0);
  assert.equal(p.window.localStorage.length, 0);
});

test('missing assessment leads to evaluation and keeps purchase and price hidden', async t => {
  const p = page(t, '', () => Response.json({ error: 'assessment_required' }, { status: 428 }));
  await flush();
  assert.equal(p.get('offer').hidden, true);
  assert.equal(p.get('price').textContent, '');
  assert.equal(p.get('heading').textContent, 'Primero, tu evaluación gratuita');
  assert.equal(p.get('retry').textContent, 'Hacer mi evaluación');
  assert.equal(p.calls.length, 1);
});

test('expired or invalid handoff cannot proceed to readiness or payment', async t => {
  const invalid = page(t, '#spm_elite=not-a-ticket');
  await flush(); assert.equal(invalid.calls.length, 0); assert.equal(invalid.get('offer').hidden, true);
  const expired = page(t, '#spm_elite=' + 'b'.repeat(64), () => Response.json({ error: 'assessment_required' }, { status: 410 }));
  await flush();
  assert.equal(expired.calls.length, 1);
  assert.equal(expired.get('offer').hidden, true);
  assert.equal(expired.get('heading').textContent, 'Retoma tu evaluación');
});

test('unset configured price never appears as zero or an invented launch amount', async t => {
  const p = page(t, '', () => Response.json({ error: 'checkout_unavailable' }, { status: 503 }));
  await flush();
  assert.equal(p.get('offer').hidden, true);
  assert.equal(p.get('price').textContent, '');
  assert.equal(p.get('heading').textContent, 'Compra no disponible');
  assert.doesNotMatch(html, /\$\s*\d|109\.000|149\.000|193\.000/);
});
