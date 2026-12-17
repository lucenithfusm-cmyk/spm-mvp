'use strict';
const test=require('node:test');const assert=require('node:assert/strict');
const v=require('../premium-v2/vitality/checkpoint.js');
test('Vitality day-28 closing preserves learning, consistency and medically indicated consultation',()=>{
 const html=v.closingMarkup();
 for(const token of ['Lo que has aprendido','Cómo continuar','Cuándo consultar','28 días','estímulos','ansiedad de rendimiento','constancia','glucosa','lípidos','testosterona','vasculares','indicación confirmada','casos seleccionados']) assert.ok(html.includes(token),token);
 assert.doesNotMatch(html,/debes tomar|te curarás|garantizamos/);
 assert.equal(v.milestone(14),14);assert.equal(v.milestone(28),28);
 assert.equal(v.report({},28),'');
 assert.equal(v.report({},28,false),'');
 const completed=v.report({},28,true);
 assert.match(completed,/data-vitality-final-guidance/);
 assert.ok(completed.includes(html));
 assert.doesNotMatch(v.historyReport({},28),/data-vitality-final-guidance/);
 assert.doesNotMatch(v.report({},14),/data-vitality-final-guidance/);
});
