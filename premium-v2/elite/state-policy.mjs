// Generated from supabase/functions/spm-elite-training/training-policy.mjs; keep both policies identical.
import { composeRoute, assignmentsForDay } from './route-policy.mjs';
import questions from '../vitality/question-catalog.mjs';
import assessment from '../vitality/assessment-policy.mjs';
import { validErection } from '../vitality/erection-policy.mjs';
import { validModule, strengthEligible } from '../vitality/module-policy.mjs';

export const PRODUCT = 'elite';
export const VERSION = 'spm-20261203-v4';
export const DEFAULT_ZONE = 'America/Bogota';
const forbidden = new Set(['__proto__', 'prototype', 'constructor']);
const plain = v => v !== null && typeof v === 'object' && !Array.isArray(v);
const clone = v => JSON.parse(JSON.stringify(v));
const safeKey = k => typeof k === 'string' && k.length > 0 && k.length <= 180 && !forbidden.has(k);
const fail = code => { throw Error(code); };

// Reject dangerous nested keys before merging records, including keys encoded in module JSON.
export function assertSafeJSON(value, depth = 0) {
  if (depth > 30) fail('invalid_record');
  if (value === null || typeof value === 'boolean') return;
  if (typeof value === 'number') { if (!Number.isFinite(value)) fail('invalid_record'); return; }
  if (typeof value === 'string') { if (value.length > 350000) fail('invalid_record'); return; }
  if (Array.isArray(value)) {
    if (value.length > 2048) fail('invalid_record');
    for (const item of value) assertSafeJSON(item, depth + 1);
    return;
  }
  if (!plain(value) || ![Object.prototype, null].includes(Object.getPrototypeOf(value))) fail('invalid_record');
  if (Object.keys(value).length > 2048) fail('invalid_record');
  for (const [key, item] of Object.entries(value)) {
    if (!safeKey(key)) fail('invalid_record');
    assertSafeJSON(item, depth + 1);
  }
}

const stable = value => JSON.stringify(value, (_, v) => plain(v) ? Object.fromEntries(Object.keys(v).sort().map(k => [k, v[k]])) : v);
const equal = (a, b) => stable(a) === stable(b);

function canonicalAssessment({ assessmentId, motives, answers, route }) {
  if (!safeKey(assessmentId) || !Array.isArray(motives) || !motives.length ||
      new Set(motives).size !== motives.length || motives.some(k => !assessment.motives.includes(k)) || !plain(answers)) fail('invalid_assessment');
  assertSafeJSON(answers);
  const queue = assessment.queue(questions, motives);
  const canonical = Object.fromEntries(queue.filter(q => assessment.visible(q, answers) && assessment.valid(q, answers[q.id])).map(q => [q.id, answers[q.id]]));
  if (assessment.missing(questions, motives, canonical).length) fail('incomplete_assessment');
  const profile = assessment.score(questions, motives, canonical);
  const computedRoute = composeRoute({ motives, answers: canonical, profile });
  if (route !== undefined && !equal(route, computedRoute)) fail('invalid_route');
  return { id: assessmentId, motives: clone(motives), answers: clone(canonical), profile, route: computedRoute };
}

// This is an activation seed built from the trusted assessment. The RPC stores
// it only after a matching Elite entitlement; no client call may seed a plan.
export function initialState(input) {
  if (!plain(input)) fail('invalid_assessment');
  const data = canonicalAssessment(input);
  const safety = assessment.preserveSafety(data.profile);
  return { assessmentData: data, day: 1, completed: [], cycleStatus: 'active', answers: clone(data.answers),
    safety: safety.safety_level, flags: safety.safety_flags, checkins: [], guidedNextFocus: null,
    daily: {}, modules: {}, resource: [], ep: [], welcomeSeen: false, corrections: [],
    calendarTimeZone: null, lastClosedDate: null, nextDayAvailableOn: null, nextDayLocked: false };
}

