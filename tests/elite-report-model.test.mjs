import test from 'node:test';
import assert from 'node:assert/strict';
import questions from '../premium-v2/vitality/question-catalog.mjs';
import { createRequire } from 'node:module';
import { buildInitialReport, buildCompleteReport, REPORT_VERSION } from '../premium-v2/elite/report-model.mjs';

const require = createRequire(import.meta.url);
const policy = require('../premium-v2/assessment-policy.js');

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
const builders = [buildInitialReport, buildCompleteReport];
const health = (name, extra = {}) => ({
  e_maint: 2, e_position: 5,
  h_has_condition: true, h_condition_names: name, h_control_status: 'controlled',
  h_cv: false, h_metabolic: false, h_hormonal: false, h_urologic: false,
  h_mental: false, h_cv_event: false, ...extra,
});

test('v7 landing connects firmness and control in one short reading and one benefit', () => {
  const input = fixture(['erection', 'ejaculation'], { e_maint: 2, e_position: 5, ej_control: 1 });
  const report = buildInitialReport(input);
  assert.equal(REPORT_VERSION, 'spm-elite-report-v7');
  assert.equal(report.version, REPORT_VERSION);
  assert.equal(report.kind, 'initial');
  assert.equal(report.placement, 'landing');
  assert.equal(report.title, 'Tu informe inicial SPM');
  assert.equal(report.badge, 'Evaluación gratuita');
  assert.equal(report.status, 'ready');
  assert.equal(report.summary.length, 1);
  assert.match(report.summary[0].text, /cambiar de posición/);
  assert.match(report.summary[0].text, /cuándo eyacular/);
  assert.equal(report.nextStep.enabled, true);
  assert.equal(report.nextStep.title, 'Tu ruta de 28 días en Elite');
  assert.equal(report.nextStep.buttonLabel, 'Quiero mi programa');
  assert.match(report.nextStep.text, /bajar el ritmo.*recuperar la firmeza/);
  assert.doesNotMatch(textOf(report), /diagnóstico|disfunción|eyaculación precoz|incompleta|insuficiente|\b[0-9]+%/i);
});

test('all 63 combinations keep a short preview and a separate complete non-repeating plan', () => {
  assert.equal(policy.motives.length, 6);
  for (let mask = 1; mask < 64; mask++) {
    const motives = policy.motives.filter((_, i) => mask & (1 << i));
    const input = fixture(motives, { e_maint: 1, ej_control: 1, d_init: 1, c_fail: 5, w_connect: 1, l_sleep: 1 });
    assert.deepEqual(policy.missing(questions, motives, input.answers), []);
    const initial = buildInitialReport(input), complete = buildCompleteReport(input);
    for (const report of [initial, complete]) {
      assert.equal(report.status, 'ready');
      const lines = report.summary.map(row => row.text);
      assert.equal(lines.length, new Set(lines).size);
      assert.ok(lines.every(t => t.trim() && /[.?]$/.test(t) && !/undefined|null|\.\.\./.test(t)), motives.join(','));
      assert.equal(report.nextStep.enabled, true);
    }
    assert.ok(initial.summary.length > 0 && initial.summary.length <= 2);
    assert.ok(initial.nextStep.text.trim());
    for (const key of ['plan', 'progress', 'checkpoints', 'priorities', 'baseline', 'findings']) assert.ok(!(key in initial));
    assert.equal(complete.kind, 'complete');
    assert.equal(complete.placement, 'after-welcome');
    assert.equal(complete.title, 'Tu informe completo SPM');
    assert.equal(complete.badge, 'Tu punto de partida');
    assert.ok(complete.summary.length > initial.summary.length);
    assert.ok(complete.plan.trim() && complete.progress.trim());
    assert.notEqual(complete.plan, complete.progress);
    assert.deepEqual(complete.checkpoints, [14, 28]);
  }
});

test('confidence needs direct evidence, even when the scorer or hidden answers suggest it', () => {
  const unasked = fixture(['erection'], { e_firm: 1, c_conf: 1, c_fail: 5 });
  unasked.profile.primary = 'confidence';
  for (const build of builders) {
    assert.deepEqual(build(unasked), build(fixture(['erection'], { e_firm: 1 })));
  }
  const assessed = fixture(['erection', 'optimization'], { c_conf: 1, c_fail: 4 });
  assert.match(textOf(buildInitialReport(assessed).summary), /fallo|fallar/i);
  const neutral = fixture(['optimization'], { d_desire: 3, d_arousal: 3, d_init: 3, d_responsive: 3 });
  assert.equal(neutral.profile.primary, 'desire');
  for (const build of builders) {
    const report = build(neutral);
    assert.match(textOf(report.summary), /hábitos/i);
    assert.doesNotMatch(textOf(report), /bajo deseo|disfunción|déficit|insuficiente|problema|falta de|Más o menos/i);
  }
});

