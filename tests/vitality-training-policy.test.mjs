import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import { initialState, normalizeSnapshot, mutate, assignments, schedule, recordSatisfies,
  validCheckpoint, assertSafeJSON, VERSION } from '../supabase/functions/spm-vitality-training/training-policy.mjs';
import { createHandler } from '../supabase/functions/spm-vitality-training/handler.mjs';
const require = createRequire(import.meta.url);
const checkpoint = require('../premium-v2/vitality/checkpoint.js');
const clone = x => JSON.parse(JSON.stringify(x));
const now = new Date('2026-12-12T15:00:00Z');
const snapshot = (state = initialState(), extra = {}) => ({ productKey: 'vitality', scheduleVersion: VERSION,
  userId: 'user-a', planId: 'plan-vitality-a', revision: 0, state, ...extra });
const body = (s, op, extra = {}) => ({ productKey: 'vitality', planId: s.planId, revision: s.revision,
  day: s.state.day, op, ...extra });
const advance = (s, op, extra = {}, clock = now) => ({ ...s, revision: s.revision + 1, state: mutate(s, body(s, op, extra), clock) });
function record(a, day, extra = {}) {
  const result = { scheduleVersion: VERSION, assignmentId: a.assignmentId, contentId: a.contentId,
    contentVersion: a.contentVersion, scheduledDay: day, activityKind: a.kind,
    completed: true, activityStatus: 'completed', confirmed: true, day };
  if (a.tipId) result.tipId = a.tipId;
  if (a.scenario) result.scenario = a.scenario;
  if (a.kind === 'erection') {
    const fields = {
      1: { ehs: null, ehsEvaluable: false, attentionPracticeOutcome: 'maintained' },
      2: { contexts: { spontaneous: 'not_evaluable', solo: 'not_evaluable', partner: 'not_evaluable' }, responseAspect: 'not_evaluable' },
      3: { tensionAreas: ['none'], sensoryAnchor: 'hands', finalFeeling: '', seconds: null },
      4: { attentionSense: 'contact', practiceExperience: 'no_checking', finalFeeling: '', seconds: null },
      5: { erectionFacilitators: ['unknown'], erectionInhibitors: ['unknown'], microAdjustment: 'observe' },
      6: { erectionStimuli: ['ambiente'] },
      7: { erectionProgress: ['empezando'], erectionConfidenceStatement: 'calma', erectionNextStep: 'observar_patron' },
      8: { erectionFavorablePositions: ['no_evaluable'], erectionLessFavorablePosition: null, erectionChosenStrategy: 'observe' },
      9: { erectionResponseStrategy: 'pause', erectionPlanStepsHeard: [] },
      10: { warningSignals: ['none'], preventionStrategy: 'maintain' },
    };
    Object.assign(result, { erectionPracticeVersion: 1, erectionLesson: a.erectionLesson, anxiety: null,
      confidence: null }, fields[a.erectionLesson]);
  }
  return { ...result, ...extra };
}
function fillRequired(s, clock = now) {
  for (const a of assignments(s.state).filter(a => a.required)) s = advance(s, 'daily', { id: a.id, value: record(a, s.state.day) }, clock);
  return s;
}

test('new Vitality plans start with truthful empty answers and separate product identity', () => {
  const s = snapshot();
  assert.deepEqual(s.state.answers, {});
  assert.deepEqual(normalizeSnapshot(s, now).state.answers, {});
  assert.equal(s.state.safety, 'none');
  assert.equal(assignments(s.state).some(a => a.kind === 'ejaculation' || a.kind === 'ep-checkpoint'), false);
  assert.equal(Object.values(schedule).flat().filter(a => a.pelvicIntent === 'daily-relax').length, 8);
  assert.equal(Object.values(schedule).flat().filter(a => a.condition === 'strength').length, 8);
});

test('wrong product, plan, user, revision and day never mutate an existing snapshot', () => {
  const s = snapshot(), original = clone(s), good = body(s, 'welcome', { value: true });
  for (const patch of [{ productKey: 'control' }, { planId: 'elite' }, { userId: 'user-b' }, { revision: 1 }, { day: 28 }]) {
    assert.throws(() => mutate(s, { ...good, ...patch }, now));
  }
  assert.throws(() => mutate({ ...s, productKey: 'control' }, good, now), /invalid_product/);
  assert.deepEqual(s, original);
});

