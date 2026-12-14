import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import questions from '../premium-v2/vitality/question-catalog.mjs';
import assessment from '../premium-v2/vitality/assessment-policy.mjs';
import { initialState, normalizeSnapshot, mutate, assignments, recordSatisfies, validCheckpoint, coachDecision, VERSION } from '../supabase/functions/spm-elite-training/training-policy.mjs';
import { normalizeReviewSnapshot, mutateReview } from '../premium-v2/elite/review-policy.mjs';

const now = new Date('2026-12-13T15:00:00Z');
const clone = x => JSON.parse(JSON.stringify(x));
function seed(motives = ['erection', 'ejaculation', 'desire'], patch = {}) {
  const answers = {};
  for (const q of assessment.queue(questions, motives)) {
    if (!assessment.visible(q, answers)) continue;
    answers[q.id] = q.type === 'boolean' ? false : q.type === 'scale5' ? 5 : q.type === 'scale5_reverse' ? 1 : q.type === 'text' ? 'Dato de prueba' : ({ duration: '3_12m', pf_awareness: 'good_control', ej_pattern: 'none', e_solo_partner: 'same' })[q.id] || q.options[0].value;
  }
  Object.assign(answers, patch);
  return initialState({ assessmentId: 'assessment-a', motives, answers });
}
const snapshot = (state = seed()) => ({ productKey: 'elite', scheduleVersion: VERSION, userId: 'user-a', planId: 'plan-a', revision: 0, state });
const body = (s, op, extra = {}) => ({ productKey: 'elite', planId: s.planId, revision: s.revision, day: s.state.day, op, ...extra });
const advance = (s, op, extra = {}, clock = now) => ({ ...s, revision: s.revision + 1, state: mutate(s, body(s, op, extra), clock) });
const welcomed = (s = snapshot()) => advance(s, 'welcome', { value: true });
const coach = (extra = {}) => ({ sleep: 7, stress: 3, confidence: 7, desire: 6, outcome: 7, sexual: false, completed: true, flag: false, note: '', ...extra });

function record(a, day) {
  const r = { scheduleVersion: VERSION, routeVersion: a.routeVersion, assignmentId: a.assignmentId,
    contentId: a.contentId, contentVersion: a.contentVersion, activityKind: a.kind, scheduledDay: day,
    day: Number(a.sourceDay || day), confirmed: true, completed: true, activityStatus: 'completed' };
  if (a.tipId) r.tipId = a.tipId;
  if (a.scenario) r.scenario = a.scenario;
  if (a.kind === 'erection') {
    const fields = {
      1: { ehs: null, ehsEvaluable: false },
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
    Object.assign(r, { erectionPracticeVersion: 1, erectionLesson: a.erectionLesson, anxiety: null, confidence: null }, fields[a.erectionLesson]);
  }
  if (a.kind === 'ejaculation') {
    const sequence = { 1: 'squeeze', 3: 'squeeze', 5: 'squeeze', 8: 'startstop', 10: 'startstop', 12: 'startstop', 15: 'combined', 17: 'combined', 19: 'combined', 22: 'squeeze', 24: 'startstop', 26: 'combined' };
    const d = r.day, week = Math.ceil(d / 7), days = Object.keys(sequence).map(Number).filter(d => Math.ceil(d / 7) === week);
    Object.assign(r, { tech: sequence[d], week, session: days.indexOf(d) + 1, stops: 1, seconds: 20, arousal: 5, feeling: 'similar', notes: '', date: now.toISOString(), difficulty: 'intermedia', discomfort: 'ninguna', progressPerceived: 'no_seguro' });
  }
  if (a.kind === 'pelvic') r.pelvicResult = { completed: true, day, activityId: a.id, intent: a.pelvicIntent,
    ...(a.pelvicIntent === 'daily-relax' ? { practiceId: 'percibe', origin: 'dailyPlan', weekly: { session: a.pelvicSession } } : { source: 'pelvic-classic-v2' }) };
  if (a.kind === 'program-checkpoint') Object.assign(r, { checkpointVersion: 2, scaleMax: 4, submittedDay: day, milestone: day,
    metrics: { firmness: 3, control: 2, desire: null, confidence: 3, comfort: 4, sleep: 2, skill: 3 },
    eliteAssessment: { version: 1, firmnessScale: 'SCPM-0-4' }, reflection: '', continuity: '', at: now.toISOString() });
  return r;
}
function fillRequired(s, clock = now) {
  for (const a of assignments(s.state).filter(a => a.required)) s = advance(s, 'daily', { id: a.id, value: record(a, s.state.day) }, clock);
  return s;
}
function atDay(day, motives = ['erection', 'ejaculation', 'desire']) {
  const s = seed(motives); s.welcomeSeen = true; s.day = day;
  for (let d = 1; d < day; d++) {
    s.completed.push(d); s.daily[d] = {};
    for (const a of s.assessmentData.route.days[d].filter(a => a.required)) s.daily[d][a.id] = record(a, d);
  }
  return snapshot(s);
}

test('Elite activation uses a complete immutable server assessment and composed route', () => {
  const s = snapshot(), normalized = normalizeSnapshot(s, now);
  assert.equal(normalized.productKey, 'elite');
  assert.deepEqual(s.state.answers, s.state.assessmentData.answers);
  assert.notEqual(s.state.answers, s.state.assessmentData.answers);
  assert.ok(assignments(s.state).some(a => a.kind === 'erection'));
  assert.ok(assignments(s.state).some(a => a.kind === 'ejaculation'));
  assert.ok(assignments(s.state).some(a => a.kind === 'desire'));
  assert.throws(() => initialState(), /invalid_assessment/);
  assert.throws(() => initialState({ assessmentId: 'a', motives: ['erection'], answers: {} }), /incomplete_assessment/);
  const d = s.state.assessmentData;
  assert.throws(() => initialState({ assessmentId: d.id, motives: d.motives, answers: d.answers, route: { ...d.route, routeId: 'forged' } }), /invalid_route/);
});

test('identity, entitlement product, CAS, day and protected-state spoofing fail before mutation', () => {
  const s = snapshot(), original = clone(s), request = body(s, 'welcome', { value: true });
  for (const patch of [{ productKey: 'control' }, { productKey: 'vitality' }, { planId: 'other' }, { userId: 'other' }, { revision: 10 }, { day: 28 }, { paid: true }, { assessmentData: {} }, { route: {} }]) assert.throws(() => mutate(s, { ...request, ...patch }, now));
  assert.throws(() => mutate({ ...s, productKey: 'vitality' }, request, now), /invalid_product/);
  assert.deepEqual(s, original);
  assert.throws(() => advance(s, 'coach', { value: coach() }), /welcome_required/);
});

test('daily records require exact route metadata and approved EP technique content', () => {
  let s = welcomed();
  const ep = assignments(s.state).find(a => a.kind === 'ejaculation'), r = record(ep, 1);
  assert.equal(recordSatisfies(ep, r, 1), true);
  for (const patch of [{ assignmentId: 'control:main' }, { routeVersion: 'old' }, { scheduledDay: 2 }, { tech: 'startstop' }, { stops: 7 }, { feeling: 'invented' }, { completed: false }]) {
    assert.throws(() => advance(s, 'daily', { id: ep.id, value: { ...r, ...patch } }), /invalid_activity/);
  }
  s = advance(s, 'daily', { id: ep.id, value: r });
  assert.equal(s.state.daily[1][ep.id].tech, 'squeeze');
  assert.throws(() => advance(s, 'close'), /activities_pending/);
});

test('corrupt persisted records, baselines, route and modules fail closed', () => {
  const base = fillRequired(welcomed());
  for (const corrupt of [
    s => { s.assessmentData.answers.e_firm = 1; },
    s => { s.assessmentData.route.days[1][0].contentId = 'forged'; },
    s => { Object.values(s.daily[1])[0].assignmentId = 'forged'; },
    s => { s.modules.DESIRE = { unknown: 'hidden' }; },
    s => { s.completed = [1]; s.daily = {}; s.lastClosedDate = '2026-12-13'; s.nextDayAvailableOn = '2026-12-14'; },
  ]) { const s = clone(base); corrupt(s.state); assert.throws(() => normalizeSnapshot(s, now)); }
  const original = base.state.assessmentData;
  assert.throws(() => advance(base, 'answers', { value: { e_firm: 1 } }), /invalid_answers/);
  assert.deepEqual(base.state.assessmentData, original);
});

test('calendar unlocks only the next date in the saved zone and final day closes exactly once', () => {
  let s = fillRequired(welcomed());
  s = advance(s, 'close', { value: true, timeZone: 'America/Bogota' });
  assert.equal(s.state.nextDayAvailableOn, '2026-12-14');
  assert.equal(normalizeSnapshot(s, new Date('2026-12-14T04:59:59Z')).state.day, 1);
  assert.equal(normalizeSnapshot(s, new Date('2026-12-14T05:00:00Z')).state.day, 2);
  assert.throws(() => advance(s, 'daily', { id: 'main', value: {} }), /next_day_locked/);
  let last = fillRequired(atDay(28));
  last = advance(last, 'close', { value: true });
  assert.equal(last.state.cycleStatus, 'completed');
  assert.equal(last.state.day, 28);
  assert.equal(last.state.completed.length, 28);
  assert.throws(() => advance(last, 'close', { value: true }), /cannot_close/);
});

test('unified milestones accept control and firmness separately at days 14 and 28 only', () => {
  const s = atDay(14), a = assignments(s.state).find(a => a.kind === 'program-checkpoint');
  const r = record(a, 14);
  assert.equal(validCheckpoint(r, 14), true);
  assert.equal(r.metrics.control, 2);
  assert.equal(recordSatisfies(a, r, 14), true);
  for (const bad of [{ ...r, metrics: { ...r.metrics, firmness: '3' } }, { ...r, eliteAssessment: undefined }, { ...r, submittedDay: 7, milestone: 7 }, { ...r, metrics: { ...r.metrics, extra: 4 } }]) assert.equal(validCheckpoint(bad, 14), false);
  assert.equal(s.state.assessmentData.route.days[7].some(a => a.kind === 'program-checkpoint'), false);
  assert.equal(s.state.assessmentData.route.days[21].some(a => a.kind === 'program-checkpoint'), false);
});

test('coach decisions preserve approved thresholds and adapt guidance without changing lessons', () => {
  for (const [value, code] of [[coach({ flag: true }), 'clinical_review'], [coach({ completed: false }), 'repeat_reduce'], [coach({ outcome: 3 }), 'repeat_reduce'], [coach({ stress: 8 }), 'repeat_reduce'], [coach({ outcome: 7, confidence: 6 }), 'progress'], [coach({ outcome: 6, confidence: 9 }), 'maintain']]) assert.equal(coachDecision(value).code, code);
  let s = welcomed(); const route = clone(s.state.assessmentData.route);
  s = advance(s, 'coach', { value: coach({ outcome: 3 }) });
  assert.equal(s.state.checkins[0].decision_code, 'repeat_reduce');
  assert.equal(s.state.guidedNextFocus.code, 'repeat_reduce');
  assert.equal(s.state.guidedNextFocus.appliesToDay, 2);
  assert.equal(s.state.guidedNextFocus.lessonSequenceChanged, false);
  assert.deepEqual(s.state.assessmentData.route, route);
  assert.deepEqual(normalizeSnapshot(s, now).state.guidedNextFocus, s.state.guidedNextFocus);
  s = advance(s, 'coach', { value: coach({ sleep: null, stress: null, confidence: null, desire: null, outcome: null }) });
  assert.equal(s.state.checkins[0].outcome, null);
  assert.equal(s.state.guidedNextFocus.code, 'maintain');
  for (const patch of [{ outcome: '7' }, { stress: 11 }, { flag: 'true' }, { note: 'x'.repeat(2001) }]) assert.throws(() => advance(s, 'coach', { value: coach(patch) }), /invalid_coach/);
});

test('clinical holds survive repeated checkins and safety corrections preserve original assessment', () => {
  let s = welcomed(snapshot(seed(['erection'], { s_cardiac: true })));
  const original = clone(s.state.assessmentData);
  assert.equal(s.state.safety, 'urgent');
  assert.throws(() => advance(s, 'close'), /safety_review/);
  s = advance(s, 'correct', { id: 's_cardiac', value: true });
  assert.equal(s.state.safety, 'none');
  assert.equal(s.state.answers.s_cardiac, false);
  assert.deepEqual(s.state.assessmentData, original);
  s = advance(s, 'coach', { value: coach({ flag: true }) });
  assert.equal(s.state.safety, 'review');
  s = advance(s, 'coach', { value: coach({ flag: false }) });
  assert.equal(s.state.safety, 'review');
  assert.equal(s.state.guidedNextFocus.code, 'clinical_review');
  assert.ok(s.state.flags.includes('coach:1'));
  assert.throws(() => advance(s, 'correct', { id: 'coach:1', value: true }), /invalid_correction/);
});

test('EP resources are allowed only with an exact assigned EP identity', () => {
  const s = welcomed(), a = assignments(s.state).find(a => a.kind === 'ejaculation');
  const r = { ...record(a, 1), id: 'resource:ep:1', moduleKey: 'ejaculation', tech: 'squeeze', day: 1 };
  assert.equal(advance(s, 'resource', { id: r.id, value: r }).state.resource.length, 1);
  assert.throws(() => advance(s, 'resource', { value: { ...r, assignmentId: 'unknown' } }), /invalid_resource/);
  assert.throws(() => advance(s, 'resource', { value: { ...r, moduleKey: 'startstop' } }), /invalid_resource/);
  assert.throws(() => advance(welcomed(snapshot(seed(['desire']))), 'resource', { value: r }), /invalid_resource/);
});

test('dangerous nested keys are rejected and browser policy is the generated equivalent', () => {
  const s = welcomed();
  const bad = JSON.parse('{"spm-desire-state":"{\\"__proto__\\":{\\"polluted\\":true}}"}');
  assert.throws(() => advance(s, 'module', { id: 'DESIRE', value: bad }), /invalid_record/);
  assert.equal({}.polluted, undefined);
  const source = fs.readFileSync(new URL('../supabase/functions/spm-elite-training/training-policy.mjs', import.meta.url), 'utf8');
  const generated = fs.readFileSync(new URL('../premium-v2/elite/state-policy.mjs', import.meta.url), 'utf8').split('\n').slice(1).join('\n').split('\n// Browser-only review entry points.')[0];
  assert.equal(generated, source.replaceAll('../../../premium-v2/elite/route-policy.mjs', './route-policy.mjs').replaceAll('../spm-vitality-training/', '../vitality/'));
});

test('local review browses all days without inventing completion or allowing live bypass', () => {
  let s = { ...welcomed(), review: true };
  for (let day = 1; day <= 28; day++) {
    s.state.day = day;
    assert.equal(normalizeReviewSnapshot(s, now).state.day, day);
    assert.deepEqual(s.state.completed, []);
  }
  const a = assignments(s.state).find(a => a.kind === 'program-checkpoint');
  s = { ...s, revision: s.revision + 1, state: mutateReview(s, body(s, 'daily', { id: a.id, value: record(a, 28) }), now) };
  s.state.day = 1;
  assert.equal(normalizeReviewSnapshot(s, now).state.daily[28][a.id].metrics.control, 2);
  assert.throws(() => normalizeSnapshot(s, now), /invalid_product/);
  assert.throws(() => mutate(s, body(s, 'welcome', { value: true }), now), /invalid_product/);
  const live = { ...s }; delete live.review;
  assert.throws(() => normalizeReviewSnapshot(live, now), /invalid_product/);
  const bad = clone(s); bad.state.daily[28][a.id].assignmentId = 'forged';
  assert.throws(() => normalizeReviewSnapshot(bad, now), /invalid_record/);
});
