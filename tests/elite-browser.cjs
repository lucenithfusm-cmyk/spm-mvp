'use strict';
// Uses only synthetic review assessments; never creates a live entitlement.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');
const vm = require('node:vm');
const { chromium } = require('playwright');
const ROOT = path.resolve(__dirname, '..');
const OUT = process.env.SPM_ELITE_QA_OUTPUT || '/tmp/spm-elite-qa';
const policy = require('../premium-v2/assessment-policy.js');
const sandbox = { window:{}, document:{ addEventListener() {} }, setTimeout() {} }; vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'premium-v2/engine.js'), 'utf8'), sandbox);
vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'premium-v2/health-intake-v2.js'), 'utf8'), sandbox);
const assessment = JSON.parse(JSON.stringify(sandbox.window.ENGINE.assessment));
const MIME = { '.html':'text/html; charset=utf-8', '.js':'text/javascript; charset=utf-8', '.mjs':'text/javascript; charset=utf-8', '.css':'text/css; charset=utf-8', '.json':'application/json', '.webmanifest':'application/manifest+json', '.png':'image/png', '.webp':'image/webp', '.jpg':'image/jpeg', '.jpeg':'image/jpeg', '.svg':'image/svg+xml', '.gif':'image/gif', '.mp4':'video/mp4', '.mp3':'audio/mpeg', '.woff2':'font/woff2' };
function answersFor(motives) {
 const answers = {};
 for (const question of policy.queue(assessment.questions, motives)) {
  if (!policy.visible(question, answers)) continue;
  answers[question.id] = question.type === 'boolean' ? false : question.type === 'text' ? 'Dato sintético de revisión' : question.type.startsWith('scale5') ? 3 : (question.options.find(option => ['none', 'no', 'unsure'].includes(option.value)) || question.options[0]).value;
 }
 answers.pf_tension = 1; answers.pf_awareness = 'unsure'; return answers;
}
function server() { return http.createServer((req, res) => {
 const url = new URL(req.url, 'http://localhost');
 if (url.pathname === '/__qa__') { res.setHeader('Content-Type', 'text/html'); res.end('<!doctype html><title>Elite local QA</title>'); return; }
 if (url.pathname.startsWith('/api/')) { res.writeHead(401, { 'Content-Type':'application/json', 'Cache-Control':'no-store' }); res.end('{"error":"sign_in_required"}'); return; }
 let file = path.resolve(ROOT, '.' + decodeURIComponent(url.pathname));
 if (!file.startsWith(ROOT + path.sep)) { res.writeHead(403); res.end(); return; }
 try { if (fs.statSync(file).isDirectory()) file = path.join(file, 'index.html'); const info = fs.statSync(file); if (!info.isFile()) throw Error('not-file'); res.writeHead(200, { 'Content-Type':MIME[path.extname(file)] || 'application/octet-stream', 'Content-Length':info.size, 'Cache-Control':'no-cache' }); fs.createReadStream(file).pipe(res); }
 catch { res.writeHead(404); res.end('Not found'); }
 }); }

