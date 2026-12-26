// Ce que le jugement d'ensemble a trouvé : fermer la demande d'un autre, perdre un suivi, bloquer la commune, perdre un WhatsApp.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import { connect } from 'node:net';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { creerServeur } from '../serveur/application.js';
import { MESSAGES_GARDES, appliquer, auteurDe, etatVide, parPriorite } from '../src/registre.js';
import { trier } from '../src/tri.js';

async function lancer(t, options = {}) {
  const dossier = options.dossier ?? mkdtempSync(join(tmpdir(), 'woote-ensemble-'));
  const s = creerServeur({ dossier, journal: () => {}, ...options });
  await new Promise((r) => s.listen(0, '127.0.0.1', r));
  t.after(() => { s.close(); s.closeAllConnections(); rmSync(dossier, { recursive: true, force: true }); });
  const port = s.address().port, url = `http://127.0.0.1:${port}/`;
  const post = (chemin, corps, plus) => fetch(url + chemin, { method: 'POST', headers: { 'content-type': 'application/json', ...plus }, body: typeof corps === 'string' ? corps : JSON.stringify(corps) });
  const deposer = async (texte, plus) => (await post('api/village', { village: 'lohene', texte, ...plus })).json();
  const suivre = async (jeton) => (await fetch(url + 'api/village/' + jeton)).json();
  const repondre = (jeton, confirme) => post('api/village/' + jeton, { confirme });
  const agir = async (a) => { const r = await post('api/action', a); assert.equal(r.status, 200); return (await r.json()).resultat; };
  const reparer = async (id) => { for (const statut of ['transmis', 'a_confirmer']) await agir({ type: 'statut', id, statut }); };
  const etat = async () => (await (await fetch(url + 'api/etat')).json()).etat;
  return { dossier, port, url, post, deposer, suivre, repondre, agir, reparer, etat };
}

test('un inconnu ne ferme pas la demande d’un autre', async (t) => {
  const s = await lancer(t);
  const victime = await s.deposer('pas d’eau depuis 5 jours');
  const inconnu = await s.deposer('L’eau est revenue');
  assert.equal((await s.suivre(victime.jeton)).statut, 'ouvert');
  assert.match((await s.etat()).tickets[0].suivi.at(-1).quoi, /signale le retour de l’eau/); // l'agent le lit
  assert.equal((await s.repondre(inconnu.jeton, true)).status, 409);
  const voisin = await s.deposer('pas d’eau depuis 5 jours');
  assert.equal(voisin.reference, victime.reference);
  await s.reparer(victime.reference);
  const avis = await (await s.repondre(voisin.jeton, true)).json();
  assert.deepEqual([avis.statut, avis.avis], ['a_confirmer', true]);
  assert.equal((await s.suivre(victime.jeton)).avis, undefined);
  assert.equal((await (await s.repondre(voisin.jeton, false)).json()).refus, true); // un NON, lui, compte toujours
  await s.reparer(victime.reference);
  assert.equal((await s.suivre(voisin.jeton)).avis, undefined); // nouvelle annonce, nouvelle question
  assert.equal((await (await s.repondre(victime.jeton, true)).json()).statut, 'clos');
});

test('un message dont la demande est en cours n’est jamais oublié', () => {
  const etat = etatVide();
  const signaler = (texte, village) => appliquer(etat, { type: 'fiche', canal: 'message', fiche: trier(texte, village) }, 1);
  const { message } = signaler('pas d’eau depuis 5 jours', 'lohene');
  const { message: clos } = signaler('piste coupée', 'arwal');
  const ticket = etat.tickets.find((x) => x.id === clos.suite);
  Object.assign(ticket, { statut: 'clos' });
  for (let i = 0; i < MESSAGES_GARDES + 5; i++) signaler('il y a de l’eau', 'ndawene');
  assert.equal(etat.messages.length, MESSAGES_GARDES);
  assert.ok(etat.messages.some((m) => m.id === message.id));
  assert.ok(!etat.messages.some((m) => m.id === clos.id));
});

test('des envois lents ne bloquent pas la commune, et chaque transcription a son tour', async (t) => {
  let ensemble = 0, maximum = 0;
  const s = await lancer(t, { analyserVocal: async () => { maximum = Math.max(maximum, ++ensemble); await new Promise((r) => setTimeout(r, 30)); ensemble--; return null; } });
  const lents = Array.from({ length: 5 }, () => {
    const c = connect(s.port, '127.0.0.1');
    c.write('POST /api/village HTTP/1.1\r\nHost: localhost\r\nContent-Type: application/json\r\nContent-Length: 50000\r\n\r\n{');
    return c;
  });
  t.after(() => lents.forEach((c) => c.destroy()));
  await new Promise((r) => setTimeout(r, 100));
  const vocal = { village: 'lohene', langue: 'fr', audio: 'data:audio/webm;base64,YWJj', consentementIA: true };
  const codes = await Promise.all(Array.from({ length: 7 }, async () => (await s.post('api/village', vocal)).status));
  assert.deepEqual(codes, Array(7).fill(200));
  assert.equal(maximum, 4);
});

