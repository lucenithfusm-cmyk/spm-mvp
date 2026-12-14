import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { stripTypeScriptTypes } from 'node:module';
import { createHash } from 'node:crypto';

const source = fs.readFileSync(new URL('../supabase/functions/spm-control-pospago/index.ts', import.meta.url), 'utf8');
// Digests of the fresh production v3 source preserve all pre-existing behavior.
// Full retrieval metadata stays outside the repository in the reference archive.
const upstream = {
  upstream_entrypoint_sha256: 'ac6a8acb7da4682f35e605f661365b92801fdc439fef13e0c6eb959da34e3151',
  upstream_shared_ledger_sha256: 'b7f0d5b072eef4bd2f0b5119f82d20f6519bed0c54ee8b58eb54c93842433f7e',
};
const code = stripTypeScriptTypes(source.replace(/^import .*\n/gm, ''), { mode: 'strip' });
const sender = 'spm.sexology@gmail.com';
const id = 'e17e0000-0000-4000-8000-000000000001', ticket = 'd'.repeat(64);
const request = (body, token = 'OIDC_TEST') => new Request('https://example.invalid/dispatcher', {
  method: 'POST', headers: { 'x-spm-google': token, 'Content-Type': 'application/json' }, body: JSON.stringify(body),
});
const job = product => ({ to: 'buyer@example.invalid', code: '12345678', id, ticket, test: false,
  activation_url: 'https://example.invalid/' + product + '/?id=test-transaction' });

function harness(options = {}) {
  const calls = [], jwtCalls = [];
  let handler;
  const createClient = () => ({ rpc: async (name, params = {}) => {
    calls.push({ name, params });
    if (name === options.failRpc) return { error: { message: 'mock storage unavailable' } };
    if (name === 'spm_guest_mail_config') return { data: options.noConfig ? null : { aud: 'AUD_TEST', sub: 'SUB_TEST' } };
    if (name === 'spm_guest_mail_claim') return { data: options.controlJob || null };
    if (name === 'spm_guest_mail_ack') return { data: options.controlAck || false };
    if (name === 'spm_vitality_commerce') return { data: params.p.op === 'claim' ? options.vitalityJob || null : options.vitalityAck || false };
    if (name === 'spm_elite_commerce') return { data: params.p.op === 'claim' ? options.eliteJob || null : options.eliteAck || false };
    throw Error('Unexpected RPC: ' + name);
  } });
  const jwtVerify = async (token, keys, config) => {
    jwtCalls.push({ token, keys, config });
    if (options.jwtError) throw Error('mock invalid signature');
    return { payload: { sub: 'SUB_TEST', email: sender, email_verified: true, ...options.payload } };
  };
  const external = () => { throw Error('Test forbids mail, merchant or other network calls'); };
  new Function('createClient', 'createRemoteJWKSet', 'jwtVerify', 'controlLedger', 'Deno', 'fetch', code)(
    createClient, url => ({ url: url.href }), jwtVerify, external,
    { env: { get: key => key === 'SUPABASE_URL' ? 'https://jogirmziqjlsttbbarcx.supabase.co' : 'SERVICE_TEST' }, serve: fn => { handler = fn; } }, external,
  );
  return { handler, calls, jwtCalls };
}
const operations = calls => calls.filter(c => c.name !== 'spm_guest_mail_config');

test('the only differences from the freshly retrieved production v3 are the two Elite fallbacks', () => {
  const restored = source
    .replace('        const vitality=await rpc("spm_vitality_commerce",{p:{op:"claim"}});\n        if(vitality)return json(200,{job:vitality});\n        return json(200,{job:await rpc("spm_elite_commerce",{p:{op:"claim"}})});',
      '        return json(200,{job:await rpc("spm_vitality_commerce",{p:{op:"claim"}})});')
    .replace('        await rpc("spm_vitality_commerce",{p:{op:"ack",id:b.id,ticket:b.ticket}}) ||\n        await rpc("spm_elite_commerce",{p:{op:"ack",id:b.id,ticket:b.ticket}});',
      '        await rpc("spm_vitality_commerce",{p:{op:"ack",id:b.id,ticket:b.ticket}});');
  assert.equal(createHash('sha256').update(restored).digest('hex'), upstream.upstream_entrypoint_sha256);
  const shared = fs.readFileSync(new URL('../supabase/functions/_shared/control-live-ledger.ts', import.meta.url));
  assert.equal(createHash('sha256').update(shared).digest('hex'), upstream.upstream_shared_ledger_sha256);
});

test('Control claim retains first priority and prevents claims on both other products', async () => {
  const controlJob = job('control'), h = harness({ controlJob, vitalityJob: job('vitality'), eliteJob: job('elite') });
  const response = await h.handler(request({ op: 'mail_claim', capacity: 4 }));
  assert.equal(response.status, 200); assert.deepEqual(await response.json(), { job: controlJob });
  assert.deepEqual(operations(h.calls), [{ name: 'spm_guest_mail_claim', params: { p_capacity: 4 } }]);
});

