import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import { JSDOM } from 'jsdom';
import { mountAssessment, postEliteOperation, ELITE_DRAFT_KEY } from '../premium-v2/elite/assessment.mjs';

const read = name => readFileSync(new URL('../premium-v2/elite/' + name, import.meta.url), 'utf8');
const html = read('evaluacion.html'), script = read('journey.js');
const base = 'https://spm-premium-staging.vercel.app/premium-v2/elite/evaluacion.html';
const settle = () => new Promise(resolve => setImmediate(resolve));
function page(params = '', setup, referrer) {
  const { window } = new JSDOM(html, { runScripts:'outside-only', url:base + params, referrer });
  const root = window.document.querySelector('[data-elite-assessment]'), calls = [];
  Object.defineProperty(window, 'crypto', { value: { randomUUID } });
  window.scrollTo = () => {};
  window.fetch = async (url, init) => { calls.push({ url, init, body: JSON.parse(init.body) }); return {status:204}; };
  root.dataset.eliteStage = 'intro';
  setup?.(window);
  window.eval(script);
  return { window, calls, root };
}

test('coarse stages alone reach first-party metrics; same IDs on live submit and no other operation', async () => {
  const { window, root, calls } = page('?utm_source=tiktok&utm_medium=paid_social&ttclid=private&utm_content=private');
  assert.ok(window.document.querySelector('script[src^="./journey.js"]'));
  for (const stage of ['intro', 'age', 'motives', 'question', 'review']) {
    root.dataset.eliteStage = stage;
    for (let i = 1; i <= (stage === 'question' ? 8 : 1); i++) {
      root.innerHTML = '<div data-question-id="private"><progress max="8" value="'+i+'"></progress>private</div>';
      await settle();
    }
  }
  assert.deepEqual(calls.map(x => x.body.stage), ['entry', 'start', 'goals', 'q1', 'q1', 'q2', 'q2', 'q3', 'q3', 'q4', 'q4', 'review']);
  assert.deepEqual(calls.filter(x => x.body.position).map(x => x.body.position), [1,2,3,4,5,6,7,8]);
  const meta = window.SPMEliteJourney.header();
  const ids = JSON.parse(meta);
  assert.equal(ids.source, 'tiktok_paid');
  assert.deepEqual(Object.keys(ids).sort(), ['journey','source','visitor']);
  for (const { url, init, body } of calls) {
    assert.equal(url, new URL(base).origin + '/api/spm-elite-journey');
    assert.equal(init.mode, 'cors');
    assert.equal(init.redirect, 'error');
    assert.equal(init.credentials, 'omit');
    assert.equal(init.referrerPolicy, 'no-referrer');
    const ordinal = /^q[1-4]$/.test(body.stage) ? {position: body.position} : {};
    assert.deepEqual(body, { ...ids, stage: body.stage, ...ordinal });
    assert.doesNotMatch(init.body, /private/);
  }
  for (const op of ['submit', 'preview', 'checkout']) {
    await postEliteOperation(async (url, init) => {
      assert.equal(init.headers['X-SPM-Journey'], op === 'submit' ? meta : undefined);
      assert.deepEqual(JSON.parse(init.body), { op });
      return {ok:true,json:async()=>({})};
    }, { op }, window.SPMEliteJourney);
  }
  window.close();
});

test('respects source tags, TikTok referrers, privacy controls, and separate review mode', () => {
  for (const [query, source, referrer] of [
    ['?utm_source=tiktok&utm_medium=organic_social','tiktok_profile'],
    ['?ttclid=hidden','tiktok_paid'],
    ['?utm_source=TikTok','tiktok_other'],
    ['', 'tiktok_other', 'https://www.tiktok.com/@spm.hombre'],
    ['', 'other', 'https://nottiktok.com/'],
    ['?utm_source=instagram', 'other']
  ]) {
    const { calls, window } = page(query, null, referrer);
    assert.equal(calls[0].body.source, source);
    window.close();
  }
  for (const setup of [
    w => Object.defineProperty(w.navigator, 'globalPrivacyControl', {value:true}),
    w => Object.defineProperty(w.navigator, 'doNotTrack', {value:'1'}),
    w => { w.document.body.dataset.eliteMode = 'review'; }
  ]) {
    const { window, calls } = page('', setup);
    assert.equal(calls.length, 0);
    assert.equal(window.SPMEliteJourney, undefined);
    assert.equal(window.localStorage.length, 0);
    window.close();
  }
});

