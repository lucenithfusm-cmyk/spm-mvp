const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { JSDOM } = require('jsdom');

const root = path.resolve(__dirname, '..');
const read = relative => fs.readFileSync(path.join(root, relative), 'utf8');
const origin = 'https://spm.example';
const settle = () => new Promise(resolve => setImmediate(resolve));

// Instrument the browser media API, not the insight implementation. Both new Audio()
// and document.createElement('audio') therefore exercise the actual page wiring.
function mediaFixture(w) {
  const states = new WeakMap(), elements = [], plays = [], pauses = [], loads = [], outcomes = [];
  let inGesture = false;
  function state(media) {
    if (!states.has(media)) {
      states.set(media, { paused: true, error: null });
      elements.push(media);
    }
    return states.get(media);
  }
  const nativeSource = Object.getOwnPropertyDescriptor(w.HTMLMediaElement.prototype, 'src');
  Object.defineProperty(w.HTMLMediaElement.prototype, 'src', {
    configurable: true,
    get() { return nativeSource.get.call(this); },
    set(value) {
      nativeSource.set.call(this, value);
      // Assigning src invokes the media load algorithm too, even when a retry
      // uses the same URL. Do not require a particular recovery implementation.
      state(this).error = null;
      state(this).paused = true;
    },
  });
  Object.defineProperty(w.HTMLMediaElement.prototype, 'paused', { configurable: true, get() { return state(this).paused; } });
  Object.defineProperty(w.HTMLMediaElement.prototype, 'error', { configurable: true, get() { return state(this).error; } });
  w.HTMLMediaElement.prototype.load = function () { state(this).paused = true; state(this).error = null; loads.push({ media: this, src: this.src }); };
  w.HTMLMediaElement.prototype.pause = function () {
    state(this).paused = true;
    pauses.push(this);
    this.dispatchEvent(new w.Event('pause'));
  };
  w.HTMLMediaElement.prototype.play = function () {
    const media = this, outcome = state(media).error?.code === 4 ? 'NotSupportedError' : outcomes.shift() || 'allow';
    const attempt = { media, src: media.src, inGesture, outcome };
    plays.push(attempt);
    if (outcome === 'NotAllowedError' || outcome === 'NotSupportedError') {
      state(media).paused = true;
      // HTML's play() algorithm keeps refusing a failed source until load()
      // clears MEDIA_ERR_SRC_NOT_SUPPORTED; a plain retry is not sufficient.
      if (outcome === 'NotSupportedError') state(media).error = { code: 4, message: 'Unusable media source' };
      return Promise.reject(new w.DOMException(outcome, outcome));
    }
    state(media).paused = false;
    media.dispatchEvent(new w.Event('play'));
    if (outcome === 'pending') {
      return new Promise((resolve, reject) => { attempt.resolve = resolve; attempt.reject = reject; });
    }
    media.dispatchEvent(new w.Event('playing'));
    return Promise.resolve();
  };
  return {
    elements, plays, pauses, loads, outcomes,
    gesture(fn) { inGesture = true; try { return fn(); } finally { inGesture = false; } },
    ended(media) { state(media).paused = true; media.dispatchEvent(new w.Event('ended')); },
    error(media) { state(media).paused = true; state(media).error = { code: 2, message: 'Interrupted media request' }; media.dispatchEvent(new w.Event('error')); },
  };
}

function harness(page = 'evaluacion.html') {
  const dom = new JSDOM(read(`premium-v2/elite/${page}`), {
    url: `${origin}/premium-v2/elite/${page}`, runScripts: 'outside-only', pretendToBeVisual: true,
  });
  const w = dom.window, $ = selector => w.document.querySelector(selector);
  const scripts = [...w.document.scripts];
  const manifestIndex = scripts.findIndex(script => /\/spm-insight-audio-v1\.js(?:\?|$)/.test(script.src));
  const flowIndex = scripts.findIndex(script => /\/evaluation-refresh-v1\.js(?:\?|$)/.test(script.src));
  assert.equal(scripts[flowIndex]?.dataset.spmInsightAudio, 'recorded-autoplay', 'The real HTML must opt in; the fixture must not enable audio on its behalf');
  assert.ok(manifestIndex >= 0 && manifestIndex < flowIndex, 'The real page loads the original MP3 manifest before the insight controller');
  const media = mediaFixture(w), voices = [];
  let advanced = 0, question = 0;
  w.SPM_VOICE = { listen(...args) { voices.push(args); }, cancel() {} };
  function evaluate(script) {
    const local = new URL(script.src).pathname.slice(1);
    Object.defineProperty(w.document, 'currentScript', { configurable: true, value: script });
    try { w.eval(read(local)); } finally { delete w.document.currentScript; }
  }
  evaluate(scripts[manifestIndex]);
  evaluate(scripts[flowIndex]);
  const flow = w.SPM_INSIGHT_FLOW;
  const advance = () => media.gesture(() => flow.advance(`question-${++question}`, () => { advanced++; }));
  const openFirst = () => { for (let n = 0; n < 4; n++) advance(); };
  return {
    w, $, flow, media, voices, advance, openFirst, advanced: () => advanced,
    continue() { media.gesture(() => $('.spmPosterContinue').click()); },
    close() { flow.reset(); dom.window.close(); },
  };
}

