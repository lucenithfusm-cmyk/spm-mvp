import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import {
  initialReportMarkup, completeReportMarkup, mountInitialReport, mountCompleteReport
} from '../premium-v2/elite/report-view.mjs';

const require = createRequire(import.meta.url);
const { JSDOM } = require('jsdom');
const settle = () => new Promise(resolve => setImmediate(resolve));
const initial = (overrides = {}) => ({
  version: 'spm-elite-report-v7', kind: 'initial', placement: 'landing', status: 'ready',
  title: 'Tu informe inicial SPM', badge: 'Evaluación gratuita',
  summary: [{ text: 'Al cambiar de posición tiendes a perder firmeza.' },
    { text: 'La hipertensión arterial puede influir en la circulación y, con ello, en la firmeza de la erección.' }],
  safety: { level: 'none', title: '', text: '', items: [], notes: [] },
  nextStep: { title: 'Tu ruta de 28 días en Elite', text: 'Practicarás cómo ajustar el ritmo y el contacto para mantener la firmeza.', buttonLabel: 'Quiero mi programa', enabled: true },
  ...overrides
});
const complete = (overrides = {}) => ({
  ...initial(), kind: 'complete', placement: 'after-welcome', title: 'Tu informe completo SPM', badge: 'Tu punto de partida',
  plan: 'Explorarás qué contacto favorece la erección.',
  progress: '¿Reconoces cuándo cambia tu respuesta?',
  checkpoints: [14, 28],
  nextStep: { title: '', text: '', buttonLabel: 'Comenzar mi recorrido', enabled: true },
  ...overrides
});
const schedule = Array.from({ length: 28 }, (_, i) => [
  { title: 'Actividad ' + (i + 1), role: 'primary', trainingDomain: 'erection' },
  { title: 'Recurso ' + (i + 1), optional: true },
]);
const domFor = markup => new JSDOM('<main><h1>SPM Elite</h1><div id="report">' + markup + '</div></main>');
const options = { schedule, primary: 'erection', onContinue() {}, onDownload() { assert.fail(); }, onPrint() { assert.fail(); } };
const exportsSelector = '[data-report-action="print"],[data-report-action="download"],[data-report-action="copy"],a[download]';

test('the free reading ends inline with precisely three dots and an accessible lock, then one benefit and one CTA', () => {
  for (const ending of ['.', '...', '…']) {
    const report = initial({
      findings: [{ title: 'PAID_FINDING_SECRET' }], baseline: { dimensions: [{ title: 'PAID_BASELINE_SECRET' }] },
      plan: 'PAID_PLAN_SECRET', progress: 'PAID_PROGRESS_SECRET',
    });
    report.summary.at(-1).text = report.summary.at(-1).text.slice(0, -1) + ending;
    const { window } = domFor(initialReportMarkup(report, options));
    const { document } = window;
    assert.equal(document.querySelector('h2').textContent, report.title);
    assert.match(document.querySelector('.r-label').textContent, /Evaluación gratuita/);
    const narrative = document.querySelector('.r-narrative');
    assert.equal(narrative.children.length, 2);
    assert.equal(narrative.firstElementChild.textContent, report.summary[0].text);
    assert.equal(narrative.lastElementChild.lastElementChild.textContent, 'erección...');
    const marker = narrative.querySelector('p:last-child > .r-ending > .r-continuation[role="img"]');
    assert.match(marker.getAttribute('aria-label'), /continúa dentro de SPM Elite/);
    assert.equal(marker.querySelector('.r-ellipsis').textContent, '...');
    assert.ok(marker.querySelector('.r-ellipsis + svg.r-lock[aria-hidden="true"]'));
    assert.equal(document.querySelectorAll('.r-lock').length, 1);
    const next = narrative.nextElementSibling;
    assert.equal(next.querySelector('h3').textContent, report.nextStep.title);
    assert.equal(next.querySelector('p').textContent, report.nextStep.text);
    assert.deepEqual([...document.querySelectorAll('button')].map(button => button.textContent), ['Quiero mi programa']);
    assert.equal(document.querySelectorAll(exportsSelector + ',.r-calendar,.r-approach').length, 0);
    assert.doesNotMatch(document.body.textContent, /PAID_|Actividad 1|prediagnóstico|diagnóstico|descargar|imprimir/i);
    window.close();
  }
});

