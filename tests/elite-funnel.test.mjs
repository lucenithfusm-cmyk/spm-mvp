import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { createRequire } from 'node:module';
import {
  ELITE_REVIEW_KEY, ELITE_DRAFT_KEY, ELITE_API, MOTIVE_DEFINITIONS, mountAssessment,
  questionOptions, relevantAnswers, readReviewAssessment, safeLandingURL
} from '../premium-v2/elite/assessment.mjs';
import { mountEliteLanding, safeCheckoutURL } from '../premium-v2/elite/landing.mjs';
import { buildInitialReport } from '../premium-v2/elite/report-model.mjs';
import trainingQuestions from '../premium-v2/vitality/question-catalog.mjs';
import { initialState } from '../premium-v2/elite/state-policy.mjs';

const require = createRequire(import.meta.url);
const { JSDOM } = require('jsdom');
const policy = require('../premium-v2/assessment-policy.js');
const engineContext = { window: {}, document: { addEventListener() {} }, setTimeout() {} };
vm.runInNewContext(fs.readFileSync(new URL('../premium-v2/engine.js', import.meta.url), 'utf8'), engineContext);
vm.runInNewContext(fs.readFileSync(new URL('../premium-v2/health-intake-v2.js', import.meta.url), 'utf8'), engineContext);
const assessment = JSON.parse(JSON.stringify(engineContext.window.ENGINE.assessment));
const base = 'https://spm.example/premium-v2/elite/';
const settle = () => new Promise(resolve => setImmediate(resolve));
const response = (data, status = 200) => ({ ok: status >= 200 && status < 300, status, json: async () => data });
const page = name => {
  const dom = new JSDOM(fs.readFileSync(new URL(`../premium-v2/elite/${name}`, import.meta.url), 'utf8'), { url: base + name });
  dom.window.scrollTo = () => {};
  return dom;
};
function answersFor(motives, overrides = {}) {
  const answers = {};
  for (const question of policy.queue(assessment.questions, motives)) {
    if (!policy.visible(question, answers)) continue;
    answers[question.id] = Object.hasOwn(overrides, question.id) ? overrides[question.id] : question.type === 'boolean' ? false : question.type === 'text' ? 'Respuesta de revisión' : question.type.startsWith('scale5') ? 3 : question.options[0].value;
  }
  return answers;
}
function reportFor(motives = ['erection', 'ejaculation']) {
  return buildInitialReport({ ...assessment, motives, answers: answersFor(motives) });
}
function submit(window, selector = 'form') {
  window.document.querySelector(selector).dispatchEvent(new window.Event('submit', { bubbles: true, cancelable: true }));
}
function change(window, selector, value) {
  const element = window.document.querySelector(selector);
  assert.ok(element, `Missing control: ${selector}`);
  if (element.type === 'checkbox' || element.type === 'radio') element.click();
  else { element.value = value; element.dispatchEvent(new window.Event('input', { bubbles: true })); }
}
function seedDraft(window, motives, answers, { mode = 'live', questionId = null, stage = 'review' } = {}) {
  window.sessionStorage.setItem(ELITE_DRAFT_KEY + (mode === 'review' ? '_review' : ''), JSON.stringify({ version: 1, adult: true, motives, answers, questionId, stage }));
}

test('uses every approved prompt, option and response scale without local scoring', () => {
  assert.deepEqual(assessment.questions, trainingQuestions, 'public approved intake must match the training activation catalogue');
  for (const question of assessment.questions) {
    assert.ok(question.prompt_es);
    if (question.type === 'text') continue;
    const choices = questionOptions(question, assessment);
    if (question.type.startsWith('scale5')) {
      assert.deepEqual(choices.map(choice => choice.label), assessment.responseScales[question.response_scale].es);
      assert.deepEqual(choices.map(choice => choice.value), [1, 2, 3, 4, 5]);
    } else if (question.type === 'single') assert.deepEqual(choices.map(choice => choice.label), question.options.map(option => option.es));
    else assert.deepEqual(choices.map(choice => choice.value), [true, false]);
  }
  assert.deepEqual(MOTIVE_DEFINITIONS.map(([key]) => key).sort(), [...policy.motives].sort());
});

