import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { createRequire } from 'node:module';
import { mountAssessment, ELITE_DRAFT_KEY, ELITE_API } from '../premium-v2/elite/assessment.mjs';

const require = createRequire(import.meta.url);
const { JSDOM } = require('jsdom');
const policy = require('../premium-v2/assessment-policy.js');
const read = path => fs.readFileSync(new URL('../' + path, import.meta.url), 'utf8');
const context = { window: {}, document: { addEventListener() {} }, setTimeout() {} };
vm.runInNewContext(read('premium-v2/engine.js'), context);
vm.runInNewContext(read('premium-v2/health-intake-v2.js'), context);
const assessment = JSON.parse(JSON.stringify(context.window.ENGINE.assessment));
const source = read('premium-v2/evaluation-refresh-v1.js');
const origin = 'https://spm.example';
const settle = () => new Promise(resolve => setImmediate(resolve));
const copy = value => JSON.parse(JSON.stringify(value));

function installInsights(w, currentScript = '/premium-v2/evaluation-refresh-v1.js?v=20261214') {
  const manifest = [...w.document.scripts].find(script => /\/spm-insight-audio-v1\.js(?:\?|$)/.test(script.src));
  if (manifest) w.eval(read('premium-v2/assets/spm-insight-audio-v1.js'));
  const entryScript = [...w.document.scripts].find(script => /\/evaluation-refresh-v1\.js(?:\?|$)/.test(script.src));
  const script = currentScript ? entryScript || w.document.createElement('script') : null;
  if (script && !entryScript) script.src = currentScript;
  Object.defineProperty(w.document, 'currentScript', { configurable: true, value: script });
  w.eval(source);
  delete w.document.currentScript;
}

function installMedia(w) {
  const states = new WeakMap(), plays = [], pauses = [];
  let inSubmit = false;
  const state = media => {
    if (!states.has(media)) states.set(media, { paused: true });
    return states.get(media);
  };
  Object.defineProperty(w.HTMLMediaElement.prototype, 'paused', { configurable: true, get() { return state(this).paused; } });
  w.HTMLMediaElement.prototype.load = function () { state(this).paused = true; };
  w.HTMLMediaElement.prototype.pause = function () { state(this).paused = true; pauses.push(this); this.dispatchEvent(new w.Event('pause')); };
  w.HTMLMediaElement.prototype.play = function () {
    state(this).paused = false;
    plays.push({ media: this, src: this.src, inSubmit });
    this.dispatchEvent(new w.Event('play'));
    this.dispatchEvent(new w.Event('playing'));
    return Promise.resolve();
  };
  return { plays, pauses, submit(fn) { inSubmit = true; try { return fn(); } finally { inSubmit = false; } } };
}

