import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import harness from './helpers/agenda-harness.cjs';
import questions from '../premium-v2/vitality/question-catalog.mjs';
import assessment from '../premium-v2/vitality/assessment-policy.mjs';
import catalog from '../premium-v2/elite/route-catalog.mjs';
import { initialState, assignments, denied } from '../premium-v2/elite/state-policy.mjs';
import { activeAgenda, assignmentsForDay, DOMAINS, MAX_DAILY_CARDS } from '../premium-v2/elite/route-policy.mjs';

// Build artificial answers against the shipped questionnaire, including questions
// exposed by conditional fields. No external fixtures, browser sessions or accounts.
const preferred = { duration:'3_12m', e_solo_partner:'na', ej_pattern:'variable', pf_awareness:'good_control' };
function fixture(mask, primary, patch = {}) {
  const motives = assessment.motives.filter((_, i) => mask & (1 << i));
  const answers = {};
  for (const q of assessment.queue(questions, motives)) {
    if (!assessment.visible(q, answers)) continue;
    const rating = q.domain === primary ? 1 : motives.includes(q.domain) ? 3 : 4;
    answers[q.id] = patch[q.id] ?? (q.id === 'pf_tension' ? 1 :
      q.type === 'boolean' ? false : q.type === 'text' ? 'Ejemplo sintético' :
      q.type === 'scale5' ? rating : q.type === 'scale5_reverse' ? 6 - rating :
      q.options.find(o => o.value === preferred[q.id])?.value ??
      q.options.find(o => ['none', 'no', 'na', 'unsure'].includes(o.value))?.value ?? q.options[0].value);
  }
  return initialState({ assessmentId:'fixture-' + mask, motives, answers });
}
const variants = [];
for (let mask = 1; mask <= 63; mask++) {
  const priorities = new Set(DOMAINS.filter((_, i) => mask & (1 << i)));
  // Optimization also admits one supporting area indicated by the score.
  if (mask & 32) for (const area of ['desire', 'confidence', 'wellbeing']) priorities.add(area);
  for (const priority of priorities) variants.push(fixture(mask, priority));
}

function renderer() {
  const h = harness(), w = h.window;
  w.document.getElementById = () => null;
  w.document.querySelectorAll = () => [];
  for (const file of ['agenda-pelvic8-20261129.js', 'agenda-focal-sequence-20261203.js',
    'elite/agenda.js', 'elite/checkpoint.js', 'elite/adapter.js']) {
    const code = fs.readFileSync(new URL('../premium-v2/' + file, import.meta.url), 'utf8');
    vm.runInContext(code, h.context, { filename:file });
  }
  w.SPM_ELITE_ADAPTER.guard();
  return { w, start(s) {
    const route = activeAgenda(s.assessmentData.route);
    w.SPM_ELITE_AGENDA.install(route);
    const c = { productKey:'elite', userId:'fake', planId:'fake', scheduleVersion:route.scheduleVersion,
      primary:route.primary, secondary:route.secondary, motives:s.assessmentData.motives, ...s };
    h.setContext(c);
    return c;
  } };
}

const aliases = new Map([
  ['worksheet:lifestyle:1:main', 'confidence:day:1'],
  ['worksheet:desire:18:support-worksheet', 'confidence:day:18'],
  ['worksheet:ejaculation:23:main', 'confidence:day:23']
]);
const rowsOf = route => Object.values(route.days).flat();
const family = (rows, name) => rows.filter(a => a.family === name);
const ids = rows => Array.from(rows, a => a.contentId);
const unique = (values, message) => assert.equal(new Set(values).size, values.length, message);
const byDay = Array.from({ length:28 }, (_, i) => i + 1);

