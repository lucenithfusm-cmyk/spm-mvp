import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import {
  initialReportMarkup, completeReportMarkup, mountInitialReport, mountCompleteReport
} from '../premium-v2/elite/report-view.mjs';

const require = createRequire(import.meta.url);
const { JSDOM } = require('jsdom');
const boundary = 'Este es el resumen inicial de tu evaluación. Al activar SPM Elite recibirás tu informe completo y comenzarás tu recorrido de 28 días.';
const settle = () => new Promise(resolve => setImmediate(resolve));
const initial = (overrides = {}) => ({
  version: 'test', kind: 'initial', placement: 'landing', status: 'ready',
  title: 'Tu informe inicial SPM', badge: 'Vista inicial de tu evaluación',
  sectionTitles: { summary: 'Lo que nos cuentas', priorities: 'Tus prioridades de entrenamiento', supportAreas: 'Áreas de apoyo' },
  summary: [{ key: 'experience', title: 'Tu experiencia', text: 'Has identificado cambios en la firmeza y el control.' }],
  priorities: [
    { key: 'erection', title: 'Erección y firmeza', text: 'Describes una erección que permite penetrar.' },
    { key: 'ejaculation', title: 'Control de la eyaculación', text: 'Quieres reconocer y regular tu nivel de excitación.' }
  ],
  supportAreas: [{ key: 'confidence', title: 'Confianza', text: 'Has señalado preocupación al anticipar tus encuentros.' }],
  safety: { level: 'none', title: '', text: '', items: [] },
  nextStep: { title: 'Tu evaluación continúa en SPM Elite', text: boundary, items: ['La lectura completa de tus respuestas.', 'Tu punto de partida y la orientación de tu recorrido.'], buttonLabel: 'Comenzar mi programa SPM Elite', enabled: true },
  ...overrides
});
const complete = (overrides = {}) => ({
  ...initial(), kind: 'complete', placement: 'after-welcome', title: 'Tu informe completo SPM', badge: 'Tu evaluación completa',
  findings: [{ key: 'erection', title: 'Erección y firmeza', items: [{ key: 'hardness', title: 'Tu firmeza actual', text: 'Describes una erección que permite penetrar.', questionId: 'firmness', responseLabel: '3' }] }],
  baseline: { source: 'initial-assessment', dimensions: [{ key: 'erection', title: 'Erección y firmeza', observations: [{ questionId: 'firmness', question: '¿Cómo describes tu firmeza?', responseLabel: 'Permite penetrar', value: 3 }] }] },
  nextStep: { title: 'Comienza tu recorrido', text: 'Revisa el inicio de tu programa.', items: [], buttonLabel: 'Ir a mi recorrido', enabled: true },
  ...overrides
});
const domFor = markup => new JSDOM(`<main><h1>SPM Elite</h1><div id="report">${markup}</div></main>`);

test('initial report contains one conversion action, explicit boundary, and no export or paid detail leaks', () => {
  const report = initial({ findings: [{ title: 'PAID_FINDING_SECRET' }], baseline: { dimensions: [{ title: 'PAID_BASELINE_SECRET' }] } });
  const { window } = domFor(initialReportMarkup(report, { onContinue() {}, onPrint() {}, onDownload() {} }));
  const document = window.document;
  assert.equal(document.querySelector('h2').textContent, 'Tu informe inicial SPM');
  assert.equal(document.querySelector('.spm-elite-report__badge').textContent, 'Vista inicial de tu evaluación');
  assert.deepEqual([...document.querySelectorAll('button')].map(button => button.textContent), ['Comenzar mi programa SPM Elite']);
  assert.equal(document.querySelectorAll('[data-report-action="print"], [data-report-action="download"], a[download]').length, 0);
  assert.ok(document.body.textContent.includes(boundary));
  assert.ok(!document.body.textContent.includes('PAID_'));
  assert.equal(document.querySelectorAll('.spm-elite-report__value-list li').length, 2);
  assert.doesNotMatch(document.body.textContent, /\.\.\.|…|prediagnóstico|diagnóstico|\$/i);
  window.close();
});

test('primary combinations have equal card markup and support remains a separate section', () => {
  for (const count of [1, 2, 3, 4]) {
    const priorities = Array.from({ length: count }, (_, index) => ({ key: `priority-${index}`, title: `Prioridad ${index + 1}`, text: 'Texto fiel a las respuestas.' }));
    const { window } = domFor(initialReportMarkup(initial({ priorities })));
    const cards = [...window.document.querySelectorAll('.spm-elite-report__priorities li')];
    assert.equal(cards.length, count);
    assert.equal(new Set(cards.map(card => card.className)).size, 1);
    assert.ok(cards.every(card => card.querySelector('h4')));
    assert.equal(window.document.querySelectorAll('.spm-elite-report__support li').length, 1);
    assert.equal(window.document.querySelectorAll('ol').length, 0);
    window.close();
  }
});

