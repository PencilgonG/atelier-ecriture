/* Service worker de l'Atelier d'écriture : fonctionnement hors ligne et mises à jour. */
const VERSION='202612181745';
const SHELL='atelier-shell-'+VERSION, GL='atelier-grammalecte-v1';
const CORE=['./','index.html','manifest.webmanifest','gl-worker.js','regles.js','contexte.js','analyse.js','neurone.js','studio.js','studio.css','icons/icon-192.png','icons/icon-512.png','icons/apple-touch-icon.png','icons/favicon.png','fonts/cormorant-garamond-latin-600-normal.woff2','fonts/dancing-script-latin-600-normal.woff2','fonts/dm-sans-latin-400-normal.woff2','fonts/dm-sans-latin-500-normal.woff2','fonts/dm-sans-latin-600-normal.woff2','fonts/dm-sans-latin-700-normal.woff2','fonts/dm-sans-latin-800-normal.woff2','fonts/eb-garamond-latin-400-italic.woff2','fonts/eb-garamond-latin-400-normal.woff2','fonts/eb-garamond-latin-600-normal.woff2','fonts/literata-latin-400-italic.woff2','fonts/literata-latin-400-normal.woff2','fonts/literata-latin-600-normal.woff2','fonts/literata-latin-700-normal.woff2','fonts/lora-latin-400-italic.woff2','fonts/lora-latin-400-normal.woff2','fonts/lora-latin-600-normal.woff2'];
/* anciens fichiers lourds remplacés : on libère la place */
const PERIMES=['data/neurone-1.onnx'];
/* cache:'reload' : toujours les fichiers du site, jamais une copie gardée par le navigateur (sinon : nouvelle page, anciennes règles) */
self.addEventListener('install',e=>{e.waitUntil(caches.open(SHELL).then(c=>c.addAll(CORE.map(u=>new Request(u,{cache:'reload'})))))});
self.addEventListener('activate',e=>{e.waitUntil((async()=>{for(const k of await caches.keys())if(k.startsWith('atelier-shell-')&&k!==SHELL)await caches.delete(k);for(const f of PERIMES)await(await caches.open(GL)).delete(new URL(f,location).href);await self.clients.claim()})())});
self.addEventListener('message',e=>{if(e.data==='skip')self.skipWaiting()});
self.addEventListener('fetch',e=>{
  const u=new URL(e.request.url);if(e.request.method!=='GET'||u.origin!==location.origin)return;
  const gl=/\/(grammalecte|data|vendor)\//.test(u.pathname);
  e.respondWith((async()=>{
    const c=await caches.open(gl?GL:SHELL);const hit=await c.match(e.request,{ignoreSearch:true});
    if(hit)return hit;
    try{const r=await fetch(e.request);if(r.ok)c.put(e.request,r.clone());return r}
    catch(err){if(e.request.mode==='navigate'){const s=await caches.open(SHELL);return(await s.match('index.html'))||Response.error()}throw err}
  })());
});
