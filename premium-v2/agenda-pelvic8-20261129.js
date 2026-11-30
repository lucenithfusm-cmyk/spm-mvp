/* Shared candidate; no production activation. */
(function(root){'use strict';
const sessions=[{"title":"Conoce tu piso pélvico","items":["welcome","map","awareness"]},{"title":"Postura, respiración y reposo","items":["technique","breath"]},{"title":"Reconoce señales y practica a tu ritmo","items":["relax-first","guided"]},{"title":"Coordinación con el diafragma","items":["coordination","guided-practice"]},{"title":"Atención y aplicación en tu día","items":["fine-control","transfer"]},{"title":"Comodidad y autocuidado","items":["overload","safety"]},{"title":"Elige y adapta tu práctica","items":["library","progression"]},{"title":"Registra y consolida tu aprendizaje","items":["progress","checkin","close"]}];
const build=function buildPelvic8(base,sessions){
 const version="spm-20261129-v3";
 if(base?.version!=="spm-20261128-v2"||sessions.length!==8)throw Error("Invalid base");
 const manifest=JSON.parse(JSON.stringify(base));
 manifest.version=version;manifest.sourceVersion=base.version;
 manifest.clinicalPending=(manifest.clinicalPending||[]).filter(s=>!s.startsWith("Pelvic Floor Lab:"));
 const activityList=row=>[row.primary,row.support,...row.resources].filter(Boolean);
 const active=new Set(["pelvic_strength","pelvic_lab","breathing","sensate","ejaculation","erection","desire"]);
 const all={...manifest.routes,...manifest.variants}, audit={};
 for(const [route,days] of Object.entries(all)){
  const existing=[];
  for(let d=1;d<=28;d++){
   const row=days[d],list=activityList(row);
   for(const a of list)if(a.family==="pelvic_lab")existing.push({day:d,spec:a});
   const kept=list.filter(a=>a.family!=="pelvic_lab");
   if(!kept.length)throw Error("Empty day "+route+" "+d);
   for(const a of kept){a.assignmentId=version+":"+a.assignmentId.split(":").slice(1).join(":");}
   row.primary=kept[0];row.support=null;row.resources=kept.slice(1);
  }
  if(existing.length!==4)throw Error("Expected 4 source sessions "+route);
  const scheduled=[];
  for(let week=0;week<4;week++){
   const orig=existing.find(x=>Math.floor((x.day-1)/7)===week);
   if(!orig)throw Error("Missing source week "+route);
   const candidates=[];
   for(let a=week*7+2;a<=week*7+7;a++){
    if([14,28].includes(a)||activityList(days[a]).some(x=>x.family==="pelvic_strength"))continue;
    for(let z=a+2;z<=week*7+7;z++){
     // Approved day 10 opening and day 21 opening are fixed across domains.
     if(week===1&&a!==10||week===2&&z!==21||week===3&&(a!==24||z!==26))continue;
     if([14,28].includes(z)||activityList(days[z]).some(x=>x.family==="pelvic_strength"))continue;
     if(scheduled.length&&a-scheduled.at(-1)<2)continue;
     const score=[a,z].reduce((cost,d)=>{const items=activityList(days[d]);return cost+items.length*2+items.filter(x=>active.has(x.family)).length*3+items.filter(x=>x.family==="sensate").length*4;},0)+Math.min(Math.abs(a-orig.day),Math.abs(z-orig.day))*.55+Math.abs(z-a-3)*.2;
     candidates.push({a,z,score});
    }
   }
   candidates.sort((x,y)=>x.score-y.score||x.a-y.a||x.z-y.z);
   if(!candidates.length)throw Error("No safe pair "+route+" "+week);
   const chosen=[candidates[0].a,candidates[0].z];scheduled.push(...chosen);
   for(let j=0;j<2;j++){
    const d=chosen[j],n=week*2+j+1,s=sessions[n-1],row=days[d];
    const spec={...orig.spec,id:"pelvic-daily-lab",contentId:"pelvic-lab:session:"+n,contentVersion:"20261129",pelvicSession:n,pelvicActivityIds:s.items.slice(),title:"Pelvic Floor Lab · "+s.title,optional:true,condition:null,originalDay:orig.day,scheduledDay:d,role:"primary",catalogCode:"PF8-SESSION-"+n,assignmentId:version+":"+route+":"+d+":pelvic-daily-lab"};
    if(activityList(row).some(a=>a.id===spec.id||a.contentId===spec.contentId))throw Error("Duplicate "+route+" "+d);
    row.resources.unshift(spec);
   }
  }
  audit[route]=scheduled;
 }
 return {manifest,audit};
};
if(typeof module==='object'&&module.exports){module.exports={build,sessions};return;}
if(root.SPM_BALANCED_AGENDA_MANIFEST)root.SPM_PELVIC8_AGENDA_MANIFEST=build(root.SPM_BALANCED_AGENDA_MANIFEST,sessions).manifest;
})(typeof window==='undefined'?globalThis:window);
