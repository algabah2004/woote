// Seulement le formulaire public. Les modèles, les requêtes API et les vocaux restent hors du cache.
importScripts('src/boite.js');
// L'empreinte des fichiers ci-dessous : « npm test » donne les nouvelles valeurs quand l'un d'eux change.
const EMPREINTE = 'dc46b4e36f14';
const EMPREINTE_DEMO = 'cc5956bd9105'; // registre.js et source.js, seulement sur GitHub Pages
const base = self.registration.scope;
const cacheVillage = 'woote-village-' + EMPREINTE + EMPREINTE_DEMO + '-' + base;
const fichiers = ['village.html','village.css?v=20261226envois','theme.css','medias/commune-mobile.webp',
  'src/village.js?v=20261226envois','src/theme.js','src/reveil.js','src/boite.js','src/suivis.js','src/dessins.js','src/terrain.js','src/tri.js','src/villages.js',
  // Les polices « ext » (ŋ, ɗ, ɓ) ne sont pas chargées d'avance : hors réseau, celle du téléphone les remplace.
  'polices/display.woff2','polices/text.woff2'];
const serveur = !!self.location.search;
const verifies = [...fichiers];
if (!serveur) fichiers.push('src/registre.js?v=20261226suivi','src/source.js?v=20261226suivi');
function cle(url) {
  const u = new URL(url,base);
  if (u.pathname.endsWith('/village.html')) u.search = '';
  return u.href;
}
const urls = new Set(fichiers.map(cle));
async function charger(cache) {
  const recus = await Promise.all(fichiers.map(async fichier=>{
    const r = await fetch(new URL(fichier,base),{cache});
    if (!r.ok || r.redirected) throw new Error('Fichier indisponible : ' + fichier);
    return [fichier,r];
  }));
  return new Map(recus);
}
async function conforme(recus) {
  const morceaux = [];
  for (const fichier of verifies) {
    const r = recus.get(fichier).clone();
    // Le serveur ajoute ces lignes à la page : elles ne font pas partie du fichier.
    morceaux.push(fichier.split('?')[0], fichier === 'village.html'
      ? (await r.text()).replace(/\n<meta name="woote-(?:serveur|jury)" content="1">/g,'') : await r.arrayBuffer());
  }
  const h = new Uint8Array(await crypto.subtle.digest('SHA-256',await new Blob(morceaux).arrayBuffer()));
  return [...h.slice(0,6)].map(x=>x.toString(16).padStart(2,'0')).join('') === EMPREINTE;
}
// On reprend ce que la page vient de charger, sans le repayer. Mais si le site a changé entre-temps, ces fichiers
// ne sont pas ceux de cette version : on les redemande tous, sinon le téléphone garderait l'ancienne page.
// Tout ou rien : une version incomplète ne remplace jamais celle qui marche hors réseau.
self.addEventListener('install', e => e.waitUntil((async()=>{
  let recus = await charger(serveur ? 'default' : 'no-cache');
  if (serveur && !await conforme(recus)) recus = await charger('no-cache');
  const cache = await caches.open(cacheVillage);
  await Promise.all([...recus].map(([fichier,r])=>cache.put(cle(new URL(fichier,base)),r)));
  await self.skipWaiting();
})()));
self.addEventListener('activate', e => e.waitUntil((async()=>{
  const anciens = (await caches.keys()).filter(n=>n.startsWith('woote-village-') && n.endsWith('-' + base) && n !== cacheVillage);
  await Promise.all(anciens.map(n=>caches.delete(n)));
  await self.clients.claim();
})()));
// Android réveille ce script quand le réseau revient, même si la page est fermée.
// Une erreur ici demande au téléphone de réessayer plus tard.
self.addEventListener('sync', e => {
  if (e.tag === 'woote-envois') e.waitUntil(self.wooteBoite.vider().then(restants => {
    if (restants) throw new Error('Des signalements attendent encore le réseau.');
  }));
});
// Le téléphone d'abord : la page s'ouvre sans attendre un réseau lent et sans repayer les fichiers.
self.addEventListener('fetch', e=>{
  const url = cle(e.request.url);
  if (e.request.method !== 'GET' || !urls.has(url)) return;
  e.respondWith((async()=>{
    const cache = await caches.open(cacheVillage);
    return (await cache.match(url)) || fetch(e.request);
  })());
});
