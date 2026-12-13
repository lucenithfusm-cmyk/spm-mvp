import {POST} from '../../api/spm-vitality-checkout.mjs';
import assert from 'node:assert/strict';
process.env.VERCEL_ENV='production';process.env.SPM_VITALITY_ENABLED='true';process.env.SPM_VITALITY_PORTAL='a'.repeat(64);
const origin='https://spm-premium-staging.vercel.app';
function req(op,site=origin){return new Request(origin+'/api/spm-vitality-checkout',{method:'POST',headers:{'content-type':'application/json',origin:site},body:JSON.stringify({op,amount:123,account:'fake',browser:'fake'})})}
global.fetch=async (url,init)=>{
const b=JSON.parse(init.body);
assert.equal(b.amount,undefined);assert.equal(b.account,undefined);assert.notEqual(b.browser,'fake');
assert.equal(init.headers['x-spm-portal'],process.env.SPM_VITALITY_PORTAL);
return Response.json(b.op==='activate'?{state:'active',session:{access_token:'abc.def.ghi',refresh_token:'abcd'}}:b.op==='buy'?{url:'https://checkout.wompi.co/p/?amount-in-cents=1'}:{ready:true,amountInCents:10900000,currency:'COP'})};
assert.equal((await POST(req('buy','https://example.org'))).status,403);
assert.equal((await POST(req('sync'))).status,400);
assert.equal((await POST(req('buy'))).status,503);
assert.equal((await POST(req('ready'))).status,200);
let res=await POST(req('activate'));assert.equal(res.status,200);assert.equal(res.headers.getSetCookie().length,3);
for(const cookie of res.headers.getSetCookie())assert.match(cookie,/Secure; HttpOnly; SameSite=Lax/);
assert.deepEqual(await res.json(),{state:'active',signedIn:true});
console.log('Proxy API OK');
