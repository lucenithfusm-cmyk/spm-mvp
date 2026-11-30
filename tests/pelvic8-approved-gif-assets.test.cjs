const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const root=path.resolve(__dirname,'..');
const assets=[["prepare","46e8b8dabcc16eff8866d2beebbb1a720ee87ea2",659697],["check","800a23ce7470b338578be90e72c2e560e5c65041",603797],["stop","ced646d17c79d9bd539dc45fa2ae4d0ce32d2969",582837],["day24-main","65dce362edbae54c52b2f37b61582673a4acbb5e",579388],["day24-locate","36e296bd40f3add5da2569d9a8e408305b8dc4a0",539373],["day24-breathe","9d57c88cbd716875a496481f7de98523eef86a8e",608318],["day24-release","e220371d5795dbec6d4c41f5c74866908dc72821",569727],["day26-main","cb0121d42ab9de8deca420d6c32ad767d3aecd1b",345614],["day26-support","6051f2ca3416d8da87266785a6223f4ac03c0e47",367277],["day26-breathe","19a0757ee4dda8ffd904d84a6379b14553bb8d27",370468],["day26-tension","d00db9da3a5410ff4cf06f2a520c7e3123035c67",357168],["day26-explore","33a9361d86bab94cf02828534f7c4acfa59732ca",245283]];
test('all 12 approved Pelvic Floor Lab GIFs keep their original Git blob identity in source and deploy',()=>{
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
