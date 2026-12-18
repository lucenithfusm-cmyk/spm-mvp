import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID, createHash } from 'node:crypto';
import { origin } from '../lib/elite-journey.mjs';
import { GET, POST } from '../api/spm-elite-journey.mjs';
import { POST as assessment } from '../api/spm-elite-assessment.mjs';
import { POST as checkout } from '../api/spm-elite-checkout.mjs';

const ids = { visitor:randomUUID(),journey:randomUUID(),source:'tiktok_paid' };
const event = { ...ids,stage:'q2',position:7 };
const request = (body,h={}) => new Request(origin+'/api/spm-elite-journey', {
  method:'POST',headers:{origin,'content-type':'application/json',...h},body:JSON.stringify(body)
});
const setup = t => {
  const before = globalThis.fetch;
  const env = { VERCEL_ENV:'production',SPM_ELITE_ENABLED:'true',SPM_ELITE_METRICS_KEY:'a'.repeat(64),SPM_ELITE_PORTAL_SECRET:'b'.repeat(64) };
  for (const key in env) {
    const old=process.env[key];
    t.after(()=>{if(old===undefined) delete process.env[key];else process.env[key]=old});
    process.env[key]=env[key];
  }
  t.after(()=>{globalThis.fetch=before});
  const sent=[];
  globalThis.fetch=async(url,opts)=>{
    if(url.endsWith('/rpc/spm_elite_journey_write_v1')) {
      assert.equal(opts.headers['X-SPM-Measure-Key'],env.SPM_ELITE_METRICS_KEY);
      assert.equal(opts.headers.cookie,undefined);
      sent.push(JSON.parse(opts.body).p_event);
      return Response.json(true);
    }
    if (url.endsWith('spm-elite-assessment')) {
      const body = JSON.parse(opts.body);
      assert.ok(!opts.body.includes(ids.visitor) && !opts.body.includes(ids.journey));
      if (body.op==='submit' && !body.consent) return Response.json({error:'invalid'},{status:422});
      return Response.json({report:'private'}, {status:body.op==='submit'?201:200});
    }
    if(url.endsWith('spm-elite-checkout')){
      const query=new URLSearchParams({'public-key':'pub_prod_EXAMPLE',currency:'COP','amount-in-cents':'19300000',
        reference:'SPM-ELITE-20261218-1234567890ABCDEF','signature:integrity':'a'.repeat(64),'redirect-url':origin+'/elite/'});
      return Response.json({url:'https://checkout.wompi.co/p/?'+query,amountInCents:19300000,currency:'COP',product:'SPM-ELITE'});
    }
    throw Error('unexpected request');
  };
  return sent;
};
test('public events are strictly minimized, signed and never report completion or payment',async t=>{
  const sent=setup(t);
  assert.equal((await POST(request(event))).status,204);
  assert.equal((await POST(request(event))).status,204);
  assert.deepEqual(sent[0],sent[1]);
  assert.equal(sent[0].position,7);
  assert.equal(sent[0].source,ids.source);
  assert.doesNotMatch(JSON.stringify(sent),new RegExp(ids.visitor+'|'+ids.journey));
  for(const stage of ['complete','report','intent','checkout','paid','check']) assert.equal((await POST(request({...ids,stage}))).status,400);
  for(const patch of [{source:'tiktok'},{answers:[]},{url:origin},{position:0},{visitor:'not-an-id'},{stage:'entry'}])
    assert.equal((await POST(request({...event,...patch}))).status,400);
  assert.equal((await POST(request(event,{origin:'https://other.invalid'}))).status,403);
  assert.equal((await POST(request(event,{'sec-gpc':'1'}))).status,204);
  assert.equal((await POST(request(event,{'user-agent':'TikTokBot'}))).status,204);
  assert.equal((await POST(request('a'.repeat(500)))).status,413);
  assert.equal(sent.length,2);
  assert.equal((await GET(new Request(origin))).status,204);
  assert.deepEqual(sent[2],{stage:'check'});
  process.env.VERCEL_ENV='preview';
  assert.equal((await POST(request(event))).status,404);
});
test('only accepted submissions link to the same pre-report and validated order, no responses or tokens sent',async t=>{
  const sent=setup(t);
  const header={'X-SPM-Journey':JSON.stringify(ids)};
  const payload={op:'submit',consent:true,answers:{private:'never forward this'},motives:[]};
  assert.equal((await assessment(request({...payload,consent:false},header))).status,422);
  assert.equal(sent.length,0);
  const res=await assessment(request(payload,header));
  assert.equal(res.status,201);
  const cookie=res.headers.get('set-cookie').split(';')[0];
  const token=cookie.split('=')[1];
  for(const op of ['preview','checkout']) assert.equal((await assessment(request({op},{cookie}))).status,200);
  assert.equal((await checkout(request({op:'buy'},{cookie}))).status,200);
  assert.deepEqual(sent.map(e=>e.stage),['complete','report','intent','checkout']);
  assert.equal(new Set(sent.map(e=>e.link)).size,1);
  assert.equal(sent[3].order,createHash('sha256').update('SPM-ELITE-20261218-1234567890ABCDEF').digest('hex'));
  assert.doesNotMatch(JSON.stringify(sent),new RegExp(token+'|SPM-ELITE-|private|answers|motives|never forward this|'+ids.journey));
  const mock=globalThis.fetch;
  globalThis.fetch=async(url,opts)=>{ if(url.includes('/rpc/')) throw Error('metrics unavailable'); return mock(url,opts); };
  assert.equal((await assessment(request(payload,header))).status,201);
  assert.equal((await checkout(request({op:'buy'},{cookie}))).status,200);
  assert.equal((await POST(request(event))).status,503);
});