test('63 selections and 240 priority variants preserve the signed plans, shared work and every indicated area', () => {
  assert.equal(new Set(variants.map(s => s.assessmentData.motives.join(','))).size, 63);
  assert.equal(new Set(variants.map(s => s.assessmentData.route.routeId)).size, 240);
  const covered = new Set();
  for (const { assessmentData:{ route } } of variants) {
    const before = JSON.stringify(route);
    const agenda = activeAgenda(route), rows = rowsOf(agenda), name = route.routeId;
    const original = new Set(ids(rowsOf(route)));
    const equivalent = id => original.has(aliases.get(id)) ? aliases.get(id) : id;
    const expected = new Set([...original].map(equivalent));
    assert.deepEqual(new Set(ids(rows)), expected, name);
    unique(ids([...rows, ...agenda.libraryResources]), name);
    unique(rows.map(a => a.assignmentId), name);
    assert.ok(agenda.libraryResources.every(a => a.optional && a.kind === 'video'), name);
    for (const [generic, guided] of aliases) {
      if (original.has(generic) && original.has(guided)) covered.add(generic);
      assert.equal(rows.filter(a => a.contentId === guided || a.contentId === generic).length,
        Number(original.has(generic) || original.has(guided)), name);
    }
    for (const domain of [...route.motives, ...route.supportDomains]) {
      const coverage = route.coverage[domain] || route.supportCoverage[domain];
      assert.equal(coverage.allCoreAssigned, true, name);
      assert.ok(coverage.contentIds.length, name);
      for (const id of coverage.contentIds) assert.ok(rows.some(a => a.contentId === equivalent(id)), name + ' ' + id);
    }
    for (const day of byDay) {
      const items = assignmentsForDay(route, day);
      assert.deepEqual(items, agenda.days[day], name);
      assert.ok(items.length <= MAX_DAILY_CARDS, name);
      const visible = items.filter(a => a.condition !== 'strength');
      assert.ok(visible.length > 0 && visible.some(a => a.role === 'primary'), name + ' day ' + day);
      unique(items.map(a => a.id), name);
      unique(items.map(a => a.title.toLowerCase().replace(/\bla\b/g, '').replace(/\s+/g, ' ').trim()), name);
      for (const a of items) {
        assert.equal(a.scheduledDay, day, name);
        assert.ok(a.title?.trim() && !/undefined|null|SPM Control|Vitality|…|\.\.\./i.test(a.title), name + ' ' + a.title);
        if (a.contentId === 'worksheet:lifestyle:1:main') assert.ok(a.optional && !a.required);
      }
    }
    assert.equal(JSON.stringify(route), before, name);
  }
  assert.deepEqual(covered, new Set(aliases.keys()));
});

test('all 28 days keep their clinical sequence, checkpoints and unique resources', () => {
  for (const { assessmentData:{ route } } of variants) {
    const rows = rowsOf(activeAgenda(route)), name = route.routeId;
    const training = new Set([...route.motives, ...route.supportDomains]);
    const checkpoints = rows.filter(a => a.kind === 'program-checkpoint');
    assert.deepEqual(checkpoints.map(a => a.scheduledDay), [14, 28], name);
    assert.ok(checkpoints.every(a => a.optional && !a.required && a.milestone === a.scheduledDay), name);
    assert.ok(!rows.some(a => a.kind === 'ep-checkpoint' || a.reminder), name);
    if (training.has('erection')) {
      assert.deepEqual(family(rows,'erection').map(a => a.scheduledDay), [1,3,6,9,12,15,18,21,24,27], name);
      assert.deepEqual(family(rows,'erection').map(a => a.erectionLesson), [1,2,3,4,5,6,7,8,9,10], name);
    }
    if (training.has('ejaculation')) {
      assert.deepEqual(family(rows,'ejaculation').map(a => a.scheduledDay), [1,3,5,8,10,12,15,17,19,22,24,26], name);
    }
    for (const key of ['confidence','connection','desire']) {
      const domain = key === 'connection' ? 'wellbeing' : key;
      if (!training.has(domain)) continue;
      const approved = family(Object.values(catalog.routes[domain]).flat(), key)
        .filter(a => key === 'connection' || ![7,14,21,28].includes(a.sourceDay));
      assert.deepEqual(ids(family(rows,key)), ids(approved), name);
    }
    assert.deepEqual(ids(family(rows,'pelvic_lab')), Array.from({length:8}, (_, i) => 'pelvic-lab:session:' + (i+1)), name);
    const strength = family(rows,'pelvic_strength');
    assert.deepEqual(strength.map(a => a.scheduledDay), [2,6,9,13,16,20,23,27], name);
    assert.ok(strength.every(a => a.condition === 'strength' && a.optional && a.pelvicIntent === 'scheduled'), name);
    for (const [key,count] of Object.entries({movement:9, nutrition:10, sleep:18, recovery:7})) {
      assert.equal(family(rows,key).length, count, name + ' ' + key);
    }
    const phases = family(rows,'sensate');
    assert.deepEqual(ids(phases.slice(0,5)), Array.from({length:5}, (_, i) => 'sensate:sf-i-' + (i+1)), name);
    const second = rows.filter(a => ['sensate:sf-focus-2','desire:day:19'].includes(a.contentId));
    assert.equal(second.length, 1, name);
    assert.ok(phases[4].scheduledDay < second[0].scheduledDay, name);
  }
});

