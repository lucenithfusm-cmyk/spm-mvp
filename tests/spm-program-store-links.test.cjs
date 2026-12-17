'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const fs=require('node:fs');
const path=require('node:path');
const read=p=>fs.readFileSync(path.resolve(__dirname,'..',p),'utf8');
const store=read('spm-app/store-v1.js');
const products=require('../spm-app/catalogue-v1.js');
const links={
 nutrition:'https://spmdigitalwellness.lovable.app/catalogo/nutrition',
 control:'https://spm-control.q4wk2zg4g2.chatgpt.site/',
 vitality:'https://spm-vitality.q4wk2zg4g2.chatgpt.site/',
 elite:'https://spm-premium-staging.vercel.app/premium-v2/elite/evaluacion.html'
};
const entries={control:'control.html',vitality:'vitality/index.html',elite:'elite/index.html'};
for(const [owner,entry] of Object.entries(entries)){
 test('Live '+owner+' store connects the other programs and Nutrition to their approved public entries',()=>{
  const html=read('premium-v2/'+entry);
  assert.match(html,/src="\/spm-app\/store-v1\.js/);
  const dataset={};
  for(const [,k,v] of html.match(/<html[^>]*>/)[0].matchAll(/data-([a-z-]+)="([^"]+)"/g)){
   dataset[k.replace(/-([a-z])/g,(_,c)=>c.toUpperCase())]=v;
  }
  const urls=[];
  let click,modals=0;
  const els={'spm-store-grid':{addEventListener:(type,fn)=>{if(type==='click')click=fn}},
   'spm-product-dialog':{showModal:()=>modals++},'spm-product-body':{},'spm-close-product':{}};
  vm.runInNewContext(store,{document:{documentElement:{dataset},body:{dataset:{mode:'entry'}},getElementById:id=>els[id]},
   location:{assign:url=>urls.push(url)},window:{SPM_CATALOGUE:products}});
  const select=product=>click({target:{closest:()=>({dataset:{product}})}});
  for(const [key,url] of Object.entries(links)){
   if(key===owner)continue;
   select(key);
   assert.deepEqual(urls.splice(0),[url]);
  }
  assert.equal(modals,0);
 });
}
