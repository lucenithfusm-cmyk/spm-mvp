const {test,before}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {JSDOM,VirtualConsole}=require('jsdom');
const {build}=require('../labs/breathing/node_modules/esbuild');
const root=path.resolve(__dirname,'../labs/breathing');let bundle;
before(async()=>{
 const result=await build({stdin:{contents:"import React from 'react';import {createRoot} from 'react-dom/client';import {FinalDeviceDemo} from './src/components/breath/FinalDeviceDemo';import {FINAL_DEMO_SCENES,FINAL_TRANSCRIPT} from './src/lib/final-demo-scenes';window.__scenes=FINAL_DEMO_SCENES;window.__transcript=FINAL_TRANSCRIPT;window.__act=React.act;window.IS_REACT_ACT_ENVIRONMENT=true;window.__root=createRoot(document.getElementById('root'));window.__mount=()=>window.__root.render(React.createElement(FinalDeviceDemo));",resolveDir:root,loader:'tsx'},bundle:true,write:false,format:'iife',platform:'browser',jsx:'automatic',alias:{'@':path.join(root,'src')},define:{'process.env.NODE_ENV':'"test"'}});bundle=result.outputFiles[0].text;
});
async function setup({missing=false}={}){
 const errors=[],console=new VirtualConsole();console.on('jsdomError',e=>errors.push(e.message));
 const dom=new JSDOM('<div id="root"></div>',{url:'https://spm.test/premium-v2/breathing-lab/index.html',runScripts:'outside-only',pretendToBeVisual:true,virtualConsole:console}),w=dom.window,calls=[];let canceled=0,plays=0,reject=false;
 w.MessageChannel=class{constructor(){this.port1={onmessage:null};this.port2={postMessage:data=>setImmediate(()=>this.port1.onmessage?.({data}))};}};
 w.HTMLMediaElement.prototype.pause=function(){};w.HTMLMediaElement.prototype.load=function(){};
 w.HTMLMediaElement.prototype.play=function(){plays++;return reject?Promise.reject(Error('blocked')):Promise.resolve();};
 if(!missing){w.SpeechSynthesisUtterance=class{constructor(text){this.text=text;this.voice=null;}};w.speechSynthesis={getVoices:()=>[],addEventListener(){},speak(u){calls.push(u);u.onstart?.();},cancel(){canceled++;},resume(){},paused:false};}
 w.eval(fs.readFileSync(path.resolve(root,'../../premium-v2/device-voice-v1.js'),'utf8'));w.eval(bundle);
 const act=async fn=>w.__act(fn);await act(()=>w.__mount());
 return{w,calls,errors,act,get canceled(){return canceled;},get plays(){return plays;},reject(value){reject=value;},async close(){await act(()=>w.__root.unmount());w.close();}};
}
const figure=h=>h.w.document.querySelector('figure');
test('original breathing video uses its native audio and readable transcript, with no autoplay or synthesis',async()=>{const h=await setup();try{const v=figure(h).querySelector('video');assert.match(v.getAttribute('src'),/SPM_Respiracion_Lenny_Audio_Corregido\.mp4/);assert.equal(v.muted,false);assert.equal(v.controls,true);assert.equal(h.calls.length,0);assert.equal(h.plays,0);assert.ok(figure(h).textContent.includes(h.w.__transcript));await h.act(()=>v.dispatchEvent(new h.w.Event('play')));assert.equal(h.calls.length,0);assert.deepEqual(h.errors,[]);}finally{await h.close();}});
test('media error permits retry and preserves text without a synthesized fallback',async()=>{const h=await setup({missing:true});try{const v=figure(h).querySelector('video');await h.act(()=>v.dispatchEvent(new h.w.Event('error')));assert.match(figure(h).textContent,/No se pudo cargar el video/);const b=[...figure(h).querySelectorAll('button')].find(n=>n.textContent==='Reintentar video');assert.ok(b);await h.act(()=>b.click());assert.doesNotMatch(figure(h).textContent,/No se pudo cargar el video/);assert.ok(figure(h).textContent.includes(h.w.__transcript));assert.equal(h.calls.length,0);}finally{await h.close();}});