test('Vitality claim retains second priority and Elite is not leased when Vitality has work', async () => {
  const vitalityJob = job('vitality'), h = harness({ vitalityJob, eliteJob: job('elite') });
  const response = await h.handler(request({ op: 'mail_claim', capacity: 1 }));
  assert.deepEqual(await response.json(), { job: vitalityJob });
  assert.deepEqual(operations(h.calls).map(c => c.name), ['spm_guest_mail_claim', 'spm_vitality_commerce']);
});

test('Elite is claimed only after both queues are empty and its exact activation link is returned', async () => {
  const eliteJob = job('elite'), h = harness({ eliteJob });
  const response = await h.handler(request({ op: 'mail_claim', capacity: 1 }));
  assert.equal(response.status, 200); assert.deepEqual(await response.json(), { job: eliteJob });
  assert.deepEqual(operations(h.calls), [
    { name: 'spm_guest_mail_claim', params: { p_capacity: 1 } },
    { name: 'spm_vitality_commerce', params: { p: { op: 'claim' } } },
    { name: 'spm_elite_commerce', params: { p: { op: 'claim' } } },
  ]);
  assert.equal(h.calls.some(c => c.params.p?.op === 'ack' || c.name === 'spm_guest_mail_ack'), false);
});

test('zero capacity and empty queues never create an extra delivery or acknowledge a lease', async () => {
  const full = harness({ eliteJob: job('elite') });
  assert.deepEqual(await (await full.handler(request({ op: 'mail_claim', capacity: 0 }))).json(), { job: null });
  assert.deepEqual(operations(full.calls).map(c => c.name), ['spm_guest_mail_claim']);
  const empty = harness();
  assert.deepEqual(await (await empty.handler(request({ op: 'mail_claim', capacity: 3 }))).json(), { job: null });
  assert.equal(operations(empty.calls).length, 3);
});

test('ack short-circuits on the product that validates the matching id and ticket', async () => {
  for (const [flag, expected] of [
    ['controlAck', ['spm_guest_mail_ack']],
    ['vitalityAck', ['spm_guest_mail_ack', 'spm_vitality_commerce']],
    ['eliteAck', ['spm_guest_mail_ack', 'spm_vitality_commerce', 'spm_elite_commerce']],
  ]) {
    const h = harness({ [flag]: true });
    const response = await h.handler(request({ op: 'mail_ack', id, ticket }));
    assert.equal(response.status, 200); assert.deepEqual(await response.json(), { ok: true });
    assert.deepEqual(operations(h.calls).map(c => c.name), expected);
    for (const call of operations(h.calls)) assert.deepEqual(call.params, call.name === 'spm_guest_mail_ack' ? { p_id: id, p_ticket: ticket } : { p: { op: 'ack', id, ticket } });
  }
});

test('unmatched receipts return conflict, malformed receipts never reach any queue', async () => {
  const stale = harness();
  const response = await stale.handler(request({ op: 'mail_ack', id, ticket }));
  assert.equal(response.status, 409); assert.deepEqual(await response.json(), { ok: false });
  for (const receipt of [{ id: 'bad-id', ticket }, { id, ticket: 'bad-ticket' }]) {
    const h = harness();
    assert.equal((await h.handler(request({ op: 'mail_ack', ...receipt }))).status, 400);
    assert.equal(operations(h.calls).length, 0);
  }
});

test('Google signature, issuer, audience and exact verified sender remain required before any lease or ack', async () => {
  for (const options of [{ jwtError: true }, { payload: { sub: 'OTHER' } }, { payload: { email: 'other@example.invalid' } }, { payload: { email_verified: false } }, { noConfig: true }]) {
    for (const op of ['mail_claim', 'mail_ack']) {
      const h = harness(options);
      assert.equal((await h.handler(request({ op, capacity: 1, id, ticket }))).status, 403);
      assert.equal(operations(h.calls).length, 0);
    }
  }
  const missing = harness();
  assert.equal((await missing.handler(request({ op: 'mail_claim', capacity: 1 }, ''))).status, 401);
  assert.equal(missing.calls.length, 0);
  const valid = harness(); await valid.handler(request({ op: 'mail_claim', capacity: 1 }));
  assert.deepEqual(valid.jwtCalls[0].config, { algorithms: ['RS256'], issuer: ['accounts.google.com', 'https://accounts.google.com'], audience: 'AUD_TEST', requiredClaims: ['iat', 'exp', 'sub'] });
});

test('a failed earlier queue stops fallback, so ambiguous storage errors never cause a second claim', async () => {
  for (const failRpc of ['spm_guest_mail_claim', 'spm_vitality_commerce']) {
    const h = harness({ failRpc, eliteJob: job('elite') });
    assert.equal((await h.handler(request({ op: 'mail_claim', capacity: 1 }))).status, 503);
    assert.equal(h.calls.some(c => c.name === 'spm_elite_commerce'), false);
  }
  const failedAck = harness({ failRpc: 'spm_vitality_commerce', eliteAck: true });
  assert.equal((await failedAck.handler(request({ op: 'mail_ack', id, ticket }))).status, 503);
  assert.equal(failedAck.calls.some(c => c.name === 'spm_elite_commerce'), false);
});