function harness({ draft = null, oldLanguage = 'en' } = {}) {
  const dom = new JSDOM(read('premium-v2/elite/evaluacion.html'), {
    url: origin + '/premium-v2/elite/evaluacion.html', runScripts: 'outside-only', pretendToBeVisual: true,
  });
  const w = dom.window, $ = selector => w.document.querySelector(selector);
  const calls = [], destinations = [], scrolls = [], voices = [];
  assert.equal($('script[data-spm-insight-audio]')?.dataset.spmInsightAudio, 'recorded-autoplay', 'The real Elite entry must enable its recorded audio mode');
  const media = installMedia(w);
  let canceled = 0;
  w.scrollTo = options => scrolls.push(options);
  w.localStorage.setItem('spm_lang', oldLanguage);
  w.SPM_LANG = oldLanguage;
  w.SPM_VOICE = { cancel() { canceled++; }, listen(text, options) { voices.push({ text, lang: options.lang }); options.onstate?.({ state: 'playing' }); } };
  installInsights(w);
  if (draft) w.sessionStorage.setItem(ELITE_DRAFT_KEY, JSON.stringify(draft));
  const controller = mountAssessment($('[data-elite-assessment]'), {
    assessment,
    policy: { ...policy, score() { throw Error('The browser must not calculate a clinical score'); } },
    fetch: async (url, init) => {
      calls.push({ url, init });
      return { ok: true, status: 201, json: async () => ({ assessmentId: 'server-owned-assessment', report: { kind: 'initial' } }) };
    },
    navigate: url => destinations.push(url),
  });
  const submit = () => {
    const form = $('form'); assert.ok(form);
    media.submit(() => form.dispatchEvent(new w.Event('submit', { bubbles: true, cancelable: true })));
  };
  function start(motives = ['erection', 'ejaculation']) {
    submit(); assert.equal(controller.getState().stage, 'age');
    $('[data-age="1"]').click();
    for (const motive of motives) $(`[name="motive"][value="${motive}"]`).click();
    submit(); assert.equal(controller.getState().stage, 'question');
  }
  function answer(value) {
    const q = assessment.questions.find(item => item.id === controller.getState().questionId);
    if (q.type === 'text') {
      const input = $('textarea'); input.value = value ?? 'Respuesta ficticia de revisión'; input.dispatchEvent(new w.Event('input', { bubbles: true }));
    } else {
      const index = value !== undefined
        ? q.type === 'boolean' ? value ? 0 : 1 : q.type.startsWith('scale5') ? value - 1 : q.options.findIndex(option => option.value === value)
        : q.type === 'boolean' ? 1 : q.type.startsWith('scale5') ? 2 : 0;
      $(`[name="answer"][value="${index}"]`).click();
    }
    return q;
  }
  const closeInsight = () => { assert.ok($('.spmPosterContinue')); $('.spmPosterContinue').click(); };
  const snapshot = () => copy(w.SPM_INSIGHT_FLOW.snapshot());
  const draftNow = () => JSON.parse(w.sessionStorage.getItem(ELITE_DRAFT_KEY));
  const complete = () => {
    let guard = 0;
    while (controller.getState().stage === 'question') {
      assert.ok(++guard < 60); answer(); submit(); if ($('.spmRefresh')) closeInsight();
    }
  };
  return { w, $, controller, calls, destinations, scrolls, voices, media, canceled: () => canceled,
    submit, start, answer, closeInsight, snapshot, draftNow, complete,
    close() { controller.destroy(); dom.window.close(); } };
}

