// SPM Control production. Public project key; privileged credentials remain inside the isolated Edge function.
const BASE='https://jogirmziqjlsttbbarcx.supabase.co',KEY="sb_publishable_jXmxa5K6ThK9C8DPIxmVVQ_mbuLWVaf";
const names={access:'__Host-spm_control_live_access',refresh:'__Host-spm_control_live_refresh'};
const cookies=req=>Object.fromEntries((req.headers.get('cookie')||'').split(';').map(x=>x.trim().split(/=(.*)/s).slice(0,2)).filter(x=>x.length===2));
const headers=()=>new Headers({'Content-Type':'application/json; charset=utf-8','Cache-Control':'private, no-store, max-age=0','Referrer-Policy':'no-referrer','X-Content-Type-Options':'nosniff','X-Robots-Tag':'noindex, nofollow'});
function put(h,key,value,age){h.append('Set-Cookie',names[key]+'='+value+'; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age='+age);}
function clear(h){put(h,'access','',0);put(h,'refresh','',0);}
function session(h,s){if(typeof s.access_token!=='string'||!/^[-\w]+\.[-\w]+\.[-\w]+$/.test(s.access_token)||typeof s.refresh_token!=='string'||!/^[-\w]+$/.test(s.refresh_token))throw Error('invalid_session');put(h,'access',s.access_token,Math.max(1,Math.min(3600,Number(s.expires_in)||3600)));put(h,'refresh',s.refresh_token,2592000);}
async function auth(type,body){const r=await fetch(BASE+'/auth/v1/token?grant_type='+type,{method:'POST',headers:{apikey:KEY,'Content-Type':'application/json'},body:JSON.stringify(body),redirect:'error',signal:AbortSignal.timeout(10000)});return r.ok?await r.json():null;}
async function training(token,body){return fetch(BASE+'/functions/v1/spm-control-training',{method:'POST',headers:{apikey:KEY,Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify(body),redirect:'error',signal:AbortSignal.timeout(20000)});}
export async function POST(req){
 const h=headers(),reply=(status,value)=>new Response(JSON.stringify(value),{status,headers:h});
 if(process.env.VERCEL_ENV!=='production'||new URL(req.url).origin!=='https://spm-premium-staging.vercel.app')return reply(404,{error:'not_found'});
 const origin=new URL(req.url).origin;
 if(req.headers.get('origin')!==origin||!req.headers.get('content-type')?.startsWith('application/json'))return reply(403,{error:'invalid_origin'});
 try{
  const raw=await req.text();if(raw.length>524288)return reply(413,{error:'too_large'});
  const body=JSON.parse(raw),jar=cookies(req);let token=jar[names.access],refresh=jar[names.refresh];
  if(body.op==='logout'){if(token)try{await fetch(BASE+'/auth/v1/logout?scope=local',{method:'POST',headers:{apikey:KEY,Authorization:'Bearer '+token},signal:AbortSignal.timeout(5000)});}catch{}clear(h);return reply(200,{ok:true});}
  if(body.op==='login'){
   if(typeof body.email!=='string'||typeof body.password!=='string'||body.email.length>254||body.password.length>256)return reply(400,{error:'invalid_login'});
   const s=await auth('password',{email:body.email,password:body.password});if(!s){clear(h);return reply(401,{error:'invalid_login'});}
   const result=await training(s.access_token,{op:'read'});if(!result.ok){clear(h);return reply(result.status,{error:result.status===403?'control_access_required':'control_unavailable'});}
   session(h,s);return reply(200,await result.json());
  }
  if(!token&&!refresh)return reply(401,{error:'sign_in_required'});
  let result=token?await training(token,body):null;
  if(!result||result.status===401){
   if(!refresh){clear(h);return reply(401,{error:'sign_in_required'});}
   const s=await auth('refresh_token',{refresh_token:refresh});if(!s){clear(h);return reply(401,{error:'sign_in_required'});}
   session(h,s);result=await training(s.access_token,body);
  }
  return reply(result.status,await result.json());
 }catch{return reply(503,{error:'control_unavailable'});}
}
export async function GET(){return new Response(JSON.stringify({error:'method_not_allowed'}),{status:405,headers:headers()});}
