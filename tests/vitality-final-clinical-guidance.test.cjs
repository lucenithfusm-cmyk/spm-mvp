'use strict';
const test=require('node:test');const assert=require('node:assert/strict');
const v=require('../premium-v2/vitality/checkpoint.js');
test('Vitality day-28 closing preserves learning, consistency and clinically indicated consultation',()=>{
 const html=v.closingMarkup();
 for(const token of ['Lo que has aprendido','Cómo continuar','Cuándo consultar','28 días','estímulos','ansiedad de rendimiento','constancia','glucosa','lípidos','testosterona','vasculares','indicación confirmada','casos seleccionados']) assert.ok(html.includes(token),token);
 assert.doesNotMatch(html,/debes tomar|te curarás|garantizamos/);
 assert.equal(v.milestone(14),14);assert.equal(v.milestone(28),28);
});
