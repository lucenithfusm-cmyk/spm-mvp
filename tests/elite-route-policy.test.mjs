import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { createRequire } from 'node:module';
import { composeRoute, assignmentsForDay, integratedReview, DOMAINS, SCHEDULE_VERSION, ROUTE_VERSION } from '../premium-v2/elite/route-policy.mjs';
import catalog from '../premium-v2/elite/route-catalog.mjs';
import { buildInitialReport } from '../premium-v2/elite/report-model.mjs';
const require = createRequire(import.meta.url);
const root = new URL('../', import.meta.url);
const read = file => fs.readFileSync(new URL(file, root), 'utf8');
const combinations = Array.from({ length: 63 }, (_, n) => DOMAINS.filter((_, i) => (n + 1) & 2 ** i));
const all = route => Object.values(route.days).flat();
const phase = a => a.practiceId?.startsWith('sf-i-') || a.practiceId === 'sf-focus-2' || a.contentId === 'desire:day:19';
const dayOf = a => Number(a.scheduledDay);
const sourceOrder = (rows, label) => {
  const ordered = [...rows].sort((a, b) => a.sourceDay - b.sourceDay);
  for (let i = 1; i < ordered.length; i++) assert.ok(dayOf(ordered[i]) > dayOf(ordered[i - 1]), label);
};

test('approved source contains all 11 routes and 308 complete catalogue days', () => {
  assert.equal(catalog.sourceVersion, SCHEDULE_VERSION);
  assert.equal(Object.keys(catalog.routes).length, 11);
  for (const days of Object.values(catalog.routes)) assert.equal(Object.keys(days).length, 28);
});

test('all 63 goal combinations and each primary preserve core, sequence, PF8, unique content and bounded load', () => {
  let examined = 0;
  for (const motives of combinations) for (const primary of motives) {
    const route = composeRoute({ motives, profile: { primary } });
    const rows = all(route), scope = motives.join('+') + '/' + primary;
    assert.equal(Object.keys(route.days).length, 28, scope);
    assert.equal(route.primary, primary, scope);
    assert.equal(route.routeVersion, ROUTE_VERSION);
    assert.equal(new Set(rows.map(a => a.contentId)).size, rows.length, 'global duplication: ' + scope);
    for (let day = 1; day <= 28; day++) {
      const daily = route.days[day];
      assert.ok(daily.length > 0 && daily.length <= 6, 'daily load: ' + scope + '/' + day);
      assert.ok(daily.filter(a => a.selectedCore).length <= 3, 'core load: ' + scope + '/' + day);
      assert.equal(new Set(daily.map(a => a.id)).size, daily.length, 'ids: ' + scope);
      assert.ok(!(daily.some(a => a.family === 'pelvic_lab') && daily.some(a => a.family === 'pelvic_strength')), 'PF conflict: ' + scope);
      for (const a of daily) {
        assert.equal(a.scheduledDay, day);
        assert.equal(a.scheduleVersion, SCHEDULE_VERSION);
        assert.equal(a.routeVersion, ROUTE_VERSION);
        assert.equal(a.assignmentId, ROUTE_VERSION + ':' + route.routeId + ':' + day + ':' + a.id);
        for (const key of ['contentId', 'sourceActivityId', 'sourceRoute', 'contentVersion']) assert.equal(typeof a[key], 'string', key);
        assert.ok(a.sourceDay >= 1 && a.sourceDay <= 28);
        if (a.kind !== 'program-checkpoint') assert.equal(integratedReview(a), false, 'weekly duplicate: ' + scope);
      }
    }
    for (const domain of motives) {
      assert.equal(route.coverage[domain].allCoreAssigned, true, 'missing core: ' + domain + scope);
      assert.ok(route.coverage[domain].assigned > 0, 'empty selected domain: ' + domain + scope);
      if (domain === 'lifestyle') assert.equal(route.coverage[domain].assigned, 37, scope);
    }
    const pf = rows.filter(a => a.family === 'pelvic_lab');
    assert.equal(pf.length, 8, scope);
    assert.deepEqual(pf.map(a => a.pelvicSession), [1, 2, 3, 4, 5, 6, 7, 8], scope);
    for (let week = 0; week < 4; week++) assert.equal(pf.filter(a => Math.floor((a.scheduledDay - 1) / 7) === week).length, 2, scope);
    assert.equal(rows.filter(a => a.family === 'pelvic_strength').length, 8, scope);
    const focal = rows.filter(phase);
    assert.equal(focal.length, 6, scope);
    assert.deepEqual(focal.slice(0, 5).map(a => a.practiceId), ['sf-i-1', 'sf-i-2', 'sf-i-3', 'sf-i-4', 'sf-i-5'], scope);
    for (let i = 1; i < focal.length; i++) assert.ok(focal[i].scheduledDay > focal[i - 1].scheduledDay, scope);
    assert.deepEqual(rows.filter(a => a.kind === 'program-checkpoint').map(dayOf), [14, 28], scope);
    if (motives.includes('erection')) assert.deepEqual(rows.filter(a => a.kind === 'erection').map(a => a.sourceDay), [1, 3, 6, 9, 12, 15, 18, 21, 24, 27], scope);
    if (motives.includes('ejaculation')) assert.deepEqual(rows.filter(a => a.kind === 'ejaculation').map(a => a.sourceDay), [1, 3, 5, 8, 10, 12, 15, 17, 19, 22, 24, 26], scope);
    for (const a of rows.filter(a => ['erection', 'ejaculation', 'desire'].includes(a.kind))) assert.equal(a.scheduledDay, a.sourceDay, scope);
    if (motives.includes('confidence')) sourceOrder(rows.filter(a => a.selectedCore && a.trainingDomain === 'confidence'), scope);
    if (motives.includes('wellbeing')) sourceOrder(rows.filter(a => a.selectedCore && a.trainingDomain === 'wellbeing'), scope);
    examined++;
  }
  assert.equal(examined, 192);
});

