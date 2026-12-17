// Offline only. No transaction, real credential, previous user or clinical content.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {POST} from '../api/spm-elite-training.mjs';
const origin='https://spm-premium-staging.vercel.app';
const id='10000000-0000-4111-8222-000000000001';
const login={op:'continuity-check',email:'buyer@example.invalid',password:'mock-only'};
const fake={access_token:'example.test.token',refresh_token:'refresh-test',expires_in:3600};
function harness(t,mode='eligible') {
  const jar=new Map(),calls=[];
  let digest;
  const previous={...process.env};
  Object.assign(process.env,{SPM_ELITE_ENABLED:'true',VERCEL_ENV:'production',SPM_ELITE_PORTAL_SECRET:'c'.repeat(64)});
  t.after(()=>{for(const k of ['SPM_ELITE_ENABLED','VERCEL_ENV','SPM_ELITE_PORTAL_SECRET']){
    if(previous[k]===undefined)delete process.env[k];else process.env[k]=previous[k];}});
  t.mock.method(globalThis,'fetch',async(url,options)=>{
    const path=new URL(url).pathname;
    calls.push(path);
    if(path==='/auth/v1/token')return Response.json(fake,{status:mode==='bad'?400:200});
    const headers=new Headers(options.headers);
    assert.equal(headers.get('x-spm-portal'),'c'.repeat(64));
    assert.match(headers.get('x-spm-bucket'),/^[a-f0-9]{64}$/);
    if(path==='/functions/v1/spm-elite-assessment'){
      const data=JSON.parse(options.body);
      assert.equal(data.consent,true);assert.equal(data.op,'submit');
      assert.match(data.browserHash,/^[a-f0-9]{64}$/);digest=data.browserHash;
      assert.equal(data.email,undefined);assert.equal(data.proof,undefined);
      return Response.json({assessmentId:id,report:{kind:'initial'},internal:'must-not-escape'});
    }
    assert.equal(path,'/functions/v1/spm-elite-continuidad');
    assert.equal(headers.get('authorization'),'Bearer '+fake.access_token);
    assert.equal(options.body,undefined);
    if(headers.get('x-spm-operation')==='check')return Response.json({result:mode},{status:mode==='denied'?403:mode==='rate'?429:200});
    assert.equal(headers.get('x-spm-operation'),'activate');
    assert.equal(headers.get('x-spm-digest'),digest);
    assert.equal(headers.get('x-spm-assessment'),id);
    return Response.json({result:'active'});
  });
  async function send(body,from=origin) {
    const response=await POST(new Request(origin+'/api/spm-elite-training',{method:'POST',
      headers:{'Content-Type':'application/json',origin:from,cookie:[...jar].map(([k,v])=>k+'='+v).join('; ')},body:JSON.stringify(body)}));
    for(const cookie of response.headers.getSetCookie()){
      assert.match(cookie,/; Path=\/; Secure; HttpOnly; SameSite=(?:Strict|Lax)/);
      const [key,v]=cookie.split(';')[0].split('=');
      if(v)jar.set(key,v);else jar.delete(key);
    }
    assert.match(response.headers.get('cache-control'),/no-store/);
    const raw=await response.text();
    assert.doesNotMatch(raw,/must-not-escape|refresh-test|example\.test\.token|browserHash/);
    return {status:response.status,...JSON.parse(raw)};
  }
  return {send,jar,calls};
}
const assess=proof=>({op:'continuity-submit',proof,motives:['wellbeing'],answers:{},consent:true});
const claim=(proof,r)=>({op:'continuity-claim',proof,consent:true,claimProof:r.claimProof,assessmentId:r.assessmentId});
test('fresh sign-in, new assessment and explicit confirmation, no checkout',async t=>{
  const {send,jar,calls}=harness(t);
  const {proof,state}=await send(login);
  assert.equal(state,'eligible');assert.ok(proof);assert.equal(jar.has('__Host-spm_elite_access'),false);
  const r=await send(assess(proof));assert.equal(r.report.kind,'initial');assert.equal(r.assessmentId,id);
  assert.equal(jar.has('__Host-spm_elite_assessment'),false);
  assert.equal((await send(claim(proof,r))).state,'active');
  assert.equal(jar.get('__Host-spm_elite_access'),fake.access_token);assert.equal(jar.size,2);
  assert.equal((await send(claim(proof,r))).status,401);
  assert.equal(calls.length,4);assert.ok(!calls.some(c=>/commerce|checkout|wompi/.test(c)));
});
test('old checkout cookie, other origin and unconfirmed attempts cannot activate',async t=>{
  const {send,jar,calls}=harness(t);jar.set('__Host-spm_elite_assessment','a'.repeat(64));
  assert.equal((await send(login,'https://example.invalid')).status,403);
  assert.equal((await send(assess('a'.repeat(64)))).status,401);assert.equal(calls.length,0);
  const {proof}=await send(login);
  assert.equal((await send({...assess(proof),consent:false})).status,400);
  assert.equal((await send(claim(proof,{claimProof:proof,assessmentId:id}))).status,401);
  const r=await send(assess(proof));const c=claim(proof,r);
  assert.equal((await send({...c,consent:false})).status,400);
  assert.equal((await send({...c,assessmentId:id.replace('1','2')})).status,401);
  assert.equal((await send({...c,claimProof:'0'.repeat(64)})).status,401);
  const next=await send(assess(proof));assert.notEqual(next.claimProof,r.claimProof);
  assert.equal((await send(c)).status,401);
  await send({op:'continuity-cancel'});assert.equal(jar.size,1);
  assert.equal((await send(claim(proof,next))).status,401);assert.equal(calls.length,4);
});
for (const [mode,status] of [['denied',403],['rate',429],['bad',401],['active',200]]) {
  test('broker response '+mode,async t=>{
    const {send,jar}=harness(t,mode);
    const result=await send(login);assert.equal(result.status,status);
    if(status===200)assert.equal(result.state,'active');else assert.equal(jar.size,0);
  });
}
