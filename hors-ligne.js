// Seulement le formulaire public. Les modèles, les requêtes API et les vocaux restent hors du cache.
importScripts('src/boite.js');
const base = self.registration.scope;
const cacheVillage = 'woote-village-v7-' + base;
const fichiers = ['village.html','village.css?v=20261226envois','theme.css','medias/commune-mobile.webp',
  'src/village.js?v=20261226envois','src/theme.js','src/reveil.js','src/boite.js','src/suivis.js','src/terrain.js','src/tri.js','src/villages.js',
  'polices/display.woff2','polices/text.woff2','polices/text-ext.woff2','polices/display-ext.woff2'];
if (!self.location.search) fichiers.push('src/registre.js?v=20261218leger','src/source.js?v=20261218leger');
function cle(url) {
  const u = new URL(url,base);
  if (u.pathname.endsWith('/village.html')) u.search = '';
  return u.href;
}
const urls = new Set(fichiers.map(cle));
self.addEventListener('install', e => e.waitUntil((async()=>{
  const cache = await caches.open(cacheVillage);
  await Promise.allSettled(fichiers.map(async fichier=>{
    const url = new URL(fichier,base);
    const r = await fetch(url,{cache:'force-cache'});
    if (r.ok && !r.redirected) await cache.put(cle(url),r);
  }));
  await self.skipWaiting();
})()));
self.addEventListener('activate', e => e.waitUntil((async()=>{
  await Promise.all(['v2','v3','v4','v5','v6'].map(v=>caches.delete('woote-village-'+v+'-'+base)));
  await self.clients.claim();
})()));
// Android réveille ce script quand le réseau revient, même si la page est fermée.
// Une erreur ici demande au téléphone de réessayer plus tard.
self.addEventListener('sync', e => {
  if (e.tag === 'woote-envois') e.waitUntil(self.wooteBoite.vider().then(restants => {
    if (restants) throw new Error('Des signalements attendent encore le réseau.');
  }));
});
self.addEventListener('fetch', e=>{
  const url = cle(e.request.url);
  if (e.request.method !== 'GET' || !urls.has(url)) return;
  e.respondWith((async()=>{
    const cache = await caches.open(cacheVillage);
    try {
      const r = await fetch(e.request);
      if (r.ok && !r.redirected) await cache.put(url,r.clone()).catch(()=>{});
      return r;
    } catch { return (await cache.match(url)) || Response.error(); }
  })());
});
