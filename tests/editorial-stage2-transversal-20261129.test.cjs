const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const root=path.resolve(__dirname,'..'),read=p=>fs.readFileSync(path.join(root,p),'utf8');
const breathingEntry=read('premium-v2/breathing-lab/index.html');
const breathingBundle='premium-v2/breathing-lab/'+breathingEntry.match(/src="\.\/(assets\/index-[^"]+\.js)"/)[1];
const docs=["docs/qa/editorial-stage2-desire-a-20261129.json","docs/qa/editorial-stage2-desire-b-20261129.json","docs/qa/editorial-stage2-erection-a-20261129.json","docs/qa/editorial-stage2-erection-b-20261129.json","docs/qa/editorial-stage2-sensate-connection-confidence-20261129.json","docs/qa/editorial-stage2-wellness-video-20261129.json","docs/qa/editorial-stage2-breathing-20261129.json","docs/qa/editorial-stage2-video-context-20261129.json"];
const scripts=["daily-support-plan-v1.js","spm-video-library.js","nutrition-daily-cards-v1.js","sleep-library-v1.js","wellness-daily-tip-v1.js","sensate-lab-bridge-v1.js","breathing-lab-bridge-v1.js","erection-daily-plan-v1.js","erection-practice-v1.js","erection-day1-touch-v1.js","erection-day2-touch-v1.js","erection-day3-touch-v1.js","erection-day4-touch-v1.js","erection-day5-touch-v1.js","erection-day6-touch-v1.js","erection-day7-touch-v1.js","erection-day8-touch-v1.js","erection-day9-touch-v1.js","erection-day10-touch-v1.js","confianza-nuevas/activities.js","conexion-satisfaccion/guiones.js","desire-day1-touch-v1.js","desire-day2-touch-v1.js","desire-day3-touch-v1.js","desire-week1-bridge-v1.js","desire-week2-bridge-v1.js","desire-week3-bridge-v1.js","desire-week4-bridge-v1.js"];
const version="20261129-editorial-stage2b";

test('all editorial revisions match their active source and preserve audit trail',()=>{
 let total=0;
 for(const doc of docs){
  const data=JSON.parse(read(doc));assert.deepEqual(data.unmatched||[],[],doc);
  for(const {file,after,count} of data.changes){
   assert.equal(typeof after,'string');const activeFile=file.startsWith('premium-v2/breathing-lab/assets/')?breathingBundle:file;assert.ok(read(activeFile).includes(after),file+': '+after.slice(0,75));total+=count;
  }
 }
 assert.equal(total,182);
});
test('the six domains share the same current clinical script versions in Today and the reviewer',()=>{
 const live=read('premium-v2/live.html'),review=read('premium-v2/program-review-v1.js');
 const elite=read('premium-v2/elite/modules.js');
 const focal=new Set(['sensate-lab-bridge-v1.js','desire-week3-bridge-v1.js']);
 for(const file of scripts){
  const token=file+'?v='+(focal.has(file)?'20261203-focal2':version);
  for(const bundle of [live,review,elite])assert.ok(bundle.includes(token),file);
 }
});
test('Desire weeks 3 and 4 metadata remain synchronized',()=>{
 for(const n of [3,4]){
  const context={window:{}};
  vm.runInNewContext(read('premium-v2/desire-week'+n+'-v1/screens.js'),context);
  assert.deepEqual(JSON.parse(JSON.stringify(context.window['SPM_WEEK'+n+'_SCREENS'])),JSON.parse(read('premium-v2/desire-week'+n+'-v1/screens.json')));
 }
});
test('active breathing narration preserves 18 entries and is anatomically coherent',()=>{
 const source=read('labs/breathing/src/lib/breath-data.ts'),bundle=read(breathingBundle);
 const m=source.match(/export const trainerLines: string\[\] = (\[[\s\S]*?\n\]);/);
 const active=vm.runInNewContext(m[1]);assert.equal(active.length,18);
 const shipped=bundle.match(/(\["Cuando respiras a un ritmo cómodo[\s\S]*?\]),[\w$]+=\[/);
 assert.deepEqual(JSON.parse(shipped[1]),JSON.parse(JSON.stringify(active)));
 assert.match(active[1],/El aire entra en los pulmones/);assert.match(active[9],/Al inspirar/);assert.match(active[9],/Evita empujar/);
 assert.match(active[16],/mareo o malestar/);
});
