// Aucun appel à Meta ici : on simule ses demandes, et un faux « fetch » garde nos réponses.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import { mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { creerServeur } from '../serveur/application.js';
import { creerEnvoi } from '../serveur/whatsapp.js';

const SECRET = 'secret-de-test';
const NUMERO_ID = '1000';
const CHEF = '221770000001';

async function attendre(condition) {
  for (let i = 0; i < 200; i++) {
    if (await condition()) return;
    await new Promise((r) => setTimeout(r, 10));
  }
  assert.fail('rien ne s’est passé en 2 secondes');
}

async function lancer(t, options = {}) {
  const dossier = options.dossier ?? mkdtempSync(join(tmpdir(), 'woote-wa-'));
  const envois = [];
  const appeler = async (url, demande) => {
    envois.push({ url, jeton: demande.headers.authorization, ...JSON.parse(demande.body) });
    return new Response('{}', { status: options.panne ? 500 : 200 });
  };
  const whatsapp = { secret: SECRET, verification: 'mot-choisi', numeroId: NUMERO_ID, envoyer: creerEnvoi({ jeton: 'jeton', numeroId: NUMERO_ID, version: 'v27.0', appeler }) };
  const s = creerServeur({ contacts: { '+221770000001': 'lohene' }, whatsapp, motDePasse: 'mairie', journal: () => {}, ...options, dossier });
  await new Promise((r) => s.listen(0, '127.0.0.1', r));
  t.after(() => { s.close(); s.closeAllConnections(); });
  const base = `http://127.0.0.1:${s.address().port}`;
  const authorization = `Basic ${Buffer.from('agent:mairie').toString('base64')}`;

  const poster = (value, secret = SECRET) => {
    const corps = JSON.stringify({ object: 'whatsapp_business_account', entry: [{ id: '1', changes: [{ field: 'messages', value: { messaging_product: 'whatsapp', metadata: { phone_number_id: NUMERO_ID }, ...value } }] }] });
    const signature = `sha256=${createHmac('sha256', secret).update(corps).digest('hex')}`;
    return fetch(`${base}/api/whatsapp`, { method: 'POST', headers: { 'content-type': 'application/json', 'x-hub-signature-256': signature }, body: corps });
  };
  let suivant = 1;
  const message = (contenu) => ({ from: CHEF, id: `wamid.${suivant++}`, timestamp: '1', ...contenu });
  const texte = (body, plus) => message({ type: 'text', text: { body }, ...plus });
  // Envoie un message et attend la réponse du robot.
  const dire = async (m) => {
    const avant = envois.length;
    assert.equal((await poster({ messages: [m] })).status, 200);
    await attendre(() => envois.length > avant);
    return envois.at(-1);
  };
  const ecrire = (body, plus) => dire(texte(body, plus));
  // Appuie sur la ligne ou le bouton qui porte ce titre.
  const appuyer = (question, titre) => {
    const { type, action } = question.interactive;
    const choix = (type === 'list' ? action.sections[0].rows : action.buttons.map((b) => b.reply)).find((c) => c.title === titre);
    assert.ok(choix, `« ${titre} » est proposé`);
    return dire(message({ type: 'interactive', interactive: type === 'list' ? { type: 'list_reply', list_reply: choix } : { type: 'button_reply', button_reply: choix } }));
  };
  const agir = (action) => fetch(`${base}/api/action`, { method: 'POST', headers: { 'content-type': 'application/json', authorization }, body: JSON.stringify(action) });
  const etat = async () => (await (await fetch(`${base}/api/etat`, { headers: { authorization } })).json()).etat;
  return { base, dossier, envois, poster, message, texte, dire, ecrire, appuyer, agir, etat };
}

async function reparer(s, id) {
  for (const statut of ['transmis', 'a_confirmer']) assert.equal((await s.agir({ type: 'statut', id, statut })).status, 200);
}

test('vérification de l’adresse par Meta', async (t) => {
  const s = await lancer(t);
  const demander = (mode, jeton) => fetch(`${s.base}/api/whatsapp?hub.mode=${mode}&hub.verify_token=${jeton}&hub.challenge=1158201444`);
  const r = await demander('subscribe', 'mot-choisi');
  assert.deepEqual([r.status, await r.text()], [200, '1158201444']);
  assert.equal((await demander('subscribe', 'faux')).status, 403);
  assert.equal((await demander('autre', 'mot-choisi')).status, 403);
});

test('éteint sans configuration', async (t) => {
  const s = await lancer(t, { whatsapp: undefined });
  assert.equal((await fetch(`${s.base}/api/whatsapp`)).status, 503);
  assert.equal((await s.poster({ messages: [s.texte('pas d’eau')] })).status, 503);
});