test('weekly reviews are consolidated into milestones while historical records remain unchanged', () => {
  for (const day of [7, 14, 21, 28]) {
    const id = 'de-confidence-' + day;
    const historical = { confirmed: true, reflection: 'Reflexión histórica de prueba', measure: '2' };
    const state = { ...initialState(), day, completed: Array.from({ length: day - 1 }, (_, i) => i + 1), daily: { [day]: { [id]: historical } } };
    const s = snapshot(state), normalized = normalizeSnapshot(s, now);
    assert.deepEqual(normalized.state.daily[day][id], historical, 'normalization preserves history');
    assert.equal(assignments(s.state).some(a => a.id === id), false, 'retired card is not assigned');
    assert.throws(() => advance(s, 'daily', { id, value: historical }), /invalid_activity/);
    const checkpoints = assignments(s.state).filter(a => a.kind === 'program-checkpoint' && !a.reminder);
    assert.equal(checkpoints.length, [14, 28].includes(day) ? 1 : 0, 'only two independent milestones');
  }
});

test('prototype pollution and nested malicious module JSON are rejected', () => {
  const s = snapshot();
  for (const key of ['__proto__', 'prototype', 'constructor']) {
    const value = JSON.parse('{"nested":{"' + key + '":{"polluted":true}}}');
    assert.throws(() => assertSafeJSON(value), /invalid_record/);
  }
  assert.throws(() => mutate(s, body(s, 'module', { id: 'DESIRE', value: { 'spm-desire-state': '{"__proto__":{"polluted":true}}' } }), now), /invalid_record/);
  assert.equal({}.polluted, undefined);
});

test('existing optional questionnaire validates values and never fabricates remaining answers', () => {
  let s = snapshot();
  s = advance(s, 'answers', { value: { pf_awareness: 'good_control', pf_tension: 1 } });
  assert.deepEqual(s.state.answers, { pf_awareness: 'good_control', pf_tension: 1 });
  assert.throws(() => advance(s, 'answers', { value: { pf_tension: 5 } }), /invalid_answers/);
  assert.throws(() => advance(s, 'answers', { value: { productKey: 'elite' } }), /invalid_answers/);
  assert.throws(() => advance(s, 'answers', { value: { s_cardiac: 'false' } }), /invalid_answers/);
});

test('reported urgent flags persist; an unfilled intake is not itself an urgent flag', () => {
  let s = advance(snapshot(), 'answers', { value: { s_cardiac: true } });
  assert.equal(s.state.safety, 'urgent');
  s = advance(s, 'answers', { value: { pf_awareness: 'unsure' } });
  assert.equal(s.state.safety, 'urgent');
  assert.throws(() => advance(s, 'close', { value: true }), /safety_review/);
  s = advance(s, 'correct', { id: 's_cardiac', value: true });
  assert.equal(s.state.safety, 'none');
  assert.equal(s.state.answers.s_cardiac, false);
  assert.equal(s.state.corrections.length, 1);
  const explicit = snapshot({ ...initialState(), safety: 'urgent' });
  assert.equal(normalizeSnapshot(explicit, now).state.safety, 'urgent');
});

test('required records use exact approved identities and reject completion-only or cross-route records', () => {
  let s = snapshot();
  assert.throws(() => advance(s, 'close', { value: true }), /activities_pending/);
  const a = schedule[1].find(a => a.id === 'main'), r = record(a, 1);
  for (const patch of [{ assignmentId: 'spm-20261203-v4:ejaculation:1:main' }, { scheduledDay: 2 },
    { contentVersion: 'old' }, { activityKind: 'desire' }, { confirmed: false }]) {
    assert.throws(() => advance(s, 'daily', { id: 'main', value: { ...r, ...patch } }), /invalid_activity/);
  }
  s = fillRequired(s);
  assert.deepEqual(s.state.answers, {});
  assert.equal(advance(s, 'close', { value: true }).state.nextDayLocked, true);
});

