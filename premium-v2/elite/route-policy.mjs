import catalog from './route-catalog.mjs';

// The approved module/version gates remain v4. Composition has a separate,
// immutable identity so a record from another product/route cannot satisfy it.
export const SCHEDULE_VERSION = 'spm-20261203-v4';
export const ROUTE_VERSION = 'spm-elite-20261214-v1';
export const DOMAINS = Object.freeze(['erection', 'ejaculation', 'desire', 'confidence', 'wellbeing', 'lifestyle']);
export const MAX_DAILY_CARDS = 6;
const clone = value => JSON.parse(JSON.stringify(value));
const weekOf = day => Math.floor((day - 1) / 7);
const families = { erection: 'erection', ejaculation: 'ejaculation', desire: 'desire', confidence: 'confidence', wellbeing: 'connection' };
const unique = rows => [...new Map(rows.map(a => [a.contentId, a])).values()];
const all = route => Object.values(catalog.routes[route] || {}).flat();
const coreFamily = a => ['erection', 'ejaculation', 'desire', 'confidence', 'connection'].includes(a.family) || a.trainingDomain === 'ejaculation';

export function integratedReview(a) {
  const day = Number(a.sourceDay);
  return a.kind === 'ep-checkpoint' || a.kind === 'program-checkpoint' ||
    [7, 14, 21, 28].includes(day) && (
      ['confidence', 'desire'].includes(a.family) ||
      ['worksheet', 'response'].includes(a.kind) && ['review', 'reassessment'].includes(a.interaction)
    );
}
function selectedDomains(motives) {
  if (!Array.isArray(motives)) throw Error('invalid_motives');
  const known = new Set([...DOMAINS, 'optimization']);
  if (!motives.length || motives.some(x => !known.has(x))) throw Error('invalid_motives');
  const selected = new Set(motives.map(x => x === 'optimization' ? 'lifestyle' : x));
  return DOMAINS.filter(x => selected.has(x));
}
function choosePrimary(selected, profile) {
  const named = profile?.primary || profile?.primary_domain;
  if (selected.includes(named)) return named;
  // These are the existing routing scores, never diagnostic severity bands.
  const scores = profile?.scores || profile?.domain_scores || {};
  return [...selected].sort((a, b) => {
    const av = Number.isFinite(scores[a]) ? scores[a] : Infinity;
    const bv = Number.isFinite(scores[b]) ? scores[b] : Infinity;
    return av - bv || DOMAINS.indexOf(a) - DOMAINS.indexOf(b);
  })[0];
}
function selectedCore(domain) {
  if (domain === 'lifestyle') return [];
  return unique(all(domain).filter(a => !integratedReview(a) && (
    a.family === families[domain] || domain === 'ejaculation' && a.family === 'worksheet' && a.sourceRoute === 'ejaculation'
  ))).map(a => ({ ...a, trainingDomain: domain, selectedCore: true }));
}
function safeId(a) {
  if (a.kind === 'erection') return 'main';
  if (a.kind === 'ejaculation') return 'ep-main';
  if (a.kind === 'desire') return 'desire-main';
  if (a.family === 'confidence') return 'confidence-' + a.sourceDay + '-main';
  if (a.kind === 'connection') return 'conexion-satisfaccion';
  if (a.kind === 'program-checkpoint') return 'program-checkpoint';
  if (a.family === 'pelvic_lab') return 'pelvic-daily-lab';
  if (a.family === 'pelvic_strength') return 'support-pelvic';
  return 'elite-' + a.contentId.replace(/[^a-z0-9_-]+/gi, '-').slice(0, 140);
}
function signedSpec(a, day, routeId) {
  const id = safeId(a);
  return {
    ...a, id, scheduledDay: day, scheduleVersion: SCHEDULE_VERSION, routeVersion: ROUTE_VERSION,
    assignmentId: ROUTE_VERSION + ':' + routeId + ':' + day + ':' + id,
    required: a.optional !== true && a.reminder !== true,
  };
}

