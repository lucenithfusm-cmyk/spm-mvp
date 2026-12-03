// Verify the archived artwork does not leak into the current published program.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const crypto=require('node:crypto');
const root=path.resolve(__dirname,'..');
const cards=path.join(root,'premium-v2/assets/movement-daily-cards');
const manifest=JSON.parse(fs.readFileSync(path.join(cards,'asset-manifest.json'),'utf8'));
test('all six current Movement cards retain their exact approved bytes',()=>{
 assert.deepEqual(manifest.cards.map(c=>c.day),[2,5,8,11,14,23]);
 const active=fs.readFileSync(path.join(root,'premium-v2/wellness-daily-tip-v1.js'),'utf8');
 for(const c of manifest.cards){
  const bytes=fs.readFileSync(path.join(cards,c.asset));
  assert.equal(bytes.length,c.bytes,c.asset);
  assert.equal(crypto.createHash('sha256').update(bytes).digest('hex'),c.sha256,c.asset);
  assert.ok(active.includes('assets/movement-daily-cards/'+c.asset),c.asset);
 }
});
test('source-only artwork is not in the working tree or referenced by runtime code',()=>{
 assert.equal(fs.existsSync(path.join(cards,'source')),false);
 const archived=["day-02-restyled.png","day-14-corrected-label.png","heart-original-day-label.png","mobility-approved.png","original-circulation.jpg","stairs-approved.png","stairs-portrait-variant.png","standing-break-variant.png","standing-up-approved.png","swimming-approved.png","walking-variant.png"];
 const scan=dir=>{
  for(const entry of fs.readdirSync(dir,{withFileTypes:true})){
   const file=path.join(dir,entry.name);
   if(entry.isDirectory()){scan(file);continue;}
   if(!/\.(?:html|js|mjs|css)$/i.test(file))continue;
   const body=fs.readFileSync(file,'utf8');
   assert.ok(!/movement-daily-cards\/source\//i.test(body),file);
   for(const name of archived)assert.ok(!body.includes(name),file+' references '+name);
  }
 };
 scan(path.join(root,'premium-v2'));
});
