// Explicit live smoke check after deploying spm-vitality-training to SPM Premium.
// Run manually: node supabase/vitality/verify-edge.mjs
// No real identity, API secret, entitlement or clinical record is sent.
import assert from 'node:assert/strict';

const endpoint = 'https://jogirmziqjlsttbbarcx.supabase.co/functions/v1/spm-vitality-training';
const cases = [
  { name: 'missing_identity', method: 'POST', expectedStatus: 401, expectedError: 'sign_in_required' },
  { name: 'invalid_identity', method: 'POST', authorization: 'Bearer e30.e30.invalid-signature', expectedStatus: 401, expectedError: 'sign_in_required' },
  { name: 'unsupported_method', method: 'GET', expectedStatus: 405, expectedError: 'method_not_allowed' },
];

const results = await Promise.allSettled(cases.map(async spec => {
  const response = await fetch(endpoint, {
    method: spec.method,
    redirect: 'error',
    signal: AbortSignal.timeout(15000),
    headers: {
      ...(spec.method === 'POST' ? { 'Content-Type': 'application/json' } : {}),
      ...(spec.authorization ? { Authorization: spec.authorization } : {}),
    },
    ...(spec.method === 'POST' ? { body: JSON.stringify({ op: 'read' }) } : {}),
  });
  const body = await response.json();
  assert.equal(response.status, spec.expectedStatus, spec.name + ' status');
  assert.equal(body.error, spec.expectedError, spec.name + ' error');
  assert.deepEqual(Object.keys(body), ['error'], spec.name + ' no account data');
  assert.match(response.headers.get('cache-control') || '', /no-store/, spec.name + ' no cache');
  assert.equal(response.headers.get('x-content-type-options'), 'nosniff', spec.name + ' nosniff');
  return { name: spec.name, status: response.status, error: body.error, cacheControl: response.headers.get('cache-control') };
}));

for (let i = 0; i < results.length; i++) {
  const result = results[i];
  if (result.status === 'fulfilled') console.log(JSON.stringify(result.value));
  else {
    console.error(JSON.stringify({ name: cases[i].name, error: result.reason?.message || 'request_failed' }));
    process.exitCode = 1;
  }
}