// Assign a domain's flexible, ordered lessons inside their original week.
// Dynamic programming preserves order without a greedy choice stranding a
// later lesson. Fixed Erección and EP technique days are never rescheduled.
function sequencePlacement(items, days, coreLimit = 3) {
  const memo = new Map();
  function solve(i, priorDay) {
    if (i === items.length) return { cost: 0, dates: [] };
    const key = i + ':' + priorDay;
    if (memo.has(key)) return memo.get(key);
    const a = items[i], original = Number(a.scheduledDay), week = weekOf(original);
    let best = null;
    for (let day = Math.max(week * 7 + 1, priorDay + 1); day <= week * 7 + 7; day++) {
      const rows = days[day];
      if (rows.length >= MAX_DAILY_CARDS || rows.filter(coreFamily).length >= coreLimit || rows.some(x => x.family === a.family || x.contentId === a.contentId)) continue;
      const tail = solve(i + 1, day);
      if (!tail) continue;
      const cost = Math.abs(day - original) * 3 + rows.length * 2 + rows.filter(coreFamily).length * 5 + tail.cost;
      if (!best || cost < best.cost) best = { cost, dates: [day, ...tail.dates] };
    }
    memo.set(key, best);
    return best;
  }
  return solve(0, 0)?.dates || null;
}

/**
 * Compose from trusted, validated assessment inputs. This pure function does
 * not authorize access and never interprets answers as a diagnosis.
 * All clinical content references point to the approved source catalogue.
 */