test('entry requires adulthood and permits multiple motives before one-question steps', () => {
  const { window } = page('evaluacion.html');
  const controller = mountAssessment(window.document.querySelector('[data-elite-assessment]'), { assessment, policy });
  const intro = window.document.querySelector('.spmGuestIntro');
  assert.equal(intro.querySelectorAll('h1').length, 1);
  assert.equal(intro.querySelector('h1').textContent, '¿Te cuesta mantener la erección, eyaculas antes de lo que quisieras o sientes menos deseo sexual?');
  assert.equal(intro.textContent.match(/\?/g)?.length, 1);
  assert.ok(window.document.querySelector('.spmGuestEntryPhoto img').src.endsWith('/premium-v2/assets/commercial-cinema/spm-new-beginning-v1.webp'));
  submit(window);
  assert.equal(controller.getState().stage, 'age');
  window.document.querySelector('[data-age="0"]').click();
  assert.match(window.document.querySelector('[role="alert"]').textContent, /18 años/);
  window.document.querySelector('[data-age="1"]').click();
  assert.deepEqual([...window.document.querySelectorAll('.motiveGrid label b')].map(element => element.textContent), MOTIVE_DEFINITIONS.map(([, text]) => text));
  change(window, '[name="motive"][value="erection"]');
  change(window, '[name="motive"][value="ejaculation"]');
  change(window, '[name="motive"][value="confidence"]'); submit(window);
  assert.equal(controller.getState().stage, 'question');
  assert.deepEqual([...controller.getState().motives].sort(), ['confidence', 'ejaculation', 'erection']);
  assert.equal(window.document.querySelectorAll('fieldset.funnel-question').length, 1);
  assert.equal(window.document.querySelector('legend[tabindex]').textContent, '¿Desde cuándo notas la dificultad que más te preocupa?');
  assert.equal(window.document.querySelectorAll('input[type="email"],input[type="password"]').length, 0);
  assert.equal(window.document.querySelector('progress').getAttribute('aria-labelledby'), 'assessment-progress-label');
  controller.destroy(); window.close();
});

test('health follow-ups appear dynamically and changing a parent removes stale descendants', () => {
  const { window } = page('evaluacion.html');
  const motives = ['erection'];
  seedDraft(window, motives, answersFor(motives), { stage: 'question', questionId: 'h_meds' });
  const controller = mountAssessment(window.document.querySelector('[data-elite-assessment]'), { assessment, policy });
  const initialTotal = window.document.querySelector('progress').max;
  change(window, 'input[name="answer"][value="0"]');
  assert.equal(window.document.querySelector('progress').max, initialTotal + 2);
  submit(window);
  assert.equal(controller.getState().questionId, 'h_mednames');
  const injectedText = '<img src=x onerror=alert(1)> Medicamento de revisión';
  change(window, 'textarea', injectedText); submit(window);
  assert.equal(controller.getState().questionId, 'h_medchange');
  change(window, 'input[name="answer"][value="0"]'); submit(window);
  assert.equal(controller.getState().questionId, 'h_medeffect');
  change(window, 'input[name="answer"][value="0"]');
  // Explicitly return to the parent through the normal back control.
  window.document.querySelector('[data-action="back"]').click();
  window.document.querySelector('[data-action="back"]').click();
  window.document.querySelector('[data-action="back"]').click();
  assert.equal(controller.getState().questionId, 'h_meds');
  change(window, 'input[name="answer"][value="1"]');
  const state = controller.getState();
  assert.equal(state.answers.h_meds, false);
  for (const key of ['h_mednames', 'h_medchange', 'h_medeffect']) assert.ok(!Object.hasOwn(state.answers, key));
  assert.equal(window.document.querySelector('progress').max, initialTotal);
  controller.destroy(); window.close();
});

test('editing a selected area prunes unrelated answers and recursive conditional descendants', () => {
  const original = answersFor(['erection', 'ejaculation'], { h_meds: true, h_medchange: 'yes' });
  const clean = relevantAnswers(assessment.questions, ['erection'], { ...original, h_meds: false, unknown: 'never transmit' }, policy);
  assert.ok(!Object.keys(clean).some(key => key.startsWith('ej_')));
  assert.ok(!Object.hasOwn(clean, 'unknown'));
  for (const key of ['h_mednames', 'h_medchange', 'h_medeffect']) assert.ok(!Object.hasOwn(clean, key));
});

