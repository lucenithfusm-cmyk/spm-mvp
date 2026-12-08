(function core(root){
'use strict';
const questions=[{"id":"h_cv_event","prompt":"¿Has tenido un infarto, angina, stent, cirugía cardíaca, accidente cerebrovascular u otro evento cardiovascular importante?","severity":"review"},{"id":"s_cardiac","prompt":"Durante sexo o esfuerzo moderado, ¿has presentado recientemente dolor en el pecho, desmayo o falta de aire intensa e inexplicada?","severity":"urgent"},{"id":"s_priapism","prompt":"¿Tienes actualmente, o has tenido recientemente, una erección que dure 4 horas o más?","severity":"urgent"},{"id":"s_neuro","prompt":"¿Un cambio súbito de la función sexual está acompañado de debilidad, adormecimiento, caída facial, dificultad para hablar u otros síntomas neurológicos súbitos?","severity":"urgent"},{"id":"s_testis","prompt":"¿Tienes actualmente dolor testicular intenso y súbito o aumento rápido del volumen escrotal?","severity":"urgent"},{"id":"s_penile","prompt":"¿Has desarrollado dolor peneano nuevo, una curvatura nueva importante, un área dura palpable o una lesión reciente del pene?","severity":"review"},{"id":"s_blood","prompt":"¿Has notado recientemente sangre inexplicada en orina o semen, o dolor genital persistente?","severity":"review"},{"id":"s_sudden","prompt":"¿Tu función sexual cambió de forma abrupta y se ha mantenido así sin una explicación temporal evidente?","severity":"review"}];
const clone=x=>JSON.parse(JSON.stringify(x)),has=(o,k)=>Object.prototype.hasOwnProperty.call(o||{},k);
const physical=new Set(['ejaculation','breathing','pelvic','sensate','desire','erection','response']);
const validBool=v=>typeof v==='boolean';
function missing(s){return questions.filter(q=>!validBool(s?.answers?.[q.id]));}
function motionMissing(s){const a=s?.answers||{};return !validBool(a.h_has_condition)||a.h_has_condition===true&&(!validBool(a.h_cv)||!['controlled','partial','uncontrolled','unsure'].includes(a.h_control_status));}
function normalized(input,corrected=null){
 const s=clone(input);s.answers=s.answers||{};s.checkins=Array.isArray(s.checkins)?s.checkins:[];
 const prev=Array.isArray(s.flags)?s.flags:[];
 const positive=questions.filter(q=>s.answers[q.id]===true).map(q=>q.id);
 s.flags=[...new Set([...prev.filter(k=>k!==corrected),...positive])];
 const urgent=s.flags.some(k=>questions.some(q=>q.id===k&&q.severity==='urgent'))||(s.safety==='urgent'&&!(corrected&&questions.some(q=>q.id===corrected&&q.severity==='urgent')));
 const review=s.flags.length>0||s.checkins.some(x=>x?.new_safety_flag===true);
 // Legacy training initializer used review solely for missing answers. Absence is not a positive signal.
 s.safety=urgent?'urgent':review?'review':'none';
 s.safetyScreen=missing(s).length?'pending':'completed';
 return s;
}
function movement(a){return a?.kind==='wellness'&&(a.tip?.category==='movement'||a.id==='wellness-movement'||a.contentId?.includes('movement'));}
function needs(s,a){return !!a&&(physical.has(a.kind)||movement(a))&&(missing(s).length>0||movement(a)&&motionMissing(s));}
function movementRisk(s){const a=s?.answers||{};return a.h_cv_event===true||a.h_cv===true||a.h_has_condition===true&&a.h_control_status!=='controlled';}
function denied(s,a){return s.safety==='urgent'||(s.safety==='review'&&((physical.has(a?.kind)&&a.kind!=='sensate')||movement(a)))||needs(s,a)||movement(a)&&movementRisk(s);}
function applyAnswers(input,patch){
 const s=normalized(input);if(!patch||typeof patch!=='object'||Array.isArray(patch))throw Error('invalid_screen');
 const qids=new Set(questions.map(q=>q.id)),allowed=new Set([...qids,'h_has_condition','h_cv','h_control_status']);
 for(const [k,v] of Object.entries(patch)){
  if(!allowed.has(k)||(k==='h_control_status'?!['controlled','partial','uncontrolled','unsure'].includes(v):!validBool(v)))throw Error('invalid_screen');
  if(has(s.answers,k)&&s.answers[k]!=null&&s.answers[k]!==v)throw Error('existing_answer');
  s.answers[k]=v;
 }
 if(missing(s).length)throw Error('safety_screen_pending');
 return normalized(s);
}
const api=Object.freeze({questions,missing,motionMissing,normalized,movement,movementRisk,needs,denied,applyAnswers});
root.SPM_CONTROL_ENTRY_SAFETY=api;if(typeof module==='object'&&module.exports)module.exports=api;
})(typeof window==='undefined'?globalThis:window);