test('real shared renderers, Elite presentation and persistence agree on all 6,720 days', () => {
  const { w, start } = renderer();
  const movement = new Map();
  for (const state of variants) {
    const c = start(state), name = state.assessmentData.route.routeId;
    const practices = new Set();
    for (const day of byDay) {
      c.day = day;
      const plan = w.SPM_AGENDA.resolve(c), saved = assignments({ ...state, day });
      assert.ok(plan.ok, name + ' day ' + day + ' ' + plan.code);
      assert.deepEqual(ids(plan.assignments), ids(saved), name + ' day ' + day);
      assert.deepEqual(ids(plan.required), ids(saved.filter(a => a.required)), name);
      for (const a of plan.assignments) {
        if (a.kind === 'worksheet') {
          const exercise = a.lesson?.practice_es;
          assert.ok(exercise && !practices.has(exercise), name + ' repeated exercise ' + a.contentId);
          practices.add(exercise);
        }
        if (a.kind === 'video') assert.ok(w.SPM_VIDEO_LIBRARY.some(v => v.key === a.videoKey), name);
        if (a.kind === 'wellness') assert.equal(a.tip.id, a.tipId, name);
        if (a.family !== 'movement') continue;
        assert.ok(a.tip.image && a.tip.imageAlt && a.tip.steps?.length, name);
        assert.equal(a.tip.day, day, name);
        if (/día \d+/i.test(a.tip.imageAlt)) assert.ok(a.tip.imageAlt.includes('día ' + day + ' '), name);
        assert.ok(!a.required && a.optional, name);
        if (!movement.has(a.tipId)) movement.set(a.tipId, new Set());
        movement.get(a.tipId).add(day);
      }
    }
  }
  assert.equal(movement.size, 9);
  assert.ok(movement.get('mov.02').size > 1 && movement.get('mov.06').size > 1);
});

test('strength eligibility and restrictions respect current answers and stored safety flags', () => {
  const { w, start } = renderer();
  for (const [patch, expected] of [
    [{pf_awareness:'good_control', pf_tension:1},8],
    [{pf_awareness:'unsure'},0],
    [{pf_awareness:'hard_to_relax',pf_tension:4},0],
    [{h_has_condition:true,h_cv:true,h_control_status:'controlled'},8],
    [{h_has_condition:true,h_metabolic:true,h_control_status:'controlled'},8],
    [{s_penile:true},0],
    [{s_cardiac:true},0]
  ]) {
    const state = fixture(63,'erection',patch), c = start(state);
    let strength = 0, awareness = 0;
    for (const day of byDay) {
      c.day = day;
      const shown = w.SPM_AGENDA.resolve(c), server = assignments({ ...state,day });
      assert.ok(shown.ok);
      assert.deepEqual(ids(shown.assignments), ids(server));
      strength += family(server,'pelvic_strength').length;
      awareness += family(server,'pelvic_lab').length;
      for (const a of shown.assignments) {
        assert.equal(w.SPM_DAILY_PRACTICE.restricted(c,a), denied(state,a), a.contentId);
      }
      if (state.safety === 'urgent') assert.ok(server.every(a => denied(state, a)));
    }
    assert.equal(strength, expected);
    assert.equal(awareness, 8);
  }
  const s = fixture(63,'erection',{h_has_condition:true,h_cv:true,h_control_status:'controlled'});
  const cards = family(rowsOf(activeAgenda(s.assessmentData.route)),'movement');
  assert.ok(cards.length === 9 && cards.every(a => denied(s,a)));
});

test('Voluntary intakes and signed records predating shared-lesson consolidation',async()=>{
  const local = await import('../premium-v2/elite/state-policy.mjs');
  const server = await import('../supabase/functions/spm-elite-training/training-policy.mjs');
  const checked = new Set(), optional = new Set();
  for (const s of variants) {
    const route = s.assessmentData.route, original = rowsOf(route), active = rowsOf(activeAgenda(route));
    for(const a of active) if(['connection:day:1','worksheet:lifestyle:1:main'].includes(a.contentId)){
      assert.equal(a.required,false);
      assert.equal(a.optional,true);
      optional.add(a.contentId);
    }
    for (const [legacy,guided] of aliases) {
      if (checked.has(legacy) || !active.some(a=>a.contentId===guided)) continue;
      const a = original.find(a=>a.contentId===legacy);
      if(!a)continue;
      const d = a.scheduledDay;
      const record = {scheduleVersion:a.scheduleVersion,routeVersion:a.routeVersion,
        contentId:a.contentId,contentVersion:a.contentVersion,assignmentId:a.assignmentId,
        scheduledDay:d,activityKind:a.kind,activityStatus:'completed',completed:true};
      const snapshot = {productKey:'elite',scheduleVersion:a.scheduleVersion,revision:1,
        planId:'plan',userId:'user',review:true,state:{...s,day:d,daily:{[d]:{[a.id]:record}}}};
      for(const api of [local,server]){
        assert.equal(api.recordSatisfies(a,record,d),true);
        if(api === server && d === 1){
          const {review,...activeSnapshot}=snapshot;
          assert.deepEqual(api.normalizeSnapshot(activeSnapshot).state.daily[d][a.id],record);
        }
        if(api === local) assert.deepEqual(api.normalizeReviewSnapshot(snapshot).state.daily[d][a.id],record);
        assert.ok(!api.assignments(snapshot.state).some(x=>x.contentId===legacy));
        const changed=structuredClone(snapshot);
        changed.state.daily[d][a.id].assignmentId='other-plan';
        if(api===local)assert.throws(()=>api.normalizeReviewSnapshot(changed),/invalid_record/);
        assert.equal(api.recordSatisfies(a,changed.state.daily[d][a.id],d),false);
      }
      checked.add(legacy);
    }
  }
  assert.equal(optional.size,2);
  assert.equal(checked.size,3);
});