test('all report prose and keys are escaped in initial and complete rendering', () => {
  const attack = '<img src=x onerror="window.__executed=true"><script>bad()</script>&"\'';
  const entry = { key: attack, title: attack, text: attack };
  const report = initial({
    summary: [entry], priorities: [entry], supportAreas: [entry],
    sectionTitles: { summary: attack, priorities: attack, supportAreas: attack },
    safety: { level: 'review', title: attack, text: attack, items: [entry] },
    nextStep: { title: attack, text: attack, items: [attack], enabled: false }
  });
  const full = complete({ ...report, kind: 'complete', title: attack, badge: attack,
    findings: [{ title: attack, items: [{ ...entry, responseLabel: attack }] }],
    baseline: { dimensions: [{ title: attack, observations: [{ question: attack, responseLabel: attack }] }] }
  });
  for (const markup of [initialReportMarkup(report), completeReportMarkup(full)]) {
    const { window } = domFor(markup);
    assert.equal(window.document.querySelectorAll('script,img,[onerror]').length, 0);
    assert.ok(window.document.body.textContent.includes(attack));
    assert.equal(window.document.querySelector('[data-report-key]').dataset.reportKey, attack);
    window.close();
  }
});

test('accessible sections reference unique headings with a consistent hierarchy', () => {
  const { window } = domFor(initialReportMarkup(initial()) + initialReportMarkup(initial()));
  const document = window.document;
  const ids = [...document.querySelectorAll('[id]')].map(element => element.id);
  assert.equal(new Set(ids).size, ids.length);
  for (const section of document.querySelectorAll('[aria-labelledby]')) {
    const heading = document.getElementById(section.getAttribute('aria-labelledby'));
    assert.ok(heading);
    assert.match(heading.tagName, /^H[1-6]$/);
    assert.ok(heading.textContent.trim());
  }
  assert.ok([...document.querySelectorAll('button')].every(button => button.type === 'button'));
  assert.equal(document.querySelector('[data-report-status]').getAttribute('aria-live'), 'polite');
  assert.throws(() => initialReportMarkup(initial(), { idPrefix: '"><script>' }), /identifier/);
  assert.throws(() => initialReportMarkup(initial(), { titleLevel: 6 }), /titleLevel/);
  window.close();
});

test('incomplete and urgent reports suppress conversion while retaining orientation', () => {
  for (const overrides of [
    { status: 'incomplete' },
    { safety: { level: 'urgent', title: 'Atención inmediata', text: 'Busca atención ahora.', items: [] } },
    { nextStep: { title: 'Completa tu evaluación', text: 'Faltan respuestas para orientar tu recorrido.', items: [], enabled: false } }
  ]) {
    const { window } = domFor(initialReportMarkup(initial(overrides), { onContinue() {} }));
    assert.equal(window.document.querySelectorAll('button').length, 0);
    assert.ok(window.document.querySelector('.spm-elite-report__next'));
    if (overrides.safety) assert.ok(window.document.querySelector('.spm-elite-report__safety--urgent'));
    window.close();
  }
});

test('full report renders authorized projection details and only explicitly supplied export actions', () => {
  const report = complete();
  const { window } = domFor(completeReportMarkup(report, { onDownload() {}, onPrint() {}, onContinue() {} }));
  assert.deepEqual([...window.document.querySelectorAll('button')].map(button => button.dataset.reportAction), ['continue', 'download', 'print']);
  assert.ok(window.document.querySelector('.spm-elite-report__findings').textContent.includes('Tu firmeza actual'));
  assert.ok(window.document.querySelector('.spm-elite-report__baseline').textContent.includes('¿Cómo describes tu firmeza?'));
  assert.ok(!window.document.body.textContent.includes('initial-assessment'));
  const { window: noActionsWindow } = domFor(completeReportMarkup(report));
  assert.equal(noActionsWindow.document.querySelectorAll('[data-report-action="print"], [data-report-action="download"]').length, 0);
  assert.throws(() => completeReportMarkup(initial()), /complete/);
  assert.throws(() => initialReportMarkup(report), /initial/);
  window.close(); noActionsWindow.close();
});

