// Uniquement les ressources publiques du formulaire, jamais les demandes ou les clés.
const cacheVillage = 'woote-village-v2-' + self.registration.scope;
const urls = ['village.html','village.css','theme.css','medias/attente.jpg','medias/satellite.jpg','src/village.js','src/theme.js',
  'src/terrain.js','src/tri.js','src/villages.js','src/registre.js','src/source.js','src/assistant.js','src/transcription.js','src/qualite-voix.js',
  'polices/display.woff2','polices/text.woff2','polices/text-ext.woff2','polices/display-ext.woff2']
  .filter(p=> !self.location.search || !['src/registre.js','src/source.js','src/assistant.js','src/transcription.js','src/qualite-voix.js'].includes(p))
  .map(p=>new URL(p,self.registration.scope).href);
self.addEventListener('install', e => e.waitUntil((async()=>{
  const cache = await caches.open(cacheVillage);
  await Promise.allSettled(urls.map(url => cache.add(url)));
  await self.skipWaiting();
})()));
self.addEventListener('activate', e=>e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', e=>{
  const url = new URL(e.request.url);
  url.search = '';
  if (e.request.method !== 'GET' || !urls.includes(url.href)) return;
  e.respondWith((async()=>{
    const cache = await caches.open(cacheVillage);
    try {
      const r = await fetch(e.request);
      if (r.ok && !r.redirected) await cache.put(url.href,r.clone()).catch(()=>{});
      return r;
    } catch { return (await cache.match(url.href)) || Response.error(); }
  })());
});
