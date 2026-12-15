import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { createRequire } from 'node:module';
import { mountAssessment, ELITE_DRAFT_KEY, ELITE_API, MOTIVE_DEFINITIONS } from '../premium-v2/elite/assessment.mjs';
const require = createRequire(import.meta.url);
const { JSDOM } = require('jsdom');
const policy = require('../premium-v2/assessment-policy.js');
const read = path => fs.readFileSync(new URL('../' + path, import.meta.url), 'utf8');
const context = { window: {}, document: { addEventListener() {} }, setTimeout() {} };
vm.runInNewContext(read('premium-v2/engine.js'), context);
vm.runInNewContext(read('premium-v2/health-intake-v2.js'), context);
const assessment = JSON.parse(JSON.stringify(context.window.ENGINE.assessment));
const settle = () => new Promise(resolve => setImmediate(resolve));
const copy = value => JSON.parse(JSON.stringify(value));

function harness({draft = null} = {}) {
  const dom = new JSDOM(read('premium-v2/elite/evaluacion.html'), {
    url:'https://example.test/premium-v2/elite/evaluacion.html',
    runScripts:'outside-only', pretendToBeVisual:true
  });
  const w=dom.window, $=selector=>w.document.querySelector(selector);
  const starts=[], pauses=[], requests=[], navigations=[],scrolls=[],states=new WeakMap();
  const mediaState=node => { if(!states.has(node)) states.set(node,{paused:true}); return states.get(node); };
  Object.defineProperty(w.HTMLMediaElement.prototype,'paused',{configurable:true,get(){return mediaState(this).paused;}});
  w.HTMLMediaElement.prototype.load=function(){mediaState(this).paused=true;};
  w.HTMLMediaElement.prototype.pause=function(){mediaState(this).paused=true;pauses.push(this);};
  let inNext=false;
  w.HTMLMediaElement.prototype.play=function(){
    mediaState(this).paused=false;starts.push({src:this.src,media:this,inNext});
    this.dispatchEvent(new w.Event('playing'));return Promise.resolve();
  };
  w.scrollTo=options=>scrolls.push(options);
  w.eval(read('premium-v2/elite/elite-insights-v2.js'));
  assert.ok(w.SPM_ELITE_INSIGHTS, 'The Elite-only controller must be present before assessment mounts.');
  if(draft)w.sessionStorage.setItem(ELITE_DRAFT_KEY,JSON.stringify(draft));
  const controller=mountAssessment($('[data-elite-assessment]'),{
    assessment,policy:{...policy,score(){throw Error('No client-side clinical scoring allowed');}},
    fetch:async(url,init)=>{requests.push({url,init});return {ok:true,status:201,json:async()=>({assessmentId:'synthetic-assessment',report:{kind:'initial'}})};},
    navigate:url=>navigations.push(url),
  });
  const submit=()=>{const form=$('form'); assert.ok(form);inNext=true;
    try{form.dispatchEvent(new w.Event('submit',{bubbles:true,cancelable:true}));}
    finally{inNext=false;}
  };
  const start=(motives=['confidence'])=>{
    submit();assert.equal(controller.getState().stage,'age');
    $('[data-age="1"]').click();
    for(const motive of motives){const element=$('[name="motive"][value="'+motive+'"]');assert.ok(element,motive);element.click();}
    submit();assert.equal(controller.getState().stage,'question');
  };
  const answer=(value)=>{
    const q=assessment.questions.find(q=>q.id===controller.getState().questionId);
    assert.ok(q,'Expected known question');
    if(q.type==='text'){const el=$('textarea');el.value=value??'Prueba ficticia de salud';el.dispatchEvent(new w.Event('input',{bubbles:true}));}
    else{
      const pos=value!==undefined?q.type==='boolean'?(value?0:1):q.type.startsWith('scale5')?value-1:q.options.findIndex(option=>option.value===value):q.type==='boolean'?1:q.type.startsWith('scale5')?2:0;
      const option=$('[name="answer"][value="'+pos+'"]');assert.ok(option,q.id);option.click();
    }
    return q;
  };
  const overlay=()=>$('.spmEliteInsightOverlay');
  const closeInsight=()=>{assert.ok(overlay());overlay().querySelector('.spmEliteInsightContinue').click();};
  const snapshot=()=>copy(w.SPM_ELITE_INSIGHTS.snapshot());
  const draftNow=()=>JSON.parse(w.sessionStorage.getItem(ELITE_DRAFT_KEY));
  const complete=()=>{let safety=0;while(controller.getState().stage==='question'){assert.ok(++safety<80,'Assessment must finish');answer();submit();if(overlay())closeInsight();}};
  return {w,$,controller,starts,pauses,requests,navigations,scrolls,submit,start,answer,overlay,closeInsight,snapshot,draftNow,complete,
    close(){controller.destroy();dom.window.close();}
  };
}

