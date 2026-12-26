import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { request } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { creerServeur } from '../serveur/application.js';

const lire = (p) => readFileSync(new URL('../' + p, import.meta.url));
const chemins = () => [...lire('hors-ligne.js').toString().split('const fichiers')[1].split('function cle')[0].matchAll(/'([\w/.-]+\.(?:html|css|js|webp|woff2))(?:\?[^']*)?'/g)].map((m) => m[1]);

async function lancer(t, options = {}) {
  const dossier = mkdtempSync(join(tmpdir(), 'woote-data-'));
  const s = creerServeur({ dossier, ...options });
  await new Promise((r) => s.listen(0, '127.0.0.1', r));
  t.after(() => { s.close(); s.closeAllConnections(); rmSync(dossier, { recursive: true, force: true }); });
  const port = s.address().port;
  // http.request donne les octets reçus, sans les décompresser comme le fait fetch.
  const brut = (path, headers = {}) => new Promise((resolve, reject) => {
    request({ port, path, headers: { host: 'localhost', ...headers } }, (r) => {
      const m = [];
      r.on('data', (x) => m.push(x)).on('end', () => resolve({ code: r.statusCode, entetes: r.headers, corps: Buffer.concat(m) }));
    }).on('error', reject).end();
  });
  const poster = (chemin, corps) => fetch(`http://localhost:${port}/${chemin}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(corps) });
  return { brut, poster };
}

const calculer = (liste) => {
  const empreinte = createHash('sha256');
  for (const p of liste) empreinte.update(p).update(lire(p));
  return empreinte.digest('hex').slice(0, 12);
};

test('la version hors ligne change dès qu’un de ses fichiers change', () => {
  const tous = [...new Set(chemins())], code = lire('hors-ligne.js').toString();
  const demo = tous.filter((p) => /registre|source/.test(p));
  assert.equal(demo.length, 2);
  for (const [nom, liste] of [['EMPREINTE', tous.filter((p) => !demo.includes(p))], ['EMPREINTE_DEMO', demo]]) {
    const attendue = calculer(liste);
    assert.equal(new RegExp(`${nom} = '(\\w+)'`).exec(code)[1], attendue, `Dans hors-ligne.js, écrivez ${nom} = '${attendue}'`);
  }
});

test('tout ce que charge le formulaire est disponible hors ligne', () => {
  const connus = new Set(chemins());
  for (const page of ['village.html', 'village.css']) {
    for (const [, p] of lire(page).toString().matchAll(/(?:src|href)="((?!data:|\.\/|#)[^"?]+)|url\((?!data:)([^)]+)\)/g)) if (p && !/-ext\.woff2$/.test(p)) assert.ok(connus.has(p), p);
  }
  for (const js of [...connus].filter((p) => p.startsWith('src/'))) {
    for (const [, p] of lire(js).toString().matchAll(/^import .*'\.\/([\w-]+\.js)/gm)) assert.ok(connus.has('src/' + p), `${js} importe ${p}`);
  }
  // Les adresses versionnées doivent être les mêmes des deux côtés.
  const page = lire('village.html').toString(), code = lire('hors-ligne.js').toString();
  for (const [, u] of page.matchAll(/"((?:src\/|village)[^"]+\?v=[^"]+)"/g)) assert.ok(code.includes(`'${u}'`), u);
});

test('les textes sont compressés, identiques une fois ouverts, et jamais renvoyés s’ils n’ont pas changé', async (t) => {
  const { brut } = await lancer(t);
  const clair = await brut('/village.css');
  for (const encodage of ['br', 'gzip']) {
    const r = await brut('/village.css', { 'accept-encoding': encodage });
    assert.equal(r.entetes['content-encoding'], encodage);
    assert.ok(r.corps.length < clair.corps.length / 3);
    const zlib = await import('node:zlib');
    assert.deepEqual(encodage === 'br' ? zlib.brotliDecompressSync(r.corps) : zlib.gunzipSync(r.corps), clair.corps);
  }
  assert.equal(clair.entetes['content-encoding'], undefined);
  assert.equal((await brut('/village.css', { 'accept-encoding': 'br;q=0, gzip;q=0' })).entetes['content-encoding'], undefined);
  for (const p of ['/village.css', '/village.html', '/medias/commune-mobile.webp', '/polices/text.woff2']) {
    const { etag } = (await brut(p)).entetes;
    const r = await brut(p, { 'if-none-match': etag });
    assert.equal(r.code, 304, p);
    assert.equal(r.corps.length, 0);
    assert.equal((await brut(p, { 'if-none-match': '"autre"' })).code, 200);
  }
});

test('la première visite du formulaire reste légère', async (t) => {
  const { brut } = await lancer(t);
  let octets = 0;
  for (const p of new Set(chemins())) if (!/registre|source/.test(p)) octets += (await brut('/' + p, { 'accept-encoding': 'br' })).corps.length;
  assert.ok(octets < 122 * 1024, `${octets} octets`);
});

test('un registre inchangé n’est pas renvoyé à la mairie', async (t) => {
  let maintenant = Date.UTC(2026, 11, 26);
  const { brut, poster } = await lancer(t, { horloge: () => maintenant });
  await poster('api/village', { village: 'lohene', texte: 'piste coupée' });
  const premier = JSON.parse((await brut('/api/etat')).corps);
  const adresse = `/api/etat?revision=${premier.revision}&semaine=${premier.etat.semaine}`;
  const second = await brut(adresse);
  assert.deepEqual(JSON.parse(second.corps), { inchange: true, revision: premier.revision });
  maintenant += 7 * 86_400_000; // lundi suivant : les jours d'eau repartent à vide
  assert.ok(JSON.parse((await brut(adresse)).corps).etat);
  await poster('api/village', { village: 'lohene', texte: 'fuite d’eau' });
  assert.equal(JSON.parse((await brut(adresse)).corps).etat.messages.length, 2);
});

// Le vrai hors-ligne.js, avec un réseau et un cache de navigateur simulés.
test('un fichier gardé d’avant la mise en ligne n’entre pas dans la nouvelle version', async () => {
  const installer = async (vieux) => {
    const modes = [], range = new Map(), ecoute = {};
    const self = { location: { search: '?serveur' }, registration: { scope: 'https://w/' }, skipWaiting() {}, addEventListener: (n, f) => { ecoute[n] = f; } };
    const fetch = async (url, { cache }) => {
      const p = url.pathname.slice(1);
      modes.push(cache);
      if (cache === 'default' && p === vieux) return new Response('ancien');
      return new Response(p === 'village.html' ? lire(p).toString().replace('<meta charset="utf-8">', '$&\n<meta name="woote-serveur" content="1">').replace('<head>', '$&\n<meta name="woote-jury" content="1">') : lire(p));
    };
    const caches = { open: async () => ({ put: async (u, r) => { range.set(u, await r.text()); } }) };
    new Function('self', 'importScripts', 'fetch', 'caches', lire('hors-ligne.js').toString())(self, () => {}, fetch, caches);
    let fini;
    ecoute.install({ waitUntil: (p) => { fini = p; } });
    await fini;
    return { modes: new Set(modes), range };
  };
  assert.deepEqual([...(await installer()).modes], ['default']); // rien n'est repayé
  const { modes, range } = await installer('src/village.js');
  assert.deepEqual([...modes], ['default', 'no-cache']);
  assert.ok(![...range.values()].includes('ancien'));
});