function validZone(value) {
  if (typeof value !== 'string' || value.length > 100 || !value.trim()) return null;
  try { return new Intl.DateTimeFormat('en', { timeZone: value }).resolvedOptions().timeZone; }
  catch { return null; }
}
export function dateInZone(now, zone) {
  const parts = Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit' })
    .formatToParts(now).map(p => [p.type, p.value]));
  return parts.year + '-' + parts.month + '-' + parts.day;
}
function nextDate(date) { const now = new Date(date + 'T00:00:00Z'); now.setUTCDate(now.getUTCDate() + 1); return now.toISOString().slice(0, 10); }
const validDate = v => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) && Number.isFinite(Date.parse(v + 'T00:00:00Z')) && new Date(v + 'T00:00:00Z').toISOString().slice(0, 10) === v;
function validateState(s, localReview = false) {
  assertSafeJSON(s);
  if (!plain(s) || !Number.isInteger(s.day) || s.day < 1 || s.day > 28 ||
      !['active', 'completed'].includes(s.cycleStatus) || !['none', 'review', 'urgent'].includes(s.safety) ||
      !plain(s.answers) || !plain(s.daily) || !plain(s.modules) ||
      typeof s.welcomeSeen !== 'boolean' ||
      !['completed', 'flags', 'checkins', 'resource', 'ep', 'corrections'].every(k => Array.isArray(s[k]))) fail('invalid_state');
  if (s.completed.length > 28 || new Set(s.completed).size !== s.completed.length || s.completed.some(d => !Number.isInteger(d) || d < 1 || d > 28)) fail('invalid_state');
  if (!localReview && (s.completed.some((d, i) => d !== i + 1) ||
      ![s.day - 1, s.day].includes(s.completed.length) ||
      s.cycleStatus === 'completed' && (s.day !== 28 || s.completed.length !== 28) ||
      s.completed.length === 28 && s.cycleStatus !== 'completed')) fail('invalid_state');
  if (s.flags.some(k => !safeKey(k)) || Object.keys(s.modules).some(k => !['DESIRE', 'SENSATE', 'BREATHING', 'PELVIC'].includes(k))) fail('invalid_state');
  if (!plain(s.assessmentData)) fail('invalid_assessment');
  const baseline = canonicalAssessment({ ...s.assessmentData, assessmentId: s.assessmentData.id });
  if (!equal(baseline, s.assessmentData)) fail('invalid_assessment');
  if (s.calendarTimeZone !== null && !validZone(s.calendarTimeZone) || s.lastClosedDate !== null && !validDate(s.lastClosedDate) ||
      s.nextDayAvailableOn !== null && !validDate(s.nextDayAvailableOn)) fail('invalid_state');
  if (!localReview && s.completed.includes(s.day) && s.day < 28 && (!s.lastClosedDate || s.nextDayAvailableOn !== nextDate(s.lastClosedDate))) fail('invalid_state');
  if (!localReview && !s.completed.includes(s.day) && s.nextDayAvailableOn !== null) fail('invalid_state');
  if (!equal(Object.keys(s.answers).sort(), Object.keys(baseline.answers).sort())) fail('invalid_assessment');
  if (s.corrections.some(c => !plain(c) || !questions.some(q => q.id === c.questionId && q.safety && q.type === 'boolean') ||
      c.reason !== 'reported-entry-error' || !Number.isFinite(Date.parse(c.at)))) fail('invalid_state');
  for (const [id, value] of Object.entries(baseline.answers)) {
    if (s.answers[id] !== value && !(value === true && s.answers[id] === false && s.corrections.some(c => c.questionId === id))) fail('invalid_assessment');
  }
  for (const [day, rows] of Object.entries(s.daily)) {
    const d = Number(day);
    if (!Number.isInteger(d) || String(d) !== day || d < 1 || d > (localReview ? 28 : s.day) || !plain(rows)) fail('invalid_state');
    // Historical records are checked against the original, revalidated signed plan.
    const entries = baseline.route.days[d];
    for (const [id, r] of Object.entries(rows)) {
      const a = entries.find(x => x.id === id);
      if (!a || !recordSatisfies(a, r, d)) fail('invalid_record');
    }
  }
  for (const day of s.completed) {
    if (assignmentsForDay(baseline.route, day).some(a => a.required && !recordSatisfies(a, s.daily[day]?.[a.id], day))) fail('invalid_record');
  }
  for (const [name, value] of Object.entries(s.modules)) moduleValue(name, value);
  if (s.resource.some(r => !validResource(s, r, r?.day, localReview ? 28 : s.day)) || s.ep.length) fail('invalid_resource');
  if (s.checkins.length > 28 || new Set(s.checkins.map(r => r.day_number)).size !== s.checkins.length || s.checkins.some(r => !validSavedCoach(r, localReview ? 28 : s.day))) fail('invalid_record');
  if (s.guidedNextFocus !== null) {
    const latest = s.checkins.at(-1);
    if (!latest || !equal(s.guidedNextFocus, guidance(s, latest))) fail('invalid_record');
  }
  return s;
}
function preservedSafety(s) {
  const computed = assessment.score(questions, s.assessmentData.motives, s.answers);
  const prior = { safety_level: s.safety, safety_flags: s.flags };
  const next = assessment.preserveSafety(computed, prior);
  s.flags = next.safety_flags;
  s.safety = next.safety_level;
  if (s.safety === 'none' && s.checkins.some(x => x?.new_safety_flag === true)) s.safety = 'review';
  return s;
}
function calendarState(input, now, localReview = false) {
  if (!(now instanceof Date) || !Number.isFinite(now.getTime())) fail('invalid_clock');
  const s = preservedSafety(validateState(clone(input), localReview));
  s.nextDayLocked = false;
  if (localReview) { s.nextDayAvailableOn = null; return s; }
  if (s.cycleStatus === 'completed' || s.day === 28 || !s.nextDayAvailableOn || !s.completed.includes(s.day)) return s;
  if (dateInZone(now, validZone(s.calendarTimeZone) || DEFAULT_ZONE) >= s.nextDayAvailableOn) {
    s.day += 1;
    s.nextDayAvailableOn = null;
  } else s.nextDayLocked = true;
  return s;
}
function validateSnapshot(snapshot, localReview = false) {
  if (!plain(snapshot) || snapshot.productKey !== PRODUCT || snapshot.scheduleVersion !== VERSION ||
      !safeKey(snapshot.userId) || !safeKey(snapshot.planId) || !Number.isSafeInteger(snapshot.revision) || snapshot.revision < 0) fail('invalid_product');
  if (localReview ? snapshot.review !== true : snapshot.review !== undefined || snapshot.demo !== undefined) fail('invalid_product');
  return snapshot;
}
export function normalizeSnapshot(snapshot, now = new Date()) {
  if (!snapshot) return null;
  validateSnapshot(snapshot);
  return { ...snapshot, state: calendarState(snapshot.state, now) };
}
function context(s) { return { productKey: PRODUCT, scheduleVersion: VERSION, userId: 'server', planId: 'elite', primary: s.assessmentData.route.primary, secondary: s.assessmentData.route.secondary, motives: s.assessmentData.motives, ...s }; }
export function assignments(s) {
  return assignmentsForDay(s.assessmentData.route, s.day).filter(a => a.condition !== 'strength' || strengthEligible(context(s), s.modules.PELVIC || {}));
}
const educational = new Set(['baseline', 'context', 'checklist', 'review', 'progress', 'reassessment', 'script', 'planner', 'priorities', 'reframe', 'ifthen']);
export function denied(s, a) {
  if (s.safety === 'urgent') return true;
  if (a.condition === 'strength' && !strengthEligible(context(s), s.modules.PELVIC || {})) return true;
  if (a.category === 'movement') {
    const v = s.answers;
    if (v.h_cv_event === true || v.h_cv === true || v.h_has_condition === true && v.h_control_status !== 'controlled') return true;
  }
  if (s.safety === 'none') return false;
  return !(a.kind === 'sensate' || a.kind === 'program-checkpoint' || a.kind === 'video' ||
    a.kind === 'connection' || a.kind === 'confidence' ||
    a.kind === 'worksheet' && educational.has(a.interaction) || a.kind === 'wellness' && a.category !== 'movement');
}
function identityMatches(a, r, day) {
  return plain(r) && r.scheduleVersion === VERSION && r.assignmentId === a.assignmentId &&
    r.routeVersion === a.routeVersion &&
    r.contentId === a.contentId && r.contentVersion === a.contentVersion &&
    r.scheduledDay === day && r.activityKind === a.kind;
}
const EP_SEQUENCE = { 1: 'squeeze', 3: 'squeeze', 5: 'squeeze', 8: 'startstop', 10: 'startstop', 12: 'startstop', 15: 'combined', 17: 'combined', 19: 'combined', 22: 'squeeze', 24: 'startstop', 26: 'combined' };
function validEP(r, sourceDay) {
  const tech = EP_SEQUENCE[sourceDay], week = Math.ceil(sourceDay / 7);
  const days = Object.keys(EP_SEQUENCE).map(Number).filter(d => Math.ceil(d / 7) === week);
  return !!tech && r.tech === tech && r.day === sourceDay && r.week === week && r.session === days.indexOf(sourceDay) + 1 &&
    Number.isInteger(r.stops) && r.stops >= 0 && r.stops <= 6 && Number.isSafeInteger(r.seconds) && r.seconds >= 0 &&
    Number.isFinite(r.arousal) && r.arousal >= 0 && r.arousal <= 10 &&
    (tech === 'combined' ? ['mejor', 'similar', 'dificil'] : ['mejor', 'similar', 'dificil', 'incomodo']).includes(r.feeling) &&
    typeof r.notes === 'string' && r.notes.length <= 2000 && Number.isFinite(Date.parse(r.date)) &&
    (week !== 4 && tech !== 'combined' || ['facil', 'intermedia', 'dificil'].includes(r.difficulty) && ['ninguna', 'molestia', 'dolor'].includes(r.discomfort) && ['si', 'todavia_no', 'no_seguro'].includes(r.progressPerceived));
}
function validCheckpoint(r, day) {
  const metricKeys = ['firmness', 'control', 'desire', 'confidence', 'comfort', 'sleep', 'skill'];
  return r.checkpointVersion === 2 && r.scaleMax === 4 && r.submittedDay === day &&
    [14, 28].includes(day) && r.milestone === day &&
    plain(r.metrics) && equal(Object.keys(r.metrics).sort(), [...metricKeys].sort()) && metricKeys.every(k => r.metrics[k] === null || Number.isInteger(r.metrics[k]) && r.metrics[k] >= 0 && r.metrics[k] <= 4) &&
    r.eliteAssessment?.version === 1 && r.eliteAssessment?.firmnessScale === 'SCPM-0-4' &&
    ['reflection', 'continuity'].every(k => typeof r[k] === 'string' && r[k].length <= 2000) && Number.isFinite(Date.parse(r.at));
}
export function recordSatisfies(a, r, day) {
  if (!identityMatches(a, r, day)) return false;
  if (a.kind === 'erection') {
    if (!validErection(r, Number(a.sourceDay || day))) return false;
    if (a.erectionLesson === 1 && r.completionAccepted === true && r.activityStatus === 'omitted' && r.completed === false) return true;
  }
  if (r.completed !== true || r.activityStatus !== 'completed') return false;
  if (a.kind === 'ejaculation' && !validEP(r, Number(a.sourceDay || day))) return false;
  if (a.kind === 'program-checkpoint' && !validCheckpoint(r, day)) return false;
  if (a.tipId && r.tipId !== a.tipId || a.scenario && r.scenario !== a.scenario) return false;
  if (a.kind === 'pelvic') {
    const p = r.pelvicResult;
    if (r.confirmed !== true || !plain(p) || p.completed !== true || p.day !== day || p.activityId !== a.id || p.intent !== a.pelvicIntent) return false;
    if (a.pelvicIntent === 'daily-relax' ? p.practiceId !== 'percibe' || p.origin !== 'dailyPlan' || p.weekly?.session !== a.pelvicSession : p.source !== 'pelvic-classic-v2') return false;
  }
  return true;
}
function applyAnswers(s, patch) {
  try { s.answers = assessment.fillMissing(questions, s.assessmentData.motives, s.answers, patch); }
  catch { fail('invalid_answers'); }
  return preservedSafety(s);
}
function correct(s, id, value, now) {
  const q = questions.find(q => q.id === id && q.safety && q.type === 'boolean');
  if (!q || s.answers[id] !== true || !s.flags.includes(id) || value !== true) fail('invalid_correction');
  const previousFlags = [...s.flags];
  s.answers[id] = false;
  s.flags = s.flags.filter(k => k !== id);
  const explained = previousFlags.some(k => questions.some(q => q.id === k && q.safety === s.safety));
  // A recorded correction clears only its own known cause, not an unrelated clinical hold.
  if (explained) s.safety = s.flags.some(k => questions.some(q => q.id === k && q.safety === 'urgent')) ? 'urgent' : s.flags.length ? 'review' : 'none';
  s.corrections.push({ questionId: id, at: now.toISOString(), reason: 'reported-entry-error' });
  return preservedSafety(s);
}
function moduleValue(name, value) {
  if (!validModule(name, value)) fail('invalid_module');
  for (const v of Object.values(value)) if (typeof v === 'string') {
    // Existing module keys may store either plain text or serialized JSON.
    let parsed;
    try { parsed = JSON.parse(v); } catch { continue; }
    assertSafeJSON(parsed);
  }
}
function upsert(rows, value) { const i = rows.findIndex(x => x.id === value.id); if (i < 0) rows.push(value); else rows[i] = value; }