test('both real Elite entries synchronously start the four original MP3s and reuse the audio element', async () => {
  for (const page of ['evaluacion.html', 'evaluacion-review.html']) {
    const h = harness(page);
    try {
      assert.equal(h.media.plays.length, 0, 'Preloading must not play audio on page load');
      for (let insight = 1; insight <= 4; insight++) {
        for (let n = 0; n < 4; n++) h.advance();
        assert.equal(h.$('.spmPosterWrap').dataset.insight, String(insight));
        assert.equal(h.media.plays.length, insight, 'Opening the overlay calls play before its flow.advance() call returns');
        const attempt = h.media.plays.at(-1);
        assert.equal(attempt.inGesture, true, 'No timer, media readiness event, or awaited request precedes play()');
        assert.equal(attempt.src, new URL(h.w.SPM_INSIGHT_AUDIO.es[insight], origin + '/premium-v2/').href);
        assert.equal(attempt.media.muted, false, 'The approved audio must be audible');
        assert.ok(attempt.media.volume > 0);
        const bytes = fs.readFileSync(path.join(root, new URL(attempt.src).pathname));
        assert.ok(bytes.length > 1024, 'The approved MP3 is present and is not an empty file or an LFS pointer');
        assert.ok(bytes.subarray(0, 3).toString() === 'ID3' || bytes[0] === 0xff && (bytes[1] & 0xe0) === 0xe0, 'The source has an MP3 header');
        await settle();
        assert.equal(h.voices.length, 0, 'Recorded Elite insights must never silently switch to device voice');
        assert.equal(h.advanced(), insight * 4 - 1);
        h.continue();
        assert.equal(h.advanced(), insight * 4);
        assert.equal(attempt.media.paused, true, 'Continue stops the recording immediately');
      }
      assert.equal(new Set(h.media.plays.map(attempt => attempt.media)).size, 1);
    } finally { h.close(); }
  }
});

test('poster, uncovered audio artwork, backdrop, audio controls and audio ended never advance the pending question', async () => {
  const h = harness();
  try {
    h.openFirst(); await settle();
    const poster = h.$('.spmPoster'), host = h.$('.spmRefresh'), audio = h.media.plays[0].media;
    for (const target of [poster, host, h.$('.spmPosterMedia')]) {
      target.dispatchEvent(new h.w.MouseEvent('pointerdown', { bubbles: true, clientX: 320, clientY: 850 }));
      target.dispatchEvent(new h.w.MouseEvent('click', { bubbles: true, cancelable: true, clientX: 320, clientY: 850 }));
      assert.equal(h.$('.spmRefresh'), host, 'A tap outside the invisible play hotspot remains on this insight');
      assert.equal(h.advanced(), 3);
    }
    for (const selector of ['.spmPosterPlay', '.spmInsightListen']) {
      h.media.gesture(() => h.$(selector).click());
      await settle();
      assert.equal(h.$('.spmRefresh'), host);
      assert.equal(h.advanced(), 3, 'A real Play/Stop button never triggers Continue through bubbling');
    }
    h.media.ended(audio); await settle();
    assert.equal(h.$('.spmRefresh'), host);
    assert.equal(h.advanced(), 3, 'Finishing the recording is not permission to continue');
    assert.equal(h.$('.spmInsightListen').getAttribute('aria-pressed'), 'false');
    h.continue();
    assert.equal(h.advanced(), 4);
    assert.equal(h.$('.spmRefresh'), null);
  } finally { h.close(); }
});

test('blocked autoplay offers a direct user gesture retry and preserves the same question', async () => {
  const h = harness();
  try {
    h.media.outcomes.push('NotAllowedError');
    h.openFirst(); await settle();
    const host = h.$('.spmRefresh');
    assert.equal(h.media.plays.length, 1);
    assert.equal(h.advanced(), 3);
    assert.equal(h.$('.spmInsightListen').getAttribute('aria-pressed'), 'false');
    assert.ok(h.$('.spmPosterState').textContent.trim(), 'A blocked browser policy leaves an actionable visible state');
    h.media.gesture(() => h.$('.spmInsightListen').click());
    assert.equal(h.media.plays.length, 2, 'The first retry must actually play, not just clear a stale preparing flag');
    assert.equal(h.media.plays[1].inGesture, true);
    assert.equal(h.media.plays[1].src, h.media.plays[0].src);
    await settle();
    assert.equal(h.$('.spmRefresh'), host);
    assert.equal(h.$('.spmInsightListen').getAttribute('aria-pressed'), 'true');
    assert.equal(h.advanced(), 3);
    assert.equal(h.voices.length, 0);
  } finally { h.close(); }
});

