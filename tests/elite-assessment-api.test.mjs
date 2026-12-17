import test from 'node:test';
import assert from 'node:assert/strict';
import {createAssessmentHandler} from '../supabase/functions/spm-elite-assessment/handler.mjs';
import {POST as proxy} from '../api/spm-elite-assessment.mjs';
import {POST as bridgeProxy,OPTIONS} from '../api/spm-elite-bridge.mjs';
import questions from '../premium-v2/vitality/question-catalog.mjs';
import policy from '../premium-v2/vitality/assessment-policy.mjs';
const origin='https://spm-premium-staging.vercel.app',store='https://spmdigitalwellness.lovable.app';
const hash='a'.repeat(64),ticket='b'.repeat(64),id='be570cb0-9352-45ba-bf41-5d351d0630aa';
const now=()=>new Date('2026-12-13T20:00:00Z');
function fixture(motives=['erection','ejaculation','desire','confidence']){
 const answers={};
 for(const q of policy.queue(questions,motives)){
  if(!policy.visible(q,answers))continue;
  answers[q.id]=q.type==='boolean'?false:q.type.startsWith('scale5')?3:q.type==='text'?'Dato de prueba':q.options[0].value;
 }
 return {op:'submit',browserHash:hash,motives,answers,consent:true};
}
function request(body,path='/api/spm-elite-assessment',headers={}){return new Request(origin+path,{method:'POST',headers:{Origin:origin,'Content-Type':'application/json',...headers},body:JSON.stringify(body)});}
function backend(){let saved=null,calls=0;const handler=createAssessmentHandler({
 now,uuid:()=>id,save:async(key,r)=>{assert.equal(key,hash);saved=r;calls++;return r;},
 read:async key=>key===hash?saved:null,checkout:async({assessmentId,browserHash})=>{assert.equal(assessmentId,id);assert.equal(browserHash,hash);return {checkoutUrl:origin+'/elite/'};},
 bridge:async(op,b)=>op==='exchange'?{record:saved,checkoutTicket:ticket}:op==='claim'?{assessmentId:id,claimed:true}:{ticket}
 });return {handler,get saved(){return saved;},get calls(){return calls;}};}
test('assessment submission limits the preview and retains all four goals for activation',async()=>{
 const b=backend(),r=await b.handler(request(fixture()));assert.equal(r.status,201);const output=await r.json();
 assert.equal(output.assessmentId,id);assert.equal(output.report.version,'spm-elite-report-v7');
 assert.deepEqual(b.saved.trainingSeed.assessmentData.motives,fixture().motives);
 assert.ok(output.report.summary.length>=1 && output.report.summary.length<=2);
 assert.equal(output.report.nextStep.buttonLabel,'Quiero mi programa');
 assert.equal(output.report.kind,'initial');assert.equal(output.report.status,'ready');
 assert.deepEqual(b.saved.trainingSeed.assessmentData.answers,b.saved.answers);
 assert.deepEqual(b.saved.trainingSeed.assessmentData.route,b.saved.route);
 assert.equal(Object.keys(b.saved.route.days).length,28);assert.equal(b.saved.trainingSeed.welcomeSeen,false);
 const serialized=JSON.stringify(output);for(const forbidden of ['trainingSeed','assessmentData','domain_scores','questionId','"baseline"','"findings"','"answers"','"scores"','"plan"','"progress"','"checkpoints"','"route"','"priorities"'])assert.equal(serialized.includes(forbidden),false,forbidden);
 assert.match(r.headers.get('cache-control'),/no-store/);
 assert.equal((await b.handler(request({op:'preview',browserHash:hash}))).status,200);
 assert.equal((await b.handler(request({op:'checkout',browserHash:hash}))).status,200);
});
test('no consent, partial answers, unknown questions, fabricated profile or route cannot create a record',async()=>{
 const cases=[{...fixture(),consent:false},{...fixture(),answers:{}},{...fixture(),profile:{primary:'erection'}},{...fixture(),route:{}},{...fixture(),paid:true},{...fixture(),motives:['erection','invented']}];
 const unknown=fixture();unknown.answers.unknown=3;cases.push(unknown);
 for(const input of cases){const b=backend();assert.ok((await b.handler(request(input))).status>=400);assert.equal(b.calls,0);}
});
test('stale hidden descendant health responses are removed before persistence',async()=>{
 const b=backend(),input=fixture(['erection']);Object.assign(input.answers,{h_meds:false,h_medchange:'yes',h_mednames:'Private stale text',h_medeffect:'desire'});
 assert.equal((await b.handler(request(input))).status,201);
 for(const key of ['h_medchange','h_mednames','h_medeffect'])assert.equal(Object.hasOwn(b.saved.answers,key),false);
});
test('urgent orientation is available free while checkout remains unavailable',async()=>{
 const b=backend(),input=fixture();input.answers.s_cardiac=true;
 const r=await b.handler(request(input));assert.equal(r.status,201);const output=await r.json();assert.equal(output.report.safety.level,'urgent');assert.equal(output.report.nextStep.enabled,false);
 assert.match(output.report.safety.text,/Acude a urgencias ahora/);assert.deepEqual(output.report.summary,[]);
 assert.equal(output.report.nextStep.buttonLabel,'');
 assert.equal((await b.handler(request({op:'checkout',browserHash:hash}))).status,409);
});
test('initial records cannot be read by a different capability or after expiry',async()=>{
 const b=backend();await b.handler(request(fixture()));
 assert.equal((await b.handler(request({op:'preview',browserHash:ticket}))).status,404);
 b.saved.expiresAt='2026-12-12T00:00:00Z';assert.equal((await b.handler(request({op:'preview',browserHash:hash}))).status,404);
});
test('handoff exchange releases the initial projection only and claim releases no report',async()=>{
 const b=backend();await b.handler(request(fixture()));
 const r=await b.handler(request({op:'exchange',browserHash:hash,ticket}));const out=await r.json();assert.equal(r.status,200);assert.equal(out.checkoutTicket,ticket);assert.equal(out.report.kind,'initial');assert.equal(out.record,undefined);
 const claim=await b.handler(request({op:'claim',browserHash:hash,ticket}));assert.deepEqual(await claim.json(),{assessmentId:id,claimed:true});
});
function configure(t){const old={env:process.env.VERCEL_ENV,enabled:process.env.SPM_ELITE_ENABLED,secret:process.env.SPM_ELITE_PORTAL_SECRET,fetch:globalThis.fetch};
 process.env.VERCEL_ENV='production';process.env.SPM_ELITE_ENABLED='true';process.env.SPM_ELITE_PORTAL_SECRET=hash;
 t.after(()=>{for(const [key,value] of [['VERCEL_ENV',old.env],['SPM_ELITE_ENABLED',old.enabled],['SPM_ELITE_PORTAL_SECRET',old.secret]]){if(value===undefined)delete process.env[key];else process.env[key]=value;}globalThis.fetch=old.fetch;});}