test('Erección day-one explicit omission satisfies its own slot without inventing a performed practice', () => {
  const a = schedule[1].find(a => a.id === 'main');
  const r = record(a, 1, { ehs: null, ehsEvaluable: null, ehsOmitted: true, ehsStatus: 'omitted',
    completionAccepted: true, attentionPracticeOutcome: 'omitted', attentionPracticeCompleted: false,
    completed: false, activityStatus: 'omitted' });
  assert.equal(recordSatisfies(a, r, 1), true);
  let s = advance(snapshot(), 'daily', { id: a.id, value: r });
  const desire = schedule[1].find(x => x.kind === 'desire');
  s = advance(s, 'daily', { id: desire.id, value: record(desire, 1) });
  s = advance(s, 'close', { value: true });
  assert.equal(s.state.daily[1].main.completed, false);
  assert.deepEqual(s.state.completed, [1]);
});

test('day one uses the Erección practice alone as its initial assessment and rejects the removed extra checkpoint', () => {
  const initial = snapshot(), rows = assignments(initial.state);
  assert.equal(rows.some(a => a.id === 'program-checkpoint' || a.kind === 'program-checkpoint'), false);
  assert.deepEqual(rows.filter(a => a.required).map(a => a.kind), ['erection', 'desire']);
  const a = rows.find(a => a.id === 'main');
  const primary = record(a, 1, { source: 'erection-practice-v1', ehs: 0, ehsEvaluable: true,
    ehsOmitted: false, ehsStatus: 'recorded', completionAccepted: true,
    attentionPracticeOutcome: 'maintained', attentionPracticeCompleted: true });
  let s = advance(initial, 'daily', { id: a.id, value: primary });
  assert.equal(s.state.daily[1].main.ehs, 0);
  assert.equal(s.state.daily[1]['program-checkpoint'], undefined);
  const desire = rows.find(a => a.kind === 'desire');
  s = advance(s, 'daily', { id: desire.id, value: record(desire, 1) });
  assert.deepEqual(advance(s, 'close', { value: true }).state.completed, [1]);

  const legacy = { ...record({ id: 'program-checkpoint', kind: 'program-checkpoint',
    assignmentId: VERSION + ':erection-desire:1:program-checkpoint', contentId: 'checkpoint:1',
    contentVersion: '20261128' }, 1), checkpointVersion: 2, scaleMax: 4,
    milestone: 1, submittedDay: 1, metrics: { firmness: 4, control: null, desire: 3,
      confidence: 2, comfort: 1, sleep: 0, skill: null }, reflection: '', continuity: '',
    vitalityAssessment: { version: 1, firmnessScale: 'SCPM-0-4' }, at: now.toISOString() };
  assert.equal(validCheckpoint(legacy, 1), false);
  assert.throws(() => advance(initial, 'daily', { id: 'program-checkpoint', value: legacy }), /invalid_activity/);
  // Existing review/early records remain readable as stored, but neither a new
  // assignment nor a synthetic baseline is created by normalization.
  const existing = snapshot({ ...initialState(), daily: { 1: { main: primary, 'program-checkpoint': legacy } } });
  const restored = normalizeSnapshot(existing, now);
  assert.deepEqual(restored.state.daily[1], existing.state.daily[1]);
  assert.equal(restored.state.daily[1].main.ehs, 0);
  assert.equal(restored.state.daily[1].main.metrics, undefined);
});

test('calendar gate unlocks at the next Bogotá date and advances one day even after a long absence', () => {
  const before = new Date('2026-12-13T04:59:59Z');
  let s = fillRequired(snapshot(), before);
  s = advance(s, 'close', { value: true, timeZone: 'not/a-zone' }, before);
  assert.equal(s.state.calendarTimeZone, 'America/Bogota');
  assert.equal(s.state.nextDayAvailableOn, '2026-12-13');
  assert.throws(() => advance(s, 'close', { value: true }, before), /next_day_locked/);
  assert.equal(normalizeSnapshot(s, before).state.day, 1);
  const afterMidnight = new Date('2026-12-13T05:00:00Z');
  const browser = normalizeSnapshot(s, afterMidnight);
  assert.equal(browser.state.day, 2);
  // Reads normalize the date without changing persisted revision. The subsequent
  // mutation recomputes it from the old stored day and accepts the new visible day.
  assert.equal(browser.revision, s.revision);
  assert.equal(mutate(s, body(browser, 'welcome', { value: true }), afterMidnight).day, 2);
  assert.equal(normalizeSnapshot(s, new Date('2027-04-20T05:00:00Z')).state.day, 2);
});

