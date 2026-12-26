import 'fake-indexeddb/auto';
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { creerServeur } from '../serveur/application.js';

globalThis.self = globalThis;
await import('../src/boite.js');
const boite = globalThis.wooteBoite;
const vocal = { village: 'lohene', langue: 'ff', audio: 'data:audio/webm;base64,YWJj' };

async function lancer(t, options = {}) {
  const dossier = mkdtempSync(join(tmpdir(), 'woote-envois-'));
  const serveur = creerServeur({ dossier, journal: () => {}, ...options });
  await new Promise((r) => serveur.listen(0, '127.0.0.1', r));
  t.after(() => { serveur.close(); serveur.closeAllConnections(); rmSync(dossier, { recursive: true, force: true }); });
  const url = `http://127.0.0.1:${serveur.address().port}/`;
  const deposer = (corps) => fetch(url + 'api/village', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(corps) });
  const messages = async () => (await (await fetch(url + 'api/etat')).json()).etat.messages;
  return { dossier, url, deposer, messages };
}

// Remplace le réseau de la page : l'adresse relative rejoint le serveur du test.
function relier(t, appel) {
  const vrai = globalThis.fetch;
  globalThis.fetch = (url, o) => (url === 'api/village' ? appel(vrai, o) : vrai(url, o));
  t.after(async () => { globalThis.fetch = vrai; for (const x of await boite.lister()) await boite.retirer(x.jeton); });
}

test('le même envoi répété rend le même reçu, sans second message ni second vocal', async (t) => {
  const { dossier, deposer, messages } = await lancer(t);
  const jeton = boite.nouveauJeton();
  const premier = await (await deposer({ ...vocal, jeton })).json();
  const second = await (await deposer({ ...vocal, jeton })).json();
  assert.equal(premier.jeton, jeton);
  assert.deepEqual(second, premier);
  assert.equal((await messages()).length, 1);
  assert.equal(readdirSync(join(dossier, 'vocaux')).length, 1);
  assert.ok(!readFileSync(join(dossier, 'registre.json'), 'utf8').includes(jeton)); // seulement son empreinte
  assert.equal((await deposer({ ...vocal, jeton: 'abc' })).status, 400);
  assert.equal((await deposer({ ...vocal, jeton: null })).status, 400);
});

test('deux envois simultanés du même message, pendant une transcription lente, n’en font qu’un', async (t) => {
  const { deposer, messages } = await lancer(t, { analyserVocal: async () => { await new Promise((r) => setTimeout(r, 80)); return null; } });
  const corps = { ...vocal, consentementIA: true, jeton: boite.nouveauJeton() };
  const recus = await Promise.all([deposer(corps), deposer(corps)].map(async (r) => (await r).json()));
  assert.equal(recus[0].reference, recus[1].reference);
  assert.equal((await messages()).length, 1);
});

test('un message gardé hors réseau arrive avec sa vraie date', async (t) => {
  const maintenant = Date.UTC(2026, 11, 26, 10);
  const { deposer, messages } = await lancer(t, { horloge: () => maintenant });
  await deposer({ ...vocal, attente: 2 * 86_400 });
  await deposer({ ...vocal, attente: 30 });
  await deposer({ ...vocal, attente: 'hier' });
  const recus = await messages();
  assert.equal(recus[2].enregistreLe, maintenant - 2 * 86_400_000);
  assert.equal(recus[1].enregistreLe, undefined);
  assert.equal(recus[0].enregistreLe, undefined);
});

test('hors réseau, le message reste sur le téléphone puis part une seule fois', async (t) => {
  const { url, messages } = await lancer(t);
  let mode = 'coupe';
  relier(t, async (vrai, o) => {
    if (mode === 'coupe') throw new TypeError('Failed to fetch');
    const r = await vrai(url + 'api/village', o);
    if (mode === 'accuse-perdu') throw new TypeError('Failed to fetch'); // la mairie a reçu, le téléphone ne le sait pas
    return r;
  });
  const jeton = boite.nouveauJeton();
  await boite.ranger(jeton, vocal);
  assert.equal(await boite.vider(), 1);
  assert.equal((await boite.lire(jeton)).etat, 'attente');
  mode = 'accuse-perdu';
  assert.equal(await boite.vider(), 1);
  mode = 'normal';
  assert.deepEqual(await Promise.all([boite.vider(), boite.vider()]), [0, 0]);
  const recu = await boite.lire(jeton);
  assert.equal(recu.etat, 'envoye');
  assert.equal(recu.corps, undefined); // le vocal ne reste pas sur le téléphone
  assert.equal((await messages()).length, 1);
});

