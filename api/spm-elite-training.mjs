import { randomBytes, createHash, createHmac, timingSafeEqual } from 'node:crypto';
// Elite uses the existing SPM Premium Auth project with its own entitlement and cookies.
// This publishable key is not a privileged server key.
const BASE = 'https://jogirmziqjlsttbbarcx.supabase.co';
const KEY = 'sb_publishable_jXmxa5K6ThK9C8DPIxmVVQ_mbuLWVaf';
const ORIGIN = 'https://spm-premium-staging.vercel.app';
const COOKIE = { access: '__Host-spm_elite_access', refresh: '__Host-spm_elite_refresh' };
const headers = () => new Headers({ 'Content-Type': 'application/json; charset=utf-8',
  'Cache-Control': 'private, no-store, max-age=0', 'Referrer-Policy': 'no-referrer',
  'X-Content-Type-Options': 'nosniff', 'X-Robots-Tag': 'noindex, nofollow' });
const cookies = req => Object.fromEntries((req.headers.get('cookie') || '').split(';')
  .map(x => x.trim().split(/=(.*)/s).slice(0, 2)).filter(x => x.length === 2));
function put(h, key, value, age) { h.append('Set-Cookie', COOKIE[key] + '=' + value + '; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age=' + age); }
function clear(h) { put(h, 'access', '', 0); put(h, 'refresh', '', 0); }
function session(h, s) {
  if (typeof s.access_token !== 'string' || !/^[-\w]+\.[-\w]+\.[-\w]+$/.test(s.access_token) ||
      typeof s.refresh_token !== 'string' || !/^[-\w]+$/.test(s.refresh_token)) throw Error('invalid_session');
  put(h, 'access', s.access_token, Math.max(1, Math.min(3600, Number(s.expires_in) || 3600)));
  put(h, 'refresh', s.refresh_token, 2592000);
}
async function auth(type, body) {
  const r = await fetch(BASE + '/auth/v1/token?grant_type=' + type, { method: 'POST',
    headers: { apikey: KEY, 'Content-Type': 'application/json' }, body: JSON.stringify(body),
    redirect: 'error', signal: AbortSignal.timeout(10000) });
  return r.ok ? await r.json() : null;
}
async function training(token, body) {
  return fetch(BASE + '/functions/v1/spm-elite-training', { method: 'POST',
    headers: { apikey: KEY, Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
    body: JSON.stringify(body), redirect: 'error', signal: AbortSignal.timeout(20000) });
}
async function boundedBody(req) {
  const reader = req.body?.getReader();
  if (!reader) throw Error('invalid_request');
  let size = 0; const chunks = [];
  while (true) {
    const { done, value } = await reader.read(); if (done) break;
    size += value.byteLength;
    if (size > 1048576) { await reader.cancel(); throw Error('too_large'); }
    chunks.push(value);
  }
  const bytes = new Uint8Array(size); let at = 0;
  for (const chunk of chunks) { bytes.set(chunk, at); at += chunk.byteLength; }
  return JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes));
}
// Keep a previous purchase separate from the normal checkout, draft and Elite session.
// A different sign-in, another tab's assessment, or closing the page invalidates its in-memory proof.
const CONT = { access:'__Host-spm_cont_access', refresh:'__Host-spm_cont_refresh', draft:'__Host-spm_cont_draft' };
const isHex = value => typeof value === 'string' && /^[0-9a-f]{64}$/.test(value);
const isId = value => typeof value === 'string' && /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(value);
function continuityCookie(h, key, value, age) {
  h.append('Set-Cookie', CONT[key]+'='+value+'; Path=/; Secure; HttpOnly; SameSite=Strict; Max-Age='+age);
}
function endContinuity(h) {
  for (const k of Object.keys(CONT)) continuityCookie(h,k,'',0);
}
async function continuity(req,h,body,jar,reply) {
  const secret=process.env.SPM_ELITE_PORTAL_SECRET;
  const fail=(status,error)=>reply(status,{error});
  if(body.op==='continuity-cancel') { endContinuity(h); return reply(200,{state:'cancelled'}); }
  if(!isHex(secret)) return fail(503,'unavailable');
  const sign=msg=>createHmac('sha256',secret).update(msg).digest('hex');
  const ip=(req.headers.get('x-vercel-forwarded-for')||req.headers.get('x-forwarded-for')||'unknown').split(',')[0].trim();
  const broker=async (access,extra={})=>fetch(BASE+'/functions/v1/spm-elite-continuidad',{
    method:'POST',headers:{apikey:KEY,Authorization:'Bearer '+access,'X-SPM-Portal':secret,
      'X-SPM-Bucket':sign('elite/continuity/'+ip),'X-SPM-Operation':'check',...extra},
    redirect:'error',signal:AbortSignal.timeout(15000)
  });
  const failed=r=>r.status===429?fail(429,'rate_limited'):r.status===401?fail(401,'expired'):
    r.status===403?fail(403,'denied'):fail(503,'unavailable');
  const valid=(a,r)=>typeof a==='string'&&a.length<4096&&/^[-\w]+\.[-\w]+\.[-\w]+$/.test(a)&&
    typeof r==='string'&&r.length<1024&&/^[-\w]+$/.test(r);
  const bind=(a,r)=>sign('continuity/v1/session/'+a+'/'+r);
  const matches=(proof,expected)=>isHex(proof)&&timingSafeEqual(Buffer.from(proof),Buffer.from(expected));
  if(body.op==='continuity-check'){
    if(typeof body.email!=='string'||!body.email||body.email.length>254||typeof body.password!=='string'||
       !body.password||body.password.length>256) return fail(400,'invalid_login');
    const s=await auth('password',{email:body.email,password:body.password});
    if(!s||!valid(s.access_token,s.refresh_token)) { endContinuity(h); return fail(401,'invalid_login'); }
    const r=await broker(s.access_token);
    if(!r.ok){endContinuity(h);return failed(r);}
    const {result}=await r.json();
    if(result==='active') {endContinuity(h);session(h,s);return reply(200,{state:'active'});}
    if(result!=='eligible') {endContinuity(h);return fail(503,'unavailable');}
    const age=Math.max(1,Math.min(3000,Number(s.expires_in)||3000));
    continuityCookie(h,'access',s.access_token,age);
    continuityCookie(h,'refresh',s.refresh_token,age);
    continuityCookie(h,'draft','',0);
    return reply(200,{state:'eligible',proof:bind(s.access_token,s.refresh_token)});
  }
  if(!['continuity-submit','continuity-claim'].includes(body.op)) return fail(400,'invalid_request');
  const a=jar[CONT.access], r=jar[CONT.refresh];
  if(!valid(a,r)||!matches(body.proof,bind(a,r))) return fail(401,'expired');
  if(body.consent!==true) return fail(400,'invalid_request');
  const digest=draft=>createHash('sha256').update('elite-assessment/'+draft).digest('hex');
  const bindClaim=(id,draft)=>sign('continuity/v1/claim/'+body.proof+'/'+id+'/'+draft);
  if(body.op==='continuity-submit'){
    const draft=randomBytes(32).toString('hex');
    const payload=JSON.stringify({op:'submit',browserHash:digest(draft),motives:body.motives,answers:body.answers,consent:true});
    if(Buffer.byteLength(payload)>32768) return fail(413,'too_large');
    const res=await fetch(BASE+'/functions/v1/spm-elite-assessment',{method:'POST',
      headers:{'Content-Type':'application/json','X-SPM-Portal':secret,'X-SPM-Bucket':sign('elite-assessment/'+ip)},
      body:payload,redirect:'error',signal:AbortSignal.timeout(20000)});
    if(!res.ok) {
      if(res.status===400||res.status===422) {
        const value=await res.json();
        return reply(res.status,{error:'incomplete_assessment',missingQuestionIds:Array.isArray(value.missingQuestionIds)?
          value.missingQuestionIds.filter(i=>typeof i==='string'&&i.length<100).slice(0,150):[]});
      }
      return failed(res);
    }
    const {report,assessmentId}=await res.json();
    if(!isId(assessmentId)||report?.kind!=='initial') return fail(503,'unavailable');
    continuityCookie(h,'draft',draft,1800);
    return reply(200,{report,assessmentId,landingUrl:'/premium-v2/elite/landing.html',claimProof:bindClaim(assessmentId,draft)});
  }
  const draft=jar[CONT.draft];
  if(!isHex(draft)||!isId(body.assessmentId)||!matches(body.claimProof,bindClaim(body.assessmentId,draft)))return fail(401,'expired');
  const result=await broker(a,{'X-SPM-Operation':'activate','X-SPM-Assessment':body.assessmentId,'X-SPM-Digest':digest(draft)});
  if(!result.ok)return failed(result);
  if((await result.json()).result!=='active')return fail(503,'unavailable');
  endContinuity(h);
  session(h,{access_token:a,refresh_token:r,expires_in:300});
  return reply(200,{state:'active'});
}

