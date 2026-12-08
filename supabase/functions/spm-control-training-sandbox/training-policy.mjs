import './assessment-policy.js';
import './control-safety-v1.js';
const control=globalThis.SPM_CONTROL_ENTRY_SAFETY;
import questions from './question-catalog.json' with {type:'json'};
import schedule from './schedule.json' with {type:'json'};
const policy=globalThis.SPM_ASSESSMENT_POLICY;
const object=x=>x&&typeof x==='object'&&!Array.isArray(x);
const clone=x=>JSON.parse(JSON.stringify(x)),motives=['ejaculation'];
const safeKey=x=>typeof x==='string'&&x.length>0&&x.length<=180&&!['__proto__','constructor','prototype'].includes(x);
// Authoritative calendar gate for this entitlement. Never trust client timestamps.
const DEFAULT_ZONE='America/Bogota';
function validZone(value){
 if(typeof value!=='string'||value.length>100||!value.trim())return null;
 try{return new Intl.DateTimeFormat('en',{timeZone:value}).resolvedOptions().timeZone;}catch{return null;}
}
function dateInZone(now,zone){
 const parts=Object.fromEntries(new Intl.DateTimeFormat('en-CA',{timeZone:zone,year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(now).map(p=>[p.type,p.value]));
 return parts.year+'-'+parts.month+'-'+parts.day;
}
function nextDate(date){
 const t=new Date(date+'T00:00:00Z');t.setUTCDate(t.getUTCDate()+1);return t.toISOString().slice(0,10);
}
function calendarState(input,now){
 const s=control.normalized(input);
 s.nextDayLocked=false;
 if(s.cycleStatus==='completed'||s.day===28||!s.nextDayAvailableOn||!s.completed.includes(s.day))return s;
 const zone=validZone(s.calendarTimeZone)||DEFAULT_ZONE;
 if(dateInZone(now,zone)>=s.nextDayAvailableOn){
  s.day+=1;s.nextDayAvailableOn=null;
 }else s.nextDayLocked=true;
 return s;
}
export function normalizeSnapshot(snapshot,now=new Date()){return snapshot?{...snapshot,state:calendarState(snapshot.state,now)}:snapshot;}
function upsert(rows,value,key){const i=rows.findIndex(x=>x[key]===value[key]);if(i<0)rows.push(value);else rows[i]=value;}
export function mutate(snapshot,b,now=new Date()){
 if(!object(snapshot?.state)||!object(b)||!Number.isSafeInteger(b.revision)||b.revision!==snapshot.revision)throw Error('conflict');
 let s=calendarState(snapshot.state,now);const d=s.day,v=b.value,id=b.id;
 if(!Number.isInteger(d)||d<1||d>28)throw Error('invalid_state');
 if(b.op==='welcome'){s.welcomeSeen=true;return s;}
 if(b.op==='answers'||b.op==='safety-screen')return control.applyAnswers(s,v);
 if(b.op==='correct'){
  const q=questions.find(q=>q.id===id&&q.safety&&q.type==='boolean');
  if(!q||s.answers[id]!==true||!s.flags.includes(id)||v!==true)throw Error('invalid_correction');
  s.answers[id]=false;s.corrections.push({questionId:id,at:new Date().toISOString()});return control.normalized(s,id);
 }
 if(s.nextDayLocked&&['close','daily','module','ep'].includes(b.op))throw Error('next_day_locked');
 if(b.day!==d)throw Error('day_changed');
 if(b.op==='close'){
  if(s.cycleStatus==='completed'||s.completed.includes(d)||s.safety==='urgent')throw Error('cannot_close');
  const required=schedule[d].filter(a=>a.required);
  if(required.length===0&&v!==true)throw Error('confirmation_required');
  if(required.some(a=>control.denied(s,a)))throw Error('safety_review');
  if(required.some(a=>{const r=s.daily[d]?.[a.id];return !r||r.completed!==true||(r.activityStatus!=null&&r.activityStatus!=='completed')||r.scheduleVersion!=='spm-20261203-v4'||r.assignmentId!==a.assignmentId||r.contentId!==a.contentId||r.contentVersion!==a.contentVersion||r.scheduledDay!==d||r.activityKind!==a.kind;}))throw Error('activities_pending');
  s.completed.push(d);
  s.calendarTimeZone=validZone(s.calendarTimeZone)||validZone(b.timeZone)||DEFAULT_ZONE;
  s.lastClosedDate=dateInZone(now,s.calendarTimeZone);
  if(d===28){s.cycleStatus='completed';s.nextDayAvailableOn=null;s.nextDayLocked=false;}
  else{s.nextDayAvailableOn=nextDate(s.lastClosedDate);s.nextDayLocked=true;}
  return s;
 }
 if(!object(v))throw Error('invalid_record');
 if(b.op==='daily'){
  const a=schedule[d].find(a=>a.id===id);
  if(!a||!safeKey(id)||v.scheduleVersion!=='spm-20261203-v4'||v.assignmentId!==a.assignmentId||v.contentId!==a.contentId||v.contentVersion!==a.contentVersion||v.scheduledDay!==d||v.activityKind!==a.kind)throw Error('invalid_activity');
  if(control.denied(s,a)&&!(s.safety==='review'&&a.kind==='pelvic'&&a.id==='pelvic-daily-lab'))throw Error('safety_review');
  s.daily[d]??={};s.daily[d][id]=v;
 }else if(b.op==='module'){
  if(!['DESIRE','SENSATE','BREATHING','PELVIC'].includes(id))throw Error('invalid_module');if(s.safety==='urgent'||s.safety==='review'&&!['PELVIC','SENSATE'].includes(id))throw Error('safety_review');s.modules[id]=v;
 }else if(b.op==='resource'){
  if(!safeKey(v.id)||Number(v.day)!==d)throw Error('invalid_resource');if((v.kind==='movement'||v.moduleKey==='movement')&&control.denied(s,{kind:'wellness',id:'wellness-movement'}))throw Error('safety_review');upsert(s.resource,v,'id');
 }else if(b.op==='ep'){
  if(Number(v.day)!==d)throw Error('invalid_ep');if(control.denied(s,{kind:'ejaculation'}))throw Error('safety_review');upsert(s.ep,v,'day');
 }else throw Error('invalid_operation');
 return s;
}
