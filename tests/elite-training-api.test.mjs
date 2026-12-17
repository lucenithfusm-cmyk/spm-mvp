import test from 'node:test';
import assert from 'node:assert/strict';
import questions from '../premium-v2/vitality/question-catalog.mjs';
import assessment from '../premium-v2/vitality/assessment-policy.mjs';
import { initialState, VERSION } from '../supabase/functions/spm-elite-training/training-policy.mjs';
import { createHandler, MAX_REQUEST_BYTES } from '../supabase/functions/spm-elite-training/handler.mjs';

const now = new Date('2026-12-13T15:00:00Z');
const clone = x => JSON.parse(JSON.stringify(x));
function snapshot(welcome = false, patch = {}) {
  const motives = ['erection', 'ejaculation'], answers = {};
  for (const q of assessment.queue(questions, motives)) {
    if (!assessment.visible(q, answers)) continue;
    answers[q.id] = q.type === 'boolean' ? false : q.type === 'scale5' ? 5 : q.type === 'scale5_reverse' ? 1 : q.type === 'text' ? 'Prueba' : q.options[0].value;
  }
  Object.assign(answers, patch);
  const state = initialState({ assessmentId: 'assessment-a', motives, answers }); state.welcomeSeen = welcome;
  return { productKey: 'elite', scheduleVersion: VERSION, userId: 'user-a', planId: 'plan-a', revision: 0, state };
}
const request = (body, headers = {}) => new Request('https://example.invalid/training', {
  method: 'POST', headers: { authorization: 'Bearer a.b.c', 'content-type': 'application/json', ...headers }, body: typeof body === 'string' ? body : JSON.stringify(body),
});
const mutation = (extra = {}) => ({ op: 'welcome', productKey: 'elite', planId: 'plan-a', revision: 0, day: 1, value: true, ...extra });
function harness(overrides = {}) {
  const calls = { read: [], write: [], user: [] };
  let saved = snapshot();
  const handler = createHandler({
    getUser: async token => { calls.user.push(token); return { id: 'user-a', is_anonymous: false }; },
    read: async id => { calls.read.push(id); return clone(saved); },
    write: async (...args) => { calls.write.push(args); saved = { ...saved, revision: args[2] + 1, state: clone(args[3]) }; return clone(saved); },
    now: () => now,
    ...overrides,
  });
  return { handler, calls };
}

test('authentication does not grant an Elite entitlement and client flags cannot create one', async () => {
  const h = harness({ read: async () => null });
  let response = await h.handler(request({ op: 'read' }));
  assert.equal(response.status, 403);
  assert.equal((await response.json()).error, 'elite_access_required');
  for (const flag of [{ paid: true }, { isPaid: true }, { entitled: true }, { review: true }, { demo: true }, { productKey: 'vitality' }, { productKey: 'control' }]) {
    response = await h.handler(request({ op: 'report', planId: 'plan-a', ...flag }));
    assert.equal(response.status, 400);
  }
  assert.equal(h.calls.write.length, 0);
  const anon = harness({ getUser: async () => ({ id: 'user-a', is_anonymous: true }) });
  assert.equal((await anon.handler(request({ op: 'read' }))).status, 401);
});

test('wrong account, product or expected plan from storage fails without a write', async () => {
  for (const patch of [{ userId: 'user-b' }, { productKey: 'vitality' }, { scheduleVersion: 'unknown' }, { review: true }]) {
    const h = harness({ read: async () => ({ ...snapshot(), ...patch }) });
    assert.equal((await h.handler(request({ op: 'read' }))).status, 503);
    assert.equal(h.calls.write.length, 0);
  }
  const h = harness();
  assert.equal((await h.handler(request({ op: 'read', planId: 'other' }))).status, 409);
  assert.equal((await h.handler(request({ op: 'read', userId: 'other' }))).status, 409);
  assert.equal(h.calls.write.length, 0);
});