test('approved four insights interrupt exactly four valid unique advances, then preserve the consent and server handoff', async () => {
  const h = harness();
  try {
    assert.equal(assessment.questions.length, 53);
    h.start(['erection', 'ejaculation']);
    h.submit(); // Missing answer is not progress.
    assert.deepEqual(h.snapshot().answered, []);
    assert.equal(h.$('.spmRefresh'), null);
    let advances = 0;
    const moments = [];
    while (h.controller.getState().stage === 'question') {
      const q = h.answer(h.controller.getState().questionId === 'h_meds' ? true : undefined);
      h.submit(); advances++;
      assert.ok(advances <= 53);
      if (h.$('.spmRefresh')) {
        const n = Number(h.$('.spmPosterWrap').dataset.insight);
        moments.push({ n, at: advances });
        assert.equal(h.$('.spmPosterWrap').dataset.lang, 'es', 'Elite must not inherit another program’s stored English preference');
        assert.equal(h.controller.getState().questionId, q.id);
        assert.equal(h.controller.getState().insightPending, true);
        assert.equal(h.$('[data-elite-assessment]').inert, true);
        assert.equal(h.draftNow().insightQuestionId, q.id);
        assert.ok(h.draftNow().insights.answered.includes(q.id));
        assert.equal(h.draftNow().insights.seen.includes(n), false);
        const before = h.controller.getState();
        h.submit(); h.$('[data-action="back"]').click();
        assert.deepEqual(h.controller.getState(), before, 'Double submit and a background back action must not move the pending question');
        assert.match(h.media.plays.at(-1).src, new RegExp(`/premium-v2/assets/audio/insight-${n}-es\\.mp3(?:\\?|$)`));
        assert.equal(h.media.plays.at(-1).inSubmit, true, 'Playback is requested before the actual assessment submit handler returns');
        assert.equal(h.voices.length, 0, 'Elite uses the approved recording, never the device voice');
        if (n === 1) {
          assert.equal(h.media.plays.length, 1, 'The first recording starts automatically when its insight opens');
          await settle();
          h.$('.spmPoster').click();
          assert.equal(h.controller.getState().questionId, q.id, 'Tapping the poster cannot dismiss the insight');
          assert.equal(h.controller.getState().insightPending, true);
          h.$('.spmInsightListen').click();
          assert.equal(h.media.plays[0].media.paused, true);
          h.$('.spmInsightListen').click();
          assert.equal(h.media.plays.length, 2, 'The audio button restarts the same recording after stopping it');
          assert.equal(h.controller.getState().questionId, q.id, 'Audio never advances');
        }
        h.closeInsight();
        assert.ok(h.draftNow().insights.seen.includes(n));
        assert.equal(h.controller.getState().insightPending, false);
        assert.equal(h.$('[data-elite-assessment]').inert, false);
      }
      assert.equal(h.scrolls.at(-1).top, 0, 'The next question returns to the visible start of the page');
    }
    assert.deepEqual(moments, [{ n: 1, at: 4 }, { n: 2, at: 8 }, { n: 3, at: 12 }, { n: 4, at: 16 }]);
    assert.equal(new Set(h.media.plays.map(play => play.media)).size, 1, 'The four insights reuse one audio element');
    assert.ok(advances > 29, 'The real conditional health branch was included');
    assert.equal(h.controller.getState().stage, 'review');
    assert.equal(h.calls.length, 0);
    h.submit(); assert.equal(h.calls.length, 0, 'Consent is still required');
    h.$('[name="consent"]').click(); h.submit(); await settle();
    assert.equal(h.calls.length, 1);
    assert.equal(h.calls[0].url, ELITE_API);
    assert.equal(h.calls[0].init.credentials, 'same-origin');
    const payload = JSON.parse(h.calls[0].init.body);
    assert.deepEqual(Object.keys(payload).sort(), ['answers', 'consent', 'motives', 'op']);
    assert.equal(policy.missing(assessment.questions, payload.motives, payload.answers).length, 0);
    assert.deepEqual(h.destinations, ['./landing.html']);
    assert.equal(h.w.sessionStorage.getItem(ELITE_DRAFT_KEY), null);
  } finally { h.close(); }
});

test('reloading an open insight restores that exact overlay, and back does not count a question twice', () => {
  const first = harness();
  let saved, pendingId;
  try {
    first.start(['confidence']);
    for (let n = 1; n <= 4; n++) { first.answer(); first.submit(); }
    pendingId = first.controller.getState().questionId;
    saved = first.draftNow();
    assert.equal(saved.insightQuestionId, pendingId);
    assert.deepEqual(saved.insights.seen, []);
    first.controller.destroy();
    assert.equal(first.$('.spmRefresh'), null);
    assert.deepEqual(first.draftNow(), saved, 'Destroy must close, not erase the recoverable draft');
    assert.equal(first.w.SPM_LANG, 'en');
  } finally { first.close(); }
  const resumed = harness({ draft: saved });
  try {
    assert.equal(resumed.$('.spmPosterWrap').dataset.insight, '1');
    assert.equal(resumed.media.plays.length, 1, 'Restoring an open insight attempts its own recording');
    assert.match(resumed.media.plays[0].src, /insight-1-es\.mp3/);
    assert.equal(resumed.controller.getState().questionId, pendingId);
    assert.deepEqual(resumed.controller.getState().answers, saved.answers);
    resumed.closeInsight();
    const nextId = resumed.controller.getState().questionId;
    assert.notEqual(nextId, pendingId);
    assert.deepEqual(resumed.snapshot().seen, [1]);
    resumed.$('[data-action="back"]').click();
    assert.equal(resumed.controller.getState().questionId, pendingId);
    resumed.submit();
    assert.equal(resumed.controller.getState().questionId, nextId);
    assert.equal(resumed.$('.spmRefresh'), null);
    assert.equal(resumed.snapshot().answered.length, 4);
    for (let n = 5; n <= 8; n++) { resumed.answer(); resumed.submit(); }
    assert.equal(resumed.$('.spmPosterWrap').dataset.insight, '2');
  } finally { resumed.close(); }
});

