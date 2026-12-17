/* Elite owns its authenticated transport, review state and install identity. */
(function eliteEntry(root) {
'use strict';
const $ = id => document.getElementById(id), clone = value => JSON.parse(JSON.stringify(value));
const review = document.documentElement.dataset.eliteMode === 'review';
// Capture native handles before approved modules receive their isolated stores.
const nativeStorage = (() => { try { return root.localStorage; } catch { return null; } })();
const nativeSession = (() => { try { return root.sessionStorage; } catch { return null; } })();
const REVIEW_ASSESSMENT_KEY = 'spm_elite_review_v1', REVIEW_TRAINING_KEY = 'spm_elite_training_review_v1';
const VERSION = 'spm-20261203-v4';
const names = { erection: 'Erección y firmeza', ejaculation: 'Control de la eyaculación', desire: 'Deseo', confidence: 'Confianza', wellbeing: 'Conexión y bienestar', lifestyle: 'Bienestar cotidiano', optimization: 'Bienestar cotidiano' };
const esc = value => String(value ?? '').replace(/[&<>"']/g, character => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[character]));
let snap = null, loaded = false, booting = false, serial = Promise.resolve(), welcomeSave = null, refreshFlight = null, lastRefresh = 0;
let activeAgenda = null, policy = null, reviewPolicy = null, activeShell = false, reportMount = null, fullReport = null, reportFlight = null;
let reviewExampleLabel = '';
const memory = new Map(), sessionMemory = new Map();
const scope = () => snap ? snap.userId + ':' + snap.planId : '';
const errors = { sign_in_required:'Ingresa con el correo de tu cuenta SPM Elite.', invalid_login:'Revisa tu correo y contraseña.', elite_access_required:'Esta cuenta aún no tiene un acceso activo a SPM Elite.', assessment_required:'Realiza primero tu evaluación gratuita para preparar tu recorrido.', review_assessment_required:'Comienza con una evaluación de revisión para preparar tu recorrido.', next_day_locked:'Tu jornada está completa. La siguiente estará disponible mañana.', conflict:'Tu progreso cambió en otra sesión. Recarga para recuperar la versión guardada.', day_changed:'Tu jornada cambió. Recarga para continuar.', activities_pending:'Guarda los registros de tu práctica antes de continuar.', safety_review:'Revisa la indicación de esta práctica para continuar.', welcome_required:'Abre tu bienvenida antes de continuar.', invalid_activity:'No pudimos confirmar esta actividad. Vuelve a Hoy e inténtalo de nuevo.' };
function status(message) { $('elite-status').textContent = message || ''; $('elite-status').hidden = !message; }
function phase(value) { document.body.dataset.elitePhase = value; }
function freeze(value) { if (value && typeof value === 'object' && !Object.isFrozen(value)) { Object.values(value).forEach(freeze); Object.freeze(value); } return value; }
function context() {
 if (!snap) return null;
 const s = snap.state, data = s.assessmentData;
 return { productKey:'elite', scheduleVersion:VERSION, primary:data.route.primary, secondary:data.route.secondary, motives:clone(data.motives),
  assessmentData:clone(data), userId:snap.userId, planId:snap.planId, planRevision:snap.revision, day:s.day, cycleStatus:s.cycleStatus,
  answers:clone(s.answers || {}), safety:s.safety, flags:clone(s.flags || []), checkins:clone(s.checkins || []), completed:clone(s.completed || []),
  welcomeSeen:s.welcomeSeen === true, guidedNextFocus:clone(s.guidedNextFocus || null), nextDayLocked:s.nextDayLocked === true,
  nextDayAvailableOn:s.nextDayAvailableOn || null, calendarTimeZone:s.calendarTimeZone || null, lastClosedDate:s.lastClosedDate || null };
}
function assert(expected, day) { if (!snap || expected !== scope() || day !== undefined && Number(day) !== Number(snap.state.day)) throw Error('La sesión o jornada cambió. Vuelve a abrir Hoy.'); }
function queue(fn) { const promise = serial.then(fn); serial = promise.catch(() => {}); return promise; }
function apply(value) {
 if (!value?.state?.assessmentData?.route || value.productKey !== 'elite' || value.scheduleVersion !== VERSION || typeof value.userId !== 'string' || typeof value.planId !== 'string' || !Number.isSafeInteger(value.revision)) throw Error('No se pudo recuperar tu progreso.');
 if (snap && scope() !== value.userId + ':' + value.planId) { location.reload(); throw Error('La cuenta cambió.'); }
 if (snap && JSON.stringify(snap.state.assessmentData) !== JSON.stringify(value.state.assessmentData)) throw Error('No se pudo verificar la evaluación de tu recorrido.');
 if (!snap || value.revision >= snap.revision) { snap = clone(value); freeze(snap.state.assessmentData); }
 root.SPM_CURRENT_DAY = snap.state.day; document.documentElement.dataset.spmCurrentDay = String(snap.state.day);
 $('elite-day').textContent = 'Día ' + snap.state.day + ' de 28'; $('elite-review-day').value = String(snap.state.day);
 $('elite-review-prev').disabled = snap.state.day <= 1; $('elite-review-next').disabled = snap.state.day >= 28;
 $('profileTitle').textContent = snap.state.assessmentData.motives.map(key => names[key] || key).join(' · ');
 const exampleBanner = $('elite-review-example');
 if (review && exampleBanner) { exampleBanner.hidden = !reviewExampleLabel; exampleBanner.textContent = reviewExampleLabel ? 'Respuestas de ejemplo: ' + reviewExampleLabel + '. Caso ficticio para revisar este recorrido.' : ''; }
 root.SPM_ELITE_AGENDA?.install(activeAgenda(snap.state.assessmentData.route));
 return snap;
}
function reviewAssessment() {
 let value; try { value = JSON.parse(nativeSession?.getItem(REVIEW_ASSESSMENT_KEY) || 'null'); } catch {}
 if (value?.version !== 1 || value.mode !== 'review' || typeof value.assessmentId !== 'string' || !Array.isArray(value.motives) || !value.answers || typeof value.answers !== 'object') throw Error('review_assessment_required');
 return value;
}
const reviewKey = id => REVIEW_TRAINING_KEY + ':' + id;
function saveReview(value) {
 if (!review || value.review !== true) throw Error('review_unavailable');
 try { nativeStorage?.setItem(reviewKey(value.state.assessmentData.id), JSON.stringify(value)); }
 catch { status('No pudimos conservar esta revisión al cerrar el navegador. Puedes continuar en esta sesión.'); }
}
async function reviewRequest(body) {
 if (!review) throw Error('review_unavailable');
 policy ??= await import('/premium-v2/elite/state-policy.mjs');
 reviewPolicy ??= await import('/premium-v2/elite/review-policy.mjs');
 if (body.op === 'read') {
  const assessment = reviewAssessment();
  reviewExampleLabel = typeof assessment.exampleLabel === 'string' && assessment.exampleLabel.length <= 120 ? assessment.exampleLabel : '';
  let value = snap;
  if (!value) { try { value = JSON.parse(nativeStorage?.getItem(reviewKey(assessment.assessmentId)) || 'null'); } catch {} }
  if (!value || value.productKey !== 'elite' || value.review !== true || value.state?.assessmentData?.id !== assessment.assessmentId) {
   value = { productKey:'elite', scheduleVersion:VERSION, review:true, userId:crypto.randomUUID(), planId:crypto.randomUUID(), revision:0,
    state:policy.initialState({ assessmentId:assessment.assessmentId, motives:assessment.motives, answers:assessment.answers }) };
  }
  const rawDay = new URLSearchParams(location.search).get('dia');
  if (!snap && rawDay && /^(?:[1-9]|1[0-9]|2[0-8])$/.test(rawDay)) value = { ...value, state:{ ...value.state, day:Number(rawDay), cycleStatus:'active', nextDayLocked:false, nextDayAvailableOn:null } };
  value = reviewPolicy.normalizeReviewSnapshot(value, new Date()); saveReview(value); return clone(value);
 }
 if (body.op === 'logout') return { ok:true };
 if (!snap) throw Error('sign_in_required');
 if (body.op === 'report') {
  if (!snap.state.welcomeSeen) throw Error('welcome_required');
  const model = await import('/premium-v2/elite/report-model.mjs?v=elite16final');
  const data = snap.state.assessmentData;
  return { productKey:'elite', userId:snap.userId, planId:snap.planId, revision:snap.revision,
   report:model.buildCompleteReport({ questions:root.ENGINE.assessment.questions, responseScales:root.ENGINE.assessment.responseScales, motives:data.motives, answers:data.answers, profile:data.profile }) };
 }
 const state = reviewPolicy.mutateReview(clone(snap), clone(body), new Date());
 const value = reviewPolicy.normalizeReviewSnapshot({ ...snap, revision:snap.revision + 1, state }, new Date());
 saveReview(value); return clone(value);
}
async function request(body) {
 if (review) { try { return await reviewRequest(body); } catch (error) { const code = error.message; error.code = code; error.message = errors[code] || 'No se pudo guardar este registro. Vuelve a Hoy y reintenta.'; throw error; } }
 let response;
 try { response = await fetch('/api/spm-elite-training', { method:'POST', credentials:'same-origin', cache:'no-store', headers:{ 'Content-Type':'application/json', Accept:'application/json' }, body:JSON.stringify(body) }); }
 catch { throw Error('No pudimos conectar con tu programa. Revisa tu conexión e inténtalo de nuevo.'); }
 let value; try { value = await response.json(); } catch { throw Error('No pudimos conectar con tu programa. Reintenta en unos momentos.'); }
 if (!response.ok) { const error = Error(errors[value.error] || 'No pudimos confirmar el registro. Reintenta conservando tu sesión.'); error.code = value.error; error.status = response.status; throw error; }
 return value;
}
function lock(error) {
 $('elite-loading').hidden = true;
 if (review && error.code === 'review_assessment_required') { location.replace('/premium-v2/elite/evaluacion-review.html'); return; }
 if (error.status === 401 || error.status === 403) {
  hideShell(); snap = null; fullReport = null; reportMount?.destroy(); $('elite-full-report').replaceChildren(); $('elite-report-area').hidden = true;
  $('elite-login').hidden = false; phase('login'); installUI(); root.SPM_VOICE?.cancel(); root.dispatchEvent(new Event('spm:session-change'));
 } else { phase('error'); $('elite-retry').hidden = false; }
 status(error.code === 'sign_in_required' ? '' : error.message);
}
function read(expected = scope()) { return queue(async () => { assert(expected); return clone(snap); }); }
function refresh(expected = scope()) {
 if (refreshFlight) return refreshFlight;
 refreshFlight = queue(async () => {
  assert(expected); const revision = snap.revision, day = snap.state.day, locked = snap.state.nextDayLocked;
  try { const value = apply(await request({ op:'read' })); lastRefresh = Date.now(); if (revision !== value.revision || day !== value.state.day || locked !== value.state.nextDayLocked) { root.dispatchEvent(new Event('spm:resourcecontext')); renderCoach(); } return value; }
  catch (error) { if (error.status === 401 || error.status === 403) lock(error); throw error; }
 }).finally(() => { refreshFlight = null; });
 return refreshFlight;
}
function write(op, id, value, expected = scope(), day = snap?.state.day) {
 return queue(async () => {
  assert(expected, day);
  try { return apply(await request({ productKey:'elite', planId:snap.planId, op, id, value, revision:snap.revision, day:Number(day), ...(op === 'close' ? { timeZone:Intl.DateTimeFormat().resolvedOptions().timeZone } : {}) })); }
  catch (error) { if (error.status === 401 || error.status === 403) lock(error); throw error; }
 });
}
function scopedStorage(kind) {
 const map = kind === 'local' ? memory : sessionMemory;
 const welcomeKey = () => snap ? 'spm_elite_welcome_seen_v1:' + scope() : '';
 return Object.freeze({ get length() { return map.size; }, key(i) { return [...map.keys()][Number(i)] ?? null; },
  getItem(key) { key = String(key); if (kind === 'local' && snap && key === welcomeKey()) return snap.state.welcomeSeen ? '1' : null; return map.get(key) ?? null; },
  setItem(key, value) { key = String(key); if (kind === 'local' && snap && key === welcomeKey()) { if (String(value) === '1' && !snap.state.welcomeSeen) { welcomeSave = write('welcome', null, true, scope()); welcomeSave.catch(error => status(error.message)); } return; } map.set(key, String(value)); },
  removeItem(key) { map.delete(String(key)); }, clear() { map.clear(); } });
}
function installRecords() {
 Object.defineProperty(root, 'localStorage', { value:scopedStorage('local'), configurable:false });
 Object.defineProperty(root, 'sessionStorage', { value:scopedStorage('session'), configurable:false });
 root.SPM_RESOURCE_CONTEXT = context; root.SPM_LANG = 'es'; root.SPM_ELITE_CALENDAR = { refresh };
 for (const name of ['DESIRE', 'SENSATE', 'BREATHING', 'PELVIC']) root['SPM_' + name + '_RECORDS'] = {
  read:async (expected = scope()) => clone((await read(expected)).state.modules[name] || {}),
  save:async (value, expected = scope(), day = snap.state.day) => { await write('module', name, value, expected, day); } };
 root.SPM_DAILY_RECORDS = {
  read:async (expected = scope(), day = snap.state.day) => clone((await read(expected)).state.daily[Number(day)] || {}),
  readCheckpoints:async expected => Object.entries((await read(expected)).state.daily).filter(([, rows]) => rows['program-checkpoint']).map(([day, rows]) => ({ day_number:Number(day), metadata:clone(rows['program-checkpoint']) })).sort((a, b) => a.day_number - b.day_number),
  save:async (id, value, expected, day) => { await write('daily', id, value, expected, day); } };
 root.SPM_RESOURCE_RECORDS = { read:async () => clone((await read()).state.resource), save:async (value, expected = scope()) => { await write('resource', value.id, value, expected, value.day); } };
 root.SPM_EP_RECORDS = { read:async expected => clone((await read(expected)).state.ep), save:async () => { throw Error('Revisa tu evolución desde los informes intermedio y final de SPM Elite.'); } };
 root.SPM_SAVE_MODULE = async ({ day, moduleKey, metricValue = null, metadata = {} }) => { await write('resource', 'module:' + moduleKey + ':' + day, { id:'module:' + moduleKey + ':' + day, day, moduleKey, metricValue, metadata }, scope(), day); return { ok:true }; };
 root.SPM_PROGRAM_REPAIR = {
  save:async (patch, expected) => { await write('answers', null, patch, expected); root.dispatchEvent(new Event('spm:resourcecontext')); },
  refresh:async expected => { await refresh(expected); root.dispatchEvent(new Event('spm:resourcecontext')); },
  correctMistake:async (id, expected) => { await write('correct', id, true, expected); root.dispatchEvent(new Event('spm:resourcecontext')); } };
 root.SPM_COMPLETE_DAILY_PRACTICE = async (day, expected, options = {}) => {
  assert(expected, day); const saved = (await read(expected)).state.daily[day] || {}; assert(expected, day);
  const decision = root.SPM_DAILY_PRACTICE.closeDecision(context(), saved, { recordsLoaded:true });
  if (!decision.allowed) throw Error(decision.reason);
  if (decision.voluntary && !options.confirmVoluntary) throw Error('Confirma que deseas continuar tu ruta.');
  await write('close', null, options.confirmVoluntary === true, expected, day); return { ok:true, dayClosed:day };
 };
}
function loadScripts(urls) { return Promise.all(urls.map(url => new Promise((resolve, reject) => { const script = document.createElement('script'); script.async = false; script.src = '/premium-v2/' + url; script.onload = resolve; script.onerror = () => reject(Error('No se pudo cargar una práctica. Recarga para reintentar.')); document.body.append(script); }))); }
function renderShell(tab = 'inicio', scroll = false) {
 if (!activeShell) return;
 if (tab === 'inicio' && document.body.dataset.elitePhase === 'report') { void showToday({focusHeading:true}); return; }
 $('elite-program').hidden = tab !== 'inicio'; $('elite-report-area').hidden = tab !== 'informe'; $('tienda').hidden = tab !== 'tienda'; $('compartir-spm').hidden = tab !== 'compartir-spm';
 $('elite-shell').dataset.tab = tab;
 document.querySelectorAll('[data-elite-tab]').forEach(button => { if (button.dataset.eliteTab === tab) button.setAttribute('aria-current', 'page'); else button.removeAttribute('aria-current'); });
 if (scroll) root.scrollTo(0, 0);
}
function home() { renderShell('inicio', true); }
function activateShell(tab = 'inicio') {
 activeShell = true; $('elite-shell').hidden = false;
 const owned = $('tienda').querySelector('[data-product="elite"]');
 if (owned) { owned.textContent = 'Continuar mi entrenamiento →'; owned.disabled = false; const label = owned.closest('.store-card')?.querySelector('small'); if (label) label.textContent = review ? 'Programa en revisión' : 'Tu programa'; }
 renderShell(tab);
}
function hideShell() { activeShell = false; $('elite-shell').hidden = true; $('elite-program').hidden = true; $('elite-report-area').hidden = true; $('tienda').hidden = true; $('compartir-spm').hidden = true; $('spm-product-dialog')?.close?.(); }
root.SPM_ELITE_SHELL = { activate:activateShell, hide:hideShell, home };
document.querySelectorAll('[data-elite-tab]').forEach(button => button.onclick = () => { root.SPM_VOICE?.cancel(); if (button.dataset.eliteTab === 'informe') void showFullReport(); else renderShell(button.dataset.eliteTab, true); });
document.querySelectorAll('[data-elite-home]').forEach(button => button.onclick = home);
$('tienda').addEventListener('click', event => { if (!activeShell || !event.target.closest('[data-product="elite"]')) return; event.preventDefault(); event.stopImmediatePropagation(); home(); }, true);

function renderCoach() {
 if (!snap) return;
 const day = snap.state.day, row = snap.state.checkins.find(item => item.day_number === day), host = $('elite-coach-content');
 const scales = [['sleep', 'Sueño 0–10'], ['stress', 'Estrés 0–10'], ['confidence', 'Confianza sexual 0–10'], ['desire', 'Deseo 0–10'], ['outcome', 'Resultado de hoy 0–10']];
 const values = row ? { ...row, sexual:row.sexual_activity, completed:row.practice_completed, flag:row.new_safety_flag } : {};
 const select = (key, label, bool = false) => `<label>${esc(label)}<select name="${key}" required><option value="">Elige una respuesta</option>${(bool ? [{ value:'0', label:'No' }, { value:'1', label:'Sí' }] : [...Array.from({ length:11 }, (_, i) => ({ value:String(i), label:String(i) })), { value:'na', label:'No evaluable o no aplica' }]).map(option => `<option value="${option.value}"${Object.hasOwn(values, key) && (values[key] === null ? 'na' : bool ? values[key] ? '1' : '0' : String(values[key])) === option.value ? ' selected' : ''}>${option.label}</option>`).join('')}</select></label>`;
 host.innerHTML = `<p>Este registro es voluntario. Responde con lo que pudiste observar; «No evaluable o no aplica» se conserva sin puntuación.</p><form id="elite-coach-form"><div class="elite-coach-grid">${scales.map(([key, label]) => select(key, label)).join('')}${select('sexual', '¿Hubo intimidad?', true)}${select('completed', '¿Completaste la práctica?', true)}${select('flag', '¿Apareció una nueva señal de seguridad?', true)}<label>Nota opcional<textarea name="note" rows="3" maxlength="2000">${esc(row?.note || '')}</textarea></label></div><button class="btn pri" type="submit">Guardar mi registro de hoy</button><p data-coach-status role="status" aria-live="polite"></p></form>${row ? `<section class="elite-coach-result"><h3>Tu guía para la próxima práctica</h3><p>${esc(row.coach_decision)}</p></section>` : ''}`;
 host.querySelector('form').onsubmit = async event => {
  event.preventDefault(); const form = event.currentTarget, captured = scope(), capturedDay = snap.state.day, button = form.querySelector('button'), note = form.querySelector('[data-coach-status]');
  if (!form.reportValidity()) return;
  const data = new FormData(form), value = Object.fromEntries(scales.map(([key]) => [key, data.get(key) === 'na' ? null : Number(data.get(key))]));
  for (const key of ['sexual', 'completed', 'flag']) value[key] = data.get(key) === '1'; value.note = String(data.get('note') || '').trim();
  button.disabled = true; note.textContent = 'Guardando tu registro.';
  try { await write('coach', null, value, captured, capturedDay); root.dispatchEvent(new Event('spm:resourcecontext')); renderCoach(); $('elite-coach').open = true; $('elite-coach-content').querySelector('[data-coach-status]').textContent = 'Tu registro quedó guardado.'; }
  catch (error) { note.textContent = error.message; button.disabled = false; }
 };
 const guide = snap.state.guidedNextFocus, display = guide && [guide.sourceDay, guide.appliesToDay].includes(day);
 $('elite-guidance').hidden = !display;
 $('elite-guidance').innerHTML = display ? `<h2>${esc(guide.title)}</h2><p>${esc(guide.text)}</p><small>Orientación de tu registro del día ${Number(guide.sourceDay)}.</small>` : '';
}
async function showToday({ focusHeading = false } = {}) {
 try {
  if (welcomeSave) await welcomeSave; if (!snap) throw Error('No se recuperó tu sesión.');
  root.SPM_ELITE_AGENDA.install(activeAgenda(snap.state.assessmentData.route)); root.SPM_DAILY_PRACTICE.open({ focus:false }); await serial;
  $('elite-loading').hidden = true; $('elite-login').hidden = true; $('elite-retry').hidden = true; phase('today'); activateShell();
  root.SPM_ELITE_ADAPTER.updateToday(); renderCoach(); status(''); installUI();
  if (focusHeading) root.requestAnimationFrame(() => {
   if (document.body.dataset.elitePhase !== 'today' || $('elite-program').hidden) return;
   const heading = $('spmDailySession')?.querySelector('h2');
   if (heading) { heading.tabIndex = -1; heading.focus({ preventScroll:true }); heading.scrollIntoView({ behavior:'auto', block:'start' }); }
   else root.scrollTo(0, 0);
  });
 } catch (error) { lock(error); }
}
async function showFullReport() {
 if (reportFlight) return reportFlight;
 reportFlight = (async () => {
  try {
   if (welcomeSave) await welcomeSave;
   if (!snap?.state.welcomeSeen) throw Error('Abre tu bienvenida antes de consultar tu informe completo.');
   const captured = scope(), planId = snap.planId;
   status('Preparando tu informe completo.');
   const value = await request({ op:'report', planId });
   assert(captured);
   if (value.productKey !== 'elite' || value.userId !== snap.userId || value.planId !== planId || value.report?.kind !== 'complete') throw Error('No pudimos recuperar tu informe completo. Vuelve a intentarlo.');
   const [{mountCompleteReport},rules,model] = await Promise.all([
    import('/premium-v2/elite/report-view.mjs?v=elite16final'),
    import('/premium-v2/elite/state-policy.mjs'),
    import('/premium-v2/elite/report-model.mjs?v=elite16final')
   ]);
   assert(captured);
   const s = snap.state, data = s.assessmentData;
   // Compatibility during a rolling release, only after the current plan's report is authorized.
   fullReport = value.report.version === model.REPORT_VERSION ? value.report :
    model.buildCompleteReport({questions:root.ENGINE.assessment.questions,responseScales:root.ENGINE.assessment.responseScales,
     motives:data.motives,answers:data.answers,profile:data.profile});
   const schedule = s.safety === 'urgent' ? undefined : Array.from({length:28}, (_,index) => {
    const local = {...s, day:index + 1};
    return rules.assignments(local).filter(a => !rules.denied(local,a));
   });
   const display = { ...fullReport, ...(review ? { badge:reviewExampleLabel ? 'Informe completo · Respuestas de ejemplo' : 'Informe completo · Revisión' } : {}),
    nextStep:{ ...fullReport.nextStep, buttonLabel:s.day > 1 ? 'Continuar mi ruta' : 'Comenzar mi ruta' } };
   reportMount?.destroy();
   reportMount = mountCompleteReport($('elite-full-report'), display, {
    idPrefix:'elite-complete',schedule,primary:data.route.primary,
    onContinue:() => { assert(captured); return showToday({ focusHeading:true }); }
   });
   $('elite-loading').hidden = true; $('elite-login').hidden = true; phase('report'); activateShell('informe'); status(''); installUI(); root.scrollTo(0, 0);
  } catch (error) { lock(error); }
 })().finally(() => { reportFlight = null; });
 return reportFlight;
}
root.SPM_ELITE_REPORT = { open:showFullReport };
function labelExampleWelcome() {
 if (!review || !reviewExampleLabel) return;
 const header = document.querySelector('dialog.spm-elite-welcome[open] header');
 if (!header || header.querySelector('[data-example-welcome]')) return;
 const note = document.createElement('p'); note.dataset.exampleWelcome = 'true'; note.className = 'elite-example-notice'; note.textContent = 'Respuestas de ejemplo: ' + reviewExampleLabel + '. Caso ficticio de revisión.'; header.prepend(note);
}
$('elite-coach-open').onclick = async () => { await showToday(); $('elite-coach').open = true; $('elite-coach').scrollIntoView({ behavior:'auto', block:'start' }); };
async function openProgram(value) {
 if (booting) return; booting = true;
 try {
  activeAgenda ??= (await import('/premium-v2/elite/route-policy.mjs')).activeAgenda;
  apply(value); lastRefresh = Date.now(); $('elite-login').hidden = true; hideShell(); $('elite-loading').hidden = false; phase('loading'); status('');
  if (!loaded) {
   installRecords(); await loadScripts([...root.SPM_ELITE_SCRIPTS]);
   root.SPM_ELITE_AGENDA.install(activeAgenda(snap.state.assessmentData.route)); root.SPM_ELITE_CHECKPOINT?.install(); root.SPM_ELITE_ADAPTER.guard(); loaded = true;
  }
  root.dispatchEvent(new Event('spm:resourcecontext'));
  if (!snap.state.welcomeSeen) {
   phase('welcome'); const opened = root.SPM_ELITE_WELCOME?.open({ force:true, start:() => void showFullReport() });
   if (opened) { labelExampleWelcome(); $('elite-loading').hidden = true; return; }
   throw Error('No pudimos abrir tu bienvenida. Recarga para continuar.');
  }
  await showToday();
 } catch (error) { lock(error); } finally { booting = false; }
}
async function start() { try { await openProgram(await request({ op:'read' })); } catch (error) { lock(error); } }
$('elite-login').onsubmit = async event => { event.preventDefault(); const button = event.currentTarget.querySelector('button'); button.disabled = true; status('Recuperando tu programa.'); try { const value = await request({ op:'login', email:$('elite-email').value, password:$('elite-password').value }); $('elite-password').value = ''; if (loaded) { location.reload(); return; } await openProgram(value); } catch (error) { $('elite-password').value = ''; status(error.message); } finally { button.disabled = false; } };
$('elite-logout').hidden = review;
$('elite-logout').onclick = async () => { if (!confirm('¿Cerrar sesión? Tus registros guardados se conservan.')) return; try { await queue(() => request({ op:'logout' })); location.reload(); } catch (error) { status(error.message); } };
$('elite-retry').onclick = () => location.reload();
$('elite-welcome').onclick = () => { root.SPM_VOICE?.cancel(); root.SPM_ELITE_WELCOME?.open({ force:true, start:() => void showFullReport() }); labelExampleWelcome(); };
if (review) {
 $('elite-review').hidden = false; $('elite-install-note').textContent = 'Esta app abre el recorrido de revisión. Sus registros se conservan en este navegador y están separados del acceso comercial. Necesitas conexión para las prácticas.';
 async function setDay(requestedDay) {
  const day = Number(requestedDay); if (!Number.isInteger(day) || day < 1 || day > 28) throw Error('invalid_day');
  if (!snap || !loaded) throw Error('El programa todavía está cargando.');
  root.SPM_ELITE_WELCOME?.close(); root.SPM_ELITE_LIBRARY?.close(); root.SPM_VOICE?.cancel();
  for (const name of ['DESIRE', 'SENSATE', 'BREATHING', 'PELVIC']) { const api = root['SPM_' + name + '_LAB']; if (api?.close && await api.close() === false) throw Error('Guarda o cierra la práctica abierta antes de cambiar de día.'); }
  for (const key of ['SPM_SQUEEZE_V1', 'SPM_STARTSTOP_V2', 'SPM_COMBINED_V1']) root[key]?.close?.(false);
  await serial;
  const value = reviewPolicy.normalizeReviewSnapshot({ ...snap, revision:snap.revision + 1, state:{ ...snap.state, day, cycleStatus:'active', nextDayLocked:false, nextDayAvailableOn:null } }, new Date());
  saveReview(value); apply(value); const url = new URL(location.href); url.searchParams.set('dia', String(day)); history.replaceState(null, '', url.pathname + url.search);
  root.dispatchEvent(new Event('spm:resourcecontext')); await showToday(); return day;
 }
 root.SPM_ELITE_REVIEW = Object.freeze({ setDay, snapshot:() => clone(snap) });
 $('elite-review-day').onchange = event => void setDay(event.target.value).catch(error => status(error.message));
 $('elite-review-prev').onclick = () => void setDay(snap.state.day - 1).catch(error => status(error.message));
 $('elite-review-next').onclick = () => void setDay(snap.state.day + 1).catch(error => status(error.message));
 $('elite-review-reset').onclick = () => { if (!confirm('¿Reiniciar los registros de esta revisión? Tu evaluación inicial se conserva.')) return; try { nativeStorage?.removeItem(reviewKey(snap.state.assessmentData.id)); } catch {} location.replace(location.pathname); };
}
let installPrompt = null, installedHere = false;
const displayMode = root.matchMedia('(display-mode: standalone)');
function device() { const agent = navigator.userAgent || '', platform = navigator.userAgentData?.platform || navigator.platform || ''; if (/iPhone|iPad|iPod/i.test(agent) || /iPhone|iPad|iPod|iOS/i.test(platform) || /Mac/i.test(platform) && navigator.maxTouchPoints > 1) return 'ios'; return /Android/i.test(agent + ' ' + platform) ? 'android' : 'other'; }
function installUI() {
 const signIn = !review && document.body.dataset.elitePhase === 'login';
 const target = signIn ? $('elite-login') : document.querySelector('.elite-session-tools');
 if (target && target.nextElementSibling !== $('elite-install-help')) target.after($('elite-install-help'), $('elite-installed'));
 const visible = signIn || (['today', 'report'].includes(document.body.dataset.elitePhase) && !!snap), installed = displayMode.matches || navigator.standalone === true || installedHere, os = device(); $('elite-install-help').hidden = !visible || installed; $('elite-installed').hidden = !visible || !installed; $('elite-install-android').hidden = os === 'ios'; $('elite-install-ios').hidden = os === 'android'; $('elite-install').hidden = !visible || installed || os === 'ios' || !installPrompt; }
root.addEventListener('beforeinstallprompt', event => { event.preventDefault(); installPrompt = event; installUI(); }); root.addEventListener('appinstalled', () => { installPrompt = null; installedHere = true; installUI(); }); displayMode.addEventListener?.('change', installUI);
$('elite-install').onclick = async () => { const prompt = installPrompt; installPrompt = null; installUI(); if (prompt) try { await prompt.prompt(); await prompt.userChoice; } catch {} };
if ('serviceWorker' in navigator && isSecureContext) navigator.serviceWorker.register('/premium-v2/elite/sw.js', { scope:'/premium-v2/elite/', updateViaCache:'none' }).catch(() => {});
root.addEventListener('pageshow', event => { if (event.persisted && loaded && snap) void refresh().catch(lock); });
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && loaded && snap && (snap.state.nextDayLocked || Date.now() - lastRefresh > 30000)) void refresh().catch(lock); });
setInterval(() => { if (document.visibilityState === 'visible' && loaded && snap?.state.nextDayLocked) void refresh().catch(() => {}); }, 30000);
start();
})(window);
