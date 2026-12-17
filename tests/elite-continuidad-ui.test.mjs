import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { startContinuity } from '../premium-v2/elite/continuidad.mjs';
function setup(options = {}) {
  const elements = {}, calls = [], events = {};
  let custom;
  function node(id) {
    return elements[id] ??= {
      value:'', focus(){}, querySelector(){}, replaceChildren(){},
      addEventListener(name,cb){ this[name] = () => cb({preventDefault(){}}); }
    };
  }
  const dom = {getElementById:node, body:{classList:{toggle(){}}}};
  const win = {scrollTo(){}, addEventListener(name,cb){events[name]=cb;},
    async fetch(url, init) {
      assert.equal(url,'/api/spm-elite-training');
      assert.equal(init.credentials,'same-origin');
      assert.equal(init.cache,'no-store');
      const b = JSON.parse(init.body);
      calls.push(b);
      const op = b.op.replace(/^continuity-/,'');
      if(options.fail===op) return Response.json({error:options.error??'denied'},{status:403});
      if(op==='check') return Response.json(options.active?{state:'active'}:{state:'eligible',proof:'login-proof'});
      if(op==='submit') return Response.json({report:{kind:'initial',status:'ready',
        safety:{level:options.urgent?'urgent':'none'},nextStep:{enabled:true}},
        assessmentId:'new',claimProof:'claim-proof'});
      if(op==='claim') return Response.json({state:'active'});
      if(op==='cancel') return Response.json({state:'cancelled'});
      throw Error('Unexpected operation');
    }};
  const mount = { destroy(){} };
  startContinuity(win,dom,(_,args)=>{custom=args;return mount;},()=>mount);
  async function check() {
    node('account').value='test@example.invalid';node('password').value='fictitious';
    await node('verify').submit();
    assert.equal(node('password').value,'');
  }
  async function report() {
    assert.equal(custom.storage,null);
    const data={op:'submit',motives:['desire'],answers:{x:1},consent:true};
    await assert.rejects(custom.fetch('/api/spm-elite-assessment',{body:JSON.stringify({...data,consent:false})}));
    await custom.fetch('/api/spm-elite-assessment',{body:JSON.stringify(data)});
    custom.navigate();
  }
  return {node,check,report,events,calls};
}
test('No claim before a fresh assessment and both affirmative actions',async()=>{
  const {node,check,report,calls}=setup();
  await check();
  await node('confirm').submit();
  await report();
  assert.equal(node('confirm').hidden,false);
  await node('confirm').submit();
  assert.deepEqual(calls.map(b=>b.op),['continuity-check','continuity-submit']);
  node('agree').checked=true;
  await Promise.all([node('confirm').submit(),node('confirm').submit()]);
  assert.deepEqual(calls[2],{op:'continuity-claim',proof:'login-proof',claimProof:'claim-proof',assessmentId:'new',consent:true});
  assert.equal(calls.length,3);
  assert.equal(node('ready').hidden,false);
  assert.equal(node('agree').checked,false);
});
test('Urgency keeps guidance visible and never offers activation',async()=>{
  const {node,check,report,calls}=setup({urgent:true});
  await check(); await report();
  assert.equal(node('summary').hidden,false);assert.equal(node('confirm').hidden,true);
  node('agree').checked=true;await node('confirm').submit();
  assert.equal(calls.length,2);
});
test('Cancel and back navigation clear the assessment and decline stale claims',async()=>{
  for(const mode of ['cancel','pagehide']){
    const {node,check,report,calls,events}=setup();
    await check(); await report();
    if(mode==='cancel')await node('cancel').click();else events.pagehide();
    assert.equal(node('access').hidden,false);
    node('agree').checked=true; await node('confirm').submit();
    assert.equal(calls.at(-1).op,mode==='cancel'?'continuity-cancel':'continuity-submit');
  }
});
test('Existing access bypasses assessment, and denied logins and expired sessions fail closed',async()=>{
  for(const options of [{active:true},{fail:'check'},{fail:'submit',error:'expired'},{fail:'claim',error:'expired'}]){
    const {node,check,report}=setup(options);
    await check();
    if(['claim','submit'].includes(options.fail))await report();
    if(options.fail==='claim'){node('agree').checked=true;await node('confirm').submit();}
    assert.equal(node(options.active?'ready':'access').hidden,false);
    assert.equal(node('assessment').hidden,true);
  }
});
test('Entry points offer prior access before charging, with no storage or payment in continuity',()=>{
  const read=path=>readFileSync(new URL('../'+path,import.meta.url),'utf8');
  const pay=read('elite/index.html');
  assert.match(pay,/continuidad\.html[\s\S]+id="buy"/);
  for(const p of ['landing.html','index.html']) assert.match(read('premium-v2/elite/'+p),/continuidad\.html/);
  for(const ext of ['mjs','html'])assert.doesNotMatch(read('premium-v2/elite/continuidad.'+ext),/localStorage|sessionStorage|\.cookie|checkout|wompi/i);
});