test('explicit combinations produce distinct complete routes and no speculative diagnosis', () => {
  for (const motives of [['erection', 'desire'], ['ejaculation', 'desire', 'confidence'], ['confidence'], ['desire']]) {
    const r = composeRoute({ motives, profile: { primary: motives[0] }, answers: {} });
    assert.deepEqual(r.motives, DOMAINS.filter(x => motives.includes(x)));
    assert.equal(r.primary, motives[0]);
    assert.ok(Object.keys(r.coverage).every(key => motives.includes(key)));
    assert.equal(Object.hasOwn(r, 'diagnosis'), false);
  }
  const optimization = composeRoute({ motives: ['optimization'], profile: { primary: 'lifestyle' } });
  assert.deepEqual(optimization.motives, ['lifestyle']);
  assert.ok(optimization.coverage.lifestyle.assigned > 0);
  assert.throws(() => composeRoute({ motives: [] }), /invalid_motives/);
  assert.throws(() => composeRoute({ motives: ['unsupported'] }), /invalid_motives/);
});

test('routes are deterministic and callers cannot mutate the approved catalogue through a result', () => {
  const input = { motives: ['confidence', 'desire', 'erection'], profile: { primary: 'confidence' } };
  const a = composeRoute(input), b = composeRoute(input);
  assert.deepEqual(a, b);
  const pf = all(a).find(a => a.pelvicActivityIds);
  pf.pelvicActivityIds.push('unapproved');
  a.days[1][0].title = 'changed';
  assert.deepEqual(composeRoute(input), b);
  const day = assignmentsForDay(b, 1);
  day[0].title = 'changed';
  assert.notEqual(b.days[1][0].title, 'changed');
  assert.throws(() => assignmentsForDay(b, 0), /invalid_route/);
  assert.throws(() => assignmentsForDay({ ...b, routeVersion: 'forged' }, 1), /invalid_route/);
});

test('public agenda hydrates every assigned resource using existing approved renderers', () => {
  const h = require('./helpers/agenda-harness.cjs')();
  for (const file of ['agenda-pelvic8-20261129.js', 'agenda-focal-sequence-20261203.js', 'elite/agenda.js']) vm.runInContext(read('premium-v2/' + file), h.context, { filename: file });
  const ordinary = h.makeContext('erection', 1, { scheduleVersion: SCHEDULE_VERSION });
  const before = h.window.SPM_AGENDA.resolve(ordinary);
  assert.equal(before.ok, true);
  let examined = 0;
  for (const motives of combinations) for (const primary of motives) {
    const route = composeRoute({ motives, profile: { primary } });
    h.window.SPM_ELITE_AGENDA.install(route);
    for (let day = 1; day <= 28; day++) {
      const c = h.makeContext(primary, day, { productKey: 'elite', scheduleVersion: SCHEDULE_VERSION, motives, answers: { pf_awareness: 'good_control', pf_tension: 1 } });
      h.setContext(c);
      const resolved = h.window.SPM_AGENDA.resolve(c);
      assert.equal(resolved.ok, true, route.routeId + ' day ' + day + ': ' + resolved.code);
      for (const a of resolved.assignments) {
        assert.equal(a.title, route.days[day].find(x => x.id === a.id).title);
        assert.equal(a.sourceDay, route.days[day].find(x => x.id === a.id).sourceDay);
        if (a.kind === 'wellness') assert.ok(a.tip?.id, a.contentId);
        if (a.family === 'pelvic_lab') assert.equal(a.pelvicIntent, 'daily-relax');
        if (a.kind === 'sensate') assert.ok(a.practiceId, a.contentId);
        const stamp = h.window.SPM_AGENDA.metadata(a);
        assert.equal(stamp.routeVersion, ROUTE_VERSION);
        assert.equal(h.window.SPM_AGENDA.matches(a, stamp), true);
        assert.equal(h.window.SPM_AGENDA.matches(a, { ...stamp, routeVersion: undefined }), false);
      }
      examined++;
    }
  }
  assert.equal(examined, 5376);
  h.window.SPM_ELITE_AGENDA.clear();
  assert.equal(h.window.SPM_AGENDA.resolve({ ...ordinary, productKey: 'elite' }).ok, false);
  const after = h.window.SPM_AGENDA.resolve(ordinary);
  assert.deepEqual(JSON.parse(JSON.stringify(after)), JSON.parse(JSON.stringify(before)));
});