test('full public path transmits only after consent, uses server result and navigates without answers', async () => {
  const { window } = page('evaluacion.html');
  const calls = [], destinations = [];
  const noScorePolicy = { ...policy, score() { throw new Error('Client scoring is forbidden'); } };
  const controller = mountAssessment(window.document.querySelector('[data-elite-assessment]'), {
    assessment, policy: noScorePolicy,
    fetch: async (url, init) => { calls.push({ url, init }); return response({ assessmentId: 'server-assessment', expiresAt: '2030-01-01T00:00:00Z', report: reportFor(['confidence']) }); },
    navigate: url => destinations.push(url)
  });
  submit(window); window.document.querySelector('[data-age="1"]').click();
  change(window, '[name="motive"][value="confidence"]'); submit(window);
  while (controller.getState().stage === 'question') {
    const question = assessment.questions.find(item => item.id === controller.getState().questionId);
    if (question.type === 'text') change(window, 'textarea', 'Texto de revisión');
    else change(window, `input[name="answer"][value="${question.type === 'boolean' ? 1 : 0}"]`);
    submit(window);
  }
  assert.equal(controller.getState().stage, 'review');
  assert.equal(calls.length, 0);
  assert.ok(!window.document.querySelector('[name="consent"]').checked);
  submit(window);
  assert.equal(calls.length, 0);
  assert.match(window.document.querySelector('[role="alert"]').textContent, /Confirma/);
  change(window, '[name="consent"]'); submit(window); await settle();
  assert.equal(calls.length, 1);
  assert.equal(calls[0].url, ELITE_API);
  assert.equal(calls[0].init.method, 'POST');
  assert.equal(calls[0].init.credentials, 'same-origin');
  assert.equal(calls[0].init.cache, 'no-store');
  const payload = JSON.parse(calls[0].init.body);
  assert.deepEqual(Object.keys(payload).sort(), ['answers', 'consent', 'motives', 'op']);
  assert.equal(payload.consent, true);
  assert.deepEqual(payload.motives, ['confidence']);
  assert.equal(policy.missing(assessment.questions, payload.motives, payload.answers).length, 0);
  assert.deepEqual(destinations, ['./landing.html']);
  assert.equal(window.sessionStorage.getItem(ELITE_DRAFT_KEY), null);
  assert.equal(window.localStorage.length, 0);
  controller.destroy(); window.close();
});

test('a failed public request preserves answers and renders a safe retry message', async () => {
  const { window } = page('evaluacion.html');
  const motives = ['erection'], answers = answersFor(motives);
  seedDraft(window, motives, answers);
  const controller = mountAssessment(window.document.querySelector('[data-elite-assessment]'), { assessment, policy, fetch: async () => { throw new Error('PRIVATE_CONNECTION_DETAIL'); } });
  change(window, '[name="consent"]'); submit(window); await settle();
  assert.deepEqual(controller.getState().answers, answers);
  assert.equal(controller.getState().submitting, false);
  assert.match(window.document.querySelector('[role="alert"]').textContent, /Tus respuestas siguen/);
  assert.ok(!window.document.body.textContent.includes('PRIVATE_CONNECTION_DETAIL'));
  assert.deepEqual(JSON.parse(window.sessionStorage.getItem(ELITE_DRAFT_KEY)).answers, answers);
  controller.destroy(); window.close();
});

test('review editing returns to the summary and draft can be explicitly cleared', () => {
  const { window } = page('evaluacion.html');
  const motives = ['erection']; seedDraft(window, motives, answersFor(motives));
  const controller = mountAssessment(window.document.querySelector('[data-elite-assessment]'), { assessment, policy });
  window.document.querySelector('[data-edit-question="e_firm"]').click();
  assert.equal(controller.getState().questionId, 'e_firm');
  change(window, 'input[name="answer"][value="4"]'); submit(window);
  assert.equal(controller.getState().stage, 'review');
  assert.equal(controller.getState().answers.e_firm, 5);
  window.document.querySelector('[data-action="clear"]').click();
  assert.equal(controller.getState().stage, 'intro');
  assert.deepEqual(controller.getState().answers, {});
  assert.deepEqual(JSON.parse(window.sessionStorage.getItem(ELITE_DRAFT_KEY)).answers, {});
  controller.destroy(); window.close();
});

test('explicit review submission stays local and connects to its distinct review landing', async () => {
  const { window } = page('evaluacion-review.html');
  const motives = ['erection', 'ejaculation', 'confidence'];
  seedDraft(window, motives, answersFor(motives), { mode: 'review' });
  const destinations = [];
  const controller = mountAssessment(window.document.querySelector('[data-elite-assessment]'), {
    assessment, policy, buildInitialReport,
    fetch: () => { throw new Error('Review must never submit to production'); },
    navigate: url => destinations.push(url)
  });
  change(window, '[name="consent"]'); submit(window); await settle();
  assert.deepEqual(destinations, ['./landing-review.html']);
  const record = readReviewAssessment(window.sessionStorage);
  assert.equal(record.mode, 'review');
  assert.deepEqual(record.motives, motives);
  assert.deepEqual(record.answers, answersFor(motives));
  assert.match(record.assessmentId, /^review-/);
  assert.equal(window.localStorage.length, 0);
  assert.equal(window.sessionStorage.getItem(ELITE_DRAFT_KEY), null);
  controller.destroy(); window.close();
});