export async function POST(req) {
  const h = headers(), reply = (status, value) => new Response(JSON.stringify(value), { status, headers: h });
  // Activation is a separate deploy-time decision; a review query parameter cannot enable it.
  if (process.env.VERCEL_ENV !== 'production' || process.env.SPM_ELITE_ENABLED !== 'true' || new URL(req.url).origin !== ORIGIN) return reply(404, { error: 'not_found' });
  if (req.headers.get('origin') !== ORIGIN || !req.headers.get('content-type')?.startsWith('application/json')) return reply(403, { error: 'invalid_origin' });
  try {
    let body;
    try { body = await boundedBody(req); }
    catch (error) { return reply(error.message === 'too_large' ? 413 : 400, { error: error.message === 'too_large' ? 'too_large' : 'invalid_request' }); }
    if (!body || Array.isArray(body) || typeof body.op !== 'string' || body.review !== undefined || body.demo !== undefined ||
        body.productKey !== undefined && body.productKey !== 'elite') return reply(400, { error: 'invalid_request' });
    const jar = cookies(req); let token = jar[COOKIE.access], refresh = jar[COOKIE.refresh];
    if (body.op.startsWith('continuity-')) return await continuity(req,h,body,jar,reply);
    if (body.op === 'logout') {
      if (jar[CONT.access] || jar[CONT.refresh]) endContinuity(h);
      if (token) try { await fetch(BASE + '/auth/v1/logout?scope=local', { method: 'POST', headers: { apikey: KEY, Authorization: 'Bearer ' + token }, signal: AbortSignal.timeout(5000) }); } catch {}
      clear(h); return reply(200, { ok: true });
    }
    if (body.op === 'login') {
      if (typeof body.email !== 'string' || typeof body.password !== 'string' || !body.email || !body.password || body.email.length > 254 || body.password.length > 256) return reply(400, { error: 'invalid_login' });
      const s = await auth('password', { email: body.email, password: body.password });
      if (!s) { clear(h); return reply(401, { error: 'invalid_login' }); }
      const result = await training(s.access_token, { op: 'read', productKey: 'elite' });
      if (!result.ok) { clear(h); return reply(result.status, { error: result.status === 403 ? 'elite_access_required' : 'elite_unavailable' }); }
      const snapshot = await result.json();
      if (snapshot.productKey !== 'elite') throw Error('invalid_product');
      session(h, s); return reply(200, snapshot);
    }
    if (!token && !refresh) return reply(401, { error: 'sign_in_required' });
    let result = token ? await training(token, body) : null;
    if (!result || result.status === 401) {
      if (!refresh) { clear(h); return reply(401, { error: 'sign_in_required' }); }
      const s = await auth('refresh_token', { refresh_token: refresh });
      if (!s) { clear(h); return reply(401, { error: 'sign_in_required' }); }
      session(h, s); result = await training(s.access_token, body);
    }
    return reply(result.status, await result.json());
  } catch { return reply(503, { error: 'elite_unavailable' }); }
}
export async function GET() { return new Response(JSON.stringify({ error: 'method_not_allowed' }), { status: 405, headers: headers() }); }