test('review guidance precedes the preview and remains visible on incomplete assessments', () => {
  for (const status of ['ready', 'incomplete']) {
    const report = initial({ status, safety: { level: 'review', title: 'Revisión', text: 'Consulta antes de avanzar.', notes: ['Nota adicional.'] } });
    const { window } = domFor(initialReportMarkup(report, options));
    const safety = window.document.querySelector('.spm-elite-report__safety--review');
    assert.match(safety.textContent, /Consulta antes de avanzar/);
    assert.ok(safety.textContent.includes('Nota adicional.'));
    assert.ok(safety.nextElementSibling.matches('.r-narrative'));
    assert.equal(window.document.querySelectorAll('.r-lock').length, status === 'ready' ? 1 : 0);
    window.close();
  }
});

test('all visible fields including health guidance, plan, schedule and action labels are escaped', () => {
  const attack = '<img src=x onerror="window.__executed=true"><script>bad()</script>&"\'';
  const entry = { key: attack, title: attack, text: attack };
  const fields = {
    badge: attack, summary: [entry], plan: attack, progress: attack,
    safety: { level: 'review', title: attack, text: attack, items: [entry], notes: [attack] },
    nextStep: { title: attack, text: attack, buttonLabel: attack, enabled: true }
  };
  const malicious = { ...options, schedule: schedule.map(day => day.map(card => ({ ...card, title: attack }))) };
  for (const markup of [initialReportMarkup(initial(fields), malicious), completeReportMarkup(complete(fields), malicious)]) {
    const { window } = domFor(markup);
    const { document } = window;
    assert.equal(document.querySelectorAll('script,img,[onerror],[onclick],[data-report-key]').length, 0);
    for (const el of document.querySelectorAll('.r-head .r-label,.r-narrative,.r-approach,.r-week li strong,aside,button')) {
      assert.ok(el.textContent.includes(attack));
    }
    assert.equal(document.querySelector('button').textContent, attack);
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

test('urgent care suppresses the entire narrative, notes, calendar and checkout on both surfaces', () => {
  const safety = { level: 'urgent', title: 'Atención inmediata', text: 'Acude a urgencias ahora.', notes: ['PRIVATE_NOTE'], items: [{ title: 'Señal urgente' }] };
  for (const status of ['ready', 'incomplete']) {
    for (const [build, render] of [[initial, initialReportMarkup], [complete, completeReportMarkup]]) {
      const { window } = domFor(render(build({ safety, status }), options));
      const { document } = window;
      const warning = document.querySelector('.spm-elite-report__safety--urgent');
      assert.match(warning.textContent, /Acude a urgencias ahora/);
      assert.match(warning.textContent, /Señal urgente/);
      assert.doesNotMatch(document.body.textContent, /PRIVATE_NOTE|Quiero mi programa|Actividad 1/);
      assert.equal(document.querySelectorAll('button,.r-next,.r-narrative,.r-lock,.r-calendar,.r-approach').length, 0);
      window.close();
    }
  }
});

test('incomplete and disabled previews retain orientation without lock or checkout', () => {
  for (const overrides of [{ status: 'incomplete' }, { nextStep: { title: 'Lectura parcial', text: 'Revisa tus respuestas.', enabled: false } }]) {
    const { window } = domFor(initialReportMarkup(initial(overrides), options));
    assert.equal(window.document.querySelectorAll('button,.r-lock').length, 0);
    assert.ok(window.document.querySelector('.r-next'));
    window.close();
  }
  const { window } = domFor(completeReportMarkup(complete({ status: 'incomplete' }), options));
  assert.equal(window.document.querySelectorAll('button,.r-lock,.r-calendar,.r-approach').length, 0);
  window.close();
});

test('complete reading shows its plan before a collapsed 28-day calendar and never exports', () => {
  const report = complete(), source = JSON.stringify(report);
  const { window } = domFor(completeReportMarkup(report, { ...options, expandedDetails: true }));
  const { document } = window;
  assert.equal(document.querySelector('h2').textContent, report.title);
  assert.deepEqual([...document.querySelectorAll('button')].map(b => b.dataset.reportAction), ['continue']);
  assert.equal(document.querySelector('button').textContent, 'Comenzar mi recorrido');
  assert.equal(document.querySelectorAll(exportsSelector + ',.r-lock,details[open]').length, 0);
  const plan = document.querySelector('.r-approach');
  assert.equal(plan.querySelector('p').textContent, report.plan);
  assert.equal(plan.querySelector('.r-question').textContent, report.progress);
  const calendar = document.querySelector('details.r-calendar');
  assert.equal(plan.nextElementSibling, calendar);
  assert.equal(calendar.querySelector('summary').textContent, 'Ver mi ruta de 28 días');
  assert.equal(calendar.querySelectorAll('.r-week').length, 4);
  assert.equal(calendar.querySelectorAll('.r-week > ol > li').length, 28);
  assert.deepEqual([...calendar.querySelectorAll('ol strong')].map(e => e.textContent), schedule.map(day => day[0].title));
  assert.equal(calendar.querySelectorAll('.r-extra').length, 28);
  assert.match(calendar.querySelector('.r-timing').textContent, /día 14.*día 28/);
  calendar.querySelector('summary').click();
  assert.ok(calendar.open);
  assert.equal(JSON.stringify(report), source);
  assert.throws(() => completeReportMarkup(initial()), /complete/);
  assert.throws(() => initialReportMarkup(report), /initial/);
  window.close();
});

test('an invalid or missing schedule never creates calendar rows', () => {
  for (const candidate of [undefined, schedule.slice(1), [...schedule.slice(1), null]]) {
    const { window } = domFor(completeReportMarkup(complete(), { schedule: candidate }));
    assert.equal(window.document.querySelectorAll('details,button').length, 0);
    assert.ok(window.document.querySelector('.r-approach'));
    window.close();
  }
});

test('printing cannot automatically expand private report details or create export controls', () => {
  const { window } = domFor('');
  const mounted = mountCompleteReport(window.document.getElementById('report'), complete(), options);
  const weeks = [...mounted.element.querySelectorAll('details.r-week')];
  weeks[0].open = true;
  for (const event of ['beforeprint', 'afterprint']) {
    window.dispatchEvent(new window.Event(event));
    assert.deepEqual(weeks.map(detail => detail.open), [true, false, false, false]);
    assert.equal(mounted.element.querySelectorAll(exportsSelector).length, 0);
  }
  mounted.destroy();
  window.close();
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

test('continuation failures expose a safe accessible status and permit retry', async () => {
  const { window } = domFor('');
  const report = complete();
  let calls = 0;
  const mounted = mountCompleteReport(window.document.getElementById('report'), report, {
    ...options, onContinue(received) { assert.equal(received, report); if (++calls === 1) throw Error('PRIVATE_SERVER_ERROR'); }
  });
  const button = mounted.element.querySelector('[data-report-action="continue"]');
  button.click(); await settle();
  const status = mounted.element.querySelector('[role="status"]');
  assert.ok(!status.hidden);
  assert.equal(status.textContent, 'No pudimos continuar. Inténtalo de nuevo.');
  assert.ok(!mounted.element.textContent.includes('PRIVATE_SERVER_ERROR'));
  assert.ok(!button.disabled);
  button.click(); await settle();
  assert.equal(calls, 2);
  assert.ok(status.hidden);
  mounted.destroy();
  window.close();
});

test('mounting without a continuation callback does not expose an active dead action', () => {
  const { window } = domFor('');
  const mounted = mountInitialReport(window.document.getElementById('report'), initial());
  assert.equal(mounted.element.querySelector('button'), null);
  assert.throws(() => mountInitialReport(null, initial()), /container/);
  window.close();
});
