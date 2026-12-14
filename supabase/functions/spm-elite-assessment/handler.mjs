import questions from '../../../premium-v2/vitality/question-catalog.mjs';
import assessment from '../../../premium-v2/vitality/assessment-policy.mjs';
import { buildInitialReport } from '../../../premium-v2/elite/report-model.mjs';
import { composeRoute } from '../../../premium-v2/elite/route-policy.mjs';
import { initialState } from '../spm-elite-training/training-policy.mjs';

export const ASSESSMENT_VERSION = 'spm-elite-assessment-v1';
const HEX = /^[a-f0-9]{64}$/;
const plain = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const reply = (status, body) => Response.json(body, {status, headers: {
  'Cache-Control':'private, no-store', 'Referrer-Policy':'no-referrer',
  'X-Content-Type-Options':'nosniff', 'X-Robots-Tag':'noindex, nofollow',
}});
function canonicalInput(body) {
  if (!Array.isArray(body.motives) || body.motives.length < 1 || body.motives.length > 6 ||
      new Set(body.motives).size !== body.motives.length ||
      body.motives.some(m => !assessment.motives.includes(m)) || !plain(body.answers)) throw Error('invalid_assessment');
  const motives = assessment.motives.filter(m => body.motives.includes(m));
  const queue = assessment.queue(questions, motives);
  if (Object.keys(body.answers).some(k => !queue.some(q => q.id === k))) throw Error('invalid_assessment');
  const answers = {};
  for (const q of queue) {
    if (!assessment.visible(q, answers)) continue;
    if (!assessment.valid(q, body.answers[q.id])) throw Error('incomplete_assessment');
    answers[q.id] = typeof body.answers[q.id] === 'string' ? body.answers[q.id].trim() : body.answers[q.id];
  }
  if (assessment.missing(questions, motives, answers).length) throw Error('incomplete_assessment');
  return {motives, answers};
}
export function publicProjection(record) {
  const {motives, answers, profile, route} = record;
  const routeContext = {source:'server-resolved', routeId:route.routeId,
    assignments:Object.entries(route.days).flatMap(([day, rows]) => rows.map(a => ({day:Number(day),contentId:a.contentId})))};
  return {assessmentId:record.id, expiresAt:record.expiresAt,
    report:buildInitialReport({questions, motives, answers, profile, routeContext})};
}

// Only the trusted proxy supplies browserHash. The Edge entrypoint verifies the
// proxy credential first. Client scores, routes and purchase flags are unused.
export function createAssessmentHandler({save, read, checkout, bridge, now=()=>new Date(), uuid=()=>crypto.randomUUID()}) {
  return async request => {
    if (request.method !== 'POST') return reply(405,{error:'method_not_allowed'});
    if (!request.headers.get('content-type')?.startsWith('application/json')) return reply(415,{error:'invalid_request'});
    try {
      let raw='';
      const reader=request.body?.getReader();
      if (!reader) return reply(400,{error:'invalid_request'});
      const decoder=new TextDecoder('utf-8',{fatal:true}); let size=0;
      while (true) {const chunk=await reader.read();if(chunk.done)break;size+=chunk.value.byteLength;
        if(size>32768){await reader.cancel();return reply(413,{error:'too_large'});}raw+=decoder.decode(chunk.value,{stream:true});}
      raw+=decoder.decode();
      const body=JSON.parse(raw);
      if (!plain(body) || !['submit','preview','checkout','handoff','exchange','claim'].includes(body.op) || !HEX.test(body.browserHash||'') ||
          ['review','demo','paid','profile','route','userId','entitlement'].some(k=>Object.hasOwn(body,k))) return reply(400,{error:'invalid_request'});
      if(['handoff','exchange','claim'].includes(body.op)) {
        if(typeof bridge!=='function')return reply(503,{error:'assessment_unavailable'});
        if(body.op!=='handoff'&&!HEX.test(body.ticket||''))return reply(400,{error:'invalid_ticket'});
        const result=await bridge(body.op,{browserHash:body.browserHash,ticket:body.ticket});
        if(!result)return reply(404,{error:'assessment_not_found'});
        if(body.op==='exchange')return reply(200,{...publicProjection(result.record),checkoutTicket:result.checkoutTicket});
        return reply(200,result);
      }
      if(body.op==='submit') {
        if(body.consent!==true) return reply(400,{error:'consent_required'});
        let input;
        try {input=canonicalInput(body);} catch(error){return reply(422,{error:error.message});}
        const profile=assessment.score(questions,input.motives,input.answers);
        const route=composeRoute({...input,profile});
        const stamp=now(); const id=uuid();
        const expiresAt=new Date(stamp.getTime()+7*86400000).toISOString();
        const record={id,version:ASSESSMENT_VERSION,...input,profile,route,createdAt:stamp.toISOString(),expiresAt,
          consent:{version:'elite-assessment-consent-v1',at:stamp.toISOString()}};
        record.trainingSeed=initialState({assessmentId:id,...input,profile,route});
        const saved=await save(body.browserHash,record);
        if(!saved || saved.id!==id)throw Error('storage');
        return reply(201,publicProjection(saved));
      }
      const record=await read(body.browserHash);
      if(!record || new Date(record.expiresAt)<=now())return reply(404,{error:'assessment_not_found'});
      if(body.op==='preview')return reply(200,publicProjection(record));
      if(record.profile.urgent?.length)return reply(409,{error:'review_initial_guidance'});
      const result=await checkout({assessmentId:record.id,browserHash:body.browserHash});
      if(!result?.checkoutUrl)return reply(503,{error:'checkout_unavailable'});
      return reply(200,{checkoutUrl:result.checkoutUrl});
    } catch {return reply(503,{error:'assessment_unavailable'});}
  };
}
