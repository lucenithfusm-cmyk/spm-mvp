import { check, enabled, origin, progress, skip } from '../lib/elite-journey.mjs';
import { createHmac } from 'node:crypto';
const reply = status => new Response(null,{status,headers:{'Cache-Control':'private, no-store','X-Robots-Tag':'noindex'}});
// Best-effort per-instance burst cap. No IP or rate-limit identifier leaves the process.
const hits = new Map();
let minute = 0;
function throttled(req) {
  const now = Math.floor(Date.now() / 60000);
  if (minute !== now) { hits.clear(); minute = now; }
  const address = req.headers.get('x-vercel-forwarded-for')?.split(',')[0]?.trim();
  if (!address) return false;
  const id = createHmac('sha256',process.env.SPM_ELITE_METRICS_KEY).update('limit/'+minute+'/'+address).digest('hex');
  if (hits.size >= 10000 && !hits.has(id)) return true;
  const n = 1 + (hits.get(id) || 0);
  hits.set(id,n);
  return n > 240;
}
export async function POST(req) {
  if (!enabled(req)) return reply(404);
  if (req.headers.get('origin') !== origin || !/^application\/json(?:;|$)/i.test(req.headers.get('content-type') || '') ||
    (req.headers.has('sec-fetch-site') && req.headers.get('sec-fetch-site') !== 'same-origin')) return reply(403);
  if (skip(req)) return reply(204);
  if (throttled(req)) return reply(429);
  try {
    const reader = req.body?.getReader();
    if (!reader) return reply(400);
    let length = 0;
    const chunks = [];
    for (;;) {
      const {done,value} = await reader.read();
      if (done) break;
      length += value.length;
      if (length > 384) { await reader.cancel(); return reply(413); }
      chunks.push(value);
    }
    return reply(await progress(JSON.parse(Buffer.concat(chunks).toString('utf8'))));
  } catch { return reply(400); }
}
// Readiness probe. No write, redirect, identifiers or analytics data.
export async function GET(req) {
  if (!enabled(req)) return reply(404);
  if (throttled(req)) return reply(429);
  return reply(await check() ? 204 : 503);
}