test('full six-area Elite intake distributes eight human insights up to final answer and keeps submission server-side',async()=>{
  const h=harness();
  try{
    h.start(MOTIVE_DEFINITIONS.map(([key])=>key));
    h.submit();
    assert.equal(h.overlay(),null,'Empty answer must never advance');
    const opened=[]; let answered=0;
    while(h.controller.getState().stage==='question'){
      const question=h.answer(h.controller.getState().questionId==='h_meds'?true:undefined);
      h.submit();answered++;assert.ok(answered<=53);
      if(h.overlay()){
        const title=h.overlay().querySelector('.spmEliteInsightTitle').textContent;
        const n=h.w.SPM_ELITE_INSIGHTS_PREVIEW.cards.find(x=>x.title===title).n;
        opened.push({n,at:answered});
        assert.equal(h.controller.getState().questionId,question.id);
        assert.equal(h.controller.getState().insightPending,true);
        assert.equal(h.$('[data-elite-assessment]').inert,true);
        assert.equal(h.draftNow().insightQuestionId,question.id);
        assert.ok(h.draftNow().insights.answered.includes(question.id));
        assert.equal(h.draftNow().insights.seen.includes(n),false);
        assert.match(h.starts.at(-1).src,/\/premium-v2\/elite\/assets\/insights\/elite-insight-\d+-deep\.mp3$/);
        assert.equal(h.starts.at(-1).inNext,true);
        if(n===1){
          h.overlay().querySelector('.spmEliteInsightImage').click();
          assert.equal(h.controller.getState().insightPending,true);
          h.overlay().querySelector('.spmEliteInsightListen').click();
          assert.equal(h.starts[0].media.paused,true);
          h.overlay().querySelector('.spmEliteInsightListen').click();
          assert.equal(h.starts.length,2);
          assert.equal(h.controller.getState().questionId,question.id);
        }
        h.closeInsight();
        assert.ok(h.draftNow().insights.seen.includes(n));
        assert.equal(h.$('[data-elite-assessment]').inert,false);
      }
      assert.equal(h.scrolls.at(-1).top,0);
    }
    assert.deepEqual(opened.map(x=>x.n),[1,2,3,4,5,6,7,8]);
    assert.equal(opened.at(-1).at,answered,'Final insight must wait for all conditional questions');
    assert.ok(answered>40,'Six-area case with health follow-ups must be long');
    assert.equal(h.controller.getState().stage,'review');
    assert.equal(h.requests.length,0);
    h.submit();assert.equal(h.requests.length,0,'Explicit consent still required');
    h.$('[name="consent"]').click();h.submit();await settle();
    assert.equal(h.requests.length,1);assert.equal(h.requests[0].url,ELITE_API);
    assert.equal(h.requests[0].init.credentials,'same-origin');
    const data=JSON.parse(h.requests[0].init.body);
    assert.deepEqual(Object.keys(data).sort(),['answers','consent','motives','op']);
    assert.equal(policy.missing(assessment.questions,data.motives,data.answers).length,0);
    assert.deepEqual(h.navigations,['./landing.html']);
  }finally{h.close();}
});

