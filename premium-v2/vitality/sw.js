/* Vitality owns only its own scope. No clinical or account data are cached. */
'use strict';
const fallback='<!doctype html><html lang="es"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="theme-color" content="#10372f"><title>SPM Vitality</title><style>body{margin:0;padding:40px 24px;background:#10342f;color:#f1f5ee;font:16px/1.6 system-ui}main{max-width:440px;margin:15vh auto}h1{color:#e3c68d}button{border:0;border-radius:12px;background:#dec38c;color:#12362e;padding:14px 24px;font:700 16px system-ui}</style><main><h1>SPM Vitality</h1><h2>Volvamos a conectar</h2><p>Conéctate a Internet para recuperar tu entrenamiento y continuar donde lo dejaste.</p><button onclick="location.reload()">Volver a intentar</button></main></html>';
self.addEventListener('install',event=>event.waitUntil(self.skipWaiting()));
self.addEventListener('activate',event=>event.waitUntil(self.clients.claim()));
self.addEventListener('fetch',event=>{
 const url=new URL(event.request.url);
 if(event.request.mode!=='navigate'||url.origin!==self.location.origin||!url.pathname.startsWith('/premium-v2/vitality/'))return;
 event.respondWith(fetch(event.request).catch(()=>new Response(fallback,{status:503,headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'}})));
});
