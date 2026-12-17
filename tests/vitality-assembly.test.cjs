'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const {execFileSync}=require('node:child_process');
const ROOT=path.resolve(__dirname,'..');
const APPROVED='2e35361e867f5fd2aa35d8040203cb7bb89e618e';
const read=p=>fs.readFileSync(path.join(ROOT,p),'utf8');
function route({adaptVitality=true}={}){
 const h=require('./helpers/agenda-harness.cjs')();
 const scripts=['premium-v2/agenda-pelvic8-20261129.js','premium-v2/agenda-focal-sequence-20261203.js',...(adaptVitality?['premium-v2/vitality/checkpoint.js']:[])];
 for(const p of scripts)vm.runInContext(read(p),h.context,{filename:p});
 const c=h.makeContext('erection',1,{productKey:'vitality',secondary:'desire',motives:['erection','desire','confidence'],scheduleVersion:'spm-20261203-v4'});
 h.setContext(c);return {h,c};
}
function manifest(file){
 const html=read(file),link=(html.match(/<link\b[^>]*rel=["']manifest["'][^>]*>/i)||[])[0];
 assert.ok(link,'manifest link in '+file);
 const href=link.match(/href=["']([^"']+)/i)?.[1];assert.ok(href);
 const u=new URL(href,new URL(file,'https://example.test/'));
 return {html,value:JSON.parse(read(u.pathname.slice(1))),url:u};
}
test('Vitality uses the complete approved mixed route without EP or duplicate practices',()=>{
 const {h,c}=route(),rows=[];
 for(let day=1;day<=28;day++){
  const p=h.window.SPM_AGENDA.resolve({...c,day});
  assert.equal(p.ok,true,`day ${day}: ${p.reason||p.code||''}`);
  const list=p.assignments;assert.ok(list.length>0&&list.length<=6,`day ${day}: card count`);
  assert.equal(new Set(list.map(a=>a.id)).size,list.length,`day ${day}: duplicate activity`);
  assert.equal(new Set(list.map(a=>a.contentId)).size,list.length,`day ${day}: duplicate content`);
  assert.ok(list.every(a=>!['ejaculation','ep-checkpoint'].includes(a.kind)),`day ${day}: EP exercise`);
  assert.equal(list.some(a=>a.pelvicIntent==='scheduled')&&list.some(a=>a.pelvicIntent==='daily-relax'),false,`day ${day}: pelvic load`);
  rows.push({day,list});
 }
 const days=predicate=>rows.filter(r=>r.list.some(predicate)).map(r=>r.day);
 assert.deepEqual(days(a=>a.kind==='erection'),[1,3,6,9,12,15,18,21,24,27]);
 assert.deepEqual(days(a=>a.kind==='desire'),Array.from({length:28},(_,i)=>i+1));
 assert.deepEqual(days(a=>a.kind==='pelvic'&&a.pelvicIntent==='daily-relax'),[3,5,10,12,17,21,24,26]);
 assert.deepEqual(days(a=>a.kind==='sensate'),[4,8,12,15,17]);
 assert.deepEqual(days(a=>a.kind==='confidence'||a.contentId?.startsWith('confidence:')),[11,25],'confidence practices remain; weekly evaluations are integrated into the two milestones');
 assert.deepEqual(rows.flatMap(r=>r.list.filter(a=>a.kind==='pelvic'&&a.pelvicIntent==='daily-relax').map(a=>a.pelvicSession)),[1,2,3,4,5,6,7,8]);
 const focalII=rows.flatMap(r=>r.list.filter(a=>a.kind==='desire'&&a.sourceDay===19).map(a=>({day:r.day,sourceDay:a.sourceDay})));
 assert.deepEqual(focalII,[{day:19,sourceDay:19}]);
 assert.equal(rows[0].list.some(a=>a.kind==='program-checkpoint'),false,'day 1 has no duplicate assessment card');
 assert.equal(rows[0].list.filter(a=>a.kind==='erection'&&a.id==='main').length,1,'day 1 keeps the approved initial assessment in Firmeza');
 for(const day of [7,14,21,28])assert.equal(rows[day-1].list.some(a=>a.kind==='confidence'||a.id==='de-confidence-'+day),false,`day ${day}: no separate weekly confidence evaluation`);
 for(const day of [14,28])assert.equal(rows[day-1].list.filter(a=>a.kind==='program-checkpoint').length,1,`day ${day}: one integrated evaluation`);
 assert.equal(rows[6].list.some(a=>a.kind==='program-checkpoint'),false,'day 7 does not gain a replacement evaluation');
 const reminder=rows[20].list.filter(a=>a.kind==='program-checkpoint');
 assert.ok(reminder.length<=1,'day 21 can only remind an outstanding intermediate evaluation');
 for(const item of reminder)assert.equal(item.contentId,'checkpoint:14','day 21 does not introduce a third evaluation');
});
test('consolidating Vitality weekly evaluations preserves the central and Control agendas',()=>{
 const adapted=route(),original=route({adaptVitality:false});
 for(const product of [{productKey:'elite',primary:'erection',secondary:'desire',motives:['erection','desire','confidence']},{productKey:'control',primary:'ejaculation',secondary:null,motives:['ejaculation']}]){
  for(const day of [1,7,14,21,28]){
   const c={...adapted.c,...product,day},before=original.h.window.SPM_AGENDA.resolve(c),after=adapted.h.window.SPM_AGENDA.resolve(c);
   assert.equal(before.ok,true,`${product.productKey} day ${day}: reference resolves`);
   assert.equal(after.ok,true,`${product.productKey} day ${day}: adapted resolves`);
   assert.deepEqual(JSON.parse(JSON.stringify(after.assignments)),JSON.parse(JSON.stringify(before.assignments)),`${product.productKey} day ${day}: approved assignments remain intact`);
  }
 }
});
test('unknown pelvic readiness does not become automatic eligibility in Vitality',()=>{
 const {h,c}=route();
 for(let day=1;day<=28;day++)assert.equal(h.window.SPM_DAILY_PRACTICE.assignments({...c,day,answers:{}}).some(a=>a.pelvicIntent==='scheduled'),false,`day ${day}`);
 const ready={...c,answers:{...c.answers,pf_awareness:'good_control',pf_tension:1}};
 const days=Array.from({length:28},(_,i)=>i+1).filter(day=>h.window.SPM_DAILY_PRACTICE.assignments({...ready,day}).some(a=>a.pelvicIntent==='scheduled'));
 assert.deepEqual(days,[2,6,9,13,16,20,23,27]);
});
test('Vitality install identities and launch URLs keep the review separate from patient access',()=>{
 const a=manifest('premium-v2/vitality/index.html'),b=manifest('premium-v2/vitality/review.html');
 assert.notEqual(a.value.id,b.value.id);
 assert.notEqual(a.value.id,JSON.parse(read('spm-app/control.webmanifest')).id);
 assert.match(a.html,/data-vitality-mode=["']live["']/);
 assert.match(b.html,/data-vitality-mode=["']review["']/);
 for(const {value:m,url} of [a,b]){
  assert.equal(m.name.startsWith('SPM Vitality'),true);
  assert.equal(m.display,'standalone');
  assert.equal(m.scope,'/premium-v2/vitality/');
  const start=new URL(m.start_url,url);
  assert.equal(start.pathname.startsWith(m.scope),true);
  assert.ok(fs.existsSync(path.join(ROOT,start.pathname.slice(1))));
  for(const icon of m.icons){const file=new URL(icon.src,url);const png=fs.readFileSync(path.join(ROOT,file.pathname.slice(1)));assert.equal(png.readUInt32BE(16),Number(icon.sizes.split('x')[0]));assert.equal(png.readUInt32BE(20),Number(icon.sizes.split('x')[1]));}
 }
 assert.match(a.value.start_url,/\/index\.html/);assert.match(b.value.start_url,/\/review\.html/);
});
test('approved shared clinical resources are preserved byte for byte',()=>{
 // The shared techniques and store were revised after the first Vitality
 // split. Compare against the last release and verify the exact approved
 // integration changes, including the shared day counter and Control gate.
 const release='be5f7b550ef6245f7c31353aa452543ea0eeeb51';
 const integrated={
  "spm-app/store-v1.js": "68524e40bc8f54ffe31451815fece159067a740b",
  "premium-v2/control-checkpoint-v1.js": "39bc33da662f86d314e6d77b202a55a8924fecc0",
  "premium-v2/control-sandbox-entry.js": "66a508ec149a87482ce225cec392e7be54c14a99",
  "premium-v2/control-sandbox.html": "5f6f6bbc4ddf8900ca66a31351f4db61b1887de5",
  "premium-v2/control.html": "ed8350cc8a8d06d9049cf7562966b08cc80cfd54",
  "premium-v2/live.html": "007511435bceb2dc823016193541406b01faf7b6",
  "premium-v2/program-review-v1.js": "3b5a153bf8ad43b7e934a7b472034af2433064d3",
  "premium-v2/spm-control-review.html": "249286d607ea98ce27353484e8d011d46741ab45",
  "premium-v2/daily-practice-v1.js": "f6b31300991d7a5f138ca6e576e1eb353ef75cc6"
};
 const names=execFileSync('git',['diff','--name-only',release,'--','premium-v2','spm-app'],{cwd:ROOT,encoding:'utf8'}).trim().split('\n').filter(Boolean);
 for(const file of names){
  if(file.startsWith('premium-v2/vitality/')||file.startsWith('premium-v2/elite/')||file.startsWith('spm-app/vitality'))continue;
  assert.equal(execFileSync('git',['hash-object',file],{cwd:ROOT,encoding:'utf8'}).trim(),integrated[file],file);
 }
 const tree=execFileSync('git',['ls-tree','-r','--name-only',APPROVED,'premium-v2','spm-app'],{cwd:ROOT,encoding:'utf8'}).trim().split('\n').filter(Boolean);
 const deleted=tree.filter(p=>!fs.existsSync(path.join(ROOT,p)));
 assert.deepEqual(deleted,[],'Central/Control resources must not be removed');
});
test('Vitality worker handles only its navigation scope and gives a reconnect response without a cache',async()=>{
 const handlers={},self={location:{origin:'https://example.test'},addEventListener:(name,fn)=>{handlers[name]=fn;}};
 const requests=[];
 vm.runInNewContext(read('premium-v2/vitality/sw.js'),{self,URL,Response,fetch:request=>{requests.push(request.url);return Promise.reject(Error('offline'));}},{filename:'vitality/sw.js'});
 for(const url of ['https://example.test/premium-v2/control.html','https://example.test/premium-v2/live.html','https://example.test/api/spm-vitality-training','https://example.test/premium-v2/vitality/entry.js','https://other.test/premium-v2/vitality/index.html']){
  let handled=false;handlers.fetch({request:{url,method:'GET',mode:url.endsWith('.js')?'cors':'navigate'},respondWith(){handled=true;}});assert.equal(handled,false,url);
 }
 let response;
 handlers.fetch({request:{url:'https://example.test/premium-v2/vitality/review.html',method:'GET',mode:'navigate'},respondWith(promise){response=promise;}});
 assert.ok(response);const result=await response;assert.equal(result.status,503);assert.match(await result.text(),/Volvamos a conectar/);assert.equal(result.headers.get('cache-control'),'no-store');assert.equal(requests.length,1);
});
