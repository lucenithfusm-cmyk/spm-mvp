/* Online-first; this worker only handles the public app entry shells.
 * Never caches account, assessment, payment, or clinical resources.
 * No CacheStorage, IndexedDB, prefetch, or cross-origin requests. */
'use strict';
const paths=new Set(['/spm-app/','/spm-app/index.html','/spm-app/preview.html']);
self.addEventListener('install',e=>e.waitUntil(self.skipWaiting()));
self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()));
self.addEventListener('fetch',e=>{
 const req=e.request,url=new URL(req.url);
 if(req.method!=='GET'||req.mode!=='navigate'||url.origin!==self.location.origin||!paths.has(url.pathname))return;
 e.respondWith(fetch(req,{cache:'no-store'}).catch(()=>new Response('<!doctype html><html lang="es"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>SPM</title><style>body{background:#10372f;color:#f5f5ee;font:17px/1.6 system-ui;padding:24px}a{color:#dec38c}</style><h1>SPM</h1><p>Necesitas conexión para abrir tu programa. Cuando vuelvas a tener internet, inténtalo de nuevo.</p><a href="'+url.pathname+'">Reintentar</a></html>',{status:503,headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'}})));
});