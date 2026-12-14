import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import { buildInitialReport, buildCompleteReport, REPORT_VERSION } from '../premium-v2/elite/report-model.mjs';

const require = createRequire(import.meta.url);
const policy = require('../premium-v2/assessment-policy.js');
const questions = JSON.parse(fs.readFileSync(new URL('../supabase/functions/_shared/question-catalog.json', import.meta.url), 'utf8'));

function fixture(motives = ['erection', 'ejaculation'], patch = {}) {
  const answers = {};
  for (const q of policy.queue(questions, motives)) {
    if (!policy.visible(q, answers)) continue;
    if (q.type === 'boolean') answers[q.id] = false;
    else if (q.type === 'text') answers[q.id] = 'Dato comunicado por la persona';
    else if (q.type === 'scale5') answers[q.id] = 5;
    else if (q.type === 'scale5_reverse') answers[q.id] = 1;
    else answers[q.id] = ({ duration: '3_12m', e_solo_partner: 'same', ej_pattern: 'none', pf_awareness: 'good_control' })[q.id] || q.options[0].value;
  }
  Object.assign(answers, patch);
  return { questions, motives, answers, profile: policy.score(questions, motives, answers) };
}

const textOf = report => JSON.stringify(report);
const keys = report => report.priorities.map(item => item.key).sort();

test('landing report preserves equal erection and ejaculation training goals', () => {
  const input = fixture(['erection', 'ejaculation'], { e_firm: 2, e_maint: 3, ej_control: 1, ej_sat: 2 });
  const report = buildInitialReport(input);
  assert.equal(report.version, REPORT_VERSION);
  assert.equal(report.kind, 'initial');
  assert.equal(report.placement, 'landing');
  assert.equal(report.title, 'Tu informe inicial SPM');
  assert.equal(report.badge, 'Vista inicial de tu evaluación');
  assert.equal(report.status, 'ready');
  assert.deepEqual(keys(report), ['ejaculation', 'erection']);
  assert.equal(report.sectionTitles.priorities, 'Tus prioridades de entrenamiento');
  assert.match(textOf(report.summary), /Poco satisfecho/);
  assert.match(textOf(report.summary), /Para nada/);
  assert.equal(report.nextStep.enabled, true);
  assert.doesNotMatch(textOf(report), /diagnóstico|disfunción|eyaculación precoz|incompleta|insuficiente|\b[0-9]+%/i);
});

test('priorities compose all selected domains without a two-area limit', () => {
  for (const motives of [
    ['erection', 'desire'], ['ejaculation', 'desire', 'confidence'],
    ['erection', 'ejaculation', 'desire', 'confidence', 'wellbeing'], ['desire'], ['confidence'],
  ]) {
    const report = buildInitialReport(fixture(motives, { c_conf: 1, c_fail: 5 }));
    assert.deepEqual(keys(report), [...motives].sort());
    assert.equal(report.priorities.length, motives.length);
    assert.equal(report.sectionTitles.priorities, motives.length === 1 ? 'Tu prioridad de entrenamiento' : 'Tus prioridades de entrenamiento');
  }
});

test('confidence needs answered questions; erection does not imply performance anxiety', () => {
  const notAsked = fixture(['erection'], { e_firm: 1, c_conf: 1, c_fail: 5 });
  notAsked.profile.primary = 'confidence';
  assert.deepEqual(keys(buildInitialReport(notAsked)), ['erection']);
  assert.equal(buildInitialReport(notAsked).supportAreas.some(a => a.key === 'confidence'), false);
  const assessed = buildInitialReport(fixture(['erection', 'optimization'], { c_conf: 1, c_fail: 4 }));
  assert.ok(assessed.supportAreas.some(a => a.key === 'confidence' && /Para nada/.test(a.text)));
  const healthy = buildInitialReport(fixture(['optimization']));
  assert.equal(healthy.supportAreas.some(a => a.key === 'confidence'), false);
});

