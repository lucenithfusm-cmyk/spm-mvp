import { mutate, normalizeSnapshot, assertSafeJSON, PRODUCT } from './training-policy.mjs';
import questions from '../spm-vitality-training/question-catalog.mjs';
import { buildCompleteReport } from '../../../premium-v2/elite/report-model.mjs';

export const MAX_REQUEST_BYTES = 1048576;
const reply = (status, value) => Response.json(value, { status, headers: {
  'Cache-Control': 'private, no-store, max-age=0', 'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'no-referrer', 'X-Robots-Tag': 'noindex, nofollow',
} });
const knownErrors = new Set(['invalid_product', 'wrong_plan', 'conflict', 'day_changed', 'next_day_locked',
  'cannot_close', 'confirmation_required', 'safety_review', 'activities_pending', 'invalid_record',
  'invalid_activity', 'invalid_module', 'invalid_resource', 'invalid_operation', 'invalid_answers', 'invalid_correction', 'too_large', 'invalid_coach', 'welcome_required']);

async function readBody(request) {
  const reader = request.body?.getReader();
  if (!reader) throw Error('invalid_record');
  let size = 0;
  const chunks = [];
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > MAX_REQUEST_BYTES) { await reader.cancel(); throw Error('too_large'); }
    chunks.push(value);
  }
  const bytes = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.byteLength; }
  const body = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes));
  assertSafeJSON(body);
  if (!body || Array.isArray(body) || typeof body.op !== 'string') throw Error('invalid_record');
  return body;
}

// Dependency injection keeps account, entitlement and CAS behavior testable without privileged keys.
export function createHandler({ getUser, read, write, now = () => new Date() }) {
  return async request => {
    if (request.method !== 'POST') return reply(405, { error: 'method_not_allowed' });
    const token = request.headers.get('authorization')?.match(/^Bearer ([\w-]+\.[\w-]+\.[\w-]+)$/)?.[1];
    if (!token || token.length > 8192) return reply(401, { error: 'sign_in_required' });
    if (!request.headers.get('content-type')?.startsWith('application/json')) return reply(415, { error: 'invalid_request' });
    try {
      const user = await getUser(token);
      if (!user || typeof user.id !== 'string' || user.is_anonymous === true) return reply(401, { error: 'sign_in_required' });
      let body;
      try { body = await readBody(request); }
      catch (error) { return reply(error.message === 'too_large' ? 413 : 400, { error: error.message === 'too_large' ? 'too_large' : 'invalid_request' }); }
      // Review is a separate local-only page. It is never an authorization or a server operation.
      if (body.review !== undefined || body.demo !== undefined || ['paid', 'isPaid', 'entitled'].some(k => Object.hasOwn(body, k)) || body.productKey !== undefined && body.productKey !== PRODUCT) return reply(400, { error: 'invalid_product' });
      const snapshot = await read(user.id);
      if (!snapshot) return reply(403, { error: 'elite_access_required' });
      if (snapshot.userId !== user.id || snapshot.productKey !== PRODUCT || snapshot.review !== undefined || snapshot.demo !== undefined) return reply(503, { error: 'storage_unavailable' });
      if (body.planId !== undefined && body.planId !== snapshot.planId) return reply(409, { error: 'wrong_plan' });
      if (body.userId !== undefined && body.userId !== user.id) return reply(409, { error: 'wrong_plan' });
      const clock = now();
      if (body.op === 'read') return reply(200, normalizeSnapshot(snapshot, clock));
      if (body.op === 'report') {
        if (body.planId !== snapshot.planId) return reply(409, { error: 'wrong_plan' });
        const normalized = normalizeSnapshot(snapshot, clock);
        if (normalized.state.welcomeSeen !== true) return reply(409, { error: 'welcome_required' });
        const data = normalized.state.assessmentData;
        const route = data.route;
        const report = buildCompleteReport({ questions, motives: data.motives, answers: data.answers, profile: data.profile,
          routeContext: { source: 'server-resolved', routeId: route.routeId, assignments: Object.values(route.days).flat().map(a => ({ day: a.scheduledDay, contentId: a.contentId })) } });
        return reply(200, { productKey: PRODUCT, userId: snapshot.userId, planId: snapshot.planId, revision: snapshot.revision, report });
      }
      let state;
      try { state = mutate(snapshot, body, clock); }
      catch (error) { return reply(409, { error: knownErrors.has(error.message) ? error.message : 'invalid_record' }); }
      const saved = await write(user.id, snapshot.planId, snapshot.revision, state);
      if (!saved) return reply(403, { error: 'elite_access_required' });
      if (saved.conflict === true) return reply(409, { error: 'conflict' });
      if (saved.userId !== user.id || saved.planId !== snapshot.planId || saved.productKey !== PRODUCT || saved.revision !== snapshot.revision + 1) return reply(503, { error: 'storage_unavailable' });
      return reply(200, normalizeSnapshot(saved, clock));
    } catch { return reply(503, { error: 'elite_unavailable' }); }
  };
}
