import {test} from 'node:test';
import assert from 'node:assert/strict';
import {normalizeAttribution} from '../lib/checkout-attribution.mjs';
import {recordCheckoutDiagnostic} from '../lib/checkout-diagnostic.mjs';
const id='a'.repeat(32),reference='SPM-ELITE-20261230-ABCDEF0123456789';
const env={SPM_CHECKOUT_DIAG_ENABLED:'true',SPM_CHECKOUT_DIAG_ELITE_KEY:'b'.repeat(64)};
const req=(h={})=>new Request('https://example.invalid/',{headers:{'user-agent':'iPhone TikTok',cookie:'synthetic=secret',...h}});
test('disabled, DNT and GPC produce no request',async()=>{
 const fail=()=>{assert.fail('no network expected');};
 for(const [e,r] of [[{},req()],[env,req({dnt:'1'})],[env,req({'sec-gpc':'1'})]])assert.equal(await recordCheckoutDiagnostic(r,'elite',id,'inicio',{env:e,fetchImpl:fail}),null);
});
test('only minimal fields, no cookie/UA; trusted server reference and scoped token',async()=>{
 const fetchImpl=async(url,options)=>{
  const event=JSON.parse(options.body).p_event;
  assert.deepEqual(event,{product:'elite',attempt:id,stage:'orden_preparada',source:'server',platform:'iOS',channel:'TikTok',evidence:'app_hint',reference,amount:19300000});
  assert.equal(options.headers['X-SPM-Diagnostic-Key'],env.SPM_CHECKOUT_DIAG_ELITE_KEY);
  assert.equal(options.redirect,'error');return Response.json(true);
 };
 assert.equal(await recordCheckoutDiagnostic(req(),'elite',id,'orden_preparada',{reference,amount:19300000,env,fetchImpl}),true);
});
test('browser cannot assert approved or exact binding; timeout fails open',async()=>{
 for(const [stage,source,ref] of [['estado_paid','browser',null],['orden_preparada','browser',reference],['inicio','server',reference]]){
  assert.equal(await recordCheckoutDiagnostic(req(),'elite',id,stage,{source,reference:ref,env,fetchImpl:()=>assert.fail()}),false);
 }
 assert.equal(await recordCheckoutDiagnostic(req(),'elite',id,'inicio',{env,fetchImpl:async()=>{throw Error('timeout')}}),false);
});

test('only enum marketing evidence; app context is a hint and contradictory sources stay unknown',()=>{
 assert.deepEqual(normalizeAttribution({channel:'TikTok',evidence:'utm'},null),{channel:'TikTok',evidence:'utm'});
 assert.deepEqual(normalizeAttribution({channel:'TikTok',evidence:'utm'},'Instagram'),{channel:'sin_identificar',evidence:'conflict'});
 assert.deepEqual(normalizeAttribution({channel:'Google',evidence:'utm',raw:'private'},null),{channel:'sin_identificar',evidence:'unknown'});
 assert.deepEqual(normalizeAttribution({channel:'Meta',evidence:'click_marker'},'Facebook'),{channel:'Meta',evidence:'click_marker'});
});

test('purchase telemetry is scheduled on the lifecycle and never awaits network',async()=>{
 const {queueStep}=await import('../lib/checkout-steps.mjs');
 const prev=process.env.SPM_CHECKOUT_DIAG_ENABLED, key=process.env.SPM_CHECKOUT_DIAG_ELITE_KEY,original=globalThis.fetch;
 let complete,promises=[],requests=0;
 try{
  process.env.SPM_CHECKOUT_DIAG_ENABLED='true';process.env.SPM_CHECKOUT_DIAG_ELITE_KEY=env.SPM_CHECKOUT_DIAG_ELITE_KEY;
  globalThis.fetch=()=>{requests++;return new Promise(resolve=>{complete=()=>resolve(Response.json(true))})};
  const response=queueStep(req(),'elite',id,'orden_preparada',reference,19300000,null,p=>promises.push(p));
  assert.equal(response,undefined);assert.equal(promises.length,1);assert.equal(requests,1);
  complete();await promises[0];
 }finally{
  globalThis.fetch=original;
  if(prev===undefined)delete process.env.SPM_CHECKOUT_DIAG_ENABLED;else process.env.SPM_CHECKOUT_DIAG_ENABLED=prev;
  if(key===undefined)delete process.env.SPM_CHECKOUT_DIAG_ELITE_KEY;else process.env.SPM_CHECKOUT_DIAG_ELITE_KEY=key;
 }
});