test('production landing retrieves the server projection at the top then requests real checkout', async () => {
  const { window } = page('landing.html');
  const calls = [], destinations = [];
  const controller = await mountEliteLanding(window.document.querySelector('[data-elite-landing]'), {
    fetch: async (url, init) => { const payload = JSON.parse(init.body); calls.push({ url, payload }); return response(payload.op === 'preview' ? { report: reportFor(), assessmentId: 'server-id' } : { checkoutUrl: 'https://checkout.example/elite/session' }); },
    navigate: url => destinations.push(url)
  });
  const report = window.document.querySelector('[data-spm-report="initial"]');
  assert.ok(report);
  assert.ok(report.compareDocumentPosition(window.document.querySelector('.funnel-commercial-hero')) & window.Node.DOCUMENT_POSITION_FOLLOWING);
  assert.equal(window.document.querySelectorAll('[data-report-action="download"],[data-report-action="print"]').length, 0);
  assert.deepEqual(calls[0], { url: ELITE_API, payload: { op: 'preview' } });
  report.querySelector('[data-report-action="continue"]').click(); await settle();
  assert.deepEqual(calls[1], { url: ELITE_API, payload: { op: 'checkout' } });
  window.document.querySelector('[data-start-program]').click(); await settle();
  assert.equal(calls.length, 2);
  assert.deepEqual(destinations, ['https://checkout.example/elite/session']);
  assert.equal(report.querySelector('.r-continuation .r-ellipsis').textContent, '...');
  assert.ok(report.querySelector('.r-continuation svg.r-lock'));
  assert.equal(report.querySelector('.r-next .offer-price').textContent, '$193.000 COP Pago único');
  assert.equal(window.document.querySelector('[data-offer] .offer-price').textContent, '$193.000 COP Pago único');
  assert.equal(window.document.querySelector('[data-offer]').hidden, false);
  assert.equal(report.querySelector('.trial-details').getAttribute('href'), '#elite-program-title');
  assert.equal(report.querySelector('.trial-details').textContent, 'Conocer SPM Elite');
  assert.equal(window.document.querySelectorAll('[data-payment],[data-simulate],[data-spm-report="complete"],[data-complete-host]').length, 0);
  assert.equal(window.document.querySelector('[data-evaluate-fallback]').hidden, true);
  assert.equal(window.localStorage.length + window.sessionStorage.length, 0);
  controller.destroy(); window.close();
});

test('checkout unavailable never simulates a payment and reports the actual blocked activation', async () => {
  const { window } = page('landing.html');
  const destinations = [];
  const controller = await mountEliteLanding(window.document.querySelector('[data-elite-landing]'), {
    fetch: async (url, init) => JSON.parse(init.body).op === 'preview' ? response({ report: reportFor() }) : response({ error: 'checkout_unavailable' }, 503),
    navigate: url => destinations.push(url)
  });
  window.document.querySelector('[data-start-program]').click(); await settle();
  assert.deepEqual(destinations, []);
  assert.match(window.document.querySelector('[data-checkout-status]').textContent, /todavía no está disponible/);
  assert.ok(!window.document.querySelector('[data-start-program]').disabled);
  assert.equal(window.document.querySelectorAll('[data-spm-report="complete"]').length, 0);
  controller.destroy(); window.close();
});

test('a landing without assessment offers the free evaluation without an activation action', async () => {
  const { window } = page('landing.html');
  const controller = await mountEliteLanding(window.document.querySelector('[data-elite-landing]'), { fetch: async () => response({ error: 'assessment_missing' }, 401) });
  assert.equal(window.document.querySelectorAll('[data-spm-report]').length, 0);
  assert.match(window.document.querySelector('[data-landing-status]').textContent, /evaluación gratuita/);
  assert.ok(window.document.querySelector('[data-start-program]').hidden);
  assert.ok(!window.document.querySelector('[data-evaluate-fallback]').hidden);
  assert.equal(window.document.querySelector('[data-evaluate-fallback]').getAttribute('href'), './evaluacion.html');
  assert.ok(window.document.querySelector('[data-offer]').hidden);
  controller.destroy(); window.close();
});

