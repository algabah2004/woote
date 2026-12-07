import test from 'node:test';
import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import { request } from 'node:http';
import { mkdirSync, mkdtempSync, readdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { creerServeur } from '../serveur/application.js';
import { creerFichiers } from '../serveur/fichiers.js';
import { creerIA } from '../serveur/ia.js';

const CLE = 'cle-de-test';
const dossierNeuf = () => mkdtempSync(join(tmpdir(), 'woote-'));

async function lancer(t, options = {}) {
  const s = creerServeur({ dossier: dossierNeuf(), contacts: { '+221770000001': 'lohene' }, cleSms: CLE, journal: () => {}, ...options });
  await new Promise((r) => s.listen(0, '127.0.0.1', r));
  // fetch garde ses connexions ouvertes : sans les couper, close() attendrait.
  t.after(() => { s.close(); s.closeAllConnections(); });
  const base = `http://127.0.0.1:${s.address().port}`;
  const poster = (chemin, corps, entetes = {}) => fetch(base + chemin, { method: 'POST', headers: { 'content-type': 'application/json', ...entetes }, body: typeof corps === 'string' ? corps : JSON.stringify(corps) });
  const sms = (message, { id = 'sms-1', sender = '770000001', cle = CLE, heure = Math.floor(Date.now() / 1000) } = {}) => {
    const corps = JSON.stringify({ deviceId: 'd', event: 'sms:received', id, webhookId: 'w', payload: { messageId: 'm', message, sender, recipient: null, simNumber: 1, receivedAt: '2026-12-07T10:00:00+00:00' } });
    return poster('/api/sms', corps, { 'x-timestamp': String(heure), 'x-signature': createHmac('sha256', cle).update(corps + heure).digest('hex') });
  };
  const etat = async () => (await (await fetch(`${base}/api/etat`)).json()).etat;
  return { base, poster, sms, etat };
}

test('un SMS signé ouvre un ticket, une seule fois', async (t) => {
  const reponses = [];
  const s = await lancer(t, { envoyerSms: async (n, texte) => { reponses.push([n, texte]); } });
  const codes = await Promise.all([s.sms('ndox amul 4 fan'), s.sms('ndox amul 4 fan')]);
  assert.deepEqual(codes.map((r) => r.status), [200, 200]);
  assert.equal((await s.sms('ndox amul 4 fan')).status, 200);
  const e = await s.etat();
  assert.equal(e.messages.length, 1);
  assert.deepEqual([e.tickets[0].village, e.tickets[0].type, e.tickets[0].urgence], ['lohene', 'sans_eau', 'haute']);
  assert.equal(reponses.length, 1);
  assert.ok(!JSON.stringify(e).includes('770000001'), 'le numéro n’est pas gardé dans le registre');
});

test('une mauvaise signature ou un vieux message est refusé', async (t) => {
  const s = await lancer(t);
  assert.equal((await s.sms('pas d’eau', { cle: 'autre' })).status, 401);
  assert.equal((await s.sms('pas d’eau', { heure: 1000 })).status, 401);
  assert.equal((await s.poster('/api/sms', {})).status, 401);
  assert.equal((await s.etat()).messages.length, 0);
});

test('un numéro inconnu passe par un agent', async (t) => {
  const s = await lancer(t);
  await s.sms('pas d’eau à Hafé', { sender: '+221789999999' });
  const e = await s.etat();
  assert.equal(e.tickets.length, 0);
  assert.equal(e.messages[0].aVerifier, true);
  assert.equal(e.messages[0].fiche.village, 'hafe');
});

test('un numéro étranger qui finit comme celui d’un chef reste inconnu', async (t) => {
  const s = await lancer(t);
  await s.sms('pas d’eau', { id: 'a', sender: '+33770000001' });
  await s.sms('pas d’eau', { id: 'b', sender: '00221 77 000 00 01' });
  assert.deepEqual((await s.etat()).messages.map((m) => m.aVerifier), [false, true]);
});

test('le registre survit à un redémarrage, et un fichier abîmé bloque le démarrage', async (t) => {
  const dossier = dossierNeuf();
  const a = await lancer(t, { dossier });
  await a.sms('il y a une fuite');
  const b = await lancer(t, { dossier });
  assert.equal((await b.etat()).tickets.length, 1);
  await b.sms('il y a une fuite');
  assert.equal((await b.etat()).messages.length, 1);
  writeFileSync(join(dossier, 'registre.json'), '{abime');
  assert.throws(() => creerServeur({ dossier }), /Registre illisible/);
});

test('le mot de passe protège la page et les données', async (t) => {
  const s = await lancer(t, { motDePasse: 'secret:1' });
  assert.equal((await fetch(`${s.base}/api/etat`)).status, 401);
  assert.equal((await fetch(s.base)).status, 401);
  const authorization = `Basic ${Buffer.from('bel:secret:1').toString('base64')}`;
  assert.equal((await fetch(`${s.base}/api/etat`, { headers: { authorization } })).status, 200);
});

test('actions : valides appliquées, invalides refusées, autres sites bloqués', async (t) => {
  const s = await lancer(t);
  const r = await (await s.poster('/api/action', { type: 'fiche', fiche: { type: 'sans_eau', village: 'hafe', jours: 5, urgence: 'aucune', texte: '<b>' } })).json();
  assert.equal(r.resultat.ticket.urgence, 'haute');
  assert.equal(r.resultat.message.fiche.texte, 'Pas d’eau depuis 5 jours');
  assert.equal((await s.poster('/api/action', { type: 'statut', id: 'E-9', statut: 'transmis' })).status, 409);
  assert.equal((await s.poster('/api/action', { type: 'fiche', fiche: { type: 'toString', village: 'hafe' } })).status, 400);
  assert.equal((await s.poster('/api/action', '{oups')).status, 400);
  assert.equal((await s.poster('/api/action', { type: 'jours', village: 'hafe', jours: 2 }, { origin: 'https://ailleurs.example' })).status, 403);
  assert.equal((await fetch(`${s.base}/donnees/registre.json`)).status, 404);
  assert.equal((await fetch(`${s.base}/src/../package.json`)).status, 404);
});

test('chaque lundi, le baromètre passe à une nouvelle semaine', async (t) => {
  let maintenant = Date.UTC(2026, 11, 9, 10); // mercredi
  const s = await lancer(t, { horloge: () => maintenant });
  await s.poster('/api/action', { type: 'jours', village: 'hafe', jours: 4 });
  assert.deepEqual((await s.etat()).villages.hafe.semaines.slice(-2), [null, 4]);
  maintenant = Date.UTC(2026, 11, 14, 1); // lundi suivant
  assert.deepEqual((await s.etat()).villages.hafe.semaines.slice(-2), [4, null]);
});

/* Faux client : on vérifie ce qu'on envoie à l'IA et ce qu'on fait de sa réponse, sans l'appeler. */
const fauxClient = (repondre) => {
  const demandes = [];
  return { demandes, beta: { messages: { create: async (d) => { demandes.push(d); return repondre(d); } } } };
};
const dit = (texte) => ({ stop_reason: 'end_turn', content: [{ type: 'text', text: texte }] });

test('IA : la réponse structurée devient une fiche, sans envoyer le numéro', async (t) => {
  const client = fauxClient(() => dit('{"type":"qualite","village":"non_cite","jours":null,"danger":false}'));
  const s = await lancer(t, { ia: creerIA(client) });
  await s.sms('ndox mi neexul');
  const e = await s.etat();
  assert.deepEqual([e.tickets[0].type, e.tickets[0].village, e.messages[0].fiche.methode], ['qualite', 'lohene', 'ia']);
  assert.ok(!JSON.stringify(client.demandes).includes('770000001'));
});

test('IA en panne, refus ou réponse coupée : les règles prennent le relais', async (t) => {
  for (const repondre of [() => { throw new Error('réseau'); }, () => ({ stop_reason: 'refusal', content: [] }), () => ({ ...dit('{"type":'), stop_reason: 'max_tokens' })]) {
    const s = await lancer(t, { ia: creerIA(fauxClient(repondre)) });
    await s.sms('ndox amul 4 fan');
    const e = await s.etat();
    assert.deepEqual([e.tickets[0].type, e.messages[0].fiche.methode], ['sans_eau', 'regles']);
    const r = await (await s.poster('/api/question', { question: 'Quels tickets ?' })).json();
    assert.match(r.texte, /1 ticket/);
  }
});

test('fichiers : tout src/ est servi, rien en dehors', async (t) => {
  const s = await lancer(t);
  for (const nom of readdirSync('src').filter((n) => n.endsWith('.js'))) {
    const r = await fetch(`${s.base}/src/${nom}`);
    assert.equal(r.status, 200);
    assert.match(r.headers.get('content-type'), /^text\/javascript/);
  }
  assert.match(await (await fetch(s.base)).text(), /woote-serveur/);
  // fetch nettoie les « .. » avant d'envoyer : on écrit donc le chemin brut.
  const brut = (path) => new Promise((ok, non) => request(`${s.base}/`, { path, agent: false }, (r) => { r.resume(); ok(r.statusCode); }).on('error', non).end());
  for (const chemin of ['/medias/../package.json', '/medias/..%2Fpackage.json', '/medias/..%5Cpackage.json', '/medias/%E0%A4%A', '/polices/absente.woff2', '/src/../.env', '/medias/']) {
    assert.equal(await brut(chemin), 404, chemin);
  }
  assert.equal(await brut('//'), 400);
});

test('fichiers : polices, images et vidéo par morceaux, sans abîmer les octets', async (t) => {
  const racine = dossierNeuf();
  assert.equal(creerFichiers(racine)('/medias/film.mp4'), null, 'dossier absent');
  mkdirSync(join(racine, 'medias'));
  mkdirSync(join(racine, 'polices'));
  const octets = Buffer.from(Array.from({ length: 256 }, (_, i) => i));
  writeFileSync(join(racine, 'medias', 'film.mp4'), octets);
  writeFileSync(join(racine, 'medias', 'notes.txt'), 'privé');
  writeFileSync(join(racine, 'polices', 'texte.woff2'), octets);
  writeFileSync(join(racine, 'secret.png'), octets);
  const servir = creerFichiers(racine);
  const lire = async (r) => Buffer.concat(await r.flux.toArray());

  const police = servir('/polices/texte.woff2');
  assert.equal(police.entetes['content-type'], 'font/woff2');
  assert.deepEqual(await lire(police), octets);
  for (const [plage, debut, fin] of [['bytes=100-199', 100, 199], ['bytes=200-', 200, 255], ['bytes=-6', 250, 255], ['bytes=0-9999', 0, 255]]) {
    const r = servir('/medias/film.mp4', plage);
    assert.deepEqual([r.code, r.entetes['content-range']], [206, `bytes ${debut}-${fin}/256`]);
    assert.deepEqual(await lire(r), octets.subarray(debut, fin + 1));
  }
  const entier = servir('/medias/film.mp4');
  assert.deepEqual([entier.code, entier.entetes['content-type'], (await lire(entier)).length], [200, 'video/mp4', 256]);
  assert.equal(servir('/medias/film.mp4', 'bytes=256-').code, 416);
  const s = await lancer(t, { racine });
  const recu = await fetch(`${s.base}/medias/film.mp4`, { headers: { range: 'bytes=128-255' } });
  assert.equal(recu.status, 206);
  assert.deepEqual(Buffer.from(await recu.arrayBuffer()), octets.subarray(128));
  assert.equal(servir('/medias/notes.txt'), null);
  assert.equal(servir('/medias/..%2Fsecret.png'), null);
});
