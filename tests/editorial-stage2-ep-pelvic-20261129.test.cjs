const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const root=path.resolve(__dirname,'..'),read=p=>fs.readFileSync(path.join(root,p),'utf8');
test('approved EP wording replaces the contradictory disclaimer and retains safety',()=>{
 const c=read('premium-v2/ejaculatory-combined-v1.js'),s=read('premium-v2/ejaculatory-squeeze-v1.js');
 const approved='Cada práctica te permite reconocer mejor tu nivel de excitación y desarrollar las habilidades necesarias para regular tu respuesta sexual. La constancia favorece la consolidación de este aprendizaje.';
 assert.ok(c.split(approved).length>=3);assert.ok(!c.includes('el avance no es lineal ni está garantizado'));
 assert.ok(s.includes('La compresión nunca debe causar dolor'));assert.ok(c.includes('Si contraer aumenta la urgencia'));assert.ok(c.includes('No intentes detener a la fuerza una eyaculación inevitable'));
});
test('first Pelvic Lab guide uses approved moving illustration and matching words',()=>{
 const box={window:{}};vm.runInNewContext(read('premium-v2/pelvic-floor-lab/session-content-20261129.js'),box);
 const p=box.window.SPM_PELVIC8_CONTENT,w=p.activities.find(x=>x.id==='welcome');assert.equal(p.activities.length,18);assert.equal(p.sessions[0].items[0],'welcome');assert.equal(w.visual,'approved-welcome');
 for(const word of ['respaldo','muslos','glúteos','hombros','abdomen','sin contraer','Siguiente'])assert.ok(w.trainer.includes(word),word);
 assert.match(read('premium-v2/pelvic-floor-lab/session-v3.js'),/assets\/spm-pf-welcome\.gif/);
 for(const n of ['session-content-20261129.js','session-v3.js','session-v3.html'])assert.equal(read('premium-v2/pelvic-floor-lab/'+n),read('labs/pelvic-floor/public/'+n));
});
