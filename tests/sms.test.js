import test from 'node:test';
import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { creerServeur } from '../serveur/application.js';
import { choisirDemande, enSms, lireConfirmation, question } from '../serveur/sms.js';
import { TYPES, completer } from '../src/registre.js';
import { VILLAGES } from '../src/villages.js';

const CLE = 'cle-de-test', CHEF = '+221770000001', ADJOINTE = '+221770000002', AUTRE = '+221770000003';

async function lancer(t, { panne = false, horloge = Date.now } = {}) {
  const dossier = mkdtempSync(join(tmpdir(), 'woote-sms-'));
  const envoyes = [];
  const s = creerServeur({
    dossier, horloge, cleSms: CLE, journal: () => {},
    contacts: { [CHEF]: 'lohene', [ADJOINTE]: 'lohene', [AUTRE]: 'arwal' },
    envoyerSms: async (numero, texte) => { if (panne) throw new Error('crédit épuisé'); envoyes.push([numero, texte]); },
  });
  await new Promise((r) => s.listen(0, '127.0.0.1', r));
  t.after(() => { s.close(); s.closeAllConnections(); rmSync(dossier, { recursive: true, force: true }); });
  const base = `http://127.0.0.1:${s.address().port}`;
  let numero = 0;
  const sms = async (message, sender = CHEF, id = `sms-${++numero}`) => {
    const corps = JSON.stringify({ event: 'sms:received', id, payload: { message, sender } });
    const heure = Math.floor(horloge() / 1000);
    const r = await fetch(`${base}/api/sms`, { method: 'POST', body: corps, headers: { 'x-timestamp': heure, 'x-signature': createHmac('sha256', CLE).update(corps + heure).digest('hex') } });
    assert.equal(r.status, 200);
    return envoyes.at(-1)?.[1];
  };
  const action = async (a) => (await (await fetch(`${base}/api/action`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(a) })).json());
  const etat = async () => (await (await fetch(`${base}/api/etat`)).json()).etat;
  const reparer = async (id) => { for (const statut of ['transmis', 'a_confirmer']) await action({ type: 'statut', id, statut }); };
  return { sms, action, etat, reparer, envoyes };
}

test('le village répond NON puis OUI par SMS : la demande se rouvre, puis se ferme', async (t) => {
  const { sms, etat, reparer, envoyes } = await lancer(t);
  await sms('ndox amul 4 fan');
  const { id } = (await etat()).tickets[0];
  envoyes.length = 0;
  await reparer(id);
  assert.deepEqual(envoyes.map(([n]) => n), [CHEF, ADJOINTE]); // les deux contacts, et eux seuls
  assert.match(envoyes[0][1], new RegExp(`OUI ${id} ou NON ${id}`));
  assert.match(await sms('Non'), /rouvert/);
  assert.equal((await etat()).tickets[0].statut, 'ouvert');
  await reparer(id);
  assert.match(await sms(`waaw ${id}`, ADJOINTE), /fermé/);
  const ticket = (await etat()).tickets[0];
  assert.equal(ticket.statut, 'clos');
  assert.match(ticket.suivi.at(-1).quoi, /confirmée par le village, par SMS/);
  assert.ok(ticket.suivi.some((x) => x.quoi === 'Question envoyée au village par SMS'));
  assert.equal((await etat()).messages.length, 1); // une réponse claire n'encombre pas les agents
});

test('deux réparations annoncées ne sont jamais confondues', async (t) => {
  const { sms, etat, reparer } = await lancer(t);
  await sms('ndox amul 4 fan');
  await sms('le toit de l’école est cassé');
  const [ecole, eau] = (await etat()).tickets;
  await reparer(ecole.id);
  await reparer(eau.id);
  const reponse = await sms('oui');
  assert.ok(reponse.includes(ecole.id) && reponse.includes(eau.id));
  assert.ok((await etat()).tickets.every((x) => x.statut === 'a_confirmer'));
  await sms(`OUI ${eau.id.replace('-', '').replace(/0+/, '')}`); // « OUI E2 »
  const statuts = Object.fromEntries((await etat()).tickets.map((x) => [x.id, x.statut]));
  assert.deepEqual(statuts, { [ecole.id]: 'a_confirmer', [eau.id]: 'clos' });
});

