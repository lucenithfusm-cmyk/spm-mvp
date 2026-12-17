'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { JSDOM } = require('jsdom');
const root = path.join(__dirname, '..');
const read = p => fs.readFileSync(path.join(root, p), 'utf8');
const source = read('premium-v2/elite/elite-insights-v2.js');

function harness() {
  const dom = new JSDOM('<html lang="es"><head></head><body><main id="assessment"></main></body></html>', {
    url: 'https://example.test/premium-v2/elite/insights-review.html',
    runScripts: 'outside-only', pretendToBeVisual: true
  });
  const w = dom.window, states = new WeakMap(), starts = [];
  let inNext = false;
  function state(media) {
    if (!states.has(media)) states.set(media, {paused: true});
    return states.get(media);
  }
  Object.defineProperty(w.HTMLMediaElement.prototype, 'paused', {
    configurable: true, get() { return state(this).paused; }
  });
  w.HTMLMediaElement.prototype.load = function() { state(this).paused = true; };
  w.HTMLMediaElement.prototype.pause = function() { state(this).paused = true; };
  w.HTMLMediaElement.prototype.play = function() {
    state(this).paused = false;
    starts.push({url: this.src, inNext, media:this});
    this.dispatchEvent(new w.Event('playing'));
    return Promise.resolve();
  };
  w.eval(source);
  const flow = w.SPM_ELITE_INSIGHTS;
  const $ = q => w.document.querySelector(q);
  const respond = (id, total, position, isLast=false, editing=false) => {
    let completed = false;
    inNext = true;
    try { flow.advance(id, () => {completed=true;}, {total,position,isLast,editing}); }
    finally { inNext=false; }
    const overlay = $('.spmEliteInsightOverlay');
    return {overlay, completed, continue() {
      if(overlay) overlay.querySelector('.spmEliteInsightContinue').click();
      assert.equal(completed,true);
    }};
  };
  return {w,$,flow,starts,respond,close:()=>{flow.reset(); dom.window.close()}};
}
test('the two real Elite entry pages opt into the independent eight-insight controller',()=>{
  for(const p of ['evaluacion.html','evaluacion-review.html']){
    const html=read('premium-v2/elite/'+p);
    const {document}=new JSDOM(html).window;
    const scripts=[...document.scripts].map(el=>el.getAttribute('src'));
    assert.deepEqual(scripts.slice(-3),[
      './pausas/film.js?v=elite16final','./pausas/elite-insights-v2.js?v=elite16final','./assessment.mjs?v=elite16final'
    ]);
    assert.equal(scripts.filter(src=>src.includes('elite-insights-v2.js')).length,1);
    assert.ok(document.querySelector('link[href="./pausas/elite-insights-v2.css?v=elite16final"]'));
    assert.equal(document.body.dataset.eliteMode,p==='evaluacion.html'?'live':'review');
    assert.doesNotMatch(html,/evaluation-refresh-v1\.js|spm-insight-audio-v1\.js/);
  }
  const assessment=read('premium-v2/elite/assessment.mjs');
  assert.match(assessment,/SPM_ELITE_INSIGHTS/);
  assert.doesNotMatch(assessment,/Preguntas según las áreas que elegiste/);
  assert.doesNotMatch(assessment,/Pregunta \$\{index \+ 1\} de \$\{questions\.length\}/);
});
test('full 42-answer assessment displays all eight insights, culminating at the last answer',async()=>{
  const h=harness();
  try {
    const opened=[];
    for(let i=1;i<=42;i++){
      const result=h.respond('full-'+i,42,i,i===42);
      if(result.overlay){
        const card=result.overlay.querySelector('.spmEliteInsightTitle').textContent;
        const number=h.w.SPM_ELITE_INSIGHTS_PREVIEW.cards.find(x=>x.title===card).n;
        opened.push({number,at:i});
        assert.equal(result.completed,false, 'The insight interrupts, never advances automatically');
        assert.equal(h.starts.at(-1).inNext,true, 'Recorded MP3 playback starts synchronously inside Next gesture');
        assert.match(h.starts.at(-1).url, /\/premium-v2\/elite\/assets\/insights\/elite-insight-\d+-deep\.mp3$/);
        assert.match(result.overlay.querySelector('.spmEliteInsightImage').src, /\/premium-v2\/elite\/assets\/insights\/elite-insight-\d+\.png$/);
        assert.ok(result.overlay.querySelector('.spmEliteInsightLine').textContent.trim());
        result.overlay.querySelector('.spmEliteInsightImage').click();
        assert.equal(result.completed,false,'Tapping image must never submit the answer');
        result.continue();
        assert.equal(h.$('.spmEliteInsightOverlay'),null);
      } else result.continue();
    }
    assert.deepEqual(opened.map(x=>x.number),[1,2,3,4,5,6,7,8]);
    assert.equal(opened.at(-1).at,42);
    assert.ok(opened.at(-2).at>=35);
    assert.equal(new Set(h.starts.map(x=>x.media)).size,1,'Audio element reused for all eight');
    assert.deepEqual(Array.from(h.flow.snapshot().seen),[1,2,3,4,5,6,7,8]);
  } finally { h.close(); }
});
test('short and conditional questionnaires adapt without early final insight',()=>{
  for(const expected of [
    {count:12, cards:[1,2,5,8]},
    {count:28, cards:[1,2,3,4,6,8]},
    {count:34, cards:[1,2,3,4,5,6,8]},
    {count:48, cards:[1,2,3,4,5,6,7,8]},
  ]){
    const h=harness();
    try{
      const seen=[];
      for(let i=1;i<=expected.count;i++){
        const r=h.respond('answer-'+i,expected.count,i,i===expected.count);
        if(r.overlay){
          const title=r.overlay.querySelector('.spmEliteInsightTitle').textContent;
          seen.push(h.w.SPM_ELITE_INSIGHTS_PREVIEW.cards.find(x=>x.title===title).n);
        }
        r.continue();
      }
      assert.deepEqual(seen,expected.cards);
    }finally{h.close()}
  }
});
test('restored drafts avoid repetitions and replay Never advances by itself',()=>{
  const h=harness();
  try{
    h.flow.restore({version:1,answered:['a','b','c','d','e','f'],seen:[1]});
    const opened=h.respond('g',42,7,false);
    assert.equal(opened.completed,true);
    assert.deepEqual(Array.from(h.flow.snapshot().seen),[1]);
    // An explicit preview lets the reviewer hear the recording without advancing.
    h.w.SPM_ELITE_INSIGHTS_PREVIEW.open(4);
    const overlay=h.$('.spmEliteInsightOverlay');
    assert.ok(overlay);
    overlay.querySelector('.spmEliteInsightListen').click();
    assert.ok(overlay.isConnected);
    assert.deepEqual(Array.from(h.flow.snapshot().seen),[1]);
    h.w.SPM_ELITE_INSIGHTS_PREVIEW.close();
    assert.equal(h.$('.spmEliteInsightOverlay'),null);
  } finally{h.close()}
});

