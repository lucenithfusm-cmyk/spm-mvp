'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const v=require('../premium-v2/vitality/checkpoint.js');

test('final clinical guidance is exclusive to the scheduled day-28 checkpoint',()=>{
 for(let day=1;day<=28;day++){
  const h=v.historyReport({},day);
  assert.doesNotMatch(h,/data-vitality-final-guidance/);
  assert.doesNotMatch(h,/Cuándo consultar/);
 }
 const day14=v.report({},14,false);
 assert.doesNotMatch(day14,/data-vitality-final-guidance/);
 for(const status of [undefined,false,'true',1,null])assert.equal(v.report({},28,status),'');
 assert.doesNotMatch(v.report({},28,true,{history:true}),/data-vitality-final-guidance|Cuándo consultar|Felicitaciones/);
 const day28=v.report({},28,true);
 assert.match(day28,/data-vitality-final-guidance/);
 assert.match(day28,/Lo que has aprendido/);
 assert.match(day28,/Cómo continuar/);
 assert.match(day28,/Cuándo consultar/);
 assert.doesNotMatch(v.historyReport({},28),/data-vitality-final-guidance/,
  'The library must retain evolution but never reproduce the final checkpoint guidance');
 assert.equal(v.milestone(27),14,'day 27 still allows the postponed intermediate review');
 assert.match(v.report({},27,true),/mitad de tu recorrido/);
 assert.doesNotMatch(v.report({},27,true),/data-vitality-final-guidance|Cuándo consultar|Felicitaciones/);
 assert.equal(v.milestone(28),28);
});
