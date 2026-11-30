const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const root=path.resolve(__dirname,'..'),window={};
vm.runInNewContext(fs.readFileSync(path.join(root,'premium-v2/agenda-balanced-20261128.js'),'utf8'),{window});
const {build,sessions}=require('../premium-v2/agenda-pelvic8-20261129.js');
const base=window.SPM_BALANCED_AGENDA_MANIFEST,{manifest}=build(base,sessions);
const rows=d=>Object.entries(d).flatMap(([day,v])=>[v.primary,v.support,...v.resources].filter(Boolean).map(a=>({day:+day,a})));
for(const [r,days] of Object.entries({...manifest.routes,...manifest.variants})){
 test(r+' · 28 days; eight distinct voluntary Lab encounters; no lost activities',()=>{
 const flat=rows(days),before=rows(({...base.routes,...base.variants})[r]),lab=flat.filter(x=>x.a.family==='pelvic_lab');
 assert.equal(Object.keys(days).length,28);assert.equal(lab.length,8);assert.equal(lab[2].day,10);assert.equal(lab[5].day,21);
 assert.deepEqual(lab.map(x=>x.a.pelvicSession),[1,2,3,4,5,6,7,8]);
 assert.equal(new Set(lab.flatMap(x=>x.a.pelvicActivityIds)).size,18);
 assert.equal(lab.flatMap(x=>x.a.pelvicActivityIds).length,18);
 for(let w=0;w<4;w++)assert.equal(lab.filter(x=>Math.floor((x.day-1)/7)===w).length,2);
 for(const x of lab){assert.equal(x.a.optional,true);assert.equal(x.a.pelvicIntent,'daily-relax');assert.ok(!flat.some(y=>y.day===x.day&&y.a.family==='pelvic_strength'));}
 const comparable=x=>[x.day,x.a.id,x.a.contentId,x.a.sourceDay,x.a.contentVersion,x.a.optional,x.a.condition];
 assert.deepEqual(flat.filter(x=>x.a.family!=='pelvic_lab').map(comparable),before.filter(x=>x.a.family!=='pelvic_lab').map(comparable));
 for(let d=1;d<=28;d++){const a=flat.filter(x=>x.day===d).map(x=>x.a);assert.ok(a.length);assert.equal(new Set(a.map(x=>x.id)).size,a.length);assert.equal(new Set(a.map(x=>x.contentId)).size,a.length);assert.ok(a.every(x=>x.scheduledDay===d));}
 });
}
test('client shared version and source inventory',()=>{
 const ctx={window:{}};vm.runInNewContext(fs.readFileSync(path.join(root,'premium-v2/pelvic-floor-lab/session-content-20261129.js'),'utf8'),ctx);
 const content=ctx.window.SPM_PELVIC8_CONTENT;
 assert.equal(content.activities.length,18);assert.deepEqual(JSON.parse(JSON.stringify(content.sessions)),sessions);
 const live=fs.readFileSync(path.join(root,'premium-v2/live.html'),'utf8'),review=fs.readFileSync(path.join(root,'premium-v2/program-review-v1.js'),'utf8');
 for(const s of [live,review])assert.ok(s.includes('agenda-pelvic8-20261129.js'));
});

test('approved visual mappings are attached to the content rather than a route-specific date',()=>{const ctx={window:{}};vm.runInNewContext(fs.readFileSync(path.join(root,'premium-v2/pelvic-floor-lab/session-content-20261129.js'),'utf8'),ctx);const a=ctx.window.SPM_PELVIC8_CONTENT.activities;assert.equal(a.find(x=>x.id==='technique').visual,'approved-prepare');assert.equal(a.find(x=>x.id==='relax-first').visual,'approved-check');assert.equal(a.find(x=>x.id==='overload').visual,'approved-stop');});