test('optimization adds the full scorer-indicated support from actual answers without reclassifying the chosen goal', () => {
  const h = require('./helpers/agenda-harness.cjs')();
  const questions = h.window.ENGINE.assessment.questions;
  const approved = h.window.SPM_ASSESSMENT_POLICY;
  const healthy = { ...h.makeContext().answers };
  for (const q of questions) if (q.type.startsWith('scale5')) healthy[q.id] = q.type === 'scale5_reverse' ? 1 : 5;
  const cases = [
    ['desire', { d_desire: 1, d_arousal: 1, d_init: 1, d_responsive: 1 }, 24],
    ['desire', { d_desire: 3, d_arousal: 3, d_init: 3, d_responsive: 3 }, 24],
    ['confidence', { c_conf: 1, c_monitor: 5, c_fail: 5, c_presence: 1, c_avoid: 5 }, 19],
    ['wellbeing', { w_sat: 1, w_comm: 1, w_connect: 1, w_test: 5 }, 10],
  ];
  for (const [domain, observations, count] of cases) {
    const answers = { ...healthy, ...observations }, motives = ['optimization'];
    assert.equal(approved.missing(questions, motives, answers).length, 0);
    const profile = approved.score(questions, motives, answers);
    assert.equal(profile.primary, domain, 'Use the approved scorer, not a new cutoff');
    const route = composeRoute({ motives, answers, profile });
    const report = buildInitialReport({ questions, motives, answers, profile });
    assert.deepEqual(route.motives, ['lifestyle']);
    assert.equal(route.primary, 'lifestyle');
    assert.deepEqual(report.priorities.map(x => x.key), ['lifestyle']);
    assert.ok(report.supportAreas.some(x => x.key === domain));
    assert.deepEqual(route.supportDomains, [domain]);
    assert.equal(route.supportCoverage[domain].assigned, count);
    assert.equal(route.supportCoverage[domain].allCoreAssigned, true);
    assert.equal(route.coverage[domain], undefined, 'support is not silently relabeled as a chosen goal');
    assert.ok(route.routeId.endsWith('-support-' + domain));
    for (const a of all(route).filter(a => a.trainingDomain === domain)) {
      assert.equal(a.trainingRole, 'support');
      assert.equal(a.supportReason, 'approved-profile-priority');
    }
    assert.ok(Object.values(route.days).every(rows => rows.length <= 6 && rows.filter(a => a.selectedCore).length <= 3));
    assert.equal(all(route).filter(a => a.family === 'pelvic_lab').length, 8);
    const sequence = all(route).filter(phase);
    assert.equal(sequence.length, 6);
    for (let i = 1; i < sequence.length; i++) assert.ok(sequence[i].scheduledDay > sequence[i - 1].scheduledDay);
    if (domain === 'desire') assert.equal(route.baseRoute, 'lifestyle-desire');
  }
  const profile = approved.score(questions, ['optimization'], healthy);
  assert.equal(profile.primary, 'lifestyle');
  const maintained = composeRoute({ motives: ['optimization'], answers: healthy, profile });
  assert.deepEqual(maintained.supportDomains, []);
  assert.deepEqual(maintained.supportCoverage, {});
  assert.equal(maintained.baseRoute, 'lifestyle');
});

test('optimization support composes alongside every explicit combination without duplicating a selected area', () => {
  for (const motives of combinations) for (const primary of ['desire', 'confidence', 'wellbeing']) {
    const route = composeRoute({ motives: [...motives, 'optimization'], profile: { primary } });
    assert.deepEqual(route.supportDomains, motives.includes(primary) ? [] : [primary]);
    const rows = all(route);
    assert.equal(new Set(rows.map(a => a.contentId)).size, rows.length);
    assert.ok(Object.values(route.days).every(daily => daily.length <= 6 && daily.filter(a => a.selectedCore).length <= 3));
    for (const item of Object.values(route.coverage)) assert.equal(item.allCoreAssigned, true);
    for (const item of Object.values(route.supportCoverage)) assert.equal(item.allCoreAssigned, true);
  }
});