test('optimization includes scorer-indicated neutral support with literal observations and no invented concern', () => {
  const input = fixture(['optimization'], { d_desire: 3, d_arousal: 3, d_init: 3, d_responsive: 3 });
  assert.deepEqual(policy.missing(questions, input.motives, input.answers), []);
  assert.equal(input.profile.primary, 'desire');
  for (const build of [buildInitialReport, buildCompleteReport]) {
    const report = build(input);
    assert.deepEqual(keys(report), ['lifestyle']);
    const support = report.supportAreas.find(area => area.key === 'desire');
    assert.ok(support);
    assert.match(support.text, /respondes «Más o menos»/);
    assert.match(support.text, /complementar tu objetivo de hábitos y energía/);
    assert.doesNotMatch(support.text, /bajo deseo|disfunción|déficit|insuficiente|problema|falta de|elegiste/i);
  }
  for (const value of [undefined, null, '3', 0, 6]) {
    const incomplete = { ...input, answers: { ...input.answers, d_desire: value } };
    const report = buildInitialReport(incomplete);
    assert.equal(report.status, 'incomplete');
    assert.equal(report.supportAreas.some(area => area.key === 'desire'), false, 'A scorer label cannot fill in an invalid response');
  }
  const healthy = fixture(['optimization']);
  assert.equal(healthy.profile.primary, 'lifestyle');
  assert.deepEqual(buildInitialReport(healthy).supportAreas, []);
});

test('healthy answers retain strengths and declared goals without invented deficits', () => {
  const report = buildInitialReport(fixture(['erection', 'ejaculation', 'desire', 'confidence', 'wellbeing']));
  assert.match(textOf(report.summary), /Muy satisfecho/);
  assert.match(textOf(report.summary), /Casi siempre mantienes la erección/);
  assert.match(textOf(report.summary), /Nunca los pensamientos sobre fallar/);
  assert.deepEqual(report.supportAreas, []);
  assert.equal(report.safety.level, 'none');
  assert.equal(report.safety.text, '');
  assert.doesNotMatch(textOf(report), /tienes (?:una enfermedad|disfunción|un déficit)|severo|grave|insuficiente|debes corregir|sustituye una valoración|puede que|tal vez/i);
});

test('each ordinal scale keeps its exact label, including reverse questions', () => {
  const report = buildCompleteReport(fixture(['erection', 'ejaculation', 'confidence'], {
    e_firm: 3, e_maint: 3, ej_control: 3, c_fail: 4,
  }));
  const observations = report.baseline.dimensions.flatMap(d => d.observations);
  const get = id => observations.find(o => o.questionId === id);
  assert.equal(get('e_firm').responseLabel, 'Más o menos');
  assert.equal(get('e_maint').responseLabel, 'A veces');
  assert.equal(get('ej_control').responseLabel, 'Algo');
  assert.equal(get('c_fail').responseLabel, 'Frecuentemente');
  assert.equal(get('c_fail').value, 4);
  assert.doesNotMatch(textOf(report), /60|80|por ciento|penetración posible|erección incompleta/);
});

test('invalid and missing answers cannot become factual findings or enable conversion', () => {
  for (const value of [undefined, null, false, '3', 0, 6, 2.5, NaN]) {
    const report = buildInitialReport(fixture(['erection'], { e_firm: value }));
    assert.equal(report.status, 'incomplete');
    assert.ok(report.missingQuestionIds.includes('e_firm'));
    assert.equal(report.nextStep.enabled, false);
    assert.equal(report.summary.some(s => /satisfacción con la firmeza/.test(s.text)), false);
  }
  const malformed = fixture(['erection']);
  malformed.answers.e_solo_partner = 'invented-condition';
  malformed.answers.s_cardiac = 'true';
  const report = buildInitialReport(malformed);
  assert.ok(report.missingQuestionIds.includes('e_solo_partner'));
  assert.ok(report.missingQuestionIds.includes('s_cardiac'));
  assert.equal(report.safety.level, 'none');
  assert.doesNotMatch(textOf(report), /invented-condition/);
  const noGoals = buildInitialReport(fixture([]));
  assert.equal(noGoals.needsMotives, true);
  assert.equal(noGoals.status, 'incomplete');
});

test('conditional follow-ups require valid visible ancestors', () => {
  const input = fixture(['erection'], {
    h_meds: false, h_mednames: 'HIDDEN-MEDICATION', h_medchange: 'yes', h_medeffect: 'erection',
    h_has_condition: false, h_condition_names: 'HIDDEN-CONDITION', h_cv_event: true,
  });
  const report = buildCompleteReport(input);
  assert.equal(report.status, 'ready');
  assert.equal(report.safety.level, 'none');
  assert.doesNotMatch(textOf(report), /HIDDEN-MEDICATION|HIDDEN-CONDITION|"questionId":"h_medeffect"/);
  const needsFollowup = buildInitialReport(fixture(['erection'], { h_meds: true }));
  assert.equal(needsFollowup.status, 'incomplete');
  assert.ok(needsFollowup.missingQuestionIds.includes('h_mednames'));
  assert.ok(needsFollowup.missingQuestionIds.includes('h_medchange'));
});