test('review landing uses only the local assessment and continues to the separately marked review PWA', async () => {
  const { window } = page('landing-review.html');
  const motives = ['desire', 'confidence'];
  window.sessionStorage.setItem(ELITE_REVIEW_KEY, JSON.stringify({ version: 1, mode: 'review', motives, answers: answersFor(motives), assessmentId: 'review-test' }));
  const destinations = [];
  const controller = await mountEliteLanding(window.document.querySelector('[data-elite-landing]'), {
    mode: 'live', assessment, buildInitialReport, fetch: () => { throw new Error('Review must not fetch production data'); }, navigate: url => destinations.push(url)
  });
  const button = window.document.querySelector('[data-report-action="continue"]');
  assert.equal(button.textContent, 'Quiero mi programa');
  assert.match(window.document.querySelector('.funnel-review-label').textContent, /sin cobros/i);
  assert.equal(window.document.querySelector('[data-evaluate-fallback]').getAttribute('href'), './evaluacion-review.html');
  assert.equal(button.previousElementSibling.textContent, '$193.000 COP Pago único');
  button.click(); await settle();
  assert.deepEqual(destinations, ['./review.html']);
  assert.equal(window.document.querySelectorAll('[data-spm-report="complete"]').length, 0);
  controller.destroy(); window.close();
});

test('urgent results keep clinical orientation visible and suppress every commercial activation', async () => {
  const { window } = page('landing.html');
  const motives = ['erection'];
  const report = buildInitialReport({ ...assessment, motives, answers: answersFor(motives, { s_cardiac: true }) });
  const controller = await mountEliteLanding(window.document.querySelector('[data-elite-landing]'), { fetch: async () => response({ report }) });
  assert.ok(window.document.querySelector('.spm-elite-report__safety--urgent'));
  assert.ok(window.document.querySelector('[data-commercial]').hidden);
  assert.ok(window.document.querySelector('[data-offer]').hidden);
  assert.equal(window.document.querySelectorAll('.r-continuation,.r-next').length, 0);
  assert.equal(window.document.querySelectorAll('[data-report-action="continue"]').length, 0);
  assert.ok(window.document.querySelector('[data-start-program]').hidden);
  controller.destroy(); window.close();
});

test('handoff destinations are constrained and review mode cannot be activated by URL flags or mount options', async () => {
  assert.equal(safeLandingURL(undefined, base), './landing.html');
  assert.equal(safeLandingURL('https://spmdigitalwellness.lovable.app/catalogo/elite#spm-ticket=opaque', base), 'https://spmdigitalwellness.lovable.app/catalogo/elite#spm-ticket=opaque');
  assert.equal(safeLandingURL('https://attacker.example/landing.html', base), null);
  assert.equal(safeLandingURL('https://spmdigitalwellness.lovable.app/other', base), null);
  assert.equal(safeCheckoutURL('javascript:alert(1)', base), null);
  assert.equal(safeCheckoutURL('./review.html', base), null);
  assert.equal(safeCheckoutURL('./index.html', base), null);
  assert.equal(safeCheckoutURL('/elite/', base), 'https://spm.example/elite/');
  assert.equal(safeCheckoutURL('https://user:secret@checkout.example/', base), null);
  assert.equal(safeCheckoutURL('http://checkout.example/', base), null);
  const html = fs.readFileSync(new URL('../premium-v2/elite/landing.html', import.meta.url), 'utf8');
  for (const mode of [undefined, 'review']) {
    const { window } = new JSDOM(html, { url: base + 'landing.html?review=true&caso=firmness-control&sinEvaluacion=1#review' });
    const operations = [], destinations = [];
    window.sessionStorage.setItem(ELITE_REVIEW_KEY, JSON.stringify({ version: 1, mode: 'review', motives: ['desire'], answers: answersFor(['desire']) }));
    const controller = await mountEliteLanding(window.document.querySelector('[data-elite-landing]'), {
      mode, assessment, buildInitialReport() { throw new Error('Public pages cannot compute a review locally'); },
      fetch: async (url, init) => {
        const payload = JSON.parse(init.body);
        operations.push(payload);
        return response(payload.op === 'preview' ? { report: reportFor() } : { checkoutUrl: 'https://checkout.example/order' });
      },
      navigate: url => destinations.push(url)
    });
    assert.deepEqual(operations, [{ op: 'preview' }]);
    assert.equal(window.document.querySelector('[data-report-action="continue"]').textContent, 'Quiero mi programa');
    window.document.querySelector('[data-start-program]').click(); await settle();
    assert.deepEqual(operations, [{ op: 'preview' }, { op: 'checkout' }]);
    assert.deepEqual(destinations, ['https://checkout.example/order']);
    controller.destroy(); window.close();
  }
});