test('une mauvaise signature est refusée', async (t) => {
  const s = await lancer(t);
  assert.equal((await s.poster({ messages: [s.texte('pas d’eau')] }, 'autre')).status, 401);
  assert.equal((await fetch(`${s.base}/api/whatsapp`, { method: 'POST', body: '{}' })).status, 401);
  assert.equal((await s.etat()).messages.length, 0);
});

test('texte libre en wolof : un ticket, une seule fois, même après un redémarrage', async (t) => {
  const s = await lancer(t);
  const m = s.texte('ndox amul 4 fan', { id: `wamid.${Buffer.from(CHEF).toString('base64')}` });
  const r = await s.dire(m);
  assert.deepEqual([r.url, r.jeton, r.to, r.type], ['https://graph.facebook.com/v27.0/1000/messages', 'Bearer jeton', CHEF, 'text']);
  assert.match(r.text.body, /Ticket E-\d+ ouvert pour Lohène/);
  await s.poster({ messages: [m, m] });
  await s.ecrire('menu'); // la file est dans l'ordre : quand le menu arrive, les doublons sont passés
  assert.equal(s.envois.length, 2);

  const b = await lancer(t, { dossier: s.dossier });
  await b.poster({ messages: [m] });
  await b.ecrire('menu', { id: 'wamid.apres' });
  assert.equal(b.envois.length, 1);
  const e = await b.etat();
  assert.equal(e.messages.length, 1);
  assert.equal(e.messages[0].canal, 'WhatsApp');
  assert.deepEqual([e.tickets[0].village, e.tickets[0].type, e.tickets[0].jours, e.tickets[0].urgence], ['lohene', 'sans_eau', 4, 'haute']);

  const fichier = readFileSync(join(s.dossier, 'registre.json'), 'utf8');
  assert.ok(!fichier.includes('770000001'), 'pas de numéro dans le registre');
  assert.ok(!fichier.includes(m.id), 'ni d’identifiant Meta, qui contient le numéro encodé');
});

test('menu : bonjour, pas d’eau, 5 jours, ticket', async (t) => {
  const s = await lancer(t);
  const menu = await s.ecrire('Bonjour');
  assert.deepEqual(menu.interactive.action.buttons.map((b) => b.reply.title), ['L’eau', 'Piste, école, santé', 'Naissance ou décès']);
  const jours = await s.appuyer(await s.appuyer(menu, 'L’eau'), 'Pas d’eau');
  assert.equal(jours.interactive.action.sections[0].rows.length, 9);
  assert.equal((await s.etat()).messages.length, 0, 'rien dans le registre avant la fin');
  assert.match((await s.appuyer(jours, '5 jours')).text.body, /Ticket/);
  const [ticket] = (await s.etat()).tickets;
  assert.deepEqual([ticket.type, ticket.jours, ticket.urgence], ['sans_eau', 5, 'haute']);
});

test('menu : les autres branches et les limites de taille de WhatsApp', async (t) => {
  const s = await lancer(t);
  const pannes = await s.appuyer(await s.ecrire('menu'), 'Piste, école, santé');
  assert.equal(pannes.interactive.type, 'list');
  await s.appuyer(pannes, 'Piste coupée');
  await s.appuyer(await s.appuyer(await s.ecrire('menu'), 'Naissance ou décès'), 'Une fille est née');
  await s.appuyer(await s.appuyer(await s.ecrire('menu'), 'L’eau'), 'Il y a de l’eau');
  await s.ecrire('6 jours'); // réponse écrite au lieu d'un appui
  const e = await s.etat();
  assert.deepEqual([e.tickets[0].type, e.etatcivil[0].libelle, e.villages.lohene.semaines.at(-1)], ['piste', 'Naissance d’une fille', 6]);
  for (const { interactive: i } of s.envois.filter((x) => x.interactive)) {
    const [choix, max, lettres] = i.type === 'list' ? [i.action.sections[0].rows, 10, 24] : [i.action.buttons.map((b) => b.reply), 3, 20];
    assert.ok(choix.length <= max && choix.every((c) => c.title.length <= lettres));
  }
});

test('un ancien menu ou un menu expiré ne répond pas à la mauvaise question', async (t) => {
  let maintenant = Date.now();
  const s = await lancer(t, { horloge: () => maintenant });
  const ancien = await s.ecrire('menu');
  await s.appuyer(ancien, 'L’eau');
  const nouveau = await s.appuyer(ancien, 'Piste, école, santé');
  assert.match(nouveau.interactive.body.text, /n’est plus valable/);
  maintenant += 31 * 60_000;
  assert.match((await s.appuyer(nouveau, 'L’eau')).interactive.body.text, /n’est plus valable/);
  assert.equal((await s.etat()).messages.length, 0);
});

