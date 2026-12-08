import './assessment-policy.js';
import questions from './question-catalog.json' with {type:'json'};
import schedule from './schedule.json' with {type:'json'};
const policy=globalThis.SPM_ASSESSMENT_POLICY;
const object=x=>x&&typeof x==='object'&&!Array.isArray(x);
const clone=x=>JSON.parse(JSON.stringify(x)),motives=['ejaculation'];
const safeKey=x=>typeof x==='string'&&x.length>0&&x.length<=180&&!['__proto__','constructor','prototype'].includes(x);
function refreshSafety(s){
 const q=policy.score(questions,motives,s.answers);
 s.flags=[...new Set([...q.urgent,...q.review])];
 s.safety=q.urgent.length?'urgent':q.review.length||policy.missing(questions,motives,s.answers).length?'review':'none';
}
function upsert(rows,value,key){const i=rows.findIndex(x=>x[key]===value[key]);if(i<0)rows.push(value);else rows[i]=value;}
export function mutate(snapshot,b){
 if(!object(snapshot?.state)||!object(b)||!Number.isSafeInteger(b.revision)||b.revision!==snapshot.revision)throw Error('conflict');
 const s=clone(snapshot.state),d=s.day,v=b.value,id=b.id;
 if(!Number.isInteger(d)||d<1||d>28)throw Error('invalid_state');
 if(b.op==='welcome'){s.welcomeSeen=true;return s;}
 if(b.op==='answers'){
  s.answers=policy.fillMissing(questions,motives,s.answers,v);
  if(policy.missing(questions,motives,s.answers).length)throw Error('assessment_pending');
  refreshSafety(s);return s;
 }
 if(b.op==='correct'){
  const q=questions.find(q=>q.id===id&&q.safety&&q.type==='boolean');
  if(!q||s.answers[id]!==true||!s.flags.includes(id)||v!==true)throw Error('invalid_correction');
  s.answers[id]=false;s.corrections.push({questionId:id,at:new Date().toISOString()});refreshSafety(s);return s;
 }
 if(b.day!==d)throw Error('day_changed');
 if(b.op==='close'){
  if(s.cycleStatus==='completed'||s.completed.includes(d)||s.safety==='urgent'||policy.missing(questions,motives,s.answers).length)throw Error('cannot_close');
  const required=schedule[d].filter(a=>a.required);
  if(required.length===0&&v!==true)throw Error('confirmation_required');
  if(s.safety==='review'&&required.some(a=>['ejaculation','breathing','pelvic','response'].includes(a.kind)))throw Error('safety_review');
  if(required.some(a=>{const r=s.daily[d]?.[a.id];return !r||r.completed!==true||(r.activityStatus!=null&&r.activityStatus!=='completed')||r.scheduleVersion!=='spm-20261203-v4'||r.assignmentId!==a.assignmentId||r.contentId!==a.contentId||r.contentVersion!==a.contentVersion||r.scheduledDay!==d||r.activityKind!==a.kind;}))throw Error('activities_pending');
  s.completed.push(d);if(d===28)s.cycleStatus='completed';else s.day=d+1;return s;
 }
 if(!object(v))throw Error('invalid_record');
 if(b.op==='daily'){
  const a=schedule[d].find(a=>a.id===id);
  if(!a||!safeKey(id)||v.scheduleVersion!=='spm-20261203-v4'||v.assignmentId!==a.assignmentId||v.contentId!==a.contentId||v.contentVersion!==a.contentVersion||v.scheduledDay!==d||v.activityKind!==a.kind)throw Error('invalid_activity');
  s.daily[d]??={};s.daily[d][id]=v;
 }else if(b.op==='module'){
  if(!['DESIRE','SENSATE','BREATHING','PELVIC'].includes(id))throw Error('invalid_module');s.modules[id]=v;
 }else if(b.op==='resource'){
  if(!safeKey(v.id)||Number(v.day)!==d)throw Error('invalid_resource');upsert(s.resource,v,'id');
 }else if(b.op==='ep'){
  if(Number(v.day)!==d)throw Error('invalid_ep');upsert(s.ep,v,'day');
 }else throw Error('invalid_operation');
 return s;
}