function validResource(s, value, day, maxDay = s.day) {
  if (!plain(value) || !safeKey(value.id) || !Number.isInteger(day) || day < 1 || day > maxDay || value.day !== day) return false;
  const ep = [value.kind, value.moduleKey, value.tech].some(v => typeof v === 'string' && /ejacul|control|squeeze|startstop|combined|^ep(?:-|$)/i.test(v));
  if (!ep) return true;
  // An EP-shaped resource must identify an actual EP lesson assigned to this
  // day. A module name alone is not permission to write cross-route content.
  const a = assignmentsForDay(s.assessmentData.route, day).find(item => item.kind === 'ejaculation' && value.assignmentId === item.assignmentId);
  if (!a || !identityMatches(a, value, day)) return false;
  const tech = EP_SEQUENCE[Number(a.sourceDay || day)];
  return [value.moduleKey, value.kind, value.tech].filter(v => ['squeeze', 'startstop', 'combined'].includes(v)).every(v => v === tech) &&
    (value.tech === undefined || value.tech === tech);
}

const score10 = v => v === null || Number.isFinite(v) && v >= 0 && v <= 10;
function validCoachInput(v) {
  return plain(v) && ['sleep', 'stress', 'confidence', 'desire', 'outcome'].every(k => score10(v[k])) &&
    ['sexual', 'completed', 'flag'].every(k => typeof v[k] === 'boolean') && typeof v.note === 'string' && v.note.length <= 2000;
}