test('un OUI d’abord ambigu ne ferme pas l’autre réparation quand la première est réglée', async (t) => {
  const { sms, etat, reparer } = await lancer(t);
  await sms('ndox amul 4 fan');
  await sms('la piste est coupée');
  const [piste, eau] = (await etat()).tickets;
  await reparer(eau.id);
  await reparer(piste.id);
  const statut = async (id) => (await etat()).tickets.find((x) => x.id === id).statut;
  await sms('OUI');
  assert.match(await sms(`OUI ${eau.id}`, ADJOINTE), /Pas d'eau \(E-\d+\).*fermée/); // le problème est nommé, pas seulement le numéro
  assert.match(await sms('OUI'), new RegExp(`OUI ${piste.id} ou NON ${piste.id}`));
  assert.equal(await statut(piste.id), 'a_confirmer');
  const notes = () => etat().then((e) => e.tickets.find((x) => x.id === piste.id).suivi.filter((x) => /sans numéro, village à appeler/.test(x.quoi)).length);
  assert.equal(await notes(), 1); // l'agent le voit, une seule fois
  await sms('NON');
  assert.equal(await notes(), 1);
  assert.equal(await statut(piste.id), 'a_confirmer');
  await sms(piste.id); // le numéro seul ne dit ni oui ni non
  assert.equal(await statut(piste.id), 'a_confirmer');
  assert.match(await sms(`oui ${piste.id.slice(2)}`), /fermée/);
  assert.equal(await statut(piste.id), 'clos');
  assert.equal((await etat()).messages.length, 2);
});

test('deux réparations ne sont pas confondues non plus quand elles attendent depuis longtemps', async (t) => {
  const JOUR = 86_400_000;
  let maintenant = Date.UTC(2026, 11, 1, 9);
  const { sms, etat, reparer } = await lancer(t, { horloge: () => maintenant });
  const statut = async (id) => (await etat()).tickets.find((x) => x.id === id).statut;
  await sms('ndox amul 4 fan');
  await sms('la piste est coupée');
  const [piste, eau] = (await etat()).tickets;
  await reparer(eau.id);
  await reparer(piste.id);
  maintenant += 20 * JOUR; // les deux annonces sont anciennes, la fermeture est du jour
  await sms('OUI');
  await sms(`OUI ${eau.id}`, ADJOINTE);
  await sms('OUI');
  assert.equal(await statut(piste.id), 'a_confirmer');
  await sms(`OUI ${piste.id}`);

  await sms('ndox amul 4 fan');
  const eau2 = (await etat()).tickets[0];
  await reparer(eau2.id);
  maintenant += 20 * JOUR; // eau confirmée tard, le jour où l'école est annoncée
  await sms(`OUI ${eau2.id}`);
  await sms('le toit de l’école est cassé');
  const ecole = (await etat()).tickets[0];
  await reparer(ecole.id);
  maintenant += 2 * JOUR;
  assert.match(await sms('OUI', ADJOINTE), new RegExp(`OUI ${ecole.id}`));
  assert.equal(await statut(ecole.id), 'a_confirmer');
  maintenant += 15 * JOUR; // plus aucune autre question récente : le doute est levé
  await sms('OUI');
  assert.equal(await statut(ecole.id), 'clos');
});

test('le second contact qui répond après le premier : OUI est entendu, NON va chez un agent', async (t) => {
  const { sms, etat, reparer } = await lancer(t);
  await sms('ndox amul 4 fan');
  await reparer((await etat()).tickets[0].id);
  await sms('oui');
  assert.match(await sms('oui', ADJOINTE), /déjà fermée/);
  assert.equal((await etat()).messages.length, 1);
  await sms('non', ADJOINTE);
  assert.equal((await etat()).messages[0].aVerifier, true);
});

test('« Oui l’eau est revenue » après l’annonce repose la question au lieu de se perdre', async (t) => {
  const { sms, etat, reparer } = await lancer(t);
  await sms('ndox amul 4 fan');
  const { id } = (await etat()).tickets[0];
  await reparer(id);
  assert.match(await sms('Oui l’eau est revenue'), new RegExp(`Est-ce réglé.*${id}`));
  assert.equal((await etat()).messages[0].suite, id);
  await sms('oui');
  assert.equal((await etat()).tickets[0].statut, 'clos');
});

test('un autre village ou un inconnu ne ferme rien', async (t) => {
  const { sms, etat, reparer } = await lancer(t);
  await sms('ndox amul 4 fan');
  const { id } = (await etat()).tickets[0];
  await reparer(id);
  assert.match(await sms(`oui ${id}`, AUTRE), /n'attend pas de réponse/);
  await sms(`oui ${id}`, '+221779999999');
  await sms(`oui ${id}`, '+33770000001');
  assert.equal((await etat()).tickets[0].statut, 'a_confirmer');
});

test('le même SMS reçu deux fois ne compte qu’une fois', async (t) => {
  const { sms, etat, reparer } = await lancer(t);
  await sms('ndox amul 4 fan');
  const { id } = (await etat()).tickets[0];
  await reparer(id);
  await sms('non', CHEF, 'meme');
  await reparer(id);
  await sms('non', CHEF, 'meme');
  assert.equal((await etat()).tickets[0].statut, 'a_confirmer');
});

test('le retour de l’eau annoncé par le village demande sa confirmation dans la réponse', async (t) => {
  const { sms, etat } = await lancer(t);
  await sms('ndox amul 4 fan');
  assert.match(await sms('l’eau est revenue'), /Est-ce réglé/);
  await sms('oui');
  assert.equal((await etat()).tickets[0].statut, 'clos');
});

test('un SMS qui ne part pas est écrit dans le suivi, et la réparation reste annoncée', async (t) => {
  const { sms, etat, reparer } = await lancer(t, { panne: true });
  await sms('ndox amul 4 fan');
  await reparer((await etat()).tickets[0].id);
  const ticket = (await etat()).tickets[0];
  assert.equal(ticket.statut, 'a_confirmer');
  assert.equal(ticket.suivi.at(-1).quoi, 'SMS non parti, village à appeler');
});

test('seule une réponse claire compte, le reste va à un agent', () => {
  for (const [texte, oui, reference] of [
    ['OUI', true, null], ['Oui merci', true, null], ['1', true, null], ['Waaw, c’est réglé', true, null],
    ['non E-0004', false, 'E-0004'], ['e4 oui', true, 'E-0004'], ['Déedéet', false, null], ['NON P 12', false, 'P-0012'],
    ['waaw jërëjëf', true, null], ['Déet', false, null], ['oui oui', true, null], ['oui c’est bon', true, null],
    ['OUI 0008', true, '-0008'], ['non 8', false, '-0008'], ['1 0008', true, '-0008'], ['E-0004', null, 'E-0004'], ['0008', null, '-0008'],
  ]) assert.deepEqual(lireConfirmation(texte), { oui, reference }, texte);
  for (const texte of ['oui mais l’eau est sale', 'oui non', 'non c’est réglé', 'pas encore', 'ndox amul 1 fan', '', 'oui pour la piste', '12', 'non c’est bon', 'oui 3 jours', 'non c’est pas bon']) {
    assert.equal(lireConfirmation(texte), null, texte);
  }
});

test('la question tient dans un seul SMS, dans tous les villages et pour tous les sujets', () => {
  const GSM = /^[@£$¥èéùìòÇ\nØøÅåÆæßÉ !"#%&'()*+,\-./0-9:;<=>?¡A-ZÄÖÑÜ§¿a-zäöñüà_]*$/;
  for (const v of VILLAGES) for (const [, libelle] of Object.values(TYPES)) {
    const texte = enSms(question({ id: 'E-0123', village: v.id, libelle }));
    assert.match(texte, GSM);
    assert.ok(texte.length <= 160, `${texte.length} : ${texte}`);
  }
  const tous = Object.values(TYPES).map(([, libelle], i) => ({ id: `P-${1000 + i}`, village: 'lohene', libelle })).sort((a, b) => b.libelle.length - a.libelle.length);
  for (let n = 2; n <= tous.length; n++) {
    const texte = enSms(choisirDemande(tous.slice(0, n)));
    assert.ok(texte.length <= 160, `${texte.length} : ${texte}`);
    const cites = texte.split('. Répondez')[0].match(/P-\d+/g).length;
    assert.equal(cites + Number(/et (\d+) autre/.exec(texte)?.[1] ?? 0), n); // aucune demande passée sous silence
  }
  assert.equal(enSms('L’école « fête » ŋ'), 'L\'école "fete" ng');
});

test('un registre d’avant les SMS reçoit une date d’annonce pour ce qui attend déjà le village', () => {
  const { tickets } = completer({ tickets: [{ statut: 'a_confirmer', ouvertLe: 1, suivi: [{ quand: 5 }] }, { statut: 'ouvert', ouvertLe: 1, suivi: [] }] });
  assert.deepEqual(tickets.map((t) => t.annonceLe), [5, undefined]);
});
