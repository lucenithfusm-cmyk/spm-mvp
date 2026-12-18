// Server-only bridge to the isolated Admin aggregate store. No clinical payloads.
import { createHash, createHmac } from 'node:crypto';

const url = 'https://nuuoqazusehzauqpqnpb.supabase.co/rest/v1/rpc/spm_elite_journey_write_v1';
const publishable = 'sb_publishable_N8uOrY5SVhBUqbTbGiLqjA_1g2oDDMX';
export const origin = 'https://spm-premium-staging.vercel.app';
const sources = ['tiktok_paid', 'tiktok_profile', 'tiktok_other', 'other'];
const stages = ['entry', 'start', 'goals', 'q1', 'q2', 'q3', 'q4', 'review'];
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const hex = /^[0-9a-f]{64}$/;
function key() {
  const secret = process.env.SPM_ELITE_METRICS_KEY;
  return process.env.VERCEL_ENV === 'production' && process.env.SPM_ELITE_ENABLED === 'true' &&
    hex.test(secret || '') ? secret : null;
}
export function enabled(req) {
  return !!key() && new URL(req.url).origin === origin;
}
export function skip(req) {
  return req.headers.get('sec-gpc') === '1' || req.headers.get('dnt') === '1' ||
    /bot\b|spider|crawler|headlesschrome|facebookexternalhit|slurp/i.test(req.headers.get('user-agent') || '') ||
    /prefetch|prerender/i.test(req.headers.get('sec-purpose') || req.headers.get('purpose') || '');
}
const seal = (domain, value) => createHmac('sha256', key()).update('elite/v1/' + domain + '/' + value).digest('hex');

function identify(data, progress) {
  if (!data || typeof data !== 'object' || Array.isArray(data)) return null;
  const allowed = ['visitor','journey','source',...(progress ? ['stage','position'] : [])];
  if (Object.keys(data).some(k => !allowed.includes(k)) || !sources.includes(data.source) ||
      ![data.visitor,data.journey].every(id => typeof id === 'string' && uuid.test(id))) return null;
  return { visitor:seal('visitor', data.visitor), journey:seal('journey', data.journey), source:data.source };
}
async function send(event) {
  try {
    const res = await fetch(url, {
      method:'POST', redirect:'error', cache:'no-store', signal:AbortSignal.timeout(1800),
      headers: { apikey:publishable, 'Content-Type':'application/json', 'X-SPM-Measure-Key':key() },
      body:JSON.stringify({p_event:event})
    });
    return res.ok && (await res.json()) === true;
  } catch { return false; }
}
export const check = () => send({stage:'check'});
export async function progress(data) {
  const event = identify(data, true);
  if (!event || !stages.includes(data.stage)) return 400;
  if (data.position !== undefined && (!/^q[1-4]$/.test(data.stage) ||
      !Number.isInteger(data.position) || data.position < 1 || data.position > 200)) return 400;
  return await send({...event,stage:data.stage,position:data.position}) ? 204 : 503;
}
// Called only after successful server validation. Marketing outages must never block care or checkout.
export async function recordSuccess(req, operation, token, reference) {
  try {
    if (!enabled(req) || skip(req) || !hex.test(token || '')) return;
    const stage = {submit:'complete',preview:'report',checkout:'intent',buy:'checkout'}[operation];
    if (!stage) return;
    const link = seal('link', token);
    if (operation === 'submit') {
      const input = req.headers.get('x-spm-journey');
      if (!input || input.length > 256) return;
      const event = identify(JSON.parse(input), false);
      if (event) await send({...event,stage,link});
    } else if (operation === 'buy') {
      if (!/^SPM-ELITE-\d{8}-[A-F0-9]{16}$/.test(reference || '')) return;
      await send({stage,link,order:createHash('sha256').update(reference).digest('hex')});
    } else await send({stage,link});
  } catch { /* Deliberately fail open, without logging cookies or request data. */ }
}