test('public projection contains no complete report, raw history, scores or access identifiers', () => {
  const input = fixture(['erection'], {
    h_meds: true, h_mednames: 'PRIVATE-MEDICATION', h_medchange: 'no',
  });
  Object.assign(input, { paid: true, userId: 'PRIVATE-USER', receipt: 'PRIVATE-RECEIPT', completeReport: 'INJECTED-FULL-REPORT' });
  input.answers.unrecognized = 'UNKNOWN-ANSWER';
  const initial = buildInitialReport(input);
  const complete = buildCompleteReport(input);
  assert.equal(initial.status, 'ready');
  assert.equal(initial.findings, undefined);
  assert.equal(initial.baseline, undefined);
  assert.equal(initial.answers, undefined);
  assert.equal(initial.scores, undefined);
  assert.doesNotMatch(textOf(initial), /PRIVATE-|INJECTED-FULL-REPORT|UNKNOWN-ANSWER|"paid"|"receipt"|"userId"|"value"|"scores"/);
  assert.match(textOf(complete), /PRIVATE-MEDICATION/);
  assert.equal(complete.placement, 'after-welcome');
  assert.equal(complete.baseline.source, 'initial-assessment');
  assert.ok(complete.findings.find(f => f.key === 'health').items.some(i => i.questionId === 'h_mednames' && i.responseLabel === 'PRIVATE-MEDICATION'));
  const before = buildInitialReport({ ...input, paid: false });
  assert.deepEqual(initial, before);
});

test('urgent and review content are both available in initial report even when incomplete', () => {
  const input = fixture(['erection'], { s_cardiac: true, s_blood: true, e_firm: undefined });
  const initial = buildInitialReport(input);
  const complete = buildCompleteReport(input);
  assert.equal(initial.status, 'incomplete');
  assert.equal(initial.safety.level, 'urgent');
  assert.deepEqual(initial.safety.items.map(item => item.key), ['s_cardiac', 's_blood']);
  assert.deepEqual(initial.safety, complete.safety);
  assert.match(initial.nextStep.text, /valoración médica urgente/);
  assert.equal(initial.nextStep.enabled, false);
  assert.equal(initial.nextStep.buttonLabel, '');
  const review = buildInitialReport(fixture(['erection'], { s_penile: true }));
  assert.equal(review.safety.level, 'review');
  assert.match(review.safety.text, /antes de avanzar/);
  assert.equal(review.nextStep.enabled, true);
});

test('trusted scorer metadata cannot invent facts or hide observed safety signals', () => {
  const input = fixture(['desire'], { s_testis: true });
  input.profile = { primary: 'erection', scores: { erection: -900 }, urgent: [], review: [], total: 0 };
  const report = buildInitialReport(input);
  assert.deepEqual(keys(report), ['desire']);
  assert.equal(report.safety.level, 'urgent');
  assert.doesNotMatch(textOf(report), /-900|"total"|"scores"/);
});

test('route-prepared wording requires an actual server-resolved route context', () => {
  const base = fixture(['erection']);
  for (const routeContext of [undefined, { verified: true }, { paid: true }, { source: 'server-resolved', routeId: 'route-1', assignments: [] }, { source: 'client', routeId: 'route-1', assignments: [{ day: 1, contentId: 'practice' }] }]) {
    const report = buildInitialReport({ ...base, routeContext });
    assert.doesNotMatch(report.nextStep.text, /ya está preparada/);
    assert.match(report.nextStep.text, /será la base/);
  }
  const report = buildInitialReport({ ...base, routeContext: { source: 'server-resolved', routeId: 'PRIVATE-ROUTE-ID', assignments: [{ day: 1, contentId: 'content-1' }] } });
  assert.match(report.nextStep.text, /ya está preparada/);
  assert.doesNotMatch(textOf(report), /PRIVATE-ROUTE-ID|content-1/);
});

test('valid fixtures agree with the shared assessment policy and inputs stay unchanged', () => {
  const input = fixture(['ejaculation', 'desire', 'confidence']);
  assert.deepEqual(policy.missing(questions, input.motives, input.answers), []);
  const before = JSON.stringify(input);
  const freeze = value => { if (value && typeof value === 'object' && !Object.isFrozen(value)) { Object.freeze(value); Object.values(value).forEach(freeze); } };
  freeze(input);
  assert.equal(buildInitialReport(input).status, 'ready');
  assert.equal(buildCompleteReport(input).status, 'ready');
  assert.deepEqual(buildInitialReport(input), buildInitialReport(input));
  assert.equal(JSON.stringify(input), before);
  assert.throws(() => buildInitialReport({ questions: [] }), /approved question catalog/);
});
