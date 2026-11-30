const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const root=path.resolve(__dirname,'..'),read=p=>fs.readFileSync(path.join(root,p),'utf8');
const paths=['day1','day2','day3','week1','week2','week3','week4'];
const globals=['DAY1','DAY2','DAY3','WEEK1','WEEK2','WEEK3','WEEK4'];
const daysFor=i=>i<3?[i+1]:i===3?[4,5,6,7]:Array.from({length:7},(_,n)=>(i-3)*7+1+n);
test('same approved renderer for 28 content days and every scheduled domain/version',()=>{
 let assignment=null,activeOther=false;
 const window={SPM_DESIRE_LAB:{open:async()=>true,close:async()=>true},SPM_DAILY_PRACTICE:{contentAssignment:()=>activeOther?null:assignment,assignments:()=>assignment?[assignment]:[]},SPM_DESIRE_RECORDS:{},SPM_DESIRE_DAY1_TOUCH:{},SPM_DESIRE_DAY2_TOUCH:{},SPM_DESIRE_DAY3_TOUCH:{}};
 const context=vm.createContext({window,document:{},setTimeout,clearTimeout,setInterval,clearInterval,location:{origin:'https://example.test'}});
 vm.runInContext(read('premium-v2/desire-week4-v1/catalog.js'),context);
 paths.forEach(p=>vm.runInContext(read('premium-v2/desire-'+p+'-bridge-v1.js'),context));
 const apis=globals.map(x=>window['SPM_DESIRE_'+x+'_BRIDGE']);
 assert.ok(apis.every(x=>x&&typeof x.eligible==='function'));
 const routes=['desire','erection','ejaculation','confidence','wellbeing','lifestyle'],versions=['legacy','spm-20261127-v1','spm-20261128-v2','spm-20261129-v3'];
 for(const primary of routes)for(const scheduleVersion of versions)for(let day=1;day<=28;day++){
  const c={userId:'test-user',planId:'test-plan',primary,scheduleVersion,day:day===28?28:day+1};
  assignment={id:primary==='desire'?'main':'transverse-desire-'+day,kind:'desire',sourceDay:day,assignmentId:'assignment-'+day};
  const opts={origin:'dailyPlan',activity:assignment};
  const selected=apis.map((api,i)=>api.eligible(c,opts)?i:-1).filter(i=>i>=0);
  assert.deepEqual(selected,[paths.findIndex((_,i)=>daysFor(i).includes(day))],primary+'/'+scheduleVersion+'/'+day);
  assert.ok(apis.every(api=>!api.eligible(c,{origin:'library',activity:assignment})));
  assert.ok(apis.every(api=>!api.eligible(c,{...opts,activity:{...assignment,assignmentId:'wrong'}})));
  activeOther=true;assert.ok(apis.every(api=>!api.eligible(c,opts)));activeOther=false;
 }
 assignment=null;assert.ok(apis.every(api=>!api.eligible({userId:'u',planId:'p',day:1,primary:'desire'},{origin:'dailyPlan'})));
});
test('live and reviewer load the same seven versioned controllers and never silently route missing daily UI to old Lab',()=>{
 const live=read('premium-v2/live.html'),review=read('premium-v2/program-review-v1.js'),daily=read('premium-v2/daily-practice-v1.js');
 for(const p of paths){const file='desire-'+p+'-bridge-v1.js?v=';const src=[...live.matchAll(/<script src="([^"]+)"/g)].map(m=>m[1]).find(url=>url.startsWith(file));assert.ok(src,file);assert.ok(review.includes("'"+src+"'"),src);}
 assert.match(daily,/const opened=await bridge\.open\(opts\)/);
 assert.match(daily,/!bridge\?\.eligible\?\.\(c,opts\)/);
});
