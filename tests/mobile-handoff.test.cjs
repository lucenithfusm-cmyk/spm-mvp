const {test}=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),{webcrypto}=require('node:crypto');
const src=fs.readFileSync(__dirname+'/../checkout/mobile.js','utf8');
const ref='SPM-VITALITY-20261230-0123456789ABCDEF';
const url='https://checkout.wompi.co/p/?currency=COP&amount-in-cents=10900000&reference='+ref+'&redirect-url='+encodeURIComponent('https://spm-premium-staging.vercel.app/vitality/');
function harness(){
 const nodes=new Map(),events={},timers=new Map(),navigation=[],marks=[];let seq=0,release=0,lookup=0;
 const el=id=>{if(!nodes.has(id)){const attributes=new Map();nodes.set(id,{hidden:true,open:false,dataset:{product:'vitality'},setAttribute:(k,v)=>attributes.set(k,v),removeAttribute(k){attributes.delete(k);if(k==='href')this.href='';},addEventListener:(k,fn)=>events[k]=fn,showModal(){this.open=true;},close(){this.open=false;},focus(){},attrs:attributes});}return nodes.get(id);};
 const document={getElementById:el,activeElement:null,hidden:false,addEventListener:(k,fn)=>events[k]=fn};
 const window={addEventListener:(k,fn)=>events[k]=fn};
 vm.runInNewContext(src,{window,document,navigator:{sendBeacon(path,body){marks.push(path);return true}},location:{assign:x=>navigation.push(x)},sessionStorage:{setItem(){},getItem(){return null}},URL,URLSearchParams,Blob,crypto:webcrypto,fetch:()=>{throw Error('unexpected fetch')},clearTimeout:n=>timers.delete(n),setTimeout:(fn,ms)=>{timers.set(++seq,{fn,ms});return seq}});
 const begin=()=>window.SPMCheckout.begin(()=>release++);
 const open=raw=>window.SPMCheckout.openPayment(raw||url,10900000,()=>release++,()=>lookup++);
 return {el,events,timers,navigation,marks,begin,open,document,get release(){return release},get lookups(){return lookup},flow:window.SPMCheckout};
}
test('validated Wompi manual link available immediately and same signed URL; no second buy',()=>{const h=harness();assert.equal(h.begin(),true);h.open();assert.deepEqual(h.navigation,[url]);assert.equal(h.el('flow-next').hidden,false);assert.equal(h.el('flow-next').href,url);let prevented=false;h.el('flow-next').onclick({preventDefault(){prevented=true}});assert.equal(prevented,false);assert.deepEqual(h.navigation,[url]);assert.ok([...h.timers.values()].some(x=>x.ms===4000));});
test('block malformed destination and amount before navigation',()=>{const h=harness();h.begin();for(const raw of [url.replace('10900000','1'),url.replace('checkout.wompi.co','evil.invalid')])assert.throws(()=>h.open(raw));assert.deepEqual(h.navigation,[]);});
test('bank switch only checks state, never creates another checkout',()=>{const h=harness();h.begin();h.open();h.document.hidden=true;h.events.visibilitychange();h.document.hidden=false;h.events.visibilitychange();assert.equal(h.lookups,1);assert.equal(h.flow.active(),false);assert.equal(h.navigation.length,1);});