export function composeRoute({ motives, profile = {}, answers = {} } = {}) {
  const selected = selectedDomains(motives), primary = choosePrimary(selected, profile);
  // Optimization asks the approved Desire, Confidence and Wellbeing questions.
  // Reuse the approved scorer's primary as a support area without renaming the
  // person's chosen goal or inventing a new threshold/diagnosis. Strong profiles
  // are already returned as lifestyle by the scorer's existing optimization rule.
  const indicated = profile?.primary || profile?.primary_domain;
  const supportDomains = motives.includes('optimization') && ['desire', 'confidence', 'wellbeing'].includes(indicated) && !selected.includes(indicated) ? [indicated] : [];
  const trainingDomains = DOMAINS.filter(key => selected.includes(key) || supportDomains.includes(key));
  const secondary = selected.find(x => x !== primary) || null;
  const baseRoute = primary !== 'desire' && trainingDomains.includes('desire') ? primary + '-desire' : primary;
  if (!catalog.routes[baseRoute]) throw Error('route_unavailable');
  const routeId = 'elite-' + selected.join('-') + '-base-' + primary + (supportDomains.length ? '-support-' + supportDomains.join('-') : '');
  let source = all(baseRoute).filter(a => !integratedReview(a));
  const integrated = unique(all(baseRoute).filter(integratedReview));
  // The desire curriculum already contains Phase II. Its five shared Phase I
  // sessions are used once and precede that lesson; no second Phase II card.
  if (trainingDomains.includes('desire')) {
    source = source.filter(a => a.family !== 'sensate');
    source.push(...all('desire').filter(a => a.family === 'sensate'));
  }
  const pool = new Map(unique(source).map(a => [a.contentId, { ...a }]));
  const expected = {};
  for (const domain of trainingDomains) {
    const core = selectedCore(domain);
    expected[domain] = core.map(a => a.contentId);
    for (const a of core) {
      // Explicit goals and the scorer-indicated optimization support use
      // their complete approved core. Shared resources are not multiplied.
      pool.set(a.contentId, { ...a, ...(supportDomains.includes(domain) ? { trainingRole: 'support', supportReason: 'approved-profile-priority' } : {}) });
    }
    integrated.push(...all(domain).filter(integratedReview));
  }
  for (const milestone of [14, 28]) {
    const a = catalog.routes[primary][milestone].find(a => a.kind === 'program-checkpoint' && !a.reminder);
    pool.set(a.contentId, { ...a, id: 'program-checkpoint', optional: true, required: false,
      title: milestone === 14 ? 'Mi revisión intermedia · SPM Elite' : 'Mi evaluación e informe final · SPM Elite',
      milestone, integratedDomains: [...trainingDomains], role: 'primary', scheduledDay: milestone });
  }
  const days = Object.fromEntries(Array.from({ length: 28 }, (_, i) => [i + 1, []]));
  const libraryResources = [];
  const pinned = [], flexibleCore = [], requiredSupports = [], optional = [];
  for (const a of pool.values()) {
    if (['erection', 'ejaculation', 'desire', 'sensate', 'pelvic', 'program-checkpoint'].includes(a.kind)) pinned.push(a);
    else if (a.selectedCore) flexibleCore.push(a);
    else if (!a.optional) requiredSupports.push(a);
    else optional.push(a);
  }
  for (const a of pinned) {
    const day = Number(a.scheduledDay);
    if (days[day].length >= MAX_DAILY_CARDS) throw Error('fixed_load_conflict');
    days[day].push(a);
  }
  const addOrdered = items => {
    items.sort((a, b) => a.scheduledDay - b.scheduledDay || a.sourceDay - b.sourceDay || a.contentId.localeCompare(b.contentId));
    const dates = sequencePlacement(items, days, 3) || sequencePlacement(items, days, 4);
    if (!dates) throw Error('core_load_conflict');
    items.forEach((a, i) => days[dates[i]].push(a));
  };
  // Every selected core is retained. Order is stable across all combinations.
  for (const domain of trainingDomains) {
    const items = flexibleCore.filter(a => a.trainingDomain === domain);
    if (items.length) addOrdered(items);
  }
  // Existing breathing/educational supports are kept within their source week.
  for (const a of requiredSupports.sort((a, b) => a.scheduledDay - b.scheduledDay)) {
    const original = Number(a.scheduledDay), week = weekOf(original);
    const options = Array.from({ length: 7 }, (_, i) => week * 7 + i + 1)
      .filter(d => days[d].length < MAX_DAILY_CARDS && !days[d].some(x => x.family === a.family))
      .sort((x, y) => Math.abs(x - original) - Math.abs(y - original) || days[x].length - days[y].length || x - y);
    if (!options.length) throw Error('support_load_conflict');
    days[options[0]].push(a);
  }
  // Cards for movement are kept visible before optional videos/reading. Extra
  // optional resources remain available in the library instead of a seventh
  // card. Their omission from a day is explicit in the returned manifest.
  const resourceRank = a => ({ movement: 0, nutrition: 1, sleep: 2, confidence: 3, connection: 3, recovery: 4, video: 5 }[a.family] ?? 6);
  optional.sort((a, b) => resourceRank(a) - resourceRank(b) || a.scheduledDay - b.scheduledDay || a.contentId.localeCompare(b.contentId));
  for (const a of optional) {
    const original = Number(a.scheduledDay), week = weekOf(original);
    const options = Array.from({ length: 7 }, (_, i) => week * 7 + i + 1)
      .filter(d => days[d].length < MAX_DAILY_CARDS && !days[d].some(x => x.family === a.family))
      .sort((x, y) => Math.abs(x - original) - Math.abs(y - original) || days[x].length - days[y].length || x - y);
    if (!options.length) libraryResources.push({ ...a, libraryReason: 'daily-load', originalScheduledDay: original });
    else days[options[0]].push(a);
  }
  const priorityRank = a => a.kind === 'program-checkpoint' ? 0 : a.selectedCore ? 1 : a.required ? 2 : a.family === 'pelvic_lab' ? 3 : 4;
  for (let day = 1; day <= 28; day++) {
    days[day] = days[day].sort((a, b) => priorityRank(a) - priorityRank(b) ||
      trainingDomains.indexOf(a.trainingDomain) - trainingDomains.indexOf(b.trainingDomain) || a.contentId.localeCompare(b.contentId))
      .map((a, index) => signedSpec({ ...a, role: index === 0 ? 'primary' : a.selectedCore || !a.optional ? 'support' : 'resource' }, day, routeId));
    if (!days[day].length || new Set(days[day].map(a => a.id)).size !== days[day].length || new Set(days[day].map(a => a.contentId)).size !== days[day].length) throw Error('invalid_composed_day');
  }
  const assignments = Object.values(days).flat();
  const allCoverage = Object.fromEntries(trainingDomains.map(domain => {
    const rows = assignments.filter(a => domain === 'lifestyle' ? ['sleep', 'nutrition', 'movement'].includes(a.family) : expected[domain].includes(a.contentId));
    const ids = rows.map(a => a.contentId);
    return [domain, { assigned: rows.length, contentIds: ids, days: rows.map(a => a.scheduledDay),
      allCoreAssigned: expected[domain].every(id => ids.includes(id)), expectedCore: expected[domain].length }];
  }));
  return clone({
    version: SCHEDULE_VERSION, scheduleVersion: SCHEDULE_VERSION, sourceVersion: catalog.sourceVersion,
    routeVersion: ROUTE_VERSION, routeId, primary, secondary, motives: [...selected], baseRoute,
    days, coverage: Object.fromEntries(selected.map(key => [key, allCoverage[key]])),
    supportDomains, supportCoverage: Object.fromEntries(supportDomains.map(key => [key, allCoverage[key]])), libraryResources,
    integratedReviews: unique(integrated).map(a => ({ contentId: a.contentId, sourceDay: a.sourceDay,
      milestone: Number(a.sourceDay) <= 14 ? 14 : 28 })),
    rules: { maxCards: MAX_DAILY_CARDS, maxAssignedCards: Math.max(...Object.values(days).map(rows => rows.length)),
      sharedResourcesOnce: true, fixedTechniqueDays: true, sameWeekFlexibleLessons: true,
      checkpoints: [14, 28], initialAssessment: 'before-purchase' },
  });
}

