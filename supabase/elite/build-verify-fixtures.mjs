// Generates the rollback fixture from the production assessment/training policy.
// No database, Auth, payment or network API is used by this script.
import fs from 'node:fs';
import assert from 'node:assert/strict';
import questions from '../../premium-v2/vitality/question-catalog.mjs';
import assessment from '../../premium-v2/vitality/assessment-policy.mjs';
import { initialState, normalizeSnapshot, VERSION } from '../functions/spm-elite-training/training-policy.mjs';

const motives = ['erection', 'ejaculation', 'desire', 'confidence'];
const answers = {};
for (const q of assessment.queue(questions, motives)) {
  if (!assessment.visible(q, answers)) continue;
  answers[q.id] = q.type === 'boolean' ? false : q.type === 'scale5' ? 5 : q.type === 'scale5_reverse' ? 1 : q.type === 'text' ? 'Synthetic rollback fixture' :
    ({ duration: '3_12m', e_solo_partner: 'same', ej_pattern: 'variable', pf_awareness: 'good_control' })[q.id] || q.options[0].value;
}
Object.assign(answers, { e_firm: 3, e_maint: 3, ej_control: 2, ej_sat: 2, d_desire: 3, c_conf: 3, c_fail: 4 });
assert.deepEqual(assessment.missing(questions, motives, answers), []);
const assessmentId = 'e17e0000-0000-4000-8000-000000000001';
const seed = initialState({ assessmentId, motives, answers });
const urgent = initialState({ assessmentId, motives, answers: { ...answers, s_cardiac: true } });
assert.deepEqual(urgent.assessmentData.route, seed.assessmentData.route, 'Urgent patch must not change lesson identities');
const urgentPatch = { answers: urgent.answers, profile: urgent.assessmentData.profile, safety: urgent.safety, flags: urgent.flags };
for (const state of [seed, urgent]) {
  const snapshot = { productKey: 'elite', scheduleVersion: VERSION, userId: 'fixture-user', planId: 'fixture-plan', revision: 0, state };
  assert.deepEqual(normalizeSnapshot(snapshot, new Date('2026-12-13T15:00:00Z')).state, state);
}
const marker = /  -- BEGIN GENERATED ELITE SEED\n[\s\S]*?  -- END GENERATED ELITE SEED/;
const generated = '  -- BEGIN GENERATED ELITE SEED\n' +
  '  fixture_seed jsonb := $elite_seed$' + JSON.stringify(seed) + '$elite_seed$::jsonb;\n' +
  '  urgent_patch jsonb := $elite_urgent$' + JSON.stringify(urgentPatch) + '$elite_urgent$::jsonb;\n' +
  '  -- END GENERATED ELITE SEED';
const url = new URL('./verify-rollback.sql', import.meta.url);
let sql = fs.readFileSync(url, 'utf8');
assert.ok(marker.test(sql), 'Generated seed markers must exist');
if (process.argv.includes('--check')) assert.equal(sql.match(marker)[0], generated, 'Regenerate SQL fixture after changing catalog or policies');
else { sql = sql.replace(marker, generated); fs.writeFileSync(url, sql); }
for (const path of ['./verify-rollback.sql', './verify-admin-rollback.sql']) {
  const source = fs.readFileSync(new URL(path, import.meta.url), 'utf8');
  const statements = source.replace(/^\s*--.*$/gm, '').trim();
  assert.match(statements, /^BEGIN;/);
  assert.match(statements, /ROLLBACK;$/);
  assert.doesNotMatch(statements, /(?:^|\n)\s*COMMIT\s*;/i);
  assert.match(statements, /DO \$elite(?:_admin)?_verify\$/);
  assert.ok(!source.includes('http_post(') && !source.includes('net.http'), 'Rollback SQL must not call external services');
}
const record = { id: assessmentId, version: 'spm-elite-assessment-v1', ...seed.assessmentData, trainingSeed: seed };
assert.ok(Buffer.byteLength(JSON.stringify(record)) < 1048576, 'Real seed must fit the SQL assessment cap');
console.log(JSON.stringify({ status: 'passed', action: process.argv.includes('--check') ? 'checked' : 'generated', questions: questions.length,
  selectedQuestions: Object.keys(answers).length, routeDays: Object.keys(seed.assessmentData.route.days).length,
  routeVersion: seed.assessmentData.route.routeVersion, seedBytes: Buffer.byteLength(JSON.stringify(seed)), sqlBytes: Buffer.byteLength(sql), externalCalls: 0 }));