test('healthy and mid-scale answers avoid literal scores and invented deficits', () => {
  const report = buildInitialReport(fixture(['erection', 'ejaculation', 'desire', 'confidence', 'wellbeing']));
  assert.match(textOf(report.summary), /puntos fuertes/);
  assert.equal(report.safety.level, 'none');
  assert.equal(report.safety.text, '');
  assert.doesNotMatch(textOf(report), /tienes (?:una enfermedad|disfunción|un déficit)|severo|grave|insuficiente|debes corregir|puede que|tal vez/i);
  const full = buildCompleteReport(fixture(['erection', 'ejaculation', 'confidence'], {
    e_firm: 3, e_maint: 3, ej_control: 3, c_fail: 4,
  }));
  assert.match(textOf(full.summary), /fallar/);
  assert.doesNotMatch(textOf(full), /Más o menos|A veces|Frecuentemente|por ciento|penetración posible|erección incompleta|"value"|"responseLabel"/);
});

test('desire and connection refer to sexual experience without presuming another partner', () => {
  const desire = fixture(['desire'], { d_init: 1, d_responsive: 5 });
  assert.match(textOf(buildInitialReport(desire).summary), /deseo.*contacto/i);
  assert.match(textOf(buildCompleteReport(desire).summary), /juego previo/);
  const pair = fixture(['wellbeing'], { w_connect: 1, w_sat: 2 });
  assert.match(textOf(buildInitialReport(pair).summary), /pareja durante el sexo/);
  const full = textOf(buildCompleteReport(pair).summary);
  assert.match(full, /excitación.*firmeza.*orgasmo/);
  assert.doesNotMatch(full, /otras parejas|problema vascular/i);
});

test('the hypertension preview ends at the vascular finding and reserves routine care for the full report', () => {
  const input = fixture(['erection'], health('Hipertensión arterial', {
    h_cv: true, h_meds: true, h_mednames: 'PRIVATE-MEDICATION', h_medchange: 'no',
  }));
  const initial = buildInitialReport(input);
  assert.deepEqual(initial.summary.map(s => s.text), [
    'Sueles lograr la erección, pero al cambiar de posición o de estímulo tiendes a perder firmeza.',
    'La hipertensión arterial puede influir en la circulación y, con ello, en la firmeza de la erección.',
  ]);
  assert.doesNotMatch(textOf(initial), /diabetes|medicamentos|controles médicos|controlar la presión/i);
  const full = buildCompleteReport(input);
  assert.match(full.summary.at(-1).text, /Controlar la presión arterial.*Continúa tomando tus medicamentos.*asiste a tus controles/);
  assert.doesNotMatch(textOf(full), /diabetes|PRIVATE-MEDICATION/);
});

test('only affirmative conditions supported by the corresponding health category are named', () => {
  const cases = [
    ['DM2', { h_metabolic: true }, /diabetes tipo 2/i, /hipertensión|colesterol|dislipidemia/i],
    ['Dislipidemia', { h_metabolic: true }, /dislipidemia/i, /hipertensión|diabetes/i],
    ['Hipercolesterolemia', { h_metabolic: true }, /colesterol alto/i, /hipertensión|diabetes/i],
    ['HTA, sin diabetes', { h_cv: true, h_metabolic: true }, /hipertensión/i, /diabetes/i],
    ['Diabetes e hipertensión', { h_cv: true, h_metabolic: true }, /diabetes y la hipertensión/i, /colesterol/i],
    ['Mi padre tiene diabetes', { h_metabolic: true }, /circulación/i, /diabetes|padre/i],
    ['¿Hipertensión?', { h_cv: true }, /circulación/i, /hipertensión/i],
    ['Diabetes', { h_cv: true }, /circulación/i, /diabetes/i],
  ];
  for (const [name, flags, included, excluded] of cases) {
    const input = fixture(['erection'], health(name, flags));
    for (const build of builders) {
      const report = build(input);
      assert.equal(report.status, 'ready');
      assert.match(textOf(report.summary), included);
      assert.doesNotMatch(textOf(report), excluded);
      if (report.kind === 'complete') assert.match(report.summary.at(-1).text, /Asiste a tus controles médicos y, si te recetan medicamentos/);
      else assert.doesNotMatch(textOf(report), /medicamentos|controles médicos/i);
    }
  }
});