// The thresholds and decision text are the approved central Daily Coach rules.
// They change the next-session guidance, never the approved lesson sequence.
export function coachDecision(v) {
  if (!validCoachInput(v)) fail('invalid_coach');
  if (v.flag) return { code: 'clinical_review', text: 'Pausa el entrenamiento de intensidad y busca revisión profesional externa por la nueva señal de seguridad.' };
  if (!v.completed || v.outcome !== null && v.outcome <= 3 || v.stress !== null && v.stress >= 8) return { code: 'repeat_reduce', text: 'Repite la habilidad de hoy con menor intensidad. El objetivo es consolidar, no forzar progresión.' };
  if (v.outcome !== null && v.confidence !== null && v.outcome >= 7 && v.confidence >= 6) return { code: 'progress', text: 'Buen patrón de respuesta. Puedes avanzar al siguiente día manteniendo la misma calidad de ejecución.' };
  return { code: 'maintain', text: 'Mantén la práctica actual un día más y observa consistencia antes de progresar.' };
}

function savedCoachInput(r) {
  return { sleep: r.sleep, stress: r.stress, confidence: r.confidence, desire: r.desire, outcome: r.outcome,
    sexual: r.sexual_activity, completed: r.practice_completed, flag: r.new_safety_flag, note: r.note };
}
function validSavedCoach(r, day) {
  if (!plain(r) || !Number.isInteger(r.day_number) || r.day_number < 1 || r.day_number > day || !Number.isFinite(Date.parse(r.at)) ||
      !['none', 'review', 'urgent'].includes(r.safetyAtCheckin) || !validCoachInput(savedCoachInput(r))) return false;
  const decision = coachDecision({ ...savedCoachInput(r), flag: r.new_safety_flag || r.safetyAtCheckin !== 'none' });
  return r.decision_code === decision.code && r.coach_decision === decision.text;
}
function guidance(s, r) {
  const titles = { clinical_review: 'Prioriza la revisión de esta señal', repeat_reduce: 'Consolida con menor intensidad', progress: 'Continúa con la misma calidad', maintain: 'Da continuidad a la habilidad' };
  return { sourceDay: r.day_number, appliesToDay: r.day_number < 28 ? r.day_number + 1 : null,
    code: r.decision_code, title: titles[r.decision_code], text: r.coach_decision,
    focusAreas: s.assessmentData.motives.map(k => k === 'optimization' ? 'lifestyle' : k),
    lessonSequenceChanged: false, at: r.at };
}
function saveCoach(s, v, now) {
  if (!validCoachInput(v)) fail('invalid_coach');
  const decision = coachDecision({ ...v, flag: v.flag || s.safety !== 'none' });
  const row = { day_number: s.day, sleep: v.sleep, stress: v.stress, confidence: v.confidence, desire: v.desire,
    outcome: v.outcome, sexual_activity: v.sexual, practice_completed: v.completed, new_safety_flag: v.flag,
    note: v.note.trim(), safetyAtCheckin: s.safety, decision_code: decision.code, coach_decision: decision.text, at: now.toISOString() };
  const i = s.checkins.findIndex(r => r.day_number === s.day);
  if (i < 0) s.checkins.push(row); else s.checkins[i] = row;
  s.checkins.sort((a, b) => a.day_number - b.day_number);
  if (v.flag) {
    s.flags = [...new Set([...s.flags, 'coach:' + s.day])];
    if (s.safety === 'none') s.safety = 'review';
  }
  s.guidedNextFocus = guidance(s, row);
  return preservedSafety(s);
}

