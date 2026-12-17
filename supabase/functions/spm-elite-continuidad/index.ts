import {createClient} from 'npm:@supabase/supabase-js@2.119.0';

// Require both the approved backend and a signed-in SPM user.
// No user ID, email, or answers are accepted from the client.
const url = 'https://jogirmziqjlsttbbarcx.supabase.co';
const key = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
const db = Deno.env.get('SUPABASE_URL') === url && key
  ? createClient(url, key, {auth:{persistSession:false,autoRefreshToken:false}}) : null;
const hex = /^[a-f0-9]{64}$/;
const uuid = /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/;
const answer = (status:number, result:string) => Response.json({result}, {
  status, headers:{'Cache-Control':'private, no-store','Referrer-Policy':'no-referrer','X-Content-Type-Options':'nosniff'},
});
async function sha(value:string) {
  const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value));
  return Array.from(new Uint8Array(bytes), n => n.toString(16).padStart(2,'0')).join('');
}
Deno.serve(async request => {
  if (!db) return answer(503,'unavailable');
  if (request.method !== 'POST') return answer(405,'invalid_request');
  const portal = request.headers.get('x-spm-portal') || '';
  const bucket = request.headers.get('x-spm-bucket') || '';
  const token = request.headers.get('authorization')?.match(/^Bearer ([-\w]+\.[-\w]+\.[-\w]+)$/)?.[1];
  if (!hex.test(portal) || !hex.test(bucket) || !token || token.length>8192) return answer(401,'sign_in_required');
  try {
    const gate = await db.rpc('spm_elite_assessment',{p:{op:'portal',hash:await sha(portal)}});
    if (gate.error || gate.data!==true) return answer(403,'denied');
    const limit = await db.rpc('spm_guest_rate',{p_bucket:bucket});
    if (limit.error || limit.data!==true) return answer(429,'rate_limited');
    const {data,error} = await db.auth.getUser(token);
    const user = data?.user;
    if (error || !user?.id || !user.email_confirmed_at || user.is_anonymous === true) return answer(401,'sign_in_required');
    // No request body is read. Opaque identifiers arrive from the server only.
    const op = request.headers.get('x-spm-operation');
    const aid = request.headers.get('x-spm-assessment');
    const digest = request.headers.get('x-spm-digest');
    if (!(op==='check' && aid===null && digest===null) &&
        !(op==='activate' && aid && uuid.test(aid) && digest && hex.test(digest))) return answer(400,'invalid_request');
    const linked = await db.rpc('spm_elite_continuidad',{p_user:user.id,p_assessment:aid,p_hash:digest});
    if (linked.error) return answer(503,'unavailable');
    if (linked.data==='eligible' || linked.data==='active') return answer(200,linked.data);
    return answer(403,'denied');
  } catch { return answer(503,'unavailable'); }
});