test('invalid and missing answers cannot become findings or enable conversion', () => {
  for (const value of [undefined, null, false, '3', 0, 6, 2.5, NaN]) {
    for (const build of builders) {
      const report = build(fixture(['erection'], { e_firm: value }));
      assert.equal(report.status, 'incomplete');
      assert.equal(report.nextStep.enabled, false);
      assert.equal(report.nextStep.title, 'Lectura parcial');
      assert.equal(report.plan, undefined);
      assert.deepEqual(report.summary, []);
    }
  }
  const malformed = fixture(['erection'], { e_solo_partner: 'invented-condition', s_cardiac: 'true' });
  const report = buildInitialReport(malformed);
  assert.equal(report.status, 'incomplete');
  assert.equal(report.safety.level, 'none');
  assert.doesNotMatch(textOf(report), /invented-condition/);
  const noGoals = buildInitialReport(fixture([]));
  assert.equal(noGoals.status, 'incomplete');
  assert.equal(noGoals.nextStep.enabled, false);
});

test('conditional follow-ups require valid visible ancestors', () => {
  const input = fixture(['erection'], {
    h_meds: false, h_mednames: 'HIDDEN-MEDICATION', h_medchange: 'yes', h_medeffect: 'erection',
    h_has_condition: false, h_condition_names: 'HIDDEN-CONDITION', h_cv_event: true,
  });
  for (const build of builders) {
    assert.deepEqual(build(input), build(fixture(['erection'])));
    const needsFollowup = build(fixture(['erection'], { h_meds: true }));
    assert.equal(needsFollowup.status, 'incomplete');
    assert.equal(needsFollowup.nextStep.enabled, false);
  }
});

test('neither projection exposes raw answers, scores, identifiers or injected report and route details', () => {
  const input = fixture(['erection'], {
    h_meds: true, h_mednames: 'PRIVATE-MEDICATION', h_medchange: 'no',
  });
  const clean = structuredClone(input);
  Object.assign(input, { paid: true, userId: 'PRIVATE-USER', receipt: 'PRIVATE-RECEIPT', completeReport: 'INJECTED-FULL-REPORT' });
  input.answers.unrecognized = 'UNKNOWN-ANSWER';
  for (const routeContext of [undefined, { verified: true }, { paid: true }, { source: 'server-resolved', routeId: 'PRIVATE-ROUTE-ID', assignments: [] },
    ...['client', 'server-resolved'].map(source => ({ source, routeId: 'PRIVATE-ROUTE-ID', assignments: [{ day: 1, contentId: 'PRIVATE-CONTENT' }] }))]) {
    for (const build of builders) {
      const report = build({ ...input, routeContext });
      assert.equal(report.status, 'ready');
      assert.deepEqual(report, build(clean));
      assert.doesNotMatch(textOf(report), /PRIVATE-|INJECTED-FULL-REPORT|UNKNOWN-ANSWER|"paid"|"receipt"|"userId"|"value"|"scores"|"answers"|"baseline"|"findings"|"questionId"|ya está preparada/);
    }
  }
});

test('urgent signals override purchase and training even for incomplete assessments or a forged profile', () => {
  for (const key of ['s_cardiac', 's_priapism', 's_neuro', 's_testis']) {
    for (const e_firm of [undefined, 1]) {
      const input = fixture(['erection'], { [key]: true, s_blood: true, e_firm });
      input.profile = { primary: 'desire', scores: { erection: -900 }, urgent: [], review: [], total: 0 };
      const initial = buildInitialReport(input), complete = buildCompleteReport(input);
      assert.deepEqual(initial.safety, complete.safety);
      for (const report of [initial, complete]) {
        assert.equal(report.status, e_firm ? 'ready' : 'incomplete');
        assert.equal(report.safety.level, 'urgent');
        assert.deepEqual(report.safety.items.map(item => item.key), [key, 's_blood']);
        assert.match(report.safety.text, /Acude a urgencias ahora/);
        assert.deepEqual(report.summary, []);
        assert.equal(report.nextStep.enabled, false);
        assert.equal(report.nextStep.buttonLabel, '');
        assert.equal(report.plan, undefined);
        assert.doesNotMatch(textOf(report), /-900|"total"|"scores"/);
      }
    }
  }
});

test('review and uncontrolled conditions preserve safety guidance before any training', () => {
  const review = fixture(['erection'], { s_penile: true });
  const initial = buildInitialReport(review);
  assert.equal(initial.safety.level, 'review');
  assert.match(initial.safety.text, /antes de avanzar/);
  assert.equal(initial.nextStep.enabled, true);
  assert.match(initial.nextStep.text, /consulta/);
  assert.match(buildCompleteReport(review).plan, /se limita a los recursos de orientación/);
  const uncontrolled = fixture(['erection'], health('HTA', { h_cv: true, h_control_status: 'uncontrolled' }));
  assert.match(buildInitialReport(uncontrolled).safety.notes[0], /antes de iniciar las prácticas/);
  assert.match(buildCompleteReport(uncontrolled).plan, /acordar con tu médico/);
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
