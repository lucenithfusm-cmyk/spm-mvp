const {test}=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const src=fs.readFileSync(__dirname+'/../nutrition/nutrition.js','utf8');
function harness({stale=false,hash='',hidden=false,status={state:'failed'},buy={url:'synthetic-signed-link'}}={}){
 const nodes=new Map(),ops=[],opens=[],storage=new Map(stale?[['spm.nutrition.verify',String(Date.now())]]:[]);
 const node=id=>{if(!nodes.has(id))nodes.set(id,{hidden:true,disabled:false,textContent:'',focus(){},scrollIntoView(){}});return nodes.get(id)};
 let active=false,unlock=null;
 const flow={id:()=> '1'.repeat(24),active:()=>active,begin(fn){active=true;unlock=fn;return true},post:async(path,opt)=>{const {op}=JSON.parse(opt.body);ops.push(op);return {ok:true,json:async()=>op==='buy'?buy:status}},complete(){active=false;const fn=unlock;unlock=null;fn?.()},returned(){return false},openPayment(url,amount){opens.push({url,amount})}};
 const document={querySelector:node,querySelectorAll:s=>[node(s)],hidden,addEventListener(){}};
 const location={hash,search:'',pathname:'/nutrition/'};
 const sessionStorage={getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v),removeItem:k=>storage.delete(k)};
 vm.runInNewContext(src,{window:{SPMCheckout:flow,addEventListener(){}},document,location,sessionStorage,history:{replaceState(){}},URLSearchParams,clearTimeout(){},setTimeout(){return 1},navigator:{onLine:true}});
 return {ops,opens,node,flush:()=>new Promise(r=>setImmediate(r))};
}
test('explicit Nutrition click overrides stale browser marker, server still decides',async()=>{
 const h=harness({stale:true,hash:'#comprar'});await h.flush();assert.deepEqual(h.ops,['buy']);assert.equal(h.opens[0].amount,2990000);
});
test('confirmed failure permits immediate retry; no timer or automatic charge',async()=>{
 const h=harness({stale:true});await h.flush();assert.deepEqual(h.ops,['status']);assert.equal(h.node('#back-offer').hidden,false);
 h.node('#back-offer').onclick();await h.flush();assert.deepEqual(h.ops,['status','buy']);assert.equal(h.opens.length,1);
});
test('pending remains under server authority and does not repeat automatically',async()=>{
 const h=harness({hash:'#comprar',buy:{state:'pending'}});await h.flush();assert.deepEqual(h.ops,['buy']);assert.equal(h.opens.length,0);assert.equal(h.node('#back-offer').hidden,false);
});
test('hidden CTA load never reserves an order',async()=>{const h=harness({hash:'#comprar',hidden:true});await h.flush();assert.deepEqual(h.ops,[])});