async function run() {
 fs.mkdirSync(OUT, { recursive:true });
 const app = server(); await new Promise(resolve => app.listen(0, '127.0.0.1', resolve));
 const base = 'http://127.0.0.1:' + app.address().port;
 let browser;
 try { browser = await chromium.launch({ headless:true, ...(process.env.CHROME_BIN ? { executablePath:process.env.CHROME_BIN } : {}), args:['--no-sandbox'] }); }
 catch (error) { await new Promise(resolve => app.close(resolve)); throw error; }
 const errors = [], missing = [], api = [], results = { scenarios:[], practices:[], checkpoints:[], viewports:[] };
 const context = await browser.newContext({ viewport:{ width:390, height:844 }, deviceScaleFactor:1 });
 const page = await context.newPage(); page.setDefaultTimeout(20000);
 page.on('pageerror', error => errors.push(error.message));
 page.on('response', response => { if (response.url().startsWith(base) && response.status() === 404 && !response.url().includes('favicon.ico')) missing.push(response.url()); });
 page.on('request', request => { if (new URL(request.url()).pathname.startsWith('/api/')) api.push(request.url()); });
 page.on('dialog', dialog => dialog.accept());
 const ready = async day => page.waitForFunction(day => window.SPM_RESOURCE_CONTEXT?.()?.productKey === 'elite' && window.SPM_RESOURCE_CONTEXT?.()?.day === day && document.querySelector('#spmDailySession [data-daily-open]'), day);
 const setDay = async day => { await page.evaluate(day => SPM_ELITE_REVIEW.setDay(day), day); await ready(day); };
 const overflow = async label => { const size = await page.evaluate(() => ({ width:innerWidth, scroll:document.documentElement.scrollWidth })); assert.ok(size.scroll <= size.width + 2, label + ': overflow ' + JSON.stringify(size)); };
 async function seed(motives, id) {
  await page.goto(base + '/__qa__');
  await page.evaluate(record => { sessionStorage.setItem('spm_elite_review_v1', JSON.stringify(record)); }, { version:1, mode:'review', assessmentId:id, motives, answers:answersFor(motives), createdAt:new Date().toISOString() });
  await page.goto(base + '/premium-v2/elite/review.html');
  await page.locator('dialog.spm-elite-welcome[open]').waitFor();
  assert.match(await page.locator('dialog.spm-elite-welcome[open]').innerText(), /evaluación/i);
  await page.locator('[data-elite-welcome-start]').click();
  await page.locator('[data-spm-report="complete"]').waitFor();
  assert.equal(await page.locator('#elite-program').isVisible(), false, 'full report before first Today');
  assert.match(await page.locator('[data-spm-report="complete"]').innerText(), /Revisión/);
  await page.locator('[data-report-action="continue"]').click(); await ready(1);
 }
 try {
  await page.goto(base + '/premium-v2/elite/review.html');
  await page.waitForURL('**/elite/evaluacion-review.html');
  assert.equal(await page.locator('[data-elite-assessment]').count(), 1, 'missing review assessment returns to evaluation');
  await seed(['erection', 'ejaculation', 'desire', 'confidence'], 'review-qa-combined');
  await page.screenshot({ path:path.join(OUT, 'elite-today-mobile.png'), fullPage:true });
  const initialAnswers = await page.evaluate(() => SPM_RESOURCE_CONTEXT().assessmentData.answers);
  const rows = [];
  for (let day = 1; day <= 28; day++) {
   if (day !== 1) await setDay(day);
   const row = await page.evaluate(() => { const c = SPM_RESOURCE_CONTEXT(), plan = SPM_AGENDA.resolve(c); return { day:c.day, ok:plan.ok, reason:plan.reason, primary:c.primary, items:plan.assignments.map(a => ({ id:a.id, kind:a.kind, contentId:a.contentId, assignmentId:a.assignmentId, routeVersion:a.routeVersion, sourceDay:a.sourceDay })) }; });
   assert.equal(row.ok, true, 'day ' + day + ': ' + row.reason);
   assert.ok(row.items.length > 0 && row.items.length <= 6, 'day ' + day + ': card count');
   assert.equal(new Set(row.items.map(a => a.id)).size, row.items.length);
   assert.equal(new Set(row.items.map(a => a.contentId)).size, row.items.length);
   assert.ok(row.items.every(a => a.routeVersion === 'spm-elite-20261214-v1'));
   assert.equal(await page.locator('[data-daily-open="program-checkpoint"]').count(), [14, 28].includes(day) ? 1 : 0);
   if (row.items.some(a => a.kind === 'erection')) assert.equal(await page.locator('[data-daily-open="main"]').innerText(), 'Iniciar mi práctica');
   await overflow('combined day ' + day); rows.push(row);
  }
  assert.deepEqual(await page.evaluate(() => SPM_ELITE_REVIEW.snapshot().state.completed), [], 'navigation never fabricates completion');
  results.scenarios.push({ motives:['erection', 'ejaculation', 'desire', 'confidence'], days:rows });
  await setDay(1);
  await page.locator('[data-daily-open="main"]').click(); await page.locator('[data-ed1-act="exit"]').waitFor();
  await page.locator('[data-ed1-act="exit"]').click(); await ready(1); results.practices.push('erection-day1');
  const desire = rows[0].items.find(item => item.kind === 'desire');
  await page.locator('[data-daily-open="' + desire.id + '"]').click(); await page.locator('[data-ds1-page="1"]').waitFor();
  await page.locator('[data-ds1-act="exit"]').click(); await page.locator('[data-ds1-page]').waitFor({ state:'detached' }); await ready(1); results.practices.push('desire-day1');
  await page.locator('[data-daily-open="ep-main"]').click(); await page.locator('#spmSqueezeV1').waitFor({ state:'visible' });
  const squeeze = page.locator('#spmSqueezeV1');
  for (let i = 0; i < 3; i++) await squeeze.locator('#next').click();
  await squeeze.locator('#timerBtn').click(); await squeeze.locator('#next').click();
  await squeeze.locator('#feeling').selectOption('similar'); await squeeze.locator('#notes').fill('Registro sintético de revisión.');
  await squeeze.locator('#saveBtn').click(); await page.waitForFunction(async () => { const c = SPM_RESOURCE_CONTEXT(); return (await SPM_DAILY_RECORDS.read(c.userId + ':' + c.planId, 1))['ep-main']?.completed === true; });
  await squeeze.waitFor({ state:'hidden' }); await ready(1); results.practices.push('squeeze-save');
  const savedEP = await page.evaluate(async () => { const c = SPM_RESOURCE_CONTEXT(); return (await SPM_DAILY_RECORDS.read(c.userId + ':' + c.planId, 1))['ep-main']; });
  assert.equal(savedEP.tech, 'squeeze'); assert.equal(savedEP.routeVersion, 'spm-elite-20261214-v1');
  await page.reload(); await ready(1);
  assert.equal(await page.locator('dialog.spm-elite-welcome[open]').count(), 0);
  assert.deepEqual(await page.evaluate(() => SPM_RESOURCE_CONTEXT().assessmentData.answers), initialAnswers);
  for (const [day, host, name] of [[8, '#spmStartStopV2', 'startstop'], [15, '#spmCombinedV1', 'combined']]) {
   await setDay(day); await page.locator('[data-daily-open="ep-main"]').click(); await page.locator(host).waitFor({ state:'visible' });
   await page.locator(host).locator('#exit').click(); await ready(day); results.practices.push(name + '-open');
  }
  const focal = rows.find(row => row.items.some(item => item.kind === 'sensate'));
  if (focal) {
   await setDay(focal.day); await page.locator('[data-daily-open="' + focal.items.find(item => item.kind === 'sensate').id + '"]').click();
   await page.locator('iframe[title*="Focalización"]').waitFor(); await page.locator('[data-sensate-close]').click(); await ready(focal.day); results.practices.push('approved-focalization');
  }
  const pelvic = rows.find(row => row.items.some(item => item.id === 'pelvic-daily-lab'));
  if (pelvic) {
   await setDay(pelvic.day); await page.locator('[data-daily-open="pelvic-daily-lab"]').click();
   await page.locator('iframe[title*="Pelvic Floor"]').waitFor(); await page.locator('[data-pf-close]').click(); await ready(pelvic.day); results.practices.push('approved-pelvic-floor-lab');
  }
  for (const day of [14, 28]) {
   await setDay(day); await page.locator('[data-daily-open="program-checkpoint"]').click();
   await page.waitForFunction(() => document.querySelector('[data-elite-checkpoint],[data-elite-report]'));
   if (await page.locator('[data-elite-edit]').count()) await page.locator('[data-elite-edit]').click();
   await page.locator('[data-elite-checkpoint]').waitFor();
   let iterations = 0;
   while (await page.locator('[data-elite-checkpoint]').count()) {
    assert.ok(iterations++ < 6, 'checkpoint has bounded steps');
    const step = await page.locator('[data-elite-checkpoint]').getAttribute('data-elite-step');
    const keys = await page.locator('[data-elite-score]').evaluateAll(elements => [...new Set(elements.map(element => element.dataset.key))]);
    for (const key of keys) await page.locator(`[data-elite-score][data-key="${key}"][data-value="${key === 'desire' && day === 14 ? 'na' : '3'}"]`).click();
    if (await page.locator('[data-elite-reflection]').count()) { await page.locator('[data-elite-reflection]').fill('Reconozco mi experiencia con las prácticas.'); await page.locator('[data-elite-continuity]').fill('Continuaré la habilidad con calma.'); }
    await page.locator('[data-elite-forward]').click();
    await page.waitForFunction(step => !document.querySelector('[data-elite-checkpoint]') || document.querySelector('[data-elite-checkpoint]').dataset.eliteStep !== step, step);
   }
   await page.locator('[data-elite-report]').waitFor();
   assert.match(await page.locator('[data-elite-report]').innerText(), /permite penetrar/i);
   assert.doesNotMatch(await page.locator('[data-elite-report]').innerText(), /rigidez incompleta|rigidez insuficiente/i);
   assert.ok(await page.locator('[data-elite-baseline]').count());
   const saved = await page.evaluate(async day => { const c = SPM_RESOURCE_CONTEXT(); return (await SPM_DAILY_RECORDS.read(c.userId + ':' + c.planId, day))['program-checkpoint']; }, day);
   assert.equal(saved.metrics.firmness, 3); assert.equal(saved.metrics.control, 3); if (day === 14) assert.equal(saved.metrics.desire, null);
   assert.equal(saved.routeVersion, 'spm-elite-20261214-v1'); results.checkpoints.push({ day, metrics:saved.metrics });
   await page.locator('[data-elite-back]').first().click(); await ready(day);
  }
  await setDay(1); // Future checkpoint records remain intact while revisiting day 1.
  assert.deepEqual(await page.evaluate(() => SPM_RESOURCE_CONTEXT().assessmentData.answers), initialAnswers);
  await page.locator('#elite-coach').evaluate(element => { element.open = true; });
  for (const key of ['sleep', 'stress', 'confidence', 'desire', 'outcome']) await page.locator(`#elite-coach-form [name="${key}"]`).selectOption('na');
  for (const [key, value] of [['sexual', '0'], ['completed', '1'], ['flag', '0']]) await page.locator(`#elite-coach-form [name="${key}"]`).selectOption(value);
  await page.locator('#elite-coach-form button').click(); await page.waitForFunction(() => SPM_RESOURCE_CONTEXT().checkins.some(row => row.day_number === 1));
  const coach = await page.evaluate(() => SPM_RESOURCE_CONTEXT().checkins.find(row => row.day_number === 1));
  assert.equal(coach.outcome, null); assert.equal(coach.sleep, null); results.practices.push('optional-coach-null-ratings');
  for (const width of [360, 390, 768, 1280]) { await page.setViewportSize({ width, height:844 }); await overflow('viewport ' + width); results.viewports.push(width); }
  await page.setViewportSize({ width:390, height:844 });
  await page.locator('[data-elite-tab="informe"]').click(); await page.locator('[data-spm-report="complete"]').waitFor();
  const downloadEvent = page.waitForEvent('download'); await page.locator('[data-report-action="download"]').click();
  const download = await downloadEvent; assert.equal(download.suggestedFilename(), 'mi-informe-spm-elite.html');
  await download.saveAs(path.join(OUT, 'mi-informe-spm-elite.html'));
  await page.screenshot({ path:path.join(OUT, 'elite-complete-report-mobile.png'), fullPage:true });
  assert.equal(api.length, 0, 'review never calls the live assessment/training API');
  for (const [motives, id] of [[['desire', 'confidence'], 'review-qa-desire'], [['confidence', 'wellbeing', 'optimization'], 'review-qa-wellbeing']]) {
   await seed(motives, id);
   for (let day = 1; day <= 28; day++) { await setDay(day); assert.equal(await page.evaluate(() => SPM_AGENDA.resolve(SPM_RESOURCE_CONTEXT()).ok), true, motives.join(',') + ' day ' + day); }
   results.scenarios.push({ motives, verifiedDays:28 });
  }
  await page.goto(base + '/premium-v2/elite/index.html'); await page.locator('#elite-login').waitFor({ state:'visible' });
  assert.equal(await page.locator('#elite-program').isVisible(), false); assert.equal(await page.locator('[data-spm-report="complete"]').count(), 0);
  assert.ok(api.some(url => url.endsWith('/api/spm-elite-training')), 'patient entry requires live access');
  assert.deepEqual(missing, [], 'all requested local assets exist'); assert.deepEqual(errors, [], 'no browser runtime errors');
  fs.writeFileSync(path.join(OUT, 'elite-browser-results.json'), JSON.stringify(results, null, 2));
  process.stdout.write(JSON.stringify({ ok:true, scenarios:results.scenarios.length, days:84, practices:results.practices, checkpoints:results.checkpoints.length, output:OUT }) + '\n');
 } catch (error) {
  fs.writeFileSync(path.join(OUT, 'elite-browser-failure.json'), JSON.stringify({ error:error.stack, page:page.url(), errors, missing, api, body:await page.locator('body').innerText().catch(() => '') }, null, 2));
  await page.screenshot({ path:path.join(OUT, 'elite-failure.png'), fullPage:true }).catch(() => {});
  throw error;
 } finally { await context.close(); await browser.close(); await new Promise(resolve => app.close(resolve)); }
}
// A full assembled-DOM check remains useful where Chromium is unavailable.
// It does not claim layout, media playback, browser install or download coverage.
async function runDOM() {
 const { JSDOM, VirtualConsole } = require('jsdom');
 assert.equal(typeof vm.SourceTextModule, 'function', 'DOM QA requires node --experimental-vm-modules');
 const outputs = [];
 for (const [motives, id] of [[['erection', 'ejaculation', 'desire', 'confidence'], 'review-dom-combined'], [['desire', 'confidence'], 'review-dom-desire'], [['confidence', 'wellbeing', 'optimization'], 'review-dom-wellbeing']]) {
  const errors = [], virtualConsole = new VirtualConsole();
  virtualConsole.on('jsdomError', error => { if (!/Could not parse CSS stylesheet/.test(error.message)) errors.push(error.message); });
  const html = fs.readFileSync(path.join(ROOT, 'premium-v2/elite/review.html'), 'utf8');
  const dom = new JSDOM(html, { url:'https://qa.example/premium-v2/elite/review.html', runScripts:'outside-only', pretendToBeVisual:true, virtualConsole });
  const w = dom.window, context = dom.getInternalVMContext(), modules = new Map(), requests = [];
  w.__eliteQaError = error => errors.push(error.stack || error.message);
  let currentScript = null;
  Object.defineProperty(w.document, 'currentScript', { get:() => currentScript, configurable:true });
  const frames = new Set(), cancelFrame = id => w.clearTimeout(id);
  w.requestAnimationFrame = callback => { const id = w.setTimeout(() => { frames.delete(id); callback(w.performance.now()); }, 16); frames.add(id); return id; };
  w.cancelAnimationFrame = id => { frames.delete(id); cancelFrame(id); };
  w.matchMedia = () => ({ matches:false, addEventListener() {}, removeEventListener() {} });
  const scrollTargets = [];
  w.scrollTo = () => {}; w.HTMLElement.prototype.scrollIntoView = function() { scrollTargets.push(this); };
  w.HTMLDialogElement.prototype.showModal = function() { this.open = true; };
  w.HTMLDialogElement.prototype.close = function() { this.open = false; };
  w.HTMLMediaElement.prototype.play = () => Promise.resolve(); w.HTMLMediaElement.prototype.pause = () => {}; w.HTMLMediaElement.prototype.load = () => {};
  w.HTMLCanvasElement.prototype.getContext = () => new Proxy({ measureText:() => ({ width:40 }), createLinearGradient:() => ({ addColorStop() {} }) }, { get(target, key) { return key in target ? target[key] : () => {}; }, set(target, key, value) { target[key] = value; return true; } });
  w.confirm = () => true; w.alert = () => {}; w.print = () => {};
  w.IntersectionObserver = class { observe() {} disconnect() {} unobserve() {} };
  w.ResizeObserver = class { observe() {} disconnect() {} unobserve() {} };
  w.speechSynthesis = { speak() {}, cancel() {}, pause() {}, resume() {}, getVoices:() => [], addEventListener() {}, removeEventListener() {} };
  w.SpeechSynthesisUtterance = class { constructor(text) { this.text = text; } };
  w.fetch = async (url, options) => { requests.push({ url, options }); return { ok:false, status:401, json:async () => ({ error:'sign_in_required' }) }; };
  w.sessionStorage.setItem('spm_elite_review_v1', JSON.stringify({ version:1, mode:'review', assessmentId:id, motives, answers:answersFor(motives), createdAt:new Date().toISOString() }));
  function fileFor(specifier, parent) {
   const url = new URL(specifier, parent ? 'file://' + parent : 'https://qa.example');
   const file = url.protocol === 'file:' ? url.pathname : path.join(ROOT, url.pathname);
   return file.split('?')[0];
  }
  async function loadModule(file) {
   if (modules.has(file)) return modules.get(file);
   const module = new vm.SourceTextModule(fs.readFileSync(file, 'utf8'), { context, identifier:file,
    initializeImportMeta:meta => { meta.url = 'file://' + file; },
    importModuleDynamically:async (specifier, source) => { const child = await loadModule(fileFor(specifier, source.identifier)); if (child.status === 'linked') await child.evaluate(); return child; } });
   modules.set(file, module);
   await module.link((specifier, source) => loadModule(fileFor(specifier, source.identifier)));
   return module;
  }
  async function dynamicImport(specifier) { const module = await loadModule(fileFor(specifier)); if (module.status === 'linked') await module.evaluate(); return module; }
  function execute(file) {
   let code = fs.readFileSync(file, 'utf8');
   if (file.endsWith('/elite/entry.js')) code = code.replace('const code = error.message;', 'window.__eliteQaError(error); const code = error.message;');
   const script = new vm.Script(code, { filename:file, importModuleDynamically:dynamicImport });
   const previous = currentScript;
   currentScript = w.document.createElement('script'); currentScript.src = 'https://qa.example/' + path.relative(ROOT, file);
   try { return script.runInContext(context); } finally { currentScript = previous; }
  }
  let scriptChain = Promise.resolve();
  const append = w.document.body.append.bind(w.document.body);
  w.document.body.append = (...nodes) => {
   append(...nodes);
   for (const node of nodes) if (node?.tagName === 'SCRIPT' && node.src) {
    scriptChain = scriptChain.then(() => { try { execute(fileFor(node.src)); node.dispatchEvent(new w.Event('load')); } catch (error) { errors.push(error.stack); node.dispatchEvent(new w.Event('error')); } });
   }
  };
  const wait = async (predicate, label) => {
   const end = Date.now() + 12000;
   while (Date.now() < end) { if (await predicate()) return; await new Promise(resolve => setTimeout(resolve, 10)); }
   const moduleStatus = ['spmSqueezeV1', 'spmStartStopV2', 'spmCombinedV1'].map(id => w.document.getElementById(id)?.shadowRoot?.querySelector('#saveStatus')?.textContent || '').join(' / ');
   throw Error(label + ': ' + moduleStatus + ' / ' + w.document.body.textContent.slice(0, 1300) + ' / ' + errors.join('\n'));
  };
  try {
   for (const script of [...w.document.querySelectorAll('script[src]')]) execute(fileFor(script.src));
   await wait(() => w.document.querySelector('dialog.spm-elite-welcome[open]'), 'welcome loads');
   w.document.querySelector('[data-elite-welcome-start]').click();
   await wait(() => w.document.querySelector('[data-spm-report="complete"]'), 'complete report follows welcome');
   assert.equal(w.document.querySelector('#elite-program').hidden, true);
   w.document.querySelector('[data-report-action="continue"]').click();
   await wait(() => w.document.body.dataset.elitePhase === 'today' && w.document.querySelector('[data-daily-open]'), 'Today loads');
   await wait(() => w.document.activeElement === w.document.querySelector('#spmDailySession h2'), 'report continuation focuses Today heading');
   assert.equal(scrollTargets.at(-1), w.document.querySelector('#spmDailySession h2'), 'report continuation scrolls once to Today heading');
   w.document.querySelector('[data-elite-tab="tienda"]').click();
   assert.equal(w.document.querySelector('[data-product="elite"]').textContent, 'Continuar mi entrenamiento →');
   w.document.querySelector('[data-product="elite"]').click();
   assert.equal(w.document.querySelector('#elite-program').hidden, false, 'owned Elite returns to the current program instead of opening a new evaluation');
   const baseline = JSON.stringify(w.SPM_RESOURCE_CONTEXT().assessmentData);
   const resolved = [];
   for (let day = 1; day <= 28; day++) {
    await w.SPM_ELITE_REVIEW.setDay(day);
    const plan = w.SPM_AGENDA.resolve(w.SPM_RESOURCE_CONTEXT());
    assert.equal(plan.ok, true, id + ' day ' + day + ': ' + plan.reason);
    assert.ok(plan.assignments.length > 0 && plan.assignments.length <= 6);
    assert.equal(new Set(plan.assignments.map(item => item.id)).size, plan.assignments.length);
    assert.equal(w.document.querySelectorAll('[data-daily-open="program-checkpoint"]').length, [14, 28].includes(day) ? 1 : 0);
    resolved.push({ day, cards:plan.assignments.length });
   }
   assert.equal(JSON.stringify(w.SPM_ELITE_REVIEW.snapshot().state.completed), '[]');
   await w.SPM_ELITE_REVIEW.setDay(1);
   if (motives.includes('erection')) {
    w.document.querySelector('[data-daily-open="main"]').click();
    await wait(() => w.document.querySelector('[data-ed1-act="exit"]'), 'approved Erección opens');
    w.document.querySelector('[data-ed1-act="exit"]').click();
    await wait(() => w.document.querySelector('[data-daily-open="ep-main"]'), 'return to Today');
   }
   if (motives.includes('ejaculation')) {
    w.document.querySelector('[data-daily-open="ep-main"]').click();
    await wait(() => !w.document.getElementById('spmSqueezeV1').hidden, 'Squeeze opens');
    const c = w.SPM_RESOURCE_CONTEXT(); await w.SPM_DAILY_RECORDS.read(c.userId + ':' + c.planId, 1);
    const shadow = w.document.getElementById('spmSqueezeV1').shadowRoot;
    for (let i = 0; i < 3; i++) shadow.querySelector('#next').click();
    shadow.querySelector('#timerBtn').click(); shadow.querySelector('#next').click();
    shadow.querySelector('#feeling').value = 'similar'; shadow.querySelector('#feeling').dispatchEvent(new w.Event('change'));
    shadow.querySelector('#saveBtn').click();
    await wait(() => w.SPM_ELITE_REVIEW.snapshot().state.daily[1]?.['ep-main']?.completed, 'Squeeze saves under ep-main');
    assert.equal(w.SPM_ELITE_REVIEW.snapshot().state.daily[1]['ep-main'].routeVersion, 'spm-elite-20261214-v1');
    shadow.querySelector('#exit').click();
    for (const [day, host] of [[8, 'spmStartStopV2'], [15, 'spmCombinedV1']]) {
     await w.SPM_ELITE_REVIEW.setDay(day); w.document.querySelector('[data-daily-open="ep-main"]').click();
     await wait(() => !w.document.getElementById(host).hidden, host + ' opens'); w.document.getElementById(host).shadowRoot.querySelector('#exit').click();
    }
   }
   if (motives.includes('desire')) {
    await w.SPM_ELITE_REVIEW.setDay(1); w.document.querySelector('[data-daily-open="desire-main"]').click();
    await wait(() => w.document.querySelector('[data-ds1-page="1"]'), 'approved Desire opens'); w.document.querySelector('[data-ds1-act="exit"]').click();
    await wait(() => !w.document.querySelector('[data-ds1-page]'), 'Desire finishes preserving its draft before navigation');
   }
   if (motives.includes('ejaculation')) {
    for (const day of [14, 28]) {
     await w.SPM_ELITE_REVIEW.setDay(day); w.document.querySelector('[data-daily-open="program-checkpoint"]').click();
     await wait(() => w.document.querySelector('[data-elite-checkpoint],[data-elite-report]'), 'checkpoint ' + day + ' opens');
     w.document.querySelector('[data-elite-edit]')?.click();
     await wait(() => w.document.querySelector('[data-elite-checkpoint]'), 'checkpoint ' + day + ' editing opens');
     let iterations = 0;
     while (w.document.querySelector('[data-elite-checkpoint]')) {
      assert.ok(iterations++ < 6, 'bounded checkpoint steps');
      const step = w.document.querySelector('[data-elite-checkpoint]').dataset.eliteStep;
      const keys = [...new Set([...w.document.querySelectorAll('[data-elite-score]')].map(button => button.dataset.key))];
      for (const key of keys) w.document.querySelector(`[data-elite-score][data-key="${key}"][data-value="${key === 'desire' && day === 14 ? 'na' : '3'}"]`).click();
      if (w.document.querySelector('[data-elite-reflection]')) {
       w.document.querySelector('[data-elite-reflection]').value = 'Reconozco lo que pude observar.';
       w.document.querySelector('[data-elite-continuity]').value = 'Continuaré mi práctica con calma.';
      }
      w.document.querySelector('[data-elite-forward]').click();
      await wait(() => !w.document.querySelector('[data-elite-checkpoint]') || w.document.querySelector('[data-elite-checkpoint]').dataset.eliteStep !== step, 'checkpoint ' + day + ' step ' + step + ' saves');
     }
     assert.match(w.document.querySelector('[data-elite-report]').textContent, /permite penetrar/i);
     assert.ok(w.document.querySelector('[data-elite-baseline]'));
     const saved = w.SPM_ELITE_REVIEW.snapshot().state.daily[day]['program-checkpoint'];
     assert.equal(saved.metrics.firmness, 3); assert.equal(saved.metrics.control, 3);
     if (day === 14) assert.equal(saved.metrics.desire, null);
     assert.equal(saved.routeVersion, 'spm-elite-20261214-v1');
     w.document.querySelector('[data-elite-back]').click();
    }
    await w.SPM_ELITE_REVIEW.setDay(1);
    const form = w.document.querySelector('#elite-coach-form');
    for (const key of ['sleep', 'stress', 'confidence', 'desire', 'outcome']) form.elements[key].value = 'na';
    for (const [key, value] of [['sexual', '0'], ['completed', '1'], ['flag', '0']]) form.elements[key].value = value;
    form.dispatchEvent(new w.Event('submit', { bubbles:true, cancelable:true }));
    await wait(() => w.SPM_RESOURCE_CONTEXT().checkins.some(row => row.day_number === 1), 'optional coach saves without numeric fabrication');
    const savedCoach = w.SPM_RESOURCE_CONTEXT().checkins.find(row => row.day_number === 1);
    assert.equal(savedCoach.outcome, null); assert.equal(savedCoach.sleep, null);
    assert.equal(w.SPM_RESOURCE_CONTEXT().guidedNextFocus.lessonSequenceChanged, false);
   }
   assert.equal(JSON.stringify(w.SPM_RESOURCE_CONTEXT().assessmentData), baseline, 'runtime practices never rewrite baseline');
   assert.deepEqual(requests, [], 'review makes no live API requests');
   assert.deepEqual(errors, [], 'assembled scripts have no DOM runtime errors');
   outputs.push({ motives, days:resolved.length, actualDOM:true });
  } finally { for (const name of ['SPM_SQUEEZE_V1', 'SPM_STARTSTOP_V2', 'SPM_COMBINED_V1']) w[name]?.close?.(false); for (const id of frames) cancelFrame(id); dom.window.close(); }
 }
 fs.mkdirSync(OUT, { recursive:true }); fs.writeFileSync(path.join(OUT, 'elite-dom-results.json'), JSON.stringify(outputs, null, 2));
 process.stdout.write(JSON.stringify({ ok:true, mode:'jsdom', scenarios:outputs.length, days:84, layoutAndInstallVerified:false, output:OUT }) + '\n');
}
if (require.main === module) (process.env.SPM_ELITE_DOM_QA === '1' ? runDOM() : run()).catch(error => { console.error(error); process.exitCode = 1; });
module.exports = { run, runDOM };