test('stored timezone cannot be changed to complete multiple days on one local date', () => {
  let s = advance(fillRequired(snapshot()), 'close', { value: true, timeZone: 'America/Bogota' });
  const tomorrow = new Date('2026-12-13T05:00:00Z');
  s = normalizeSnapshot(s, tomorrow);
  s = fillRequired(s, tomorrow);
  s = advance(s, 'close', { value: true, timeZone: 'Pacific/Kiritimati' }, tomorrow);
  assert.equal(s.state.calendarTimeZone, 'America/Bogota');
  assert.equal(s.state.nextDayAvailableOn, '2026-12-14');
  assert.throws(() => advance(s, 'close', { value: true }, tomorrow), /next_day_locked/);
});

test('full synthetic 28-day cycle preserves daily identities and has no day 29', () => {
  let s = snapshot();
  for (let day = 1; day <= 28; day++) {
    const clock = new Date(Date.UTC(2026, 11, day, 15));
    s = normalizeSnapshot(s, clock);
    assert.equal(s.state.day, day);
    s = fillRequired(s, clock);
    s = advance(s, 'close', { value: true, timeZone: 'America/Bogota' }, clock);
    assert.equal(s.state.completed.length, day);
  }
  assert.equal(s.state.cycleStatus, 'completed');
  assert.equal(s.state.nextDayAvailableOn, null);
  assert.equal(normalizeSnapshot(s, new Date('2027-01-29T15:00:00Z')).state.day, 28);
  assert.throws(() => advance(s, 'close', { value: true }, new Date('2027-01-29T15:00:00Z')), /cannot_close/);
});

test('strength remains conditional on approved saved readiness', () => {
  const base = { ...initialState(), day: 2, completed: [1] };
  assert.equal(assignments(base).some(a => a.condition === 'strength'), false);
  const ready = { ...base, answers: { pf_awareness: 'good_control', pf_tension: 1 } };
  assert.equal(assignments(ready).some(a => a.condition === 'strength'), true);
  assert.equal(assignments({ ...ready, answers: { ...ready.answers, pf_tension: 4 } }).some(a => a.condition === 'strength'), false);
  assert.equal(assignments({ ...ready, flags: ['s_penile'], safety: 'review' }).some(a => a.condition === 'strength'), false);
});

test('PF8 accepts truthful unsure voluntary-control results and rejects another session identity', () => {
  let s = snapshot({ ...initialState(), day: 3, completed: [1, 2] });
  const a = assignments(s.state).find(a => a.id === 'pelvic-daily-lab');
  const pelvicResult = { practiceId: 'percibe', completed: true, cleanContraction: null,
    fullRelease: true, discomfort: false, postTension: false, recommendation: 'repeat', at: now.toISOString(),
    origin: 'dailyPlan', day: 3, activityId: a.id, intent: 'daily-relax', weekly: { session: 1, voluntaryControl: 'unsure' } };
  s = advance(s, 'module', { id: 'PELVIC', value: { 'pf-results': [pelvicResult] } });
  s = advance(s, 'daily', { id: a.id, value: record(a, 3, { pelvicResult }) });
  assert.equal(s.state.daily[3][a.id].pelvicResult.weekly.voluntaryControl, 'unsure');
  assert.throws(() => advance(s, 'daily', { id: a.id, value: record(a, 3, { pelvicResult: { ...pelvicResult, weekly: { session: 2 } } }) }), /invalid_activity/);
});

test('actual Vitality checkpoint records validate on server without changing missing scores into zero', () => {
  for (const day of [14, 15, 27, 28]) {
    const a = schedule[day].find(a => a.id === 'program-checkpoint');
    const raw = checkpoint.createRecord(day, { metrics: { firmness: 0, desire: null, confidence: 1, comfort: 2, sleep: 3, skill: 4 } });
    assert.equal(validCheckpoint(raw, day), true);
    const s = snapshot({ ...initialState(), day, completed: Array.from({ length: day - 1 }, (_, i) => i + 1) });
    const saved = advance(s, 'daily', { id: a.id, value: record(a, day, raw) });
    assert.equal(saved.state.daily[day][a.id].metrics.desire, null);
    assert.equal(saved.state.daily[day][a.id].metrics.firmness, 0);
    assert.throws(() => advance(s, 'daily', { id: a.id, value: record(a, day, { ...raw, metrics: { ...raw.metrics, confidence: 5 } }) }), /invalid_activity/);
  }
});

