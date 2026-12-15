'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const v=require('../premium-v2/vitality/checkpoint.js');

test('final clinical guidance is exclusive to the scheduled day-28 checkpoint',()=>{
 for(const day of [1,2,7,13,14,21,27]){
  const h=v.historyReport({},day);
  assert.doesNotMatch(h,/data-vitality-final-guidance/);
  assert.doesNotMatch(h,/Cuándo consultar/);
 }
 const day14=v.report({},14,false);
 assert.doesNotMatch(day14,/data-vitality-final-guidance/);
 const day28=v.report({},28,false);
 assert.match(day28,/data-vitality-final-guidance/);
 assert.match(day28,/Lo que has aprendido/);
 assert.match(day28,/Cómo continuar/);
 assert.match(day28,/Cuándo consultar/);
 assert.doesNotMatch(v.historyReport({},28),/data-vitality-final-guidance/,
  'The library must retain evolution but never reproduce the final checkpoint guidance');
 assert.equal(v.milestone(27),null);
 assert.equal(v.milestone(28),28);
});