test('pending Elite insight is restored after reload, without losing responses or duplicate repeat',()=>{
  const first=harness();let saved,pendingId;
  try{
    first.start(['confidence']);
    for(let i=0;i<20&&!first.overlay();i++){first.answer();first.submit();}
    assert.ok(first.overlay());
    pendingId=first.controller.getState().questionId;
    saved=first.draftNow();
    assert.equal(saved.insightQuestionId,pendingId);
    assert.deepEqual(saved.insights.seen,[]);
    first.controller.destroy();
    assert.equal(first.overlay(),null);
    assert.deepEqual(first.draftNow(),saved);
  }finally{first.close();}
  const resumed=harness({draft:saved});
  try{
    assert.ok(resumed.overlay(),'Pending insight must reopen after session restore');
    assert.equal(resumed.controller.getState().questionId,pendingId);
    assert.deepEqual(resumed.controller.getState().answers,saved.answers);
    assert.match(resumed.starts[0].src,/elite-insight-01-deep\.mp3$/);
    resumed.closeInsight();
    const after=resumed.controller.getState().questionId;
    assert.notEqual(after,pendingId);
    assert.deepEqual(resumed.snapshot().seen,[1]);
    resumed.$('[data-action="back"]').click();
    assert.equal(resumed.controller.getState().questionId,pendingId);
    resumed.submit();
    assert.equal(resumed.controller.getState().questionId,after);
    assert.equal(resumed.overlay(),null);
  }finally{resumed.close();}
});

test('Elite edit, motive changes and reset never open obsolete interstitials',()=>{
  const h=harness();
  try{
    h.start(['erection','confidence']);h.complete();
    const seen=h.snapshot().seen;
    assert.ok(seen.includes(8));
    h.$('[data-edit-question="e_firm"]').click();h.answer(5);h.submit();
    assert.equal(h.controller.getState().stage,'review');
    assert.equal(h.controller.getState().answers.e_firm,5);
    assert.equal(h.overlay(),null);
    h.$('[data-action="motives"]').click();
    h.$('[name="motive"][value="confidence"]').click();
    assert.ok(!Object.keys(h.controller.getState().answers).some(k=>k.startsWith('c_')));
    h.submit();assert.equal(h.controller.getState().stage,'review');
    assert.equal(h.requests.length,0);
  }finally{h.close();}
  const c=harness();
  try{
    c.start(['desire']);
    for(let n=1;n<=18&&!c.overlay();n++){c.answer();c.submit();}
    const audio=c.starts.at(-1)?.media,oldContinue=c.overlay()?.querySelector('.spmEliteInsightContinue');
    assert.ok(oldContinue,'Expected an interstitial before end of short assessment');
    c.$('[data-action="clear"]').click();
    assert.equal(c.controller.getState().stage,'intro');
    assert.equal(c.overlay(),null);
    assert.ok(c.pauses.includes(audio));
    assert.deepEqual(c.snapshot(),{version:1,answered:[],seen:[]});
    oldContinue.click();assert.equal(c.controller.getState().stage,'intro');
  }finally{c.close();}
});

test('legacy drafts preserve their valid answers, but no old four-card audio is required',()=>{
 const motives=['confidence'],answers={};
 for(const q of policy.queue(assessment.questions,motives)){
  if(!policy.visible(q,answers))continue;
  answers[q.id]=q.type==='boolean'?false:q.type==='text'?'Ficticio':q.type.startsWith('scale5')?3:q.options[0].value;
 }
 const draft={version:1,adult:true,motives,answers,stage:'question',questionId:'l_energy'};
 const h=harness({draft});
 try{
  assert.deepEqual(h.controller.getState().answers,answers);
  assert.equal(h.controller.getState().questionId,'l_energy');
  assert.equal(h.overlay(),null);
  assert.deepEqual(h.snapshot(),{version:1,answered:[],seen:[]});
  h.submit();
  assert.ok(h.overlay(), 'A completed old draft receives the final insight on its last validated Next');
  assert.equal(h.controller.getState().stage,'question', 'The final insight must not advance automatically');
  assert.match(h.overlay().querySelector('.spmEliteInsightTitle').textContent,/Ahora puedes avanzar con dirección/);
  h.closeInsight();
  assert.equal(h.controller.getState().stage,'review');
  assert.deepEqual(h.snapshot().seen,[8]);
 }finally{h.close();}
});

test('shared original four-image script remains available for its unrelated consumers',()=>{
 const s=read('premium-v2/evaluation-refresh-v1.js');
 assert.match(s,/assets\/insights\/insight-1-es\.png/);
 assert.match(s,/assets\/insights\/insight-4-es\.png/);
 const html=read('premium-v2/elite/evaluacion.html');
 assert.doesNotMatch(html,/evaluation-refresh-v1\.js/);
 assert.match(html,/elite-insights-v2\.js/);
});