test('both call-to-action buttons share one checkout and page restoration invalidates stale responses', async () => {
  const { window } = page('landing.html');
  const operations = [], destinations = [];
  let finish;
  const controller = await mountEliteLanding(window.document.querySelector('[data-elite-landing]'), {
    fetch: async (url, init) => {
      const { op } = JSON.parse(init.body);
      operations.push(op);
      if (op === 'preview') return response({ report: reportFor() });
      return new Promise(resolve => { finish = resolve; });
    },
    navigate: url => destinations.push(url)
  });
  const action = window.document.querySelector('[data-report-action="continue"]');
  const second = window.document.querySelector('[data-start-program]');
  second.click(); action.click();
  assert.ok(second.disabled && action.disabled);
  assert.deepEqual(operations, ['preview', 'checkout']);
  window.dispatchEvent(new window.PageTransitionEvent('pagehide', { persisted: true }));
  assert.equal(controller.getReport(), null);
  assert.ok(!window.document.querySelector('[data-spm-report]'));
  assert.ok(window.document.querySelector('[data-offer]').hidden);
  window.dispatchEvent(new window.PageTransitionEvent('pageshow', { persisted: true }));
  await settle();
  assert.deepEqual(operations, ['preview', 'checkout', 'preview']);
  assert.equal(window.document.querySelectorAll('[data-spm-report="initial"]').length, 1);
  assert.equal(window.document.querySelectorAll('.r-next .offer-price').length, 1);
  finish(response({ checkoutUrl: 'https://checkout.example/old' })); await settle();
  assert.deepEqual(destinations, []);
  assert.ok(!second.disabled);
  controller.destroy(); window.close();
});

test('landing rejects a full report even if the endpoint supplied it as a preview', async () => {
  const { window } = page('landing.html');
  const report = { ...reportFor(), kind: 'complete', title: 'PRIVATE_COMPLETE_REPORT' };
  const controller = await mountEliteLanding(window.document.querySelector('[data-elite-landing]'), { fetch: async () => response({ report }) });
  assert.equal(controller.getReport(), null);
  assert.equal(window.document.querySelectorAll('[data-spm-report]').length, 0);
  assert.doesNotMatch(window.document.body.textContent, /PRIVATE_COMPLETE_REPORT/);
  assert.ok(window.document.querySelector('[data-offer]').hidden);
  assert.ok(!window.document.querySelector('[data-landing-retry]').hidden);
  controller.destroy(); window.close();
});

test('review examples create all five valid local scenarios with visible fictional-case labels', async () => {
  const scenarios = [
    ['firmness-control', 'Firmeza + control', ['erection', 'ejaculation']],
    ['firmness-desire', 'Firmeza + deseo', ['erection', 'desire']],
    ['control-desire-confidence', 'Control + deseo + confianza', ['ejaculation', 'desire', 'confidence']],
    ['desire-primary', 'Deseo predominante', ['desire']],
    ['confidence-primary', 'Confianza predominante', ['confidence']]
  ];
  for (const [key, label, motives] of scenarios) {
    const { window } = page('evaluacion-review.html');
    const destinations = [], requests = [];
    const controller = mountAssessment(window.document.querySelector('[data-elite-assessment]'), {
      assessment, policy, buildInitialReport,
      fetch: (...args) => { requests.push(args); throw new Error('Examples must remain local'); },
      navigate: url => destinations.push(url)
    });
    assert.ok(window.document.querySelector('[data-form="intro"]'), 'manual questionnaire remains available');
    assert.equal(window.document.querySelectorAll('[data-elite-example]').length, 5);
    assert.match(window.document.querySelector('[data-elite-review-examples]').textContent, /casos son ficticios/);
    window.document.querySelector(`[data-elite-example="${key}"]`).click(); await settle();
    const record = readReviewAssessment(window.sessionStorage);
    assert.ok(record);
    assert.equal(record.exampleLabel, label); assert.deepEqual(record.motives, motives);
    assert.equal(policy.missing(assessment.questions, motives, record.answers).length, 0);
    for (const question of policy.queue(assessment.questions, motives)) if (policy.visible(question, record.answers)) assert.ok(policy.valid(question, record.answers[question.id]), question.id);
    for (const question of assessment.questions.filter(question => question.type === 'boolean' && (question.safety || ['h_has_condition', 'h_meds'].includes(question.id)))) {
      if (Object.hasOwn(record.answers, question.id)) assert.equal(record.answers[question.id], false);
    }
    const state = initialState({ assessmentId:record.assessmentId, motives:record.motives, answers:record.answers });
    assert.deepEqual(state.completed, []); assert.equal(state.welcomeSeen, false);
    if (motives.length === 1) assert.equal(state.assessmentData.route.primary, motives[0]);
    assert.ok(!Object.hasOwn(record, 'paid') && !Object.hasOwn(record, 'entitlement'));
    assert.deepEqual(requests, []); assert.deepEqual(destinations, ['./landing-review.html']);
    const { window:landingWindow } = page('landing-review.html');
    landingWindow.sessionStorage.setItem(ELITE_REVIEW_KEY, JSON.stringify(record));
    const landing = await mountEliteLanding(landingWindow.document.querySelector('[data-elite-landing]'), { assessment, buildInitialReport, fetch:() => { throw new Error('Examples must not access production'); } });
    const banner = landingWindow.document.querySelector('[data-review-example-banner]');
    assert.ok(!banner.hidden); assert.ok(banner.textContent.includes(label)); assert.match(banner.textContent, /ficticio/);
    assert.ok(landingWindow.document.querySelector('[data-spm-report="initial"]'));
    landing.destroy(); controller.destroy(); landingWindow.close(); window.close();
  }
});