test('reload reuses the journey; a successful assessment starts a new journey with the same visitor on return', async () => {
  const a = page('?utm_source=tiktok&utm_medium=paid_social');
  const restore = source => dest => {
    for (const store of ['localStorage','sessionStorage']) {
      for (const [key, value] of Object.entries(source[store])) dest[store].setItem(key, value);
    }
  };
  const b = page('', restore(a.window));
  assert.deepEqual(a.calls[0].body, b.calls[0].body);
  const { window, root } = b;
  window.sessionStorage.setItem(ELITE_DRAFT_KEY, JSON.stringify({version:1, adult:true, stage:'review', motives:['confidence'], answers:{}}));
  let submitted = false, navigated = false;
  mountAssessment(root, {
    assessment:{ questions:[{ id:'dummy' }] },
    policy:{motives:['confidence'], queue:()=>[], missing:()=>[]},
    fetch:async (url, init) => {
      submitted = init.headers['X-SPM-Journey'];
      return {ok:true,json:async()=>({report:{kind:'initial'}, assessmentId:'dummy'})};
    }, navigate:()=>{navigated = true;}
  });
  root.querySelector('[name=consent]').click();
  root.querySelector('form').dispatchEvent(new window.Event('submit', {bubbles:true,cancelable:true}));
  await settle();
  assert.equal(submitted, a.window.SPMEliteJourney.header());
  assert.equal(navigated, true);
  const c = page('', restore(b.window));
  assert.equal(c.calls[0].body.visitor, a.calls[0].body.visitor);
  assert.notEqual(c.calls[0].body.journey, a.calls[0].body.journey);
  for (const ctx of [a,b,c]) ctx.window.close();
});

test('counts a visible, mounted form only and reports button activation without MutationObserver', async () => {
  const {window,root,calls} = page('?utm_source=tiktok&utm_medium=paid_social', w => {
    delete w.document.querySelector('[data-elite-assessment]').dataset.eliteStage;
    Object.defineProperty(w.document,'visibilityState',{value:'hidden',configurable:true});
    w.MutationObserver = class { observe() {} };
  });
  assert.equal(calls.length,0);
  const controller = mountAssessment(root, {
    assessment:{ questions:[{ id:'dummy' }] },
    policy:{motives:['confidence'],queue:()=>[],missing:()=>[]}
  });
  assert.equal(calls.length,0);
  Object.defineProperty(window.document,'visibilityState',{value:'visible'});
  window.document.dispatchEvent(new window.Event('visibilitychange'));
  root.querySelector('.spmGuestButton').click();
  window.document.dispatchEvent(new window.Event('visibilitychange'));
  root.querySelector('[data-age="1"]').click();
  assert.deepEqual(calls.map(c=>c.body.stage),['entry','start','goals']);
  controller.destroy(); window.close();
});

test('retries transient start errors with the same identity and suppresses stale retries', async () => {
  const {window,root,calls} = page('?ttclid=ignored');
  const timers=[],sent=[];
  window.setTimeout = cb => timers.push(cb);
  window.fetch = async (_, init) => { sent.push(init.body); return {status:503}; };
  root.dataset.eliteStage = 'age'; window.SPMEliteJourney.progress();
  await settle(); assert.equal(timers.length,1);
  await timers.shift()();
  assert.equal(sent[1],sent[0]); assert.equal(JSON.parse(sent[1]).journey,calls[0].body.journey);
  assert.equal(JSON.parse(sent[1]).stage,'start');
  root.dataset.eliteStage = 'motives'; window.SPMEliteJourney.progress();
  await settle(); await timers.shift()();
  assert.deepEqual(sent.map(s=>JSON.parse(s).stage), ['start','start','goals']);
  window.SPMEliteJourney.finish(); await timers.shift()(); assert.equal(sent.length,3);
  window.close();
});
