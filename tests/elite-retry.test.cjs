const {test}=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const src=fs.readFileSync(__dirname+'/../elite/pago.js','utf8');
const signed='https://checkout.wompi.co/p/?amount-in-cents=19300000';
function harness({search='',ready={ready:true,amountInCents:19300000,currency:'COP'},status={state:'pending'},buy={url:signed}}={}){
 const ops=[],nodes=new Map(),opens=[],replacements=[],events={};let active=false,unlock;
 const node=id=>{if(!nodes.has(id))nodes.set(id,{hidden:true,disabled:false,textContent:'',href:'/premium-v2/elite/login.html',style:{}});return nodes.get(id)};
 const flow={active:()=>active,begin(fn){active=true;unlock=fn;return true},post:async(path,opts)=>{const b=JSON.parse(opts.body);ops.push(b);const r=b.op==='status'?status:b.op==='buy'?buy:ready;return{ok:!r.error,json:async()=>r}},complete(){active=false;const fn=unlock;unlock=null;fn?.()},openPayment(url,amount){opens.push({url,amount})},returned(){return false},id:()=> '1'.repeat(24)};
 const document={getElementById:node,querySelectorAll:()=>[],addEventListener:(key,fn)=>events[key]=fn,hidden:false};
 const loc={href:'https://spm-premium-staging.vercel.app/elite/'+search,origin:'https://spm-premium-staging.vercel.app',replace(x){replacements.push(x)},assign(x){replacements.push(x)}};
 vm.runInNewContext(src,{document,window:{SPMCheckout:flow,addEventListener:(key,fn)=>events[key]=fn},location:loc,history:{replaceState(){}},URL,URLSearchParams,Intl,clearTimeout(){},setTimeout(){return 1},navigator:{onLine:true}});
 return {ops,node,opens,replacements,flush:()=>new Promise(r=>setImmediate(r))};
}
test('Elite normal offer is read-only and buy keeps the server-authorized price',async()=>{const h=harness();await h.flush();assert.deepEqual(h.ops.map(x=>x.op),['ready']);h.node('buy').onclick();await h.flush();assert.deepEqual(h.ops.map(x=>x.op),['ready','buy']);assert.equal(h.opens[0].amount,19300000)});
test('Elite callback confirmed rejection is retryable in one click with server-signed amount',async()=>{const h=harness({search:'?id=mock-transaction',status:{state:'failed'}});await h.flush();h.node('retry').onclick();await h.flush();assert.deepEqual(h.ops.map(x=>x.op),['status','buy']);assert.equal(h.ops[1].transaction,undefined);assert.equal(h.opens[0].amount,19300000)});
test('Elite pending callback cannot open another transaction',async()=>{const h=harness({search:'?id=mock-transaction'});await h.flush();h.node('retry').onclick();await h.flush();assert.deepEqual(h.ops.map(x=>x.op),['status','status']);assert.equal(h.opens.length,0);assert.ok(h.ops.every(x=>x.transaction==='mock-transaction'))});
test('Elite pending without callback allows explicit retry, server remains authority',async()=>{const h=harness({ready:{state:'pending'},buy:{state:'pending'}});await h.flush();h.node('retry').onclick();await h.flush();assert.deepEqual(h.ops.map(x=>x.op),['ready','buy']);assert.equal(h.opens.length,0)});
test('Elite mismatched or missing signed amount never opens',async()=>{for(const url of ['https://checkout.wompi.co/p/?amount-in-cents=1','https://checkout.wompi.co/p/']){const h=harness({buy:{url}});await h.flush();h.node('buy').onclick();await h.flush();assert.equal(h.opens.length,0);}});