test('une adresse ne remplit pas le disque, et peut encore écrire', async (t) => {
  let maintenant = Date.UTC(2026, 11, 26);
  const s = await lancer(t, { horloge: () => maintenant });
  const audio = 'data:audio/wav;base64,' + Buffer.alloc(4 * 1024 * 1024).toString('base64');
  // Une taille inventée ne compte pas.
  for (const length of [104_845_500, -1e15]) assert.equal((await s.post('api/village', { village: 'lohene', texte: 'x', audio: { length } })).status, 400);
  const jeton = 'a'.repeat(64);
  assert.equal((await s.post('api/village', { village: 'lohene', audio, jeton })).status, 200);
  const codes = [];
  for (let i = 0; i < 28; i++, maintenant += 10_000) codes.push((await s.post('api/village', { village: 'lohene', audio })).status);
  assert.equal(codes.filter((c) => c === 200).length, 24);
  assert.equal(codes.at(-1), 413); // définitif : le téléphone ne repaie pas l'envoi toutes les cinq minutes
  const renvoi = await s.post('api/village', { village: 'lohene', audio, jeton });
  assert.equal(renvoi.status, 200); // déjà reçu : l'accusé perdu est rendu, même au-delà de la limite
  assert.equal((await s.post('api/village', { village: 'lohene', texte: 'piste coupée' })).status, 200);
  maintenant += 86_400_000;
  assert.equal((await s.post('api/village', { village: 'lohene', audio })).status, 200);
});

test('un disque en panne n’entame pas la limite de vocaux', async (t) => {
  let maintenant = Date.UTC(2026, 11, 26);
  const audio = 'data:audio/wav;base64,' + Buffer.alloc(4 * 1024 * 1024).toString('base64');
  const s = await lancer(t, { horloge: () => maintenant });
  const vocaux = join(s.dossier, 'vocaux');
  writeFileSync(vocaux, 'un fichier à la place du dossier : écriture impossible');
  for (let i = 0; i < 26; i++, maintenant += 10_000) assert.equal((await s.post('api/village', { village: 'lohene', audio })).status, 500);
  rmSync(vocaux);
  assert.equal((await s.post('api/village', { village: 'lohene', audio })).status, 200);
});

test('l’agent efface la voix d’un habitant sans perdre la demande', async (t) => {
  const s = await lancer(t);
  const recu = await s.deposer('Awa Ndiaye dit : piste coupée', { audio: 'data:audio/webm;base64,YWJj' });
  const m = (await s.etat()).messages[0];
  await s.agir({ type: 'effacer', id: m.id });
  assert.deepEqual(readdirSync(join(s.dossier, 'vocaux')), []);
  assert.doesNotMatch(readFileSync(join(s.dossier, 'registre.json'), 'utf8'), /Awa/);
  assert.equal((await fetch(s.url + m.audio)).status, 404);
  assert.equal((await s.suivre(recu.jeton)).statut, 'ouvert');
});

test('un message sans demande se classe sans inventer de panne', async (t) => {
  const s = await lancer(t);
  const recu = await s.deposer('bonjour rappelez moi');
  assert.equal(recu.statut, 'a_verifier');
  await s.agir({ type: 'corriger', id: (await s.etat()).messages[0].id, nature: 'rien' });
  assert.equal((await s.suivre(recu.jeton)).statut, 'lu');
  assert.equal((await s.etat()).tickets.length, 0);
});

test('l’agent note la réponse donnée au téléphone, et un non passe devant', async (t) => {
  const s = await lancer(t);
  const eau = await s.deposer('pas d’eau depuis 5 jours');
  const piste = await s.deposer('piste coupée');
  await s.reparer(piste.reference);
  await s.agir({ type: 'confirmer', id: piste.reference, oui: false });
  let { tickets } = await s.etat();
  assert.equal(parPriorite(await s.etat(), tickets)[0].id, piste.reference);
  await s.reparer(piste.reference);
  ({ tickets } = await s.etat());
  assert.equal(tickets.find((x) => x.id === piste.reference).refusLe, undefined);
  await s.agir({ type: 'confirmer', id: piste.reference, oui: true, agent: false });
  const clos = (await s.etat()).tickets.find((x) => x.id === piste.reference);
  assert.equal(clos.statut, 'clos');
  assert.match(clos.suivi.at(-1).quoi, /noté par la Mairie après un appel/);
  assert.equal((await s.suivre(eau.jeton)).statut, 'ouvert');
});