test('approved cinematic pauses adapt to 62 questionnaire lengths and complete only once',()=>{
  const {plan,controller}=require('../premium-v2/elite/pausas/elite-insights-v2.js');
  for(let total=3;total<=64;total++){
    const expected=total>=40?[1,2,3,4,5,6,7,8]:total>=32?[1,2,3,4,5,6,8]:
      total>=24?[1,2,3,4,6,8]:total>=16?[1,2,3,5,8]:[1,2,5,8];
    assert.deepEqual(plan(total),expected);
    const shown=[];
    let pending=null,done=0;
    const flow=controller((n,progress,finish)=>{
      shown.push(n);pending=finish;
      assert.equal(progress,(done+1)/total);
      assert.equal(n===8,done===total-1);
    },()=>{},()=>{});
    for(let i=1;i<=total;i++){
      const ctx={total,position:i,isLast:i===total};
      const advance=()=>flow.advance('q'+i,()=>done++,ctx);
      advance();
      if(pending){
        advance();
        assert.equal(done,i-1);
        pending();pending();pending=null;
      }
      assert.equal(done,i);
    }
    assert.deepEqual(shown,total===3?[1,2,8]:expected);
    assert.deepEqual(flow.snapshot().seen,shown);
    assert.equal(flow.snapshot().answered.length,total);
  }
});