test('complete report presents the route before labelled collapsible details and keeps all source observations', () => {
  const report = complete(), source = JSON.stringify(report);
  const { window } = domFor(completeReportMarkup(report, { onContinue() {} }));
  const document = window.document, details = [...document.querySelectorAll('details.spm-elite-report__details')];
  assert.equal(details.length, 2);
  assert.deepEqual(details.map(detail => detail.querySelector('summary').textContent), ['Tu evaluación en detalle', 'Tu punto de partida']);
  assert.ok(details.every(detail => !detail.open));
  assert.ok(document.querySelector('.spm-elite-report__next').compareDocumentPosition(details[0]) & window.Node.DOCUMENT_POSITION_FOLLOWING);
  assert.ok(document.querySelector('.spm-elite-report__priorities').compareDocumentPosition(details[0]) & window.Node.DOCUMENT_POSITION_FOLLOWING);
  assert.match(details[0].textContent, /Tu firmeza actual/);
  assert.match(details[0].textContent, /Tu respuesta: 3/);
  assert.match(details[1].textContent, /¿Cómo describes tu firmeza\?/);
  details[0].querySelector('summary').click();
  assert.equal(details[0].open, true);
  assert.equal(JSON.stringify(report), source, 'presentation does not change the report model');
  window.close();
});

test('print and downloadable markup include every complete-report detail, then restore the reading view', () => {
  const { window } = domFor('');
  const mounted = mountCompleteReport(window.document.getElementById('report'), complete());
  const details = [...mounted.element.querySelectorAll('details.spm-elite-report__details')];
  details[0].open = true;
  window.dispatchEvent(new window.Event('beforeprint'));
  window.dispatchEvent(new window.Event('beforeprint'));
  assert.ok(details.every(detail => detail.open));
  window.dispatchEvent(new window.Event('afterprint'));
  assert.deepEqual(details.map(detail => detail.open), [true, false]);
  mounted.destroy();
  window.dispatchEvent(new window.Event('beforeprint'));
  assert.deepEqual(details.map(detail => detail.open), [true, false], 'destroy removes print listeners');
  const exported = domFor(completeReportMarkup(complete(), { expandedDetails:true }));
  assert.equal(exported.window.document.querySelectorAll('details[open]').length, 2);
  window.close(); exported.window.close();
});

test('initial action invokes the supplied continuation once while pending and cleanup removes listeners', async () => {
  const { window } = domFor('');
  const report = initial();
  let resolveAction;
  let calls = 0;
  const mounted = mountInitialReport(window.document.getElementById('report'), report, {
    onContinue(received) { calls++; assert.equal(received, report); return new Promise(resolve => { resolveAction = resolve; }); },
    onDownload() { throw new Error('initial must never expose this callback'); }
  });
  const button = mounted.element.querySelector('button');
  button.click(); button.click();
  assert.equal(calls, 1);
  assert.ok(button.disabled);
  assert.equal(button.getAttribute('aria-busy'), 'true');
  resolveAction(); await settle();
  assert.ok(!button.disabled);
  assert.equal(button.getAttribute('aria-busy'), null);
  mounted.destroy(); button.click();
  assert.equal(calls, 1);
  window.close();
});

test('full export callbacks receive the report and failures expose a safe accessible status', async () => {
  const { window } = domFor('');
  const report = complete();
  const calls = [];
  const mounted = mountCompleteReport(window.document.getElementById('report'), report, {
    onPrint(received) { assert.equal(received, report); calls.push('print'); },
    onDownload(received) { assert.equal(received, report); calls.push('download'); throw new Error('PRIVATE_SERVER_ERROR'); }
  });
  mounted.element.querySelector('[data-report-action="print"]').click();
  await settle();
  mounted.element.querySelector('[data-report-action="download"]').click();
  await settle();
  assert.deepEqual(calls, ['print', 'download']);
  const status = mounted.element.querySelector('[role="status"]');
  assert.ok(!status.hidden);
  assert.equal(status.textContent, 'No pudimos preparar tu informe. Inténtalo de nuevo.');
  assert.ok(!mounted.element.textContent.includes('PRIVATE_SERVER_ERROR'));
  assert.ok(!mounted.element.querySelector('[data-report-action="download"]').disabled);
  window.close();
});

test('mounting without a continuation callback does not expose an active dead action', () => {
  const { window } = domFor('');
  const mounted = mountInitialReport(window.document.getElementById('report'), initial());
  assert.ok(mounted.element.querySelector('button').disabled);
  assert.throws(() => mountInitialReport(null, initial()), /container/);
  window.close();
});