test('live entry cannot invoke review examples through query flags, options or injected controls', async () => {
  const html = fs.readFileSync(new URL('../premium-v2/elite/evaluacion.html', import.meta.url), 'utf8');
  assert.doesNotMatch(html, /data-elite-example|data-elite-review-examples/);
  for (const mode of [undefined, 'review']) {
    const { window } = new JSDOM(html, { url:base + 'evaluacion.html?review=true&example=firmness-control' });
    const panel = window.document.createElement('section'); panel.setAttribute('data-elite-review-examples', '');
    panel.innerHTML = '<button type="button" data-elite-example="firmness-control">Caso inyectado</button>';
    window.document.body.append(panel);
    const destinations = [], requests = [];
    const controller = mountAssessment(window.document.querySelector('[data-elite-assessment]'), {
      assessment, policy, mode, buildInitialReport,
      fetch:(...args) => { requests.push(args); throw new Error('Unexpected request'); }, navigate:url => destinations.push(url)
    });
    panel.querySelector('button').click(); await settle();
    assert.equal(window.sessionStorage.getItem(ELITE_REVIEW_KEY), null);
    assert.deepEqual(destinations, []); assert.deepEqual(requests, []);
    assert.equal(controller.getState().stage, 'intro');
    controller.destroy(); window.close();
  }
});

