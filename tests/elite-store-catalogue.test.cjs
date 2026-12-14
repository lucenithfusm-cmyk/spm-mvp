'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const { JSDOM } = require('jsdom');
const catalogue = require('../spm-app/catalogue-v1.js');
const source = fs.readFileSync(require.resolve('../spm-app/store-v1.js'), 'utf8');

function store(t, { demo = false, vitalityReview = false } = {}) {
  const dom = new JSDOM('<!doctype html><html><body><section id="tienda"><div id="spm-store-grid"></div></section><dialog id="spm-product-dialog"><button id="spm-close-product"></button><div id="spm-product-body"></div></dialog></body></html>', { url:'https://spm-premium-staging.vercel.app/spm-app/' });
  const { window } = dom, document = window.document, destinations = [];
  if (demo) document.body.dataset.mode = 'demo';
  if (vitalityReview) document.documentElement.dataset.vitalityMode = 'review';
  const dialog = document.getElementById('spm-product-dialog');
  dialog.showModal = () => { dialog.open = true; };
  dialog.close = () => { dialog.open = false; };
  window.SPM_CATALOGUE = catalogue;
  vm.runInNewContext(source, { window, document, location:{ assign:url => destinations.push(url) } });
  t.after(() => window.close());
  return { document, dialog, destinations, button:key => document.querySelector(`[data-product="${key}"]`) };
}

test('Elite has the approved price and free evaluation; all other catalogue entries stay unchanged', () => {
  assert.ok(Object.isFrozen(catalogue) && catalogue.every(Object.isFrozen));
  assert.deepEqual(catalogue.find(product => product.key === 'elite'), { key:'elite', name:'SPM Elite', price:193000, tag:'Bienestar sexual integral', status:'Evaluación inicial gratuita', icon:'crown' });
  assert.deepEqual(catalogue.filter(product => product.key !== 'elite'), [
    { key:'control', name:'SPM Control', price:129000, tag:'Entrenamiento del control eyaculatorio', status:'Precio de lanzamiento', icon:'target' },
    { key:'vitality', name:'SPM Vitality', price:109000, tag:'Deseo, erección y firmeza', status:'Precio de lanzamiento', icon:'activity' },
    { key:'nutrition', name:'SPM Nutrition', price:29900, tag:'40 recetas · menú de 28 días', status:'Ebook', icon:'book' }
  ]);
});

test('Elite starts the free evaluation from every store mode without opening the unavailable product dialog', t => {
  for (const mode of [{}, { demo:true }, { vitalityReview:true }]) {
    const page = store(t, mode), button = page.button('elite'), card = button.closest('.store-card');
    assert.equal(button.textContent, 'Hacer mi evaluación gratuita →');
    assert.equal(card.querySelector('.store-price').textContent, '$193.000 COP');
    assert.equal(card.querySelector('small').textContent, 'Evaluación inicial gratuita');
    button.click();
    assert.deepEqual(page.destinations, ['/premium-v2/elite/evaluacion.html']);
    assert.equal(page.dialog.open, false);
    assert.equal(page.document.getElementById('spm-product-body').textContent, '');
  }
});

test('Control, Vitality and Nutrition keep their existing store actions in live and review modes', t => {
  for (const mode of [{}, { demo:true }, { vitalityReview:true }]) {
    for (const key of ['control', 'vitality', 'nutrition']) {
      const page = store(t, mode), button = page.button(key);
      assert.equal(button.textContent, 'Conocer producto →');
      button.click();
      if (key === 'vitality' && !mode.demo && !mode.vitalityReview) {
        assert.deepEqual(page.destinations, ['/vitality/']);
        assert.equal(page.dialog.open, false);
        continue;
      }
      assert.deepEqual(page.destinations, []);
      assert.equal(page.dialog.open, true);
      const body = page.document.getElementById('spm-product-body');
      assert.equal(body.querySelector('h2').textContent, catalogue.find(product => product.key === key).name);
      assert.equal(body.querySelector('.fine').textContent, key === 'nutrition' ? 'La entrega directa de nuestra tienda está en preparación.' : 'La compra real no está habilitada en esta versión.');
      assert.equal(body.querySelector('a')?.getAttribute('href'), key === 'control' && mode.demo ? '/premium-v2/spm-control-review.html?dia=1' : undefined);
      page.document.getElementById('spm-close-product').click();
      assert.equal(page.dialog.open, false);
    }
  }
});