test('complete report is released only after entitled snapshot and recorded welcome', async () => {
  const h = harness();
  let response = await h.handler(request({ op: 'report', planId: 'plan-a' }));
  assert.equal(response.status, 409);
  assert.equal((await response.json()).error, 'welcome_required');
  assert.equal(h.calls.write.length, 0);
  response = await h.handler(request(mutation()));
  assert.equal(response.status, 200);
  assert.equal((await response.json()).state.welcomeSeen, true);
  assert.equal(h.calls.write.length, 1);
  response = await h.handler(request({ op: 'report', planId: 'plan-a' }));
  assert.equal(response.status, 200);
  const body = await response.json();
  assert.equal(body.report.kind, 'complete');
  assert.equal(body.report.placement, 'after-welcome');
  assert.equal(body.report.version, 'spm-elite-report-v7');
  assert.equal(body.report.status, 'ready');
  assert.match(JSON.stringify(body.report.summary), /firmeza|erección/i);
  assert.match(JSON.stringify(body.report.summary), /puntos fuertes/);
  assert.ok(body.report.plan.trim());
  assert.ok(body.report.progress.trim());
  assert.deepEqual(body.report.checkpoints, [14, 28]);
  assert.equal(body.report.nextStep.buttonLabel, 'Comenzar mi recorrido');
  assert.doesNotMatch(JSON.stringify(body.report), /"baseline"|"findings"|"scores"|"answers"|"questionId"|assessment-a|plan-a|user-a/);
  assert.equal(h.calls.write.length, 1, 'report delivery is read only');
  assert.equal((await h.handler(request({ op: 'report' }))).status, 409);
  assert.match(response.headers.get('cache-control'), /private, no-store/);
  assert.equal(response.headers.get('x-robots-tag'), 'noindex, nofollow');
});

test('revision conflicts and write-result corruption never acknowledge success', async () => {
  const h = harness();
  assert.equal((await h.handler(request(mutation({ revision: 9 })))).status, 409);
  assert.equal(h.calls.write.length, 0);
  const conflict = harness({ write: async () => ({ conflict: true }) });
  const response = await conflict.handler(request(mutation()));
  assert.equal(response.status, 409);
  assert.equal((await response.json()).error, 'conflict');
  for (const patch of [{ userId: 'other' }, { planId: 'other' }, { productKey: 'control' }, { revision: 0 }]) {
    const broken = harness({ write: async () => ({ ...snapshot(true), revision: 1, ...patch }) });
    assert.equal((await broken.handler(request(mutation()))).status, 503);
  }
  const removed = harness({ write: async () => null });
  assert.equal((await removed.handler(request(mutation()))).status, 403);
});

test('handler accepts only bounded safe JSON and never leaks internal errors', async () => {
  const h = harness();
  assert.equal((await h.handler(new Request('https://example.invalid', { method: 'GET' }))).status, 405);
  assert.equal((await h.handler(request({ op: 'read' }, { authorization: '' }))).status, 401);
  assert.equal((await h.handler(request({ op: 'read' }, { 'content-type': 'text/plain' }))).status, 415);
  assert.equal((await h.handler(request('{bad-json'))).status, 400);
  assert.equal((await h.handler(request('{"op":"read","nested":{"__proto__":{"polluted":true}}}'))).status, 400);
  assert.equal((await h.handler(request({ op: 'read', note: 'x'.repeat(MAX_REQUEST_BYTES) }))).status, 413);
  assert.equal({}.polluted, undefined);
  const broken = harness({ read: async () => { throw Error('PRIVATE DATABASE DETAIL'); } });
  const response = await broken.handler(request({ op: 'read' }));
  assert.equal(response.status, 503);
  assert.equal((await response.json()).error, 'elite_unavailable');
});

test('read validates corrupt persisted data before returning any report or state', async () => {
  const saved = snapshot(true); saved.state.assessmentData.route.days[1][0].assignmentId = 'FORGED';
  const h = harness({ read: async () => saved });
  for (const op of ['read', 'report']) {
    const response = await h.handler(request({ op, planId: 'plan-a' }));
    assert.equal(response.status, 503);
    assert.equal((await response.json()).report, undefined);
  }
  assert.equal(h.calls.write.length, 0);
});

test('the authorized narrative combines reported changes and excludes private free text', async () => {
  const saved = snapshot(true, { e_maint: 1, e_position: 4, ej_control: 1, h_meds: true, h_mednames: 'PRIVATE-DRUG', h_medchange: 'no' });
  const h = harness({ read: async () => saved });
  const response = await h.handler(request({ op: 'report', planId: 'plan-a' }));
  assert.equal(response.status, 200);
  const { report } = await response.json();
  assert.match(JSON.stringify(report.summary), /firmeza|erección/i);
  assert.match(JSON.stringify(report), /eyacul/i);
  assert.doesNotMatch(JSON.stringify(report), /PRIVATE-DRUG|h_mednames/);
  assert.equal(h.calls.write.length, 0);
});
