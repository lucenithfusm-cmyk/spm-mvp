const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const root=path.resolve(__dirname,'..'),window={};
vm.runInNewContext(fs.readFileSync(path.join(root,'premium-v2/agenda-balanced-20261128.js'),'utf8'),{window});
const {build,sessions}=require('../premium-v2/agenda-pelvic8-20261129.js');
const base=window.SPM_BALANCED_AGENDA_MANIFEST,{manifest}=build(base,sessions);
const rows=d=>Object.entries(d).flatMap(([day,v])=>[v.primary,v.support,...v.resources].filter(Boolean).map(a=>({day:+day,a})));
for(const [r,days] of Object.entries({...manifest.routes,...manifest.variants})){
 test(r+' · 28 days; eight distinct voluntary Lab encounters; no lost activities',()=>{
 const flat=rows(days),before=rows(({...base.routes,...base.variants})[r]),lab=flat.filter(x=>x.a.family==='pelvic_lab');
 assert.equal(Object.keys(days).length,28);assert.equal(lab.length,8);assert.equal(lab[2].day,10);assert.equal(lab[5].day,21);assert.equal(lab[6].day,24);assert.equal(lab[7].day,26);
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

// The Control revision (20261204-control-pf8-final1) separates the opening,
// interactive map, posture choices and optional feedback from the timed practice.
const lab=path.join(root,'premium-v2/pelvic-floor-lab');
const file=name=>fs.readFileSync(path.join(lab,name),'utf8');
const art={
 welcome:'spm-pf-welcome.gif', anatomy:'pelvic-anatomy-Be2oguaa.jpg',
 seated:'spm-posture-seated-20261113.webp', reclined:'spm-posture-reclined-20261113.webp',
 hand:'spm-pf-abdominal-contact-clean.png', release:'spm-pf-day24-release.gif',
 breathing:'spm-pf-day24-breathe.gif', feedback:'spm-pf-day26-breathe.gif'
};
function encounter(session,day){
 const handlers={},spoken=[],writes=[],clock={},remaining={};
 const context={day,pelvicSession:session,origin:'dailyPlan',intent:'daily-relax',activityId:'pelvic-daily-lab',restriction:'none'};
 const node={innerHTML:'',addEventListener:(name,fn)=>{handlers[name]=fn},
  querySelector:key=>({'#clock':clock,'#remaining':remaining}[key]||null)};
 let now=0,tick=null,canceled=0,lastAudio;
 const window={addEventListener(){},parent:{SPM_PELVIC_LAB_HOST:{
  getContext:()=>context,getState:()=>({}),
  write:(key,value)=>{writes.push([key,value]);return true},
  onResult:value=>{writes.push(['result',value]);return true}
 }},SPM_VOICE:{
  listen(text,options){spoken.push(text);lastAudio=options},
  cancel(){canceled++}
 }};
 const sandbox=vm.createContext({window,document:{getElementById:()=>node,addEventListener(){}},
  performance:{now:()=>now},setInterval:fn=>{tick=fn;return 1},clearInterval:()=>{tick=null}});
 for(const name of ['session-content-20261129.js','session-v3.js'])vm.runInContext(file(name),sandbox,{filename:name});
 const content=window.SPM_PELVIC8_CONTENT;
 function click(action){
  assert.ok(node.innerHTML.includes('data-action="'+action+'"'),'Missing action '+action+' in session '+session);
  handlers.click({target:{closest:()=>({dataset:{action}})}});
 }
 function pictures(...keys){
  const images=[...node.innerHTML.matchAll(/<img\b[^>]+>/g)].map(([tag])=>{
   assert.match(tag,/alt="[^"]+"/);
   return tag.match(/src="assets\/([^"?]+)/)?.[1];
  });
  assert.deepEqual(images,keys.map(key=>art[key]),'Session '+session+' illustrations');
 }
 function listen(expected){
  const count=spoken.length;
  assert.ok(expected && node.innerHTML.includes(expected),'The spoken guide must also be readable');
  click('listen');
  assert.equal(spoken.length,count+1);
  assert.equal(spoken.at(-1),expected);
  assert.equal(lastAudio.lang,'es-CO');
 }
 function advance(ms){assert.ok(tick,'Timer should be running');now+=ms;tick()}
 return {content,click,pictures,listen,spoken,writes,advance,clock,remaining,
  get html(){return node.innerHTML},get canceled(){return canceled},
  get running(){return tick!==null},voice:state=>lastAudio.onstate({state})};
}

test('approved visual mappings follow the content across dates, including posture choices',()=>{
 const html=file('session-v3.html');
 for(const name of ['session-content-20261129.js','session-v3.js']){
  assert.ok(html.includes('src="'+name));
  assert.equal(file(name),fs.readFileSync(path.join(root,'labs/pelvic-floor/public',name),'utf8'));
 }
 for(const name of Object.values(art))assert.ok(fs.statSync(path.join(lab,'assets',name)).size>0,name);
 for(const day of [3,7]){
  const posture=encounter(2,day);
  posture.pictures('seated','reclined');
  for(const position of ['seated','reclined']){
   posture.click('choose:posture:'+position);
   assert.ok(posture.html.includes('data-action="choose:posture:'+position+'" aria-pressed="true"'));
  }
  assert.equal(posture.writes.length,0);
  encounter(3,day).pictures('seated');
  encounter(6,day).pictures('reclined');
 }
});

test('day 24: opens three independent optional visual guides and cancels audio on navigation',()=>{
 const lab=encounter(7,24),guides=lab.content.day24Guides;
 const cases=[['awareness','anatomy',/base de la pelvis/],['breath','breathing',/diafragma/],['release','release',/Afloja/]];
 lab.pictures();
 for(const [key,image,words] of cases){
  lab.click('open-library-guide:'+key);
  lab.pictures(image);
  assert.match(guides[key].trainer,words);
  lab.listen(guides[key].trainer);
  lab.click('return-library');
  lab.pictures();
  assert.match(lab.html,/Ubica la zona, respira y suelta/);
 }
 assert.equal(new Set(lab.spoken).size,3);
 assert.equal(lab.canceled,3);
 lab.click('open-library-guide:release');lab.click('continue-library');
 assert.match(lab.html,/Adapta la práctica a tu ritmo/);
 lab.click('phase:1');
 assert.equal(lab.spoken.at(-1),guides.release.trainer);
 lab.click('choose:progression:posture');lab.click('phase:2');
 assert.match(lab.spoken.at(-1),/Ajusta el apoyo/);
 assert.equal(lab.writes.length,0);
});

test('day 26: distinct feedback guides; navigation does not complete practice',()=>{
 const lab=encounter(8,26),guides=lab.content.day26Guides;
 // Support and exploration share a seated illustration but give different guidance.
 const cases=[['support','seated',/contacto de los pies/],['breath','feedback',/inspiración/],
  ['tension','anatomy',/esfuerzo en los glúteos/],['unclear','seated',/continuar explorando/]];
 lab.pictures();
 for(const [key,image,words] of cases){
  lab.click('open-perception-guide:'+key);lab.pictures(image);
  assert.match(guides[key].trainer,words);
  lab.listen(guides[key].trainer);
  lab.click('return-perception');lab.pictures();
  assert.ok(lab.html.includes('data-action="open-perception-guide:'+key+'" aria-pressed="true"'));
 }
 assert.equal(new Set(lab.spoken).size,4);
 assert.equal(lab.canceled,4);
 lab.click('open-perception-guide:unclear');lab.click('continue-perception');
 assert.match(lab.html,/Integra las habilidades/);
 assert.match(lab.html,/Comenzar mi práctica/);
 lab.click('next');
 assert.match(lab.html,/Registra tu experiencia/);
 lab.click('omit-checkin');lab.click('next');lab.click('next');
 assert.doesNotMatch(lab.html,/data-action="save"/);
 assert.equal(lab.writes.length,0);
});

test('each encounter shows its week and position, with a separate animated opening and anatomical map',()=>{
 const covered=new Set();
 for(let session=1;session<=8;session++){
  const lab=encounter(session,3);
  assert.ok(lab.html.includes('Semana '+Math.ceil(session/2)+' de 4'));
  assert.ok(lab.html.includes('Sesión '+((session-1)%2+1)+' de 2'));
  assert.ok(lab.html.includes('Tu objetivo de esta sesión · '+session+' de 8'));
  for(const [index,id] of sessions[session-1].items.entries()){
   if(index)lab.click('next');
   const item=lab.content.activities.find(x=>x.id===id);
   covered.add(id);
   assert.ok(lab.html.includes('<h1>'+item.title+'</h1>'),id);
   lab.listen(item.trainer);
   if(id==='welcome')lab.pictures('welcome');
   if(id==='map'){
    lab.pictures('release');
    lab.click('choose:map:rest');lab.pictures('anatomy');
    lab.click('choose:map:release');lab.pictures('release');
   }
  }
  assert.equal(lab.writes.length,0);
 }
 assert.equal(covered.size,18);
});

for(const session of [1,2])test('session '+session+' has narrated phases, a visible timer and optional duration',()=>{
 const lab=encounter(session,session===1?3:7),{click,spoken,advance}=lab;
 if(session===1){
  click('next');click('next');click('next');
  assert.match(lab.html,/Semana 1 · Práctica guiada/);
 }else{
  lab.pictures('seated','reclined');click('next');lab.pictures('hand');
  click('listen');assert.match(spoken.at(-1),/Coloca una mano sobre el abdomen/);
 }
 assert.match(lab.html,/id="clock">00:00/);
 assert.match(lab.html,/id="remaining">00:12/);
 const cues=session===1
  ? [/^Percibe\. Nota el apoyo/,/^Dirige la atención al periné/,/^Suelta\. Deja descansar/]
  : [/^Apoya la espalda/,/^Deja entrar y salir el aire/,/^Permite que la mandíbula/];
 click('guide-toggle');assert.match(spoken.at(-1),cues[0]);
 advance(12000);assert.match(spoken.at(-1),cues[1]);
 assert.equal(lab.clock.textContent,'00:12');assert.equal(lab.remaining.textContent,'00:24');
 advance(24000);assert.match(spoken.at(-1),cues[2]);
 assert.equal(lab.clock.textContent,'00:36');assert.equal(lab.remaining.textContent,'00:18');
 assert.match(lab.html,session===1?/Quédate con una sensación cómoda\./:/No empujes ni retengas el aire\./);
 advance(18000);assert.match(lab.html,/Repetir guía/);assert.equal(lab.running,false);
 click('guide-toggle');advance(1000);click('next');
 assert.equal(lab.running,false);assert.equal(lab.writes.length,0);
 assert.match(lab.html,/Volver a mi entrenamiento/);
 assert.doesNotMatch(lab.html,/data-action="save"/);
 click('resume-practice');click('guide-end');
 assert.match(lab.html,/Cierra tu práctica/);
 assert.doesNotMatch(lab.html,/choose:outcome:[^"]+" aria-pressed="true"/);
 click('save');assert.equal(lab.writes.length,0);
 click('choose:outcome:release');click('save');
 assert.equal(lab.writes.filter(([key])=>key==='result').length,1);
 assert.equal(lab.writes.at(-1)[1].weekly.session,session);
});

test('sessions 3–8 have distinct activities, visuals, and contextual narration',()=>{
 const fixtures=[
  [3,['seated'],1,'Recorre el cuerpo y libera esfuerzo',['Mandíbula y hombros','Abdomen y glúteos','Región perineal']],
  [4,['breathing'],1,'Coordina diafragma y piso pélvico',['Inspiración','Espiración','Integra']],
  [5,[],1,'Usa una referencia para reducir el esfuerzo',['Elige un apoyo','Vuelve a tu referencia','Aplica la pausa']],
  [6,['reclined'],1,'Practica una pausa de autocuidado',['Detén el esfuerzo','Busca apoyo','Decide con calma']],
  [7,[],1,'Adapta una práctica a tu necesidad',['Elige','Practica','Lleva a tu rutina']],
  [8,[],0,'Integra lo aprendido',['Prepara','Aplica','Consolida']]
 ];
 for(const [session,images,next,title,labels] of fixtures){
  const lab=encounter(session,session+7),{click,spoken}=lab;
  lab.pictures(...images);
  if(session===4){
   click('choose:breath:inhale');assert.match(lab.html,/abdomen se expanda/);
   click('choose:breath:exhale');assert.match(lab.html,/aire salga sin apretar/);
  }
  if(session===5){
   click('choose:anchor:hands');click('listen-choice:anchor');
   assert.match(spoken.at(-1),/Deja descansar las manos/);
  }
  if(next)click('next');
  assert.ok(lab.html.includes('<h2>'+title+'</h2>'));
  assert.match(lab.html,/id="clock">00:00/);
  if(session===5)click('choose:transfer:partner');
  for(const [i,label] of labels.entries()){
   click('phase:'+i);
   assert.ok(lab.html.includes('<h2>'+label+'</h2>'));
   const cue=spoken.at(-1);
   assert.ok(cue&&lab.html.includes(cue),'Text and audio must match for '+session+'/'+i);
   if(session===5&&i===0)assert.match(cue,/Deja descansar las manos/);
   else if(session===5&&i===2)assert.match(cue,/contacto piel a piel/);
   else assert.equal(cue,lab.content.practices[session-1].steps[i].cue);
   if(session===3&&i===2)lab.pictures('anatomy');
  }
  if(session===6||session===3){
   if(session===6)assert.match(lab.html,/<details><summary>Cuándo pedir orientación/);
   click('previous');click(session===6?'choose:overload:symptom':'choose:relax-first:symptom');
   assert.match(lab.html,/<details open><summary>Cuándo pedir orientación/);
   assert.doesNotMatch(lab.html,/data-action="save"|data-action="guide-toggle"/);
  }
  assert.equal(lab.writes.length,0);
 }
});

test('a slow spoken instruction is not cut short by the timer or saved on exit',()=>{
 const lab=encounter(2,7);
 lab.click('next');lab.click('guide-toggle');lab.voice('playing');
 lab.advance(14000);
 assert.equal(lab.spoken.length,1);assert.equal(lab.remaining.textContent,'00:00');
 lab.voice('ended');lab.advance(250);
 assert.equal(lab.spoken.length,2);assert.match(lab.spoken[1],/Deja entrar y salir/);
 lab.click('previous');
 assert.equal(lab.running,false);assert.equal(lab.canceled,1);assert.equal(lab.writes.length,0);
});
