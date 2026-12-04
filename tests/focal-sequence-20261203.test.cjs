const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const window={};vm.runInNewContext(fs.readFileSync(require.resolve('../premium-v2/agenda-balanced-20261128.js'),'utf8'),{window});
const pelvic=require('../premium-v2/agenda-pelvic8-20261129.js'),focal=require('../premium-v2/agenda-focal-sequence-20261203.js');
const before=pelvic.build(window.SPM_BALANCED_AGENDA_MANIFEST,pelvic.sessions).manifest;
const {manifest,audit}=focal.build(before),all={...manifest.routes,...manifest.variants},old={...before.routes,...before.variants};
const flat=ds=>Object.entries(ds).flatMap(([d,v])=>[v.primary,v.support,...v.resources].filter(Boolean).map(a=>({d:+d,a})));
const key=x=>JSON.stringify([x.a.contentId,x.a.sourceRoute,x.a.sourceDay,x.a.sourceActivityId,x.a.optional,x.a.condition,x.a.contentVersion]);
test('historical manifest is not mutated and eleven routes are resolved',()=>{assert.equal(before.version,focal.BASE);assert.equal(Object.keys(all).length,11);assert.equal(manifest.version,focal.VERSION);});
for(const [route,days] of Object.entries(all))test(route+' · progressive Focus I → II, PF8, balanced load, complete source inventory',()=>{
 const prev=flat(old[route]),next=flat(days),removed=['desire','erection-desire'].includes(route);
 assert.equal(Object.keys(days).length,28);assert.equal(audit[route].sequence.length,6);assert.deepEqual(audit[route].sequence.slice(0,5).map(s=>s.id),focal.I);assert.ok(audit[route].sequence.every((s,i,ss)=>!i||s.day>ss[i-1].day));assert.ok(audit[route].maximum<=6);
 assert.deepEqual(prev.filter(x=>!removed||x.a.practiceId!=='sf-focus-2').map(key).sort(),next.map(key).sort());
 for(const family of ['pelvic_lab','pelvic_strength','erection','ejaculation','desire','program-checkpoint'])assert.deepEqual(prev.filter(x=>x.a.family===family).map(x=>[x.d,key(x)]),next.filter(x=>x.a.family===family).map(x=>[x.d,key(x)]));
 assert.equal(next.filter(x=>x.a.family==='pelvic_lab').length,8);
 for(let d=1;d<=28;d++){const a=next.filter(x=>x.d===d).map(x=>x.a);assert.ok(a.length&&a.length<=6);assert.equal(new Set(a.map(x=>x.id)).size,a.length);assert.equal(new Set(a.map(x=>x.contentId)).size,a.length);assert.ok(a.every(x=>x.scheduledDay===d&&x.assignmentId===focal.VERSION+':'+route+':'+d+':'+x.id));assert.ok(!(a.some(x=>x.family==='pelvic_lab')&&a.some(x=>x.family==='pelvic_strength')));}
});
test('readiness is explicit, five learning records are needed, later sessions are not counted',()=>{
 const state={'spm-sensate-records':JSON.stringify(focal.I.map((practiceId,i)=>({practiceId,day:4+i,completed:true,lessonCompleted:true})))};
 assert.equal(focal.lessonsReviewed(state,8),true);assert.equal(focal.lessonsReviewed(state,7),false);assert.equal(focal.lessonsReviewed({},28),false);
 assert.equal(focal.prerequisiteReason(state,8,'none'),'');assert.ok(focal.prerequisiteReason(state,8,'review'));
 const valid={comfortable:true,willing:true,pressure:6};assert.equal(focal.validReadiness(valid),true);assert.equal(focal.validReadiness({...valid,pressure:7}),false);assert.equal(focal.validReadiness({...valid,pressure:null}),false);assert.equal(focal.validReadiness(valid,true),false);assert.equal(focal.validReadiness({...valid,partnerConsent:true},true),true);
});

// Regression contracts: these new restrictions only apply to the progressive version.
test('the shared bridge resolves the current assignment, not legacy calendar dates; readiness is rechecked before persistence',()=>{
 const s=fs.readFileSync(require.resolve('../premium-v2/sensate-lab-bridge-v1.js'),'utf8');
 assert.match(s,/const dailyFocus=/);assert.match(s,/sameAssignment\(activity,actualAssignment\(\)\)/);assert.match(s,/phaseReady\(ctx\(\),readiness\?\.modality\)/);
 assert.match(s,/phaseIIReferenceOnly:newSequence\(ctx\(\)\)&&origin==='library'/);
});
test('Desire retains its original comfort and pressure checks and adds the five-lesson check in version four',()=>{
 const s=fs.readFileSync(require.resolve('../premium-v2/desire-week3-bridge-v1.js'),'utf8');
 assert.match(s,/sequence\.lessonsReviewed\(sensateState,Number\(c\?\.day\)\)/);assert.match(s,/await checkedSafety\(ctx\(\),p,s,profile,m.day,m.scope\)/);
 assert.match(s,/pressure>=7/);assert.match(s,/v\.partnerConsent!==true/);
});


test('SPM Control preview is locked to the EP route and latest candidate, with no payment client',()=>{
 const html=fs.readFileSync(require.resolve('../premium-v2/spm-control-review.html'),'utf8');
 const js=fs.readFileSync(require.resolve('../premium-v2/program-review-v1.js'),'utf8');
 assert.match(html,/data-spm-product="control"/);assert.match(html,/noindex,nofollow/);
 assert.match(html,/review-program" hidden/);assert.doesNotMatch(html,/id="reviewFocalSequence"|id="reviewPelvic8"|src="[^"]*(?:payments|supabase|app-live)/i);
 assert.ok(js.includes("filter(p=>!controlOnly||p.id==='ejaculation')"));
 assert.ok(js.includes("let program=controlOnly?'ejaculation'"));
 assert.ok(js.includes("const reviewDesireSecondary=!controlOnly"));
 assert.ok(js.includes("const reviewScheduleVersion=controlOnly||params.get('agenda')==='focalizacion'"));
 const days=manifest.routes.ejaculation;assert.equal(Object.keys(days).length,28);
 const activities=flat(days);assert.equal(activities.filter(x=>x.a.family==='pelvic_lab').length,8);
 assert.deepEqual(activities.filter(x=>x.a.family==='pelvic_lab').reduce((r,x)=>(r[Math.floor((x.d-1)/7)]++,r),[0,0,0,0]),[2,2,2,2]);
 assert.ok([14,28].every(d=>activities.some(x=>x.d===d&&x.a.kind==='ep-checkpoint')));
});
