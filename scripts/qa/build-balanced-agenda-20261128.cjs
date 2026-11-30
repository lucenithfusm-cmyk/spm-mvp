/* Rebuild the candidate from the preserved full inventory. */
function buildBalanced(legacy,reduced){
 const VERSION='spm-20261128-v2',names=['erection','ejaculation','desire','confidence','wellbeing','lifestyle'];
 const manifest={version:VERSION,contentVersion:'20261128',sourceVersion:'legacy',routes:{},variants:{},clinicalPending:['Pelvic Floor Lab: cuatro encuentros actuales conservados; cuatro sesiones adicionales requieren segmentación diferenciada de las pantallas aprobadas.','Focalización II: se conserva la secuencia previa, pendiente de validar prerrequisitos.']};
 const audit={version:VERSION,scope:'Inventario completo; no reducción a una principal y un apoyo. Los recordatorios repetidos del seguimiento se conservan como acceso, no como actividades distintas.',routes:{}};
 const wk=d=>Math.floor((d-1)/7), slug=s=>String(s).toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
 const themes={desire:{1:'baseline',2:'context',3:'breath',4:'attention',5:'context',6:'body',7:'review',8:'activation',9:'activation',10:'activation',11:'pressure',12:'context',13:'confidence',14:'review',15:'intimacy',16:'focus',17:'rhythm',18:'communication',19:'focus',20:'context',21:'review',22:'activation',23:'flexibility',24:'review',25:'continuity',26:'continuity',27:'autonomy',28:'review'},erection:{1:'baseline',2:'context',3:'body',4:'attention',5:'context',6:'activation',7:'review',8:'positions',9:'recovery',10:'continuity'},confidence:{1:'baseline',2:'context',4:'attention',5:'context',7:'review',9:'arousal',10:'skill',12:'skill',13:'confidence',14:'review',15:'transfer',17:'rhythm',18:'communication',20:'context',21:'review',22:'activation',24:'review',25:'continuity',26:'continuity',27:'autonomy'},connection:{1:'baseline',4:'identity',7:'pleasure',10:'pleasure',13:'rhythm',16:'communication',19:'intimacy',21:'after',24:'continuity',28:'review'}};
 function makeSpec(a,sourceRoute,d,role='support'){
  if(a.kind==='ep-checkpoint')a={...a,confidenceDay:null,title:Number(d)===14?'Control eyaculatorio · Seguimiento día 14':'Control eyaculatorio · Reevaluación día 28'};
  let family=a.confidenceDay?'confidence':a.kind==='pelvic'?(a.pelvicIntent==='scheduled'?'pelvic_strength':'pelvic_lab'):a.kind==='wellness'?a.wellnessCategory:a.kind;
  const day=Number(a.sourceDay||d),disc=a.confidenceDay||a.connectionDay||a.erectionLesson||a.practiceId||a.scenario||a.videoKey||a.wellnessId||a.tipId;
  let identity;
  if(family==='confidence'&&a.confidenceDay)identity='confidence:day:'+a.confidenceDay;
  else if(family==='desire')identity='desire:day:'+day;
  else if(family==='erection')identity='erection:lesson:'+a.erectionLesson;
  else if(family==='ejaculation')identity='ejaculation:day:'+day;
  else if(family==='connection')identity='connection:day:'+(a.connectionDay||day);
  else if(family==='pelvic_strength')identity='pelvic-strength:occurrence:'+day;
  else if(family==='pelvic_lab')identity='pelvic-lab:week:'+(wk(day)+1);
  else if(family==='program-checkpoint')identity='checkpoint:'+ (day===1?1:day===28?28:14);
  else if(family==='ep-checkpoint')identity='ep-checkpoint:'+day;
  else if(family==='breathing')identity='breathing:'+((a.sourceActivityId||a.id)==='main'?({3:'breath-learn',6:'breath-release',10:'breath-two',11:'breath-two',13:'breath-rescue',17:'breath-arousal',20:'breath-regulate',24:'breath-consolidate',27:'breath-autonomy'}[day]||'day-'+day):(a.sourceActivityId||a.id));
  else identity=family+':'+(disc||sourceRoute+':'+day+':'+(a.sourceActivityId||a.id));
  const optional=a.optional===true||['video','recovery'].includes(family)||role==='extra';
  return {id:a.id,kind:a.kind,family,title:a.title,sourceRoute:a.sourceRoute||sourceRoute,sourceDay:day,sourceActivityId:a.sourceActivityId||a.id,contentId:identity,contentVersion:'20261128',optional,condition:a.condition==='strength'?'strength':null,...Object.fromEntries(['interaction','confidenceDay','connectionDay','erectionLesson','scenario','videoKey','practiceId','pelvicIntent','tipId','wellnessId','wellnessCategory'].filter(k=>a[k]!=null).map(k=>[k,a[k]]))};
 }
 function theme(a){if(a.family==='sensate')return 'focus';if(a.family==='breathing')return 'breath';return themes[a.family]?.[a.confidenceDay||a.connectionDay||a.erectionLesson||a.sourceDay]||null;}
 const priority=(a,route)=>a.family===route&&['erection','ejaculation','desire','confidence','connection'].includes(route)?0:route==='wellbeing'&&a.family==='connection'?0:['erection','ejaculation','desire'].includes(a.family)?1:['pelvic_strength','pelvic_lab','breathing','sensate'].includes(a.family)?2:a.family==='confidence'||a.family==='connection'||a.family==='worksheet'||a.family==='response'?3:a.family==='ep-checkpoint'||a.family==='program-checkpoint'?4:a.family==='recovery'?5:a.family==='video'?6:8;
 const active=a=>['ejaculation','pelvic_strength','pelvic_lab','breathing','sensate'].includes(a.family);
 const weight=a=>active(a)?1.7:['erection','desire'].includes(a.family)?1.5:['nutrition','movement','sleep'].includes(a.family)?0.6:a.family==='video'?0.8:1;
 function routeBuild(route,mixed){
  const key=route+(mixed?'-desire':''),rows=legacy.allRoutes[key+'-none-strength'];
  if(!rows)throw Error('Missing original '+key);
  const pool=[],seen=new Set(),reminders={},omittedDuplicates=[],fixed=[];
  function add(a,origin,forceOptional=false){
   if(seen.has(a.contentId)){omittedDuplicates.push({id:a.contentId,day:origin});return;}
   seen.add(a.contentId);a.originalDay=Number(origin);a.scheduledDay=Number(origin);
   if(forceOptional)a.optional=true;
   pool.push(a);
  }
  let original=0;
  for(let d=1;d<=28;d++)for(const raw of rows[d]){
   if(raw.kind==='erection-support-day')continue;
   original++;
   const a=makeSpec(raw,route,d);
   if(a.family==='program-checkpoint'&&d>14&&d<28){reminders[d]=a;continue;}
   if(a.kind==='desire'){a.sourceRoute='desire';a.sourceActivityId='main';}
   add(a,d);
  }
  // Restore distinct approved transversal screens already selected in the reviewed catalogue.
  const current=(mixed?reduced.variants[key]:null)||reduced.routes[route];
  for(const [d,row] of Object.entries(current))for(const a of [row.primary,row.support,...row.resources].filter(Boolean)){
   if(!a.confidenceDay&&!a.connectionDay)continue;
   const spec=makeSpec(a,a.sourceRoute,a.sourceDay,'extra');
   if(!seen.has(spec.contentId))add(spec,+d,true);
  }
  if(route==='erection'&&!mixed){
   for(const d of [4,8,20,25]){
    const raw=legacy.allRoutes['desire-none-strength'][d].find(a=>a.kind==='desire');
    const a=makeSpec(raw,'desire',d,'extra');a.id='de-desire-'+d;add(a,d,true);
   }
  }
  // Keep the original curricular order and milestone dates; only transpose within the same week.
  for(const a of pool){
   const d=a.originalDay;
   a.locked=['erection','ejaculation','ep-checkpoint','program-checkpoint','pelvic_strength'].includes(a.family)||
      (route==='desire'&&a.family==='desire')||(route==='wellbeing'&&a.family==='connection')||
      (a.family==='desire'&&mixed&&route==='erection')||
      (a.sourceActivityId==='main'&&!['breathing','recovery','video','sensate','desire','connection','pelvic_lab'].includes(a.family))||
      (a.family==='nutrition'&&d===1)||((a.family==='confidence'||a.family==='connection')&&[1,7,14,21,28].includes(a.sourceDay));
  }
  const groups={};
  for(const a of pool)(groups[a.family]??=[]).push(a);
  for(const a of Object.values(groups))a.sort((x,y)=>x.sourceDay-y.sourceDay||x.originalDay-y.originalDay||x.contentId.localeCompare(y.contentId));
  const orderGroups=new Set(['breathing','sensate','pelvic_lab','pelvic_strength','recovery','video','nutrition','movement','sleep','desire','connection','confidence']);
  const perDay=()=>Array.from({length:28},(_,i)=>pool.filter(a=>a.scheduledDay===i+1));
  const cost=()=>{
   const days=perDay(),counts=days.map(a=>a.length),weights=days.map(a=>a.reduce((n,x)=>n+weight(x),0)),avg=pool.length/28,avgW=weights.reduce((a,b)=>a+b,0)/28;
   let result=0;
   for(let i=0;i<28;i++){
    const day=days[i];result+=4*(counts[i]-avg)**2+1.2*(weights[i]-avgW)**2+(counts[i]<2?25:0)+(i?1.2*(counts[i]-counts[i-1])**2:0);
    for(let j=0;j<day.length;j++)for(let k=j+1;k<day.length;k++){
     const a=day[j],b=day[k];
     if(active(a)&&active(b))result+=a.family==='pelvic_strength'||b.family==='pelvic_strength'?16:7;
     if(theme(a)&&theme(a)===theme(b)&&a.family!==b.family)result+=6;
     if(a.family===b.family)result+=10;
    }
   }
   return result+pool.reduce((n,a)=>n+0.45*Math.abs(a.scheduledDay-a.originalDay),0);
  };
  const before=perDay().map(d=>d.length), beforeCost=cost();
  for(let pass=0;pass<5;pass++){
   let changed=false;
   for(const a of pool.filter(a=>!a.locked).sort((x,y)=>perDay()[y.scheduledDay-1].length-perDay()[x.scheduledDay-1].length||x.originalDay-y.originalDay)){
    const orig=a.scheduledDay;let best=orig,bestCost=cost();
    for(let d=Math.max(1,a.originalDay-2,wk(a.originalDay)*7+1);d<=Math.min(28,a.originalDay+2,(wk(a.originalDay)+1)*7);d++){
     if(d===orig)continue;
     if(orderGroups.has(a.family)){
      const g=groups[a.family],i=g.indexOf(a);
      if(g[i-1]&&g[i-1].scheduledDay>=d||g[i+1]&&g[i+1].scheduledDay<=d)continue;
     }
     a.scheduledDay=d;const value=cost();if(value<bestCost-0.00001){best=d;bestCost=value;}
    }
    a.scheduledDay=best;if(best!==orig)changed=true;
   }
   if(!changed)break;
  }
  const days=perDay(),out={};
  for(let i=0;i<28;i++){
   const d=i+1,day=days[i].sort((a,b)=>priority(a,route)-priority(b,route)||Number(b.locked)-Number(a.locked)||a.originalDay-b.originalDay||a.contentId.localeCompare(b.contentId));
   if(!day.length)throw Error('Empty '+key+' '+d);
   if(day[0].condition==='strength'){const other=day.findIndex(x=>x.condition!=='strength');if(other<0)throw Error('Strength only');day.unshift(...day.splice(other,1));}
   const ids=new Set();
   const specs=day.map((a,i)=>{
    let id=a.id;
    if(a.family==='desire'&&route!=='desire')id='de-desire-'+a.sourceDay;
    if(id==='main'&&i>0||ids.has(id))id=slug(a.family+'-'+a.sourceDay+'-'+a.sourceActivityId).slice(0,58);
    if(ids.has(id))throw Error('Duplicate id '+key+' '+d+' '+id);ids.add(id);
    const role=i===0||['erection','ejaculation','desire','pelvic_strength','pelvic_lab','breathing','sensate'].includes(a.family)?'primary':['nutrition','movement','sleep','program-checkpoint','ep-checkpoint'].includes(a.family)?'resource':'support';
    const {locked,...fields}=a;return {...fields,id,role,catalogCode:'BAL-'+slug(a.contentId),assignmentId:VERSION+':'+key+':'+d+':'+id};
   });
   if(reminders[d]){
    const a=reminders[d];specs.push({...a,id:'program-checkpoint',role:'resource',reminder:true,optional:true,scheduledDay:d,assignmentId:VERSION+':'+key+':'+d+':checkpoint-reminder',catalogCode:'BAL-CHECKPOINT-REMINDER'});
   }
   out[d]={primary:specs[0],support:null,resources:specs.slice(1),explanations:[]};
  }
  const counts=days.map(a=>a.length),byFamily={};for(const a of pool)byFamily[a.family]=(byFamily[a.family]||0)+1;
  audit.routes[key]={originalAssignments:original,distinctActivities:pool.length,repeatedCheckpointAccess:Object.keys(reminders).length,exactDuplicatesConsolidated:omittedDuplicates,addedDistinct:pool.length-(original-Object.keys(reminders).length-omittedDuplicates.length),beforeCounts:before,afterCounts:counts,min:Math.min(...counts),max:Math.max(...counts),moved:pool.filter(a=>a.scheduledDay!==a.originalDay).length,beforeCost:Math.round(beforeCost*100)/100,afterCost:Math.round(cost()*100)/100,byFamily,activeCollisions:days.map((a,i)=>a.filter(active).length>1?i+1:null).filter(Boolean),sameTheme:days.flatMap((a,i)=>a.flatMap((x,j)=>a.slice(j+1).filter(y=>theme(x)&&theme(x)===theme(y)&&x.family!==y.family).map(y=>({day:i+1,a:x.contentId,b:y.contentId,theme:theme(x)}))))};
  return out;
 }
 for(const route of names){manifest.routes[route]=routeBuild(route,false);if(route!=='desire')manifest.variants[route+'-desire']=routeBuild(route,true);}
 return {manifest,audit};
}
module.exports=buildBalanced;
if(require.main===module){const fs=require('node:fs'),path=require('node:path');const root=path.resolve(__dirname,'../..');const read=p=>JSON.parse(fs.readFileSync(path.join(root,p),'utf8'));const {manifest,audit}=buildBalanced(read('docs/qa/spm-agenda-legacy-manifest.json'),read('docs/qa/spm-agenda-20261127-manifest.json'));fs.writeFileSync(path.join(root,'premium-v2/agenda-balanced-20261128.js'),'/* Generated candidate; do not edit by hand. */\nwindow.SPM_BALANCED_AGENDA_MANIFEST='+JSON.stringify(manifest)+';\n');fs.writeFileSync(path.join(root,'docs/qa/spm-agenda-20261128-balance-audit.json'),JSON.stringify(audit,null,2)+'\n');}