test('WhatsApp : rien n’est accepté sans être écrit, et un message resté en attente est repris', async (t) => {
  const whatsapp = { secret: 'cle', verification: 'mot', numeroId: '1', envoyer: async () => {} };
  const contacts = { '+221770000001': 'lohene' };
  const corps = (id) => JSON.stringify({ object: 'whatsapp_business_account', entry: [{ id: '1', changes: [{ field: 'messages', value: { messaging_product: 'whatsapp', metadata: { phone_number_id: '1' }, messages: [{ from: '221770000001', id, timestamp: '1', type: 'text', text: { body: 'piste coupée' } }] } }] }] });
  const signer = (c) => ({ 'x-hub-signature-256': 'sha256=' + createHmac('sha256', 'cle').update(c).digest('hex') });
  const s = await lancer(t, { whatsapp, contacts });
  const attente = join(s.dossier, 'whatsapp-attente');
  writeFileSync(attente, 'un fichier à la place du dossier : écriture impossible');
  assert.equal((await s.post('api/whatsapp', corps('a'), signer(corps('a')))).status, 500);
  rmSync(attente);
  const finir = []; // arrêt brutal pendant le tri : le message n'est que dans l'attente
  const lent = await lancer(t, { whatsapp, contacts, ia: { trier: () => new Promise((r) => { finir.push(r); }) } });
  assert.equal((await lent.post('api/whatsapp', corps('b'), signer(corps('b')))).status, 200);
  assert.equal(readdirSync(join(lent.dossier, 'whatsapp-attente')).length, 1);
  assert.equal((await lent.etat()).tickets.length, 0);
  const reprise = await lancer(t, { whatsapp, contacts, dossier: lent.dossier });
  for (let i = 0; i < 50 && !(await reprise.etat()).tickets.length; i++) await new Promise((r) => setTimeout(r, 20));
  assert.equal((await reprise.etat()).tickets.length, 1);
  for (let i = 0; i < 50 && readdirSync(join(lent.dossier, 'whatsapp-attente')).length; i++) await new Promise((r) => setTimeout(r, 20));
  assert.deepEqual(readdirSync(join(lent.dossier, 'whatsapp-attente')), []);
  assert.ok(existsSync(join(lent.dossier, 'registre.json')));
});

test('une adresse qui ouvre des envois sans fin laisse les autres écrire', async (t) => {
  let maintenant = Date.UTC(2026, 11, 26);
  const s = await lancer(t, { enteteAdresse: 'x-ip', horloge: () => maintenant });
  const ouverts = [];
  t.after(() => ouverts.forEach((c) => c.destroy()));
  for (let minute = 0; minute < 3; minute++, maintenant += 61_000) {
    for (let i = 0; i < 12; i++) {
      const c = connect(s.port, '127.0.0.1');
      c.on('error', () => {});
      c.write('POST /api/village HTTP/1.1\r\nHost: localhost\r\nX-Ip: 10.0.0.1\r\nContent-Type: application/json\r\nContent-Length: 50000\r\n\r\n{');
      ouverts.push(c);
    }
    await new Promise((r) => setTimeout(r, 60));
  }
  assert.equal((await s.post('api/village', { village: 'lohene', texte: 'piste coupée' }, { 'x-ip': '10.0.0.2' })).status, 200);
});

test('un fichier WhatsApp abîmé est mis de côté, la mairie démarre et traite les suivants', async (t) => {
  const dossier = mkdtempSync(join(tmpdir(), 'woote-ensemble-')), attente = join(dossier, 'whatsapp-attente');
  mkdirSync(attente);
  ['', '{"a":', '{}', '[null]'].forEach((x, i) => writeFileSync(join(attente, `${i}.json`), x));
  writeFileSync(join(attente, '9.json'), JSON.stringify([{ id: 'z', from: '221770000001', type: 'text', text: { body: 'piste coupée' } }]));
  const s = await lancer(t, { dossier, contacts: { '+221770000001': 'lohene' }, whatsapp: { secret: 'cle', verification: 'mot', numeroId: '1', envoyer: async () => {} } });
  for (let i = 0; i < 50 && !(await s.etat()).tickets.length; i++) await new Promise((r) => setTimeout(r, 20));
  assert.equal((await s.etat()).tickets.length, 1);
  assert.equal(readdirSync(attente).filter((n) => n.endsWith('.abime')).length, 4);
});

test('registre d’avant : sans auteur certain, un habitant ne ferme pas', () => {
  const etat = etatVide();
  etat.messages = Array.from({ length: 500 }, (_, i) => ({ id: 'M' + i, quand: 1000 - i, suite: null }));
  etat.messages[3].suite = 'E1';
  assert.equal(auteurDe(etat, { id: 'E1', ouvertLe: 1 }), undefined);
  assert.equal(auteurDe(etat, { id: 'E1', ouvertLe: 997 }), 'M3');
});