test('réparation annoncée : le village confirme ou rouvre', async (t) => {
  const s = await lancer(t);
  await s.ecrire('il y a une fuite');
  const [{ id }] = (await s.etat()).tickets;
  await reparer(s, id);
  const question = await s.ecrire('bonjour');
  assert.match(question.interactive.body.text, /Le problème est-il réglé/);
  await s.appuyer(question, 'Non, ça continue');
  assert.equal((await s.etat()).tickets[0].statut, 'ouvert');
  await reparer(s, id);
  await s.ecrire('salam');
  assert.match((await s.ecrire('Waaw')).text.body, /est fermé/);
  assert.equal((await s.etat()).tickets[0].statut, 'clos');
});

test('« l’eau est revenue » : le robot demande tout de suite la confirmation', async (t) => {
  const s = await lancer(t);
  await s.ecrire('ndox amul 4 fan');
  const question = await s.ecrire('l’eau est revenue');
  assert.match(question.interactive.body.text, /Merci[\s\S]*Le problème est-il réglé/);
  await s.appuyer(question, 'Oui, réglé');
  assert.equal((await s.etat()).tickets[0].statut, 'clos');
});

test('ticket fermé entre la question et la réponse : pas d’erreur', async (t) => {
  const s = await lancer(t);
  await s.ecrire('il y a une fuite');
  const [{ id }] = (await s.etat()).tickets;
  await reparer(s, id);
  const question = await s.ecrire('menu');
  await s.agir({ type: 'confirmer', id, oui: true });
  assert.match((await s.appuyer(question, 'Non, ça continue')).text.body, /a changé/);
  assert.equal((await s.etat()).tickets[0].statut, 'clos');
});

test('un numéro inconnu ou caché passe par un agent, sans ticket', async (t) => {
  const s = await lancer(t);
  const r = await s.ecrire('pas d’eau à Hafé', { from: '33770000001' });
  assert.match(r.text.body, /pas dans la liste/);
  const cache = await s.ecrire('pas d’eau', { from: undefined, from_user_id: 'SN.123' });
  assert.deepEqual([cache.recipient, cache.to], ['SN.123', undefined]);
  const e = await s.etat();
  assert.equal(e.tickets.length, 0);
  assert.deepEqual(e.messages.map((m) => [m.aVerifier, m.fiche.village]), [[true, null], [true, 'hafe']]);
});

test('vocal et photo : le robot dit qu’il ne les lit pas, un agent rappelle', async (t) => {
  const s = await lancer(t);
  const r = await s.dire(s.message({ type: 'audio', audio: { id: '1', mime_type: 'audio/ogg; codecs=opus', voice: true } }));
  assert.match(r.text.body, /ne sait pas encore lire[\s\S]*rappeler/);
  await s.dire(s.message({ type: 'image', image: { id: '2', caption: 'la pompe' } }));
  const e = await s.etat();
  assert.equal(e.tickets.length, 0);
  assert.deepEqual(e.messages.map((m) => [m.aVerifier, m.fiche.village, m.fiche.texte]), [
    [true, 'lohene', 'Photo WhatsApp, non lu par Woote. Légende : la pompe'],
    [true, 'lohene', 'Message vocal WhatsApp, non lu par Woote'],
  ]);
});

test('plusieurs messages ensemble ; accusés, réactions et autres numéros ignorés', async (t) => {
  const s = await lancer(t);
  await s.poster({ statuses: [{ id: 'wamid.x', status: 'read', recipient_id: CHEF }] });
  await s.poster({ messages: [s.message({ type: 'reaction', reaction: { emoji: 'x' } })] });
  await s.poster({ metadata: { phone_number_id: '2000' }, messages: [s.texte('pas d’eau')] });
  await s.poster({ messages: [s.texte('il y a une fuite'), s.texte('piste coupée')] });
  await attendre(() => s.envois.length === 2);
  assert.deepEqual((await s.etat()).tickets.map((x) => x.type), ['piste', 'fuite']);
});

test('Meta reçoit sa réponse sans attendre l’IA, et une panne d’envoi ne perd pas le ticket', async (t) => {
  let finir;
  const attente = new Promise((r) => { finir = r; });
  const s = await lancer(t, { panne: true, ia: { trier: async () => { await attente; throw new Error('trop lent'); } } });
  assert.equal((await s.poster({ messages: [s.texte('pas d’eau')] })).status, 200);
  assert.equal((await s.etat()).messages.length, 0);
  finir();
  await attendre(async () => (await s.etat()).tickets.length === 1);
});
