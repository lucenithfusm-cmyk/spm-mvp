/* SPM 03/12/2026 · Focalización progresiva. New candidate: preserve historical plan versions and PF8. */
(function(root){'use strict';
const VERSION='spm-20261203-v4', BASE='spm-20261129-v3';
const I=['sf-i-1','sf-i-2','sf-i-3','sf-i-4','sf-i-5'];
const II=['sf-focus-2','sf-focus-2-solo'];
const routes={
 erection:[19,22,25],ejaculation:[19,21,25],desire:[15,17,19],confidence:[19,22,25],wellbeing:[19,22,25],lifestyle:[19,22,25],
 'erection-desire':[15,17,19],'ejaculation-desire':[19,21,25],'confidence-desire':[19,21,25],'wellbeing-desire':[19,22,25],'lifestyle-desire':[18,21,25]
};
const movements={
 ejaculation:[[21,26,'video']],desire:[[15,26,'video']],confidence:[[26,28,'movement']],wellbeing:[[26,28,'movement']],
 'erection-desire':[[15,26,'video'],[21,18,'movement']],
 'ejaculation-desire':[[21,26,'sleep']],'confidence-desire':[[21,26,'sleep']],'lifestyle-desire':[[18,26,'sleep']]
};
const list=row=>[row.primary,row.support,...row.resources].filter(Boolean);
const set=(row,items)=>{if(!items.length)throw Error('Empty day');row.primary=items[0];row.support=null;row.resources=items.slice(1);};
const isDesireII=a=>a.contentId==='desire:day:19';
const isII=a=>a.practiceId==='sf-focus-2';
function build(base){
 if(base?.version!==BASE)throw Error('Invalid PF8 base');
 const manifest=JSON.parse(JSON.stringify(base));
 manifest.sourceVersion=BASE;manifest.version=VERSION;
 manifest.clinicalPending=(manifest.clinicalPending||[]).filter(s=>!s.startsWith('Focalización II:'));
 const audit={};
 for(const [route,days] of Object.entries({...manifest.routes,...manifest.variants})){
  const plan=routes[route];if(!plan)throw Error('Unknown route '+route);
  const found={},specific=[];
  for(let d=1;d<=28;d++){
   for(const a of list(days[d])){if(I.includes(a.practiceId)||isII(a)){if(found[a.practiceId])throw Error('Duplicate '+a.practiceId);found[a.practiceId]={day:d,a};}if(isDesireII(a))specific.push({day:d,a});}
  }
  if(I.some(id=>!found[id])||!found['sf-focus-2'])throw Error('Missing Focus content '+route);
  if(specific.length>1||specific.length===1&&specific[0].day!==plan[2])throw Error('Invalid Desire II '+route);
  const move=(from,to,a)=>{
   if(from===to)return;
   const start=list(days[from]);if(!start.includes(a))throw Error('Missing move source '+route+' '+from);
   set(days[from],start.filter(x=>x!==a));
   const end=list(days[to]);
   if(end.some(x=>x.contentId===a.contentId))throw Error('Duplicate content '+route+' '+to);
   if(end.some(x=>x.id===a.id)){
    if(a.family!=='sensate')throw Error('Duplicate ID '+route+' '+to+' '+a.id);
    a.id='sensate-'+a.practiceId;
   }
   a.scheduledDay=to;set(days[to],[...end,a]);
  };
  // Keep both approved curricula in the library; only one Phase II assignment.
  const f2=found['sf-focus-2'];
  if(specific.length){set(days[f2.day],list(days[f2.day]).filter(a=>a!==f2.a));}
  else move(f2.day,plan[2],f2.a);
  for(const [idx,id] of [[0,I[3]],[1,I[4]]])move(found[id].day,plan[idx],found[id].a);
  for(const [from,to,family] of movements[route]||[]){
   const resource=list(days[from]).find(a=>a.family===family&&a.optional===true);
   if(!resource)throw Error('Missing balancing resource '+route+' '+from+' '+family);
   move(from,to,resource);
  }
  const sequence=[];let maximum=0;
  for(let d=1;d<=28;d++){
   const row=days[d],items=list(row);
   for(const a of items){
    a.scheduledDay=d;a.assignmentId=VERSION+':'+route+':'+d+':'+a.id;
    if(I.includes(a.practiceId)||isII(a)||isDesireII(a))sequence.push({day:d,id:isDesireII(a)?'desire:day:19':a.practiceId});
   }
   if(new Set(items.map(a=>a.id)).size!==items.length||new Set(items.map(a=>a.contentId)).size!==items.length)throw Error('Daily duplicate '+route+' '+d);
   if(items.some(a=>a.family==='pelvic_strength')&&items.some(a=>a.family==='pelvic_lab'))throw Error('PF conflict '+route+' '+d);
   maximum=Math.max(maximum,items.length);
  }
  if(sequence.length!==6||sequence.slice(0,5).some((s,i)=>s.id!==I[i])||sequence.some((s,i)=>i&&s.day<=sequence[i-1].day)||maximum>6)throw Error('Sequence or load '+route+' '+JSON.stringify({sequence,maximum}));
  audit[route]={sequence,maximum};
 }
 return {manifest,audit};
}
const parse=(v,fallback)=>{try{return JSON.parse(v||'')}catch{return fallback}};
const records=state=>{const rows=parse(state?.['spm-sensate-records'],[]);return Array.isArray(rows)?rows:[];};
const enabled=c=>(c?.scheduleVersion||c?.schedule_version)===VERSION;
const lessonsReviewed=(state,day)=>I.every(id=>records(state).some(r=>r?.practiceId===id&&r.completed===true&&r.lessonCompleted===true&&Number.isInteger(r.day)&&r.day>=1&&r.day<=Number(day)));
const prerequisiteReason=(state,day,safety)=>safety!=='none'?'Hay una indicación clínica pendiente. Revisa tu Performance Map antes de ampliar el contacto.':!lessonsReviewed(state,day)?'Revisa las cinco sesiones de Focalización I antes de ampliar el contacto.':'';
const validReadiness=(r,partner=false)=>r?.comfortable===true&&r?.willing===true&&Number.isInteger(r.pressure)&&r.pressure>=0&&r.pressure<7&&(!partner||r.partnerConsent===true);
const api=Object.freeze({VERSION,BASE,I,II,build,enabled,records,lessonsReviewed,prerequisiteReason,validReadiness});
if(typeof module==='object'&&module.exports){module.exports=api;return;}
root.SPM_FOCAL_SEQUENCE=api;
if(root.SPM_PELVIC8_AGENDA_MANIFEST)root.SPM_FOCAL_SEQUENCE_AGENDA_MANIFEST=build(root.SPM_PELVIC8_AGENDA_MANIFEST).manifest;
})(typeof window==='undefined'?globalThis:window);