test('public proxy creates an HttpOnly isolated capability and forwards no claimed access or scores',async t=>{
 configure(t);let sent;
 globalThis.fetch=async(url,opts)=>{sent={url,opts,body:JSON.parse(opts.body)};return Response.json({assessmentId:id,report:{kind:'initial'}},{status:201});};
 const r=await proxy(request({...fixture(),paid:true,userId:'other',profile:{primary:'fake'}}));assert.equal(r.status,201);
 assert.match(r.headers.get('set-cookie'),/__Host-spm_elite_assessment=[a-f0-9]{64}; Path=\/; Secure; HttpOnly; SameSite=Lax/);
 assert.notEqual(sent.body.browserHash,hash);assert.equal(sent.body.paid,undefined);assert.equal(sent.body.profile,undefined);assert.equal(sent.body.userId,undefined);
 assert.equal(sent.opts.headers['X-SPM-Portal'],hash);assert.match(sent.opts.headers['X-SPM-Bucket'],/^[a-f0-9]{64}$/);
});
test('proxy rejects foreign origins and cannot resume from another product cookie',async t=>{
 configure(t);globalThis.fetch=()=>{throw Error('must not call');};
 assert.equal((await proxy(request({op:'preview'},undefined,{Origin:store}))).status,403);
 assert.equal((await proxy(request({op:'preview'},undefined,{Cookie:'__Host-spm_vitality_checkout='+hash}))).status,404);
 process.env.VERCEL_ENV='preview';assert.equal((await proxy(request(fixture()))).status,404);
});
test('bridge accepts only the official store for public projection and keeps claim same-origin',async t=>{
 configure(t);globalThis.fetch=async()=>Response.json({assessmentId:id,report:{kind:'initial'},checkoutTicket:ticket});
 const r=await bridgeProxy(request({op:'exchange',ticket},'/api/spm-elite-bridge',{Origin:store}));assert.equal(r.status,200);assert.equal(r.headers.get('access-control-allow-origin'),store);assert.equal(r.headers.has('set-cookie'),false);
 const out=await r.json();assert.equal(out.checkoutTicket,undefined);assert.equal(out.checkoutUrl,origin+'/elite/#spm_elite='+ticket);
 assert.equal((await bridgeProxy(request({op:'claim',ticket},'/api/spm-elite-bridge',{Origin:store}))).status,400);
 assert.equal((await bridgeProxy(request({op:'exchange',ticket},'/api/spm-elite-bridge',{Origin:'https://foreign.invalid'}))).status,403);
 assert.equal((await OPTIONS(new Request(origin+'/api/spm-elite-bridge',{method:'OPTIONS',headers:{Origin:store}}))).status,204);
});

test('completed assessments always land on the approved same-origin page, even with the earlier store setting',async t=>{
 configure(t);
 const prior=process.env.SPM_ELITE_LANDING_URL;
 t.after(()=>{if(prior===undefined)delete process.env.SPM_ELITE_LANDING_URL;else process.env.SPM_ELITE_LANDING_URL=prior;});
 process.env.SPM_ELITE_LANDING_URL=store+'/catalogo/elite';
 const ops=[];
 const initial={kind:'initial',version:'spm-elite-report-v7',summary:[{text:'Ejemplo'}]};
 globalThis.fetch=async(url,opts)=>{
  const body=JSON.parse(opts.body);
  ops.push([body.op,body.browserHash]);
  if(body.op==='checkout')return Response.json({checkoutUrl:origin+'/elite/'});
  return Response.json({assessmentId:id,report:initial},{status:body.op==='submit'?201:200});
 };
 const result=await proxy(request(fixture()));
 assert.equal(result.status,201);
 const value=await result.json();
 assert.deepEqual(value.report,initial);
 assert.equal(value.landingUrl,'/premium-v2/elite/landing.html');
 const Cookie=result.headers.get('set-cookie').split(';')[0];
 const preview=await proxy(request({op:'preview'},undefined,{Cookie}));
 assert.deepEqual((await preview.json()).report,initial);
 const purchase=await proxy(request({op:'checkout'},undefined,{Cookie}));
 assert.equal((await purchase.json()).checkoutUrl,origin+'/elite/');
 assert.deepEqual(ops.map(item=>item[0]),['submit','preview','checkout']);
 assert.equal(new Set(ops.map(item=>item[1])).size,1);
});