test('editing answers and changing motives preserve completed insights and prune irrelevant progress', () => {
  const h = harness();
  try {
    h.start(['confidence', 'erection']); h.complete();
    assert.deepEqual(h.snapshot().seen, [1, 2, 3, 4]);
    const count = h.snapshot().answered.length;
    h.$('[data-edit-question="e_firm"]').click(); h.answer(5); h.submit();
    assert.equal(h.controller.getState().stage, 'review');
    assert.equal(h.controller.getState().answers.e_firm, 5);
    assert.equal(h.$('.spmRefresh'), null);
    assert.equal(h.snapshot().answered.length, count);
    h.$('[data-action="motives"]').click();
    h.$('[name="motive"][value="confidence"]').click();
    assert.ok(!Object.keys(h.controller.getState().answers).some(id => id.startsWith('c_')));
    assert.ok(!h.snapshot().answered.some(id => id.startsWith('c_')));
    assert.deepEqual(h.snapshot().seen, [1, 2, 3, 4]);
    h.submit(); assert.equal(h.controller.getState().stage, 'review');
    assert.equal(h.calls.length, 0);
  } finally { h.close(); }
});

test('clear cancels an open overlay and audio, resets cadence, and invalidates its old continuation', () => {
  const h = harness();
  try {
    h.start(['desire']);
    for (let n = 1; n <= 4; n++) { h.answer(); h.submit(); }
    const audio = h.media.plays.at(-1).media;
    const oldContinue = h.$('.spmPosterContinue');
    h.$('[data-action="clear"]').click();
    assert.equal(h.controller.getState().stage, 'intro');
    assert.equal(h.$('.spmRefresh'), null);
    assert.equal(h.$('[data-elite-assessment]').inert, false);
    assert.ok(h.media.pauses.includes(audio));
    assert.equal(audio.paused, true);
    assert.deepEqual(h.controller.getState().answers, {});
    assert.deepEqual(h.draftNow().insights, { version: 1, answered: [], seen: [] });
    oldContinue.click();
    assert.equal(h.controller.getState().stage, 'intro');
    h.start(['desire']);
    for (let n = 1; n <= 4; n++) { h.answer(); h.submit(); }
    assert.equal(h.$('.spmPosterWrap').dataset.insight, '1');
  } finally { h.close(); }
});

test('legacy drafts retain answers and position without forced interludes or repeating questions', () => {
  const motives = ['confidence'], answers = {};
  for (const q of policy.queue(assessment.questions, motives)) {
    if (!policy.visible(q, answers)) continue;
    answers[q.id] = q.type === 'boolean' ? false : q.type === 'text' ? 'Texto ficticio' : q.type.startsWith('scale5') ? 3 : q.options[0].value;
  }
  const draft = { version: 1, adult: true, motives, answers, stage: 'question', questionId: 'l_energy' };
  const h = harness({ draft });
  try {
    assert.deepEqual(h.controller.getState().answers, answers);
    assert.equal(h.controller.getState().questionId, 'l_energy');
    assert.equal(h.controller.getState().stage, 'question');
    assert.equal(h.$('.spmRefresh'), null);
    assert.deepEqual(h.snapshot(), { version: 1, answered: [], seen: [] });
    h.submit();
    assert.equal(h.snapshot().answered.length, 1);
    assert.equal(h.calls.length, 0);
  } finally { h.close(); }
});

test('insight assets resolve relative to the same script from central and Elite documents, including eval fallback', () => {
  for (const page of ['/premium-v2/free-assessment.html', '/premium-v2/elite/evaluacion.html']) {
    for (const script of ['/premium-v2/evaluation-refresh-v1.js?v=20261214', null]) {
      const dom = new JSDOM('<html lang="es"><head></head><body></body></html>', { url: origin + page, runScripts: 'outside-only' });
      try {
        installInsights(dom.window, script);
        for (let n = 1; n <= 4; n++) {
          dom.window.SPM_INSIGHTS_PREVIEW.open(n);
          assert.equal(dom.window.document.querySelector('.spmPoster').src, origin + `/premium-v2/assets/insights/insight-${n}-es.png?v=20260912b`);
          dom.window.SPM_INSIGHTS_PREVIEW.close();
        }
      } finally { dom.window.close(); }
    }
  }
});