test('source errors allow retry or manual Continue without advancing or switching voices', async () => {
  const h = harness();
  try {
    h.media.outcomes.push('NotSupportedError');
    h.openFirst(); await settle();
    assert.equal(h.advanced(), 3);
    assert.ok(h.$('.spmPosterState').textContent.trim());
    assert.equal(h.$('.spmInsightListen').getAttribute('aria-pressed'), 'false');
    h.media.gesture(() => h.$('.spmPosterPlay').click());
    await settle();
    assert.equal(h.media.plays.length, 2);
    assert.equal(h.media.plays[1].media.error, null, 'Retry must reset a failed source through the media load algorithm');
    assert.equal(h.$('.spmInsightListen').getAttribute('aria-pressed'), 'true');
    h.media.error(h.media.plays[1].media); await settle();
    assert.equal(h.advanced(), 3);
    assert.equal(h.$('.spmInsightListen').getAttribute('aria-pressed'), 'false');
    assert.equal(h.voices.length, 0);
    h.continue(); assert.equal(h.advanced(), 4);
  } finally { h.close(); }
});

test('restoring an open insight without a gesture keeps its draft pending if autoplay is blocked', async () => {
  const h = harness();
  try {
    h.media.outcomes.push('NotAllowedError');
    h.flow.restore({ version: 1, answered: ['one', 'two', 'three', 'four'], seen: [] });
    let resumed = 0;
    h.flow.advance('four', () => { resumed++; });
    assert.equal(h.media.plays.length, 1);
    assert.equal(h.media.plays[0].inGesture, false, 'A document reload is not a persisted audio permission');
    await settle();
    assert.equal(h.$('.spmPosterWrap').dataset.insight, '1');
    assert.equal(resumed, 0);
    assert.deepEqual(Array.from(h.flow.snapshot().answered), ['one', 'two', 'three', 'four']);
    assert.deepEqual(Array.from(h.flow.snapshot().seen), []);
    h.media.gesture(() => h.$('.spmInsightListen').click());
    await settle();
    assert.equal(h.media.plays.length, 2);
    assert.equal(resumed, 0);
    h.continue(); assert.equal(resumed, 1);
  } finally { h.close(); }
});

test('reset and a late play promise cannot revive audio, mutate the next insight, or invoke an old continuation', async () => {
  for (const result of ['resolve', 'reject']) {
    const h = harness();
    try {
      h.media.outcomes.push('pending');
      h.openFirst();
      const oldAttempt = h.media.plays[0], oldButton = h.$('.spmPosterContinue');
      h.flow.reset();
      assert.equal(oldAttempt.media.paused, true);
      assert.ok(h.media.pauses.includes(oldAttempt.media));
      assert.equal(h.advanced(), 3);
      assert.equal(h.$('.spmRefresh'), null);
      oldButton.click();
      assert.equal(h.advanced(), 3);
      h.media.gesture(() => h.w.SPM_INSIGHTS_PREVIEW.open(2));
      await settle();
      h.media.gesture(() => h.$('.spmInsightListen').click());
      assert.equal(h.$('.spmInsightListen').getAttribute('aria-pressed'), 'false');
      const nextHost = h.$('.spmRefresh'), nextText = h.$('.spmPosterState').textContent;
      if (result === 'resolve') oldAttempt.resolve();
      else oldAttempt.reject(new h.w.DOMException('Old play interrupted', 'AbortError'));
      await settle();
      assert.equal(h.$('.spmRefresh'), nextHost);
      assert.equal(h.$('.spmPosterWrap').dataset.insight, '2');
      assert.equal(h.$('.spmPosterState').textContent, nextText, 'An obsolete promise cannot overwrite the current player state');
      assert.equal(h.$('.spmInsightListen').getAttribute('aria-pressed'), 'false', 'An old resolution cannot mark the stopped recording as playing');
      assert.equal(h.advanced(), 3);
      h.$('.spmPosterContinue').dispatchEvent(new h.w.KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
      assert.equal(h.$('.spmRefresh'), null);
      assert.equal(oldAttempt.media.paused, true);
    } finally { h.close(); }
  }
});