const purchaseSelectors = ['[data-report-action="continue"]','.ec-purchase-sticky [data-start-program]','[data-final-purchase]'];
test('commercial v8 keeps the welcome, the personal report, the continuation and the approved demonstrations in order',async()=>{
 for(const motives of [['erection'],['desire','erection'],['confidence','ejaculation','desire'],['wellbeing'],['erection','ejaculation','confidence','desire','wellbeing','optimization']]){
  const {window}=page('landing.html'), d=window.document;
  const report=reportFor(motives), copy=structuredClone(report);
  const control=await mountEliteLanding(d.querySelector('[data-elite-landing]'),{fetch:async()=>response({report})});
  const parts=['[data-elite-welcome]','.r-narrative','.r-narrative + .ec-unlock-note','.r-next','#elite-program-title','.ec-evidence','[data-final-purchase]','.ec-footer'];
  const sections=parts.map(x=>d.querySelector(x));
  for(const [i,el] of sections.entries()){
   assert.ok(el && !el.closest('[hidden]'),parts[i]);
   if(i)assert.ok(sections[i-1].compareDocumentPosition(el)&window.Node.DOCUMENT_POSITION_FOLLOWING);
  }
  assert.equal(d.querySelectorAll('[data-commercial-reel]').length,4);
  assert.equal(d.querySelectorAll('[data-offer]').length,2);
  assert.equal(d.querySelectorAll('[data-elite-welcome],.ec-unlock-note').length,2);
  assert.ok(d.querySelector('.r-narrative .r-ending .r-continuation .r-lock'));
  assert.ok(d.querySelector('.r-next').textContent.includes(report.nextStep.text));
  assert.deepEqual(control.getReport(),copy);
  assert.ok(d.querySelector('.ec-sticky-meta').textContent.includes('$193.000 COP'));
  assert.equal(d.querySelectorAll('.r-next [data-report-action="continue"]').length,1);
  assert.equal(d.querySelectorAll('video').length,3);
  control.destroy();window.close();
 }
});
test('all three purchase actions use the same current checkout, disable together and never serialize the report',async()=>{
 for(const selector of purchaseSelectors){
  const {window}=page('landing.html'),d=window.document, requests=[],dest=[];
  const control=await mountEliteLanding(d.querySelector('[data-elite-landing]'),{
   fetch:async(url,init)=>{
    assert.equal(url,ELITE_API);assert.equal(init.credentials,'same-origin');
    const v=JSON.parse(init.body);requests.push(v);
    return response(v.op==='preview'?{report:reportFor()}:{checkoutUrl:'https://spm.example/elite/'});
   },navigate:url=>dest.push(url)
  });
  const button=d.querySelector(selector);
  assert.ok(button&&!button.disabled&&!button.closest('[hidden]'),selector);
  button.click();
  for(const key of purchaseSelectors){assert.ok(d.querySelector(key).disabled);d.querySelector(key).click();}
  await settle();
  assert.deepEqual(requests,[{op:'preview'},{op:'checkout'}]);assert.deepEqual(dest,['https://spm.example/elite/']);
  window.dispatchEvent(new window.PageTransitionEvent('pagehide',{persisted:true}));
  assert.ok(d.querySelector('[data-elite-welcome]').hidden);
  assert.ok(!d.querySelector('.ec-unlock-note'));
  assert.ok([...d.querySelectorAll('[data-offer]')].every(o=>o.hidden));
  control.destroy();window.close();
 }
});
test('the example page handles each purchase action locally, free of charge',async()=>{
 for(const selector of purchaseSelectors){
  const {window}=page('landing-review.html'),d=window.document;
  const motives=['erection','desire'],dest=[];
  window.sessionStorage.setItem(ELITE_REVIEW_KEY,JSON.stringify({version:1,mode:'review',motives,answers:answersFor(motives),assessmentId:'sample'}));
  const control=await mountEliteLanding(d.querySelector('[data-elite-landing]'),{
   assessment,buildInitialReport,fetch:()=>assert.fail('a sample cannot open checkout'),navigate:url=>dest.push(url)
  });
  d.querySelector(selector).click();await settle();assert.deepEqual(dest,['./review.html']);
  control.destroy();window.close();
 }
});
test('urgent, expired, failed and incomplete sessions do not display the welcome or expose any purchase action',async()=>{
 const motives=['erection'], urgent=buildInitialReport({...assessment,motives,answers:answersFor(motives,{s_cardiac:true})});
 for(const result of [()=>response({report:urgent}),()=>response({error:'assessment_expired'},404),()=>response({error:'assessment_unavailable'},503),()=>response({report:{...reportFor(),status:'incomplete',nextStep:{enabled:false}}})]){
  const {window}=page('landing.html'),d=window.document;
  const control=await mountEliteLanding(d.querySelector('[data-elite-landing]'),{fetch:async()=>result()});
  assert.ok(d.querySelector('[data-elite-welcome]').hidden);
  assert.ok(!d.querySelector('.ec-unlock-note'));
  assert.ok(!d.querySelector('[data-report-action="continue"]'));
  assert.ok([...d.querySelectorAll('[data-offer]')].every(x=>x.hidden));
  assert.ok([...d.querySelectorAll('[data-start-program]')].every(x=>x.hidden&&x.disabled));
  control.destroy();window.close();
 }
});

test('Elite starts with specific concerns and mirrors the chosen wording in the review', () => {
  assert.deepEqual(MOTIVE_DEFINITIONS.slice(0,3).map(([k]) => k), ['erection','ejaculation','desire']);
  for (const [key, phrase] of [['erection','mantener una erección'],['ejaculation','eyaculas antes'],['desire','menos deseo sexual'],['confidence','intimidad'],['wellbeing','disfrutas menos'],['optimization','cuidar tu salud sexual']]) {
    const { window } = page('evaluacion.html');
    const root = window.document.querySelector('[data-elite-assessment]');
    let controller = mountAssessment(root, { assessment, policy });
    root.querySelector('.spmGuestButton').click();
    root.querySelector('[data-age="1"]').click();
    change(window, '[name="motive"][value="'+key+'"]'); submit(window);
    assert.equal(controller.getState().questionId, 'duration');
    const prompt = root.querySelector('.qtitle').textContent;
    assert.ok(prompt.includes(phrase));
    controller.destroy();
    seedDraft(window, [key], answersFor([key]));
    controller = mountAssessment(root, { assessment, policy });
    assert.equal(root.querySelector('dt').textContent, prompt);
    controller.destroy(); window.close();
  }
});
