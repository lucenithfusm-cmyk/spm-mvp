const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..');
test('segmented Pelvic Lab is retained by the Vite public asset copy',()=>{
 for(const name of ['session-content-20261129.js','session-v3.html','session-v3.js','session-v3.css']){
  const source=fs.readFileSync(path.join(root,'labs/pelvic-floor/public',name));
  const output=fs.readFileSync(path.join(root,'premium-v2/pelvic-floor-lab',name));
  assert.deepEqual(output,source,name);
 }
});