test('generated browser review copies are identical to the server policy and approved validator copies', () => {
  for (const [server, browser] of [['training-policy.mjs', 'state-policy.mjs'], ...['schedule.mjs', 'question-catalog.mjs', 'assessment-policy.mjs', 'erection-policy.mjs', 'module-policy.mjs'].map(x => [x, x])]) {
    assert.equal(fs.readFileSync(new URL('../supabase/functions/spm-vitality-training/' + server, import.meta.url), 'utf8'),
      fs.readFileSync(new URL('../premium-v2/vitality/' + browser, import.meta.url), 'utf8'), server);
  }
});

function request(value, token = 'a.b.c') {
  return new Request('https://example.invalid/functions/v1/spm-vitality-training', {
    method: 'POST', headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' }, body: JSON.stringify(value),
  });
}
function service(options = {}) {
  let stored = snapshot(), active = true;
  const calls = [];
  const handler = createHandler({ now: () => now,
    getUser: async () => ({ id: 'user-a', is_anonymous: false }),
    read: async uid => { calls.push(['read', uid]); return active ? clone(stored) : null; },
    write: async (uid, pid, revision, state) => {
      calls.push(['write', uid, pid]);
      if (!active) return null;
      if (uid !== stored.userId || pid !== stored.planId || revision !== stored.revision) return { conflict: true };
      stored = { ...stored, revision: revision + 1, state }; return clone(stored);
    }, ...options });
  return { handler, calls, stored: () => stored, revoke: () => { active = false; } };
}

test('handler resolves identity from Auth and denies absent, anonymous or foreign-user access', async () => {
  for (const user of [null, { id: 'user-a', is_anonymous: true }]) {
    const s = service({ getUser: async () => user });
    assert.equal((await s.handler(request({ op: 'read' }))).status, 401);
    assert.deepEqual(s.calls, []);
  }
  const foreign = service({ getUser: async () => ({ id: 'user-b' }) });
  const r = await foreign.handler(request({ op: 'read', userId: 'user-a' }));
  assert.equal(r.status, 503);
  assert.equal(JSON.stringify(await r.json()).includes('plan-vitality-a'), false);
  const s = service(); s.revoke();
  assert.equal((await s.handler(request({ op: 'read' }))).status, 403);
});

test('handler never treats review or another product as an entitlement', async () => {
  const s = service();
  for (const value of [{ op: 'read', review: true }, { op: 'read', demo: true }, { op: 'read', productKey: 'control' }]) {
    assert.equal((await s.handler(request(value))).status, 400);
  }
  assert.deepEqual(s.calls, []);
});

test('two concurrent writes compare revisions; revocation between read and write denies mutation', async () => {
  const s = service(), payload = body(snapshot(), 'welcome', { value: true });
  const results = await Promise.all([s.handler(request(payload)), s.handler(request(payload))]);
  assert.deepEqual(results.map(x => x.status).sort(), [200, 409]);
  assert.equal(s.stored().revision, 1);
  const revoked = service({ write: async () => null });
  assert.equal((await revoked.handler(request(payload))).status, 403);
});

test('server rejects oversized and malformed requests without writing a record', async () => {
  const s = service();
  assert.equal((await s.handler(request({ op: 'read', huge: 'x'.repeat(1048577) }))).status, 413);
  const malformed = new Request('https://example.invalid/', { method: 'POST', headers: { Authorization: 'Bearer a.b.c', 'Content-Type': 'application/json' }, body: '{"op":' });
  assert.equal((await s.handler(malformed)).status, 400);
  assert.equal(s.calls.some(x => x[0] === 'write'), false);
});

test('prepared SQL uses invoker rights and service-only grants without creating an entitlement', () => {
  const sql = fs.readFileSync(new URL('../supabase/vitality/install.sql', import.meta.url), 'utf8');
  assert.equal(/SECURITY DEFINER/i.test(sql), false);
  assert.equal(/INSERT\s+INTO\s+spm_vitality\.entitlements/i.test(sql), false);
  assert.match(sql, /e\.user_id = p_user AND e\.id = p_plan/);
  assert.match(sql, /revision = p_revision/);
  assert.equal((sql.match(/ENABLE ROW LEVEL SECURITY/g) || []).length, 2);
  assert.match(sql, /REVOKE ALL ON FUNCTION public\.spm_vitality_training_write\(uuid, uuid, bigint, jsonb\) FROM PUBLIC, anon, authenticated/);
});