test('une panne du serveur garde le message, un refus le signale, et aucun ne bloque les autres', async (t) => {
  const { url, messages } = await lancer(t);
  relier(t, (vrai, o) => {
    const { village } = JSON.parse(o.body);
    if (village === 'arwal') return new Response('<html>Connexion au Wi-Fi</html>', { status: 200 });
    if (village === 'hafe') return new Response('{"erreur":"Trop de demandes."}', { status: 429 });
    return vrai(url + 'api/village', o);
  });
  const jetons = [];
  for (const [i, village] of ['arwal', 'hafe', 'inconnu', 'lohene'].entries()) {
    jetons.push(boite.nouveauJeton());
    await boite.ranger(jetons[i], { ...vocal, village }, 1000 + i);
  }
  assert.equal(await boite.vider(), 2);
  const etats = await Promise.all(jetons.map(async (j) => (await boite.lire(j)).etat));
  assert.deepEqual(etats, ['attente', 'attente', 'refuse', 'envoye']);
  assert.match((await boite.lire(jetons[2])).erreur, /Village/);
  assert.equal((await messages()).length, 1);
});

test('la liste garde vingt reçus et n’efface jamais un message en attente', async (t) => {
  relier(t, () => { throw new TypeError('Failed to fetch'); });
  await boite.ranger('attente', vocal, 1);
  for (let i = 0; i < 25; i++) {
    await boite.ranger('r' + i, vocal, 100 + i);
    await boite.changer('r' + i, { etat: 'envoye', statut: i < 24 ? 'ouvert' : 'clos' });
  }
  await boite.ranger('dernier', vocal, 1000);
  const jetons = (await boite.lister()).map((x) => x.jeton);
  assert.equal(jetons.length, 22);
  assert.ok(jetons.includes('attente') && jetons.includes('dernier'));
  assert.ok(!jetons.includes('r24')); // terminé : il part avant les demandes en cours
  assert.ok(!jetons.includes('r0'));
});

test('un message supprimé pendant l’envoi du précédent ne part pas', async (t) => {
  const { url, messages } = await lancer(t);
  let retenir;
  const parti = new Promise((r) => { retenir = r; });
  let liberer;
  const retenu = new Promise((r) => { liberer = r; });
  relier(t, async (vrai, o) => { retenir(); await retenu; return vrai(url + 'api/village', o); });
  await boite.ranger('a'.repeat(64), vocal, 1);
  await boite.ranger('b'.repeat(64), vocal, 2);
  const tour = boite.vider();
  await parti;
  await boite.retirer('b'.repeat(64));
  liberer();
  assert.equal(await tour, 0);
  assert.equal((await messages()).length, 1);
  assert.equal(await boite.lire('b'.repeat(64)), undefined);
});

test('un message trop lourd pour le réseau laisse passer les suivants', async (t) => {
  const { url, messages } = await lancer(t);
  relier(t, async (vrai, o) => {
    if (JSON.parse(o.body).village === 'arwal') throw new DOMException('trop long', 'TimeoutError');
    return vrai(url + 'api/village', o);
  });
  await boite.ranger('c'.repeat(64), { ...vocal, village: 'arwal' }, 1);
  await boite.ranger('d'.repeat(64), vocal, 2);
  assert.equal(await boite.vider(), 1);
  assert.equal((await messages()).length, 1);
  await boite.ranger('e'.repeat(64), vocal, 3);
  let premier;
  const appel = globalThis.fetch;
  globalThis.fetch = (u, o) => { premier ??= JSON.parse(o.body).jeton; return appel(u, o); };
  await boite.vider();
  assert.equal(premier, 'e'.repeat(64)); // celui qui n'a jamais été essayé passe devant
});

test('le réveil est demandé dès le rangement, avant tout envoi', async (t) => {
  const reveils = [];
  const ancien = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
  Object.defineProperty(globalThis, 'navigator', { configurable: true, value: { serviceWorker: { ready: Promise.resolve({ sync: { register: async (nom) => { reveils.push(nom); } } }) } } });
  t.after(async () => { Object.defineProperty(globalThis, 'navigator', ancien); await boite.retirer('f'.repeat(64)); });
  await boite.ranger('f'.repeat(64), vocal);
  assert.deepEqual(reveils, ['woote-envois']);
});

test('réveillé page fermée, le téléphone envoie et demande un autre réveil s’il reste des messages', async () => {
  const { runInNewContext } = await import('node:vm');
  const ecouteurs = {};
  let restants = 1;
  const self = { registration: { scope: 'https://woote.test/' }, location: { search: '?serveur' }, addEventListener: (nom, f) => { ecouteurs[nom] = f; }, wooteBoite: { vider: async () => restants } };
  runInNewContext(readFileSync(new URL('../hors-ligne.js', import.meta.url), 'utf8'), { self, importScripts: () => {}, URL, Set, caches: {}, Error });
  const reveiller = (tag) => { let promesse; ecouteurs.sync({ tag, waitUntil: (p) => { promesse = p; } }); return promesse; };
  await assert.rejects(reveiller('woote-envois'), /attendent encore/);
  restants = 0;
  await reveiller('woote-envois');
  assert.equal(reveiller('autre'), undefined);
});
