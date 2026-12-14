'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const ROOT = path.resolve(__dirname, '..');
const read = file => fs.readFileSync(path.join(ROOT, file), 'utf8');
function scripts(file, key) { const sandbox = { window:{} }; vm.runInNewContext(read(file), sandbox); return Array.from(sandbox.window[key]); }

test('Elite assembles every approved Vitality resource plus all three Control techniques once', () => {
 const vitality = scripts('premium-v2/vitality/modules.js', 'SPM_VITALITY_SCRIPTS').map(file => file.split('?')[0]);
 const elite = scripts('premium-v2/elite/modules.js', 'SPM_ELITE_SCRIPTS').map(file => file.split('?')[0]);
 assert.equal(new Set(elite).size, elite.length, 'one instance of each shared module');
 for (const file of vitality) assert.ok(elite.includes(file), 'approved resource: ' + file);
 for (const file of ['technique-microclips.js', 'ejaculatory-startstop-v2.js', 'ejaculatory-squeeze-v1.js', 'ejaculatory-combined-v1.js', 'ejaculatory-control.js', 'ejaculatory-control-router.js', 'elite/agenda.js', 'elite/adapter.js', 'elite/checkpoint.js']) assert.ok(elite.includes(file), 'Elite resource: ' + file);
 for (const file of elite) assert.ok(fs.existsSync(path.join(ROOT, 'premium-v2', file)), 'module exists: ' + file);
 assert.ok(elite.indexOf('agenda-v2.js') < elite.indexOf('elite/agenda.js'));
 assert.ok(elite.indexOf('elite/agenda.js') < elite.indexOf('daily-practice-v1.js'));
 assert.ok(elite.indexOf('elite/adapter.js') > elite.indexOf('desire-week4-bridge-v1.js'));
 assert.ok(!elite.some(file => /^vitality\//.test(file)));
});

test('Elite manifest identities, 192/512 icons and launch scope separate live from review and other products', () => {
 const live = JSON.parse(read('premium-v2/elite/manifest.webmanifest'));
 const review = JSON.parse(read('premium-v2/elite/review.webmanifest'));
 const vitality = JSON.parse(read('premium-v2/vitality/manifest.webmanifest'));
 assert.equal(new Set([live.id, review.id, vitality.id]).size, 3);
 for (const [manifest, file, mode] of [[live, 'index.html', 'live'], [review, 'review.html', 'review']]) {
  assert.equal(manifest.scope, '/premium-v2/elite/');
  assert.equal(manifest.start_url, '/premium-v2/elite/' + file);
  assert.equal(manifest.display, 'standalone');
  assert.match(read('premium-v2/elite/' + file), new RegExp('data-elite-mode="' + mode + '"'));
  const sizes = new Set();
  for (const icon of manifest.icons) {
   const png = fs.readFileSync(path.join(ROOT, icon.src));
   const [width, height] = icon.sizes.split('x').map(Number);
   assert.equal(png.readUInt32BE(16), width); assert.equal(png.readUInt32BE(20), height); sizes.add(icon.sizes);
  }
  assert.ok(sizes.has('192x192') && sizes.has('512x512'));
 }
});

test('live and review entries expose full report, approved store/share and isolated coach surfaces', () => {
 for (const file of ['index.html', 'review.html']) {
  const html = read('premium-v2/elite/' + file);
  for (const id of ['elite-full-report', 'elite-program', 'elite-coach', 'tienda', 'compartir-spm', 'spm-share-copy', 'spm-share-native']) assert.match(html, new RegExp('id="' + id + '"'));
  assert.match(html, /data-elite-tab="informe"/);
  assert.match(html, /src="\/spm-app\/share-v1.js/);
  assert.doesNotMatch(html, /vitality\/(?:entry|adapter|checkpoint|welcome)\.js/);
 }
 const entry = read('premium-v2/elite/entry.js');
 assert.match(entry, /\/api\/spm-elite-training/);
 assert.doesNotMatch(entry, /wrapRecovery|SPM_VITALITY_CALENDAR|primary:'erection'/);
 assert.match(entry, /review_assessment_required/);
 assert.match(entry, /normalizeReviewSnapshot/);
 assert.doesNotMatch(entry, /length:day\s*-\s*1/);
});

test('Elite worker leaves APIs, resources, other products and origins untouched', async () => {
 const handlers = {}, requests = [];
 const self = { location:{ origin:'https://example.test' }, addEventListener:(key, fn) => { handlers[key] = fn; } };
 vm.runInNewContext(read('premium-v2/elite/sw.js'), { self, URL, Response, fetch:request => { requests.push(request.url); return Promise.reject(Error('offline')); } });
 for (const item of [
  { url:'https://example.test/api/spm-elite-training', method:'POST', mode:'same-origin' },
  { url:'https://example.test/api/spm-elite-assessment', method:'POST', mode:'same-origin' },
  { url:'https://example.test/premium-v2/vitality/index.html', method:'GET', mode:'navigate' },
  { url:'https://example.test/premium-v2/live.html', method:'GET', mode:'navigate' },
  { url:'https://example.test/premium-v2/elite/entry.js', method:'GET', mode:'cors' },
  { url:'https://other.test/premium-v2/elite/index.html', method:'GET', mode:'navigate' }
 ]) {
  let handled = false; handlers.fetch({ request:item, respondWith:() => { handled = true; } }); assert.equal(handled, false, item.url);
 }
 let pending;
 handlers.fetch({ request:{ url:'https://example.test/premium-v2/elite/review.html', method:'GET', mode:'navigate' }, respondWith:value => { pending = value; } });
 const result = await pending;
 assert.equal(result.status, 503); assert.equal(result.headers.get('cache-control'), 'no-store');
 assert.match(await result.text(), /Volvamos a conectar/); assert.equal(requests.length, 1);
 assert.doesNotMatch(read('premium-v2/elite/sw.js'), /caches\.(?:open|put|match)/);
});