// Keep signed v1 plans intact. These generic worksheets repeat the guided
// lesson's own exercise, sometimes on another day within the same week.
const sharedLessons = new Map([
  ['worksheet:lifestyle:1:main', 'confidence:day:1'],
  ['worksheet:desire:18:support-worksheet', 'confidence:day:18'],
  ['worksheet:ejaculation:23:main', 'confidence:day:23']
]);
function distinctLessons(rows, ids) {
  const visible = rows.filter(a => !sharedLessons.has(a.contentId) || !ids.has(sharedLessons.get(a.contentId)));
  return visible.map((a, i) => {
    let item = a;
    if (a.contentId === 'worksheet:lifestyle:1:main') {
      item = { ...a, title:'Mi registro de hábitos', optional:true, required:false };
    }
    // The connection intake is presented as voluntary in the approved module.
    if (a.contentId === 'connection:day:1') item = { ...a, optional:true, required:false };
    if (a.kind === 'program-checkpoint' && a.milestone === 28) item = {...a, title:'Mi revisión de cierre · SPM Elite'};
    if (!i && item.role !== 'primary' && !item.optional) item = {...item, role:'primary'};
    return item;
  });
}
export function activeAgenda(route) {
  const ids = new Set(Object.values(route.days).flat().map(a => a.contentId));
  return { ...route, days:Object.fromEntries(Object.entries(route.days).map(([day, rows]) =>
    [day, distinctLessons(rows, ids)])) };
}
export function assignmentsForDay(route, day) {
  if (route?.routeVersion !== ROUTE_VERSION || route?.scheduleVersion !== SCHEDULE_VERSION ||
      !Number.isInteger(day) || day < 1 || day > 28 || !Array.isArray(route.days?.[day])) throw Error('invalid_route');
  const rows = route.days[day];
  const ids = rows.some(a => sharedLessons.has(a.contentId)) ?
    new Set(Object.values(route.days).flat().map(a => a.contentId)) : new Set();
  return clone(distinctLessons(rows, ids));
}
