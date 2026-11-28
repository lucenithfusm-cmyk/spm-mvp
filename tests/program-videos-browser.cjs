const {chromium}=require('playwright');
const assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_BIN,proxy:process.env.HTTPS_PROXY?{server:process.env.HTTPS_PROXY,bypass:'127.0.0.1,localhost'}:undefined,args:['--no-sandbox']});
 const errors=[];let checks=0;
 const scripts=['device-voice-v1.js','spm-video-library.js','program-videos-v1.js','spm-resources-content.js','spm-resources.js','ejaculatory-startstop-v2.js','ejaculatory-control.js','erectile-function-route.js','desire-lab-bridge-v1.js','sensate-lab-bridge-v1.js'];
 const html=`<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="spm-resources.css"><style>body{background:#07171f;color:#eef8f6;margin:0;font-family:system-ui}</style></head><body><h1>Revisión con datos ficticios</h1><div id="profileTitle">Control eyaculatorio</div><section id="plan"></section><section id="videoComponentFixture" aria-label="Fixture aislado de colecciones de video"></section><script>window.testContext={userId:'test',planId:'test',day:12,primary:'erection',secondary:'desire',motives:['erection','desire'],answers:{},safety:'none',flags:[],completed:[],checkins:[]};window.SPM_RESOURCE_CONTEXT=()=>window.testContext;window.testWrites=[];window.SPM_RESOURCE_RECORDS={read:async()=>[],save:async x=>testWrites.push(x)};window.SPM_DESIRE_RECORDS=window.SPM_SENSATE_RECORDS={read:async()=>({}),save:async x=>testWrites.push(x)};localStorage.setItem('spm_ec_intro_heard','1');</script>${scripts.map(s=>`<script src="${s}"></script>`).join('')}</body></html>`;
 async function playWithoutWrite(page,frame,video){
  const before=await page.evaluate(()=>testWrites.length);
  const h264=await video.evaluate(v=>!!v.canPlayType('video/mp4; codecs="avc1.42E01E, mp4a.40.2"'));
  assert.ok(h264||!process.env.CI,'Chrome CI must verify real video playback');
  if(h264){await video.evaluate(v=>v.play());await frame.waitForFunction(()=>[...document.querySelectorAll('video')].some(v=>v.currentTime>0&&!v.paused));}
  assert.equal(await page.evaluate(()=>testWrites.length),before);checks++;
 }
 for(const width of [390,768,1440]){
  const page=await browser.newPage({viewport:{width,height:900},ignoreHTTPSErrors:true});page.on('pageerror',e=>errors.push(e.message));
  await page.route('**/__program-video-review.html',r=>r.fulfill({body:html,contentType:'text/html'}));
  await page.goto((process.env.SPM_TEST_BASE||'http://127.0.0.1:4173/premium-v2/')+'__program-video-review.html');
  const before=await page.evaluate(()=>JSON.stringify(testContext));
  // The shipped Sensate entry is the tactile module. It no longer embeds the
  // retired four-video collection; exercise that collection independently below.
  await page.evaluate(()=>SPM_SENSATE_LAB.open({origin:'library'}));
  const sensate=page.frameLocator('.spm-sensate-modal iframe');
  await sensate.locator('#sensatePremium > *').waitFor();
  assert.equal(await sensate.locator('[data-program-videos]').count(),0);checks++;
  assert(await sensate.locator('html').evaluate(e=>e.scrollWidth<=innerWidth+2));checks++;
  await page.screenshot({path:`/tmp/spm-sensate-${width}.png`});
  await page.evaluate(()=>SPM_SENSATE_LAB.flush());
  await page.evaluate(()=>SPM_SENSATE_LAB.close());

  await page.evaluate(()=>SPM_DESIRE_LAB.open({origin:'library'}));
  const desireIframe=page.locator('.spm-desire-modal iframe'),desire=await (await desireIframe.elementHandle()).contentFrame();
  await desire.getByRole('button',{name:'Biblioteca',exact:true}).first().click();
  await desire.waitForSelector('[data-program-videos="desire"] video');
  assert.equal(await desire.locator('[data-program-videos="desire"] video').count(),8);checks++;
  assert(await desire.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2));checks++;
  assert.match(await desire.locator('[data-video-key="sensory-focus"] video').getAttribute('src'),/spm-media\/videos\/sensory-focus.mp4$/);checks++;
  await desire.locator('[data-program-videos]').evaluate(e=>e.scrollIntoView({block:'start'}));
  await page.screenshot({path:`/tmp/spm-desire-${width}.png`});
  await page.evaluate(()=>SPM_DESIRE_LAB.flush());
  await playWithoutWrite(page,desire,desire.locator('[data-video-key="sensory-focus"] video'));
  await page.evaluate(()=>SPM_DESIRE_LAB.close());

  // These are explicit component fixtures, not a claim that retired collections
  // remain embedded in the current Sensate or Stop/Start activities.
  for(const [route,count] of [['sensate',4],['ejaculation',7]]){
   await page.evaluate(route=>SPM_PROGRAM_VIDEOS.mount(document.querySelector('#videoComponentFixture'),route),route);
   assert.equal(await page.locator(`#videoComponentFixture [data-program-videos="${route}"] video`).count(),count);checks++;
   assert(await page.locator('#videoComponentFixture').evaluate(e=>e.scrollWidth<=e.clientWidth+2));checks++;
   const video=page.locator('#videoComponentFixture [data-video-key="sensory-focus"] video');
   assert.match(await video.getAttribute('src'),/spm-media\/videos\/sensory-focus.mp4$/);checks++;
   await playWithoutWrite(page,page,video);
   await page.evaluate(()=>SPM_PROGRAM_VIDEOS.unmount(document.querySelector('#videoComponentFixture')));
  }
  assert.equal(await page.evaluate(()=>SPM_EJACULATORY_CONTROL.open(12,{origin:'library'})),true);checks++;
  await page.locator('#spmStartStopV2').waitFor({state:'visible'});
  assert.match(await page.locator('#spmStartStopV2 #stepText').textContent(),/Paso 1 de 5/);assert.equal(await page.locator('#spmEcModal').count(),0);checks+=2;
  await page.evaluate(()=>SPM_EJACULATORY_CONTROL.close());

  // Isolated legacy component coverage keeps the daily-video exclusion for all
  // 28 historical screens. The live guard is exercised separately afterward.
  for(const day of (width===390?Array.from({length:28},(_,i)=>i+1):[12])){
   await page.evaluate(day=>SPM_ERECTILE_FUNCTION.open(day,{origin:'dailyPlan'}),day);
   assert.equal(await page.locator('#spmDeModal [data-video-key]').count(),0);checks++;
   assert.equal(await page.locator('#deKicker').textContent(),`Día ${day} de 28`);checks++;
  }
  await page.evaluate(()=>SPM_ERECTILE_FUNCTION.open(12,{origin:'library'}));
  assert.equal(await page.locator('#spmDeModal [data-video-key]').count(),10);checks++;
  await page.locator('.deClose').click();
  const guarded=await page.evaluate(()=>{
   window.testTodayCalls=[];window.SPM_DAILY_PRACTICE={open:()=>testTodayCalls.push('today'),assignments:()=>[],launch:id=>testTodayCalls.push(id)};
   const result=SPM_ERECTILE_FUNCTION.open(12,{origin:'library'});
   const output={result,calls:[...testTodayCalls],legacyOpen:document.querySelector('#spmDeModal').classList.contains('on')};delete window.SPM_DAILY_PRACTICE;return output;
  });
  assert.deepEqual(guarded,{result:false,calls:['today'],legacyOpen:false});checks++;
  await page.evaluate(()=>SPM_RESOURCES.open('confidence',12));
  await page.waitForSelector('[data-program-videos="anxiety"]');
  assert.equal(await page.locator('[data-program-videos="anxiety"] video').count(),7);checks++;
  const sr=page.locator('.sr-dialog');assert(await sr.evaluate(e=>e.scrollWidth<=e.clientWidth+2));checks++;
  await page.locator('[data-sr-close]').click();
  await page.evaluate(()=>SPM_RESOURCES.open('confidence',12,{origin:'dailyPlan'}));
  assert.equal(await page.locator('[data-program-videos="anxiety"] video').count(),0);checks++;
  await page.locator('[data-sr-close]').click();
  assert.equal(await page.evaluate(()=>JSON.stringify(testContext)),before);checks++;
  assert(await page.evaluate(()=>testWrites.every(x=>Object.keys(x).every(k=>k.startsWith('spm-')))));checks++;
  await page.close();
 }
 await browser.close();assert.deepEqual(errors,[]);console.log(`${checks} browser checks passed at 390, 768 and 1440 px; current entry points and isolated video components do not change the day or completion.`);
})().catch(e=>{console.error(e);process.exit(1)});
