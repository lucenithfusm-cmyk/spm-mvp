import schedule from './schedule.mjs';
import questions from './question-catalog.mjs';
import assessment from './assessment-policy.mjs';
import { validErection } from './erection-policy.mjs';
import { validModule, strengthEligible } from './module-policy.mjs';

export const PRODUCT = 'vitality';
export const VERSION = 'spm-20261203-v4';
export const ROUTE = 'erection-desire';
export const DEFAULT_ZONE = 'America/Bogota';
const motives = ['erection', 'desire', 'confidence'];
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

export function initialState() {
  return { day: 1, completed: [], cycleStatus: 'active', answers: {}, safety: 'none', flags: [],
    checkins: [], daily: {}, modules: {}, resource: [], welcomeSeen: false, corrections: [],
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
function validateState(s) {
  assertSafeJSON(s);
  if (!plain(s) || !Number.isInteger(s.day) || s.day < 1 || s.day > 28 ||
      !['active', 'completed'].includes(s.cycleStatus) || !['none', 'review', 'urgent'].includes(s.safety) ||
      !plain(s.answers) || !plain(s.daily) || !plain(s.modules) ||
      !['completed', 'flags', 'checkins', 'resource', 'corrections'].every(k => Array.isArray(s[k]))) fail('invalid_state');
  if (s.completed.length > 28 || s.completed.some((d, i) => d !== i + 1) ||
      ![s.day - 1, s.day].includes(s.completed.length) ||
      s.cycleStatus === 'completed' && (s.day !== 28 || s.completed.length !== 28)) fail('invalid_state');
  if (s.flags.some(k => !safeKey(k)) || Object.keys(s.modules).some(k => !['DESIRE', 'SENSATE', 'BREATHING', 'PELVIC'].includes(k))) fail('invalid_state');
  if (s.nextDayAvailableOn !== null && !/^\d{4}-\d{2}-\d{2}$/.test(s.nextDayAvailableOn || '')) fail('invalid_state');
  return s;
}
function preservedSafety(s) {
  const computed = assessment.score(questions, motives, s.answers);
  const prior = { safety_level: s.safety, safety_flags: s.flags };
  const next = assessment.preserveSafety(computed, prior);
  s.flags = next.safety_flags;
  s.safety = next.safety_level;
  if (s.safety === 'none' && s.checkins.some(x => x?.new_safety_flag === true)) s.safety = 'review';
  return s;
}
function calendarState(input, now) {
  if (!(now instanceof Date) || !Number.isFinite(now.getTime())) fail('invalid_clock');
  const s = preservedSafety(validateState(clone(input)));
  s.nextDayLocked = false;
  if (s.cycleStatus === 'completed' || s.day === 28 || !s.nextDayAvailableOn || !s.completed.includes(s.day)) return s;
  if (dateInZone(now, validZone(s.calendarTimeZone) || DEFAULT_ZONE) >= s.nextDayAvailableOn) {
    s.day += 1;
    s.nextDayAvailableOn = null;
  } else s.nextDayLocked = true;
  return s;
}
function validateSnapshot(snapshot) {
  if (!plain(snapshot) || snapshot.productKey !== PRODUCT || snapshot.scheduleVersion !== VERSION ||
      !safeKey(snapshot.userId) || !safeKey(snapshot.planId) || !Number.isSafeInteger(snapshot.revision) || snapshot.revision < 0) fail('invalid_product');
  return snapshot;
}
export function normalizeSnapshot(snapshot, now = new Date()) {
  if (!snapshot) return null;
  validateSnapshot(snapshot);
  return { ...snapshot, state: calendarState(snapshot.state, now) };
}
function context(s) { return { productKey: PRODUCT, scheduleVersion: VERSION, userId: 'server', planId: 'vitality', primary: 'erection', secondary: 'desire', motives, ...s }; }
export function assignments(s) {
  return schedule[s.day].filter(a => a.condition !== 'strength' || strengthEligible(context(s), s.modules.PELVIC || {}));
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
    r.contentId === a.contentId && r.contentVersion === a.contentVersion &&
    r.scheduledDay === day && r.activityKind === a.kind;
}
function validCheckpoint(r, day) {
  const metricKeys = ['firmness', 'desire', 'confidence', 'comfort', 'sleep', 'skill'];
  return r.checkpointVersion === 2 && r.scaleMax === 4 && r.submittedDay === day &&
    (day === 1 || day >= 14 && day <= 28) && r.milestone === (day === 1 ? 1 : day === 28 ? 28 : 14) &&
    plain(r.metrics) && r.metrics.control === null && metricKeys.every(k => r.metrics[k] === null || Number.isInteger(r.metrics[k]) && r.metrics[k] >= 0 && r.metrics[k] <= 4) &&
    r.vitalityAssessment?.version === 1 && r.vitalityAssessment?.firmnessScale === 'SCPM-0-4' &&
    ['reflection', 'continuity'].every(k => typeof r[k] === 'string' && r[k].length <= 2000) && Number.isFinite(Date.parse(r.at));
}
export function recordSatisfies(a, r, day) {
  if (!identityMatches(a, r, day)) return false;
  if (a.kind === 'erection') {
    if (!validErection(r, Number(a.sourceDay || day))) return false;
    if (a.erectionLesson === 1 && r.completionAccepted === true && r.activityStatus === 'omitted' && r.completed === false) return true;
  }
  if (r.completed !== true || r.activityStatus !== 'completed') return false;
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
  try { s.answers = assessment.fillMissing(questions, motives, s.answers, patch); }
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

export function mutate(snapshot, body, now = new Date()) {
  validateSnapshot(snapshot);
  assertSafeJSON(body);
  if (!plain(body) || body.productKey !== PRODUCT || body.planId !== snapshot.planId ||
      body.userId !== undefined && body.userId !== snapshot.userId) fail('wrong_plan');
  if (!Number.isSafeInteger(body.revision) || body.revision !== snapshot.revision) fail('conflict');
  const s = calendarState(snapshot.state, now), day = s.day, v = body.value, id = body.id;
  if (body.day !== day) fail('day_changed');
  if (body.op === 'welcome') { if (v !== true) fail('invalid_record'); s.welcomeSeen = true; return s; }
  if (body.op === 'answers') return applyAnswers(s, v);
  if (body.op === 'correct') return correct(s, id, v, now);
  if (s.nextDayLocked && ['close', 'daily', 'module'].includes(body.op)) fail('next_day_locked');
  if (body.op === 'close') {
    if (s.cycleStatus === 'completed' || s.completed.includes(day)) fail('cannot_close');
    if (s.safety === 'urgent') fail('safety_review');
    const required = assignments(s).filter(a => a.required);
    if (required.length === 0 && v !== true) fail('confirmation_required');
    if (required.some(a => denied(s, a))) fail('safety_review');
    if (required.some(a => !recordSatisfies(a, s.daily[day]?.[a.id], day))) fail('activities_pending');
    s.completed.push(day);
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
    if (!safeKey(v.id) || v.day !== day || typeof v.moduleKey === 'string' && /ejacul|control|squeeze|startstop/i.test(v.moduleKey)) fail('invalid_resource');
    if (v.kind === 'movement' || v.moduleKey === 'movement') {
      if (denied(s, { kind: 'wellness', category: 'movement' })) fail('safety_review');
    }
    upsert(s.resource, clone(v));
  } else fail('invalid_operation');
  if (JSON.stringify(s).length > 2097152) fail('too_large');
  return s;
}

export { schedule, validCheckpoint };