export function mutate(snapshot, body, now = new Date()) {
  return mutateState(snapshot, body, now, false);
}
function mutateState(snapshot, body, now, localReview) {
  validateSnapshot(snapshot, localReview);
  assertSafeJSON(body);
  if (!plain(body) || body.productKey !== PRODUCT || body.planId !== snapshot.planId ||
      body.userId !== undefined && body.userId !== snapshot.userId) fail('wrong_plan');
  if (!Number.isSafeInteger(body.revision) || body.revision !== snapshot.revision) fail('conflict');
  if (['assessmentData', 'route', 'state', 'paid', 'isPaid', 'entitled', 'review', 'demo'].some(k => Object.hasOwn(body, k))) fail('invalid_record');
  const s = calendarState(snapshot.state, now, localReview), day = s.day, v = body.value, id = body.id;
  if (body.day !== day) fail('day_changed');
  if (body.op === 'welcome') { if (v !== true) fail('invalid_record'); s.welcomeSeen = true; return s; }
  if (body.op === 'answers') return applyAnswers(s, v);
  if (body.op === 'correct') return correct(s, id, v, now);
  if (!s.welcomeSeen) fail('welcome_required');
  if (body.op === 'coach') return saveCoach(s, v, now);
  if (s.nextDayLocked && ['close', 'daily', 'module'].includes(body.op)) fail('next_day_locked');
  if (body.op === 'close') {
    if (s.cycleStatus === 'completed' || s.completed.includes(day)) fail('cannot_close');
    if (s.safety === 'urgent') fail('safety_review');
    const required = assignments(s).filter(a => a.required);
    if (required.length === 0 && v !== true) fail('confirmation_required');
    if (required.some(a => denied(s, a))) fail('safety_review');
    if (required.some(a => !recordSatisfies(a, s.daily[day]?.[a.id], day))) fail('activities_pending');
    s.completed.push(day);
    if (localReview) {
      s.completed.sort((a, b) => a - b);
      s.cycleStatus = s.completed.length === 28 ? 'completed' : 'active';
      s.nextDayAvailableOn = null; s.nextDayLocked = false;
      return s;
    }
    s.calendarTimeZone = validZone(s.calendarTimeZone) || validZone(body.timeZone) || DEFAULT_ZONE;
    s.lastClosedDate = dateInZone(now, s.calendarTimeZone);
    if (day === 28) { s.cycleStatus = 'completed'; s.nextDayAvailableOn = null; s.nextDayLocked = false; }
    else { s.nextDayAvailableOn = nextDate(s.lastClosedDate); s.nextDayLocked = true; }
    return s;
  }
  if (!plain(v)) fail('invalid_record');
  if (body.op === 'daily') {
    const a = assignments(s).find(a => a.id === id);
    if (!a || !safeKey(id) || !recordSatisfies(a, v, day)) fail('invalid_activity');
    if (denied(s, a)) fail('safety_review');
    s.daily[day] ??= {};
    s.daily[day][id] = clone(v);
  } else if (body.op === 'module') {
    if (!['DESIRE', 'SENSATE', 'BREATHING', 'PELVIC'].includes(id)) fail('invalid_module');
    if (s.safety === 'urgent' || s.safety === 'review' && !['PELVIC', 'SENSATE'].includes(id)) fail('safety_review');
    moduleValue(id, v);
    s.modules[id] = clone(v);
  } else if (body.op === 'resource') {
    if (!validResource(s, v, day) || v.day !== day) fail('invalid_resource');
    if (s.safety === 'urgent') fail('safety_review');
    const ep = assignmentsForDay(s.assessmentData.route, day).find(a => a.assignmentId === v.assignmentId && a.kind === 'ejaculation');
    if (ep && denied(s, ep)) fail('safety_review');
    if (v.kind === 'movement' || v.moduleKey === 'movement') {
      if (denied(s, { kind: 'wellness', category: 'movement' })) fail('safety_review');
    }
    upsert(s.resource, clone(v));
  } else fail('invalid_operation');
  if (JSON.stringify(s).length > 2097152) fail('too_large');
  return s;
}

export { validCheckpoint };

// Browser-only review entry points. They are intentionally absent from the
// Edge policy exports, and require a locally marked review snapshot.
export function normalizeReviewSnapshot(snapshot, now = new Date()) {
  validateSnapshot(snapshot, true);
  return { ...snapshot, state: calendarState(snapshot.state, now, true) };
}
export function mutateReview(snapshot, body, now = new Date()) {
  return mutateState(snapshot, body, now, true);
}
