const {test}=require('node:test'); const assert=require('node:assert/strict');const vm=require('node:vm');const fs=require('node:fs');const src=fs.readFileSync(__dirname+'/../vitality/pago.js','utf8');
function harness({hash='',search='',ready={ready:true},buy={url:'https://checkout.wompi.co/p/'},prior=false,hidden=false,prerendering=false}={}){
  const ops=[],panels=new Map(),events={},replacement=[],opens=[];let active=false;
  const element=id=>{if(!panels.has(id))panels.set(id,{hidden:true,textContent:'',disabled:false,href:'/premium-v2/vitality/index.html',scrollIntoView(){}});return panels.get(id)};
  const response=op=>op==='buy'?buy:ready;
  const flow={active:()=>active,begin:()=>{active=true;return true},post:async(path,opts)=>{let {op}=JSON.parse(opts.body);ops.push(op);let r=response(op);return {ok:!r.error,json:async()=>r}},complete(){active=false},openPayment(url,amount){opens.push({url,amount})},returned(fn){if(prior){fn();return true}return false},id:()=> '123456789012345678901234'};
  const doc={getElementById:element,querySelectorAll:()=>[],addEventListener:(k,fn)=>events[k]=fn,hidden,prerendering};
  const win={SPMCheckout:flow,addEventListener:(k,fn)=>events[k]=fn};
  const location={href:'https://spm-premium-staging.vercel.app/vitality/'+search+hash,replace(x){replacement.push(x)}};
  const history={replaceState(a,b,x){replacement.push(x);location.href=new URL(x,location.href).href}};
  vm.runInNewContext(src,{window:win,document:doc,location,history,URL,queueMicrotask,clearTimeout:()=>{},setTimeout:()=>1,navigator:{onLine:true}});
  return {ops,panels,events,replacement,opens,flush:()=>new Promise(r=>setImmediate(r))};
}
test('ordinary access: read only, offer visible',async()=>{let h=harness();await h.flush();assert.deepEqual(h.ops,['ready']);assert.equal(h.panels.get('offer').hidden,false);assert.deepEqual(h.opens,[])});
test('explicit CTA: validates status, one order, fixed price',async()=>{let h=harness({hash:'#comprar'});await h.flush();assert.deepEqual(h.ops,['ready','buy']);assert.equal(h.opens.length,1);assert.equal(h.opens[0].amount,10900000);assert.deepEqual(h.replacement,['/vitality/'])});
for (let state of ['pending','retry_wait','active','paid','failed'])test('direct intent preserves '+state,async()=>{let h=harness({hash:'#comprar',ready:{state}});await h.flush();assert.deepEqual(h.ops,['ready']);assert.equal(h.opens.length,0)});
test('previous payment return: status only',async()=>{let h=harness({hash:'#comprar',prior:true,ready:{state:'pending'}});await h.flush();assert.deepEqual(h.ops,['status'])});
test('Wompi transaction return: status only',async()=>{let h=harness({hash:'#comprar',search:'?id=1234-5678',ready:{state:'paid'}});await h.flush();assert.deepEqual(h.ops,['status']);assert.equal(h.panels.get('activation').hidden,false)});
test('hidden and prerendered pages do not create orders',async()=>{for(const opts of [{hidden:true},{prerendering:true}]){let h=harness({hash:'#comprar',...opts});await h.flush();assert.deepEqual(h.ops,['ready'])}});
test('checkout failure shows real retry offer; does not loop',async()=>{let h=harness({hash:'#comprar',buy:{error:'unavailable'}});await h.flush();assert.deepEqual(h.ops,['ready','buy']);assert.equal(h.panels.get('offer').hidden,false);assert.equal(h.opens.length,0)});
test('readiness failure must not initiate order',async()=>{let h=harness({hash:'#comprar',ready:{error:'unavailable'}});await h.flush();assert.deepEqual(h.ops,['ready']);assert.equal(h.opens.length,0)});
test('failed payment permits immediate explicit retry',async()=>{const h=harness({ready:{state:'failed'}});await h.flush();h.panels.get('retry').onclick();await h.flush();assert.deepEqual(h.ops,['ready','buy']);assert.equal(h.opens.length,1)});
test('pending with no callback ID sends explicit retry to server, no forced timer',async()=>{const h=harness({ready:{state:'pending'},buy:{state:'pending'}});await h.flush();h.panels.get('retry').onclick();await h.flush();assert.deepEqual(h.ops,['ready','buy']);assert.equal(h.opens.length,0)});
test('pending with callback transaction checks status only',async()=>{const h=harness({search:'?id=1234-5678',ready:{state:'pending'}});await h.flush();h.panels.get('retry').onclick();await h.flush();assert.deepEqual(h.ops,['status','status']);assert.equal(h.opens.length,0)});
