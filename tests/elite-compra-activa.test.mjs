import {test} from 'node:test';
import assert from 'node:assert/strict';
import {POST} from '../api/spm-elite-checkout.mjs';
const site='https://spm-premium-staging.vercel.app';
for(const op of ['ready','buy'])test('Signed-in Elite access stops '+op+' before order creation',async t=>{
  const orig={...process.env};
  Object.assign(process.env,{VERCEL_ENV:'production',SPM_ELITE_ENABLED:'true',SPM_ELITE_PORTAL_SECRET:'1'.repeat(64)});
  t.after(()=>{for(const k of ['SPM_ELITE_ENABLED','VERCEL_ENV','SPM_ELITE_PORTAL_SECRET']){
    if(orig[k]===undefined)delete process.env[k];else process.env[k]=orig[k];}});
  const calls=[];
  t.mock.method(globalThis,'fetch',async(url,options)=>{
    calls.push(new URL(url).pathname);
    assert.equal(options.headers['X-SPM-Operation'],'check');
    assert.equal(options.body,undefined);
    return Response.json({result:'active'});
  });
  const req=new Request(site+'/api/spm-elite-checkout',{method:'POST',headers:{'content-type':'application/json',origin:site,
    cookie:'__Host-spm_elite_access=example.test.token; __Host-spm_elite_assessment='+'c'.repeat(64)},body:JSON.stringify({op})});
  const res=await POST(req);
  assert.deepEqual(await res.json(),{state:'active'});
  assert.deepEqual(calls,['/functions/v1/spm-elite-continuidad']);
  assert.equal(res.headers.has('set-cookie'),false);
});
