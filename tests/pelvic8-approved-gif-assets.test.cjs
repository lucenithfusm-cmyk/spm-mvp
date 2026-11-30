const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const root=path.resolve(__dirname,'..');
const assets=[["welcome","65e62f3f8611cd34cd6daf6af46236115af12e50",553613],["prepare","46e8b8dabcc16eff8866d2beebbb1a720ee87ea2",659697],["check","800a23ce7470b338578be90e72c2e560e5c65041",603797],["stop","ced646d17c79d9bd539dc45fa2ae4d0ce32d2969",582837],["day24-main","65dce362edbae54c52b2f37b61582673a4acbb5e",579388],["day24-locate","36e296bd40f3add5da2569d9a8e408305b8dc4a0",539373],["day24-breathe","9d57c88cbd716875a496481f7de98523eef86a8e",608318],["day24-release","e220371d5795dbec6d4c41f5c74866908dc72821",569727],["day26-main","8a9234fba199a851685667cbec3f7b98455dde09",653793],["day26-support","893e1b0aef16c1baffc83c54e4129708d3ddd74d",656004],["day26-breathe","f64385338a8bb5ffc3afe733c98e214079d232e1",684847],["day26-tension","76abf90ef9fbcb43bc48ae2f69221458813ea2c7",789296],["day26-explore","b367b939f21961c72ea156222a9fc83faeb178dd",684317]];
test('all 13 approved Pelvic Floor Lab GIFs keep their original Git blob identity in source and deploy',()=>{
 const js=fs.readFileSync(path.join(root,'premium-v2/pelvic-floor-lab/session-v3.js'),'utf8');
 for(const [key,sha,size] of assets){
  const name='spm-pf-'+key+'.gif';
  assert.ok(js.includes('assets/'+name),name+' must be referenced');
  for(const dir of ['labs/pelvic-floor/public/assets','premium-v2/pelvic-floor-lab/assets']){
   const bytes=fs.readFileSync(path.join(root,dir,name));
   assert.equal(bytes.length,size,name+' byte length');
   assert.match(bytes.subarray(0,6).toString('ascii'),/^GIF8[79]a$/);
   assert.equal(crypto.createHash('sha1').update('blob '+bytes.length+'\0').update(bytes).digest('hex'),sha,name+' original bytes');
  }
 }
});
