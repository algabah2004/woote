import test from 'node:test';
import assert from 'node:assert/strict';
import { appliquer, chiffres, completer, enAttente, enAlerte, etatDemo, etatVide, joursCetteSemaine } from '../src/registre.js';
import { creerAppel } from '../src/appel.js';
import { bilanSemaine, repondre } from '../src/assistant.js';
import { trier } from '../src/tri.js';

const T = Date.UTC(2026, 11, 7);
const JOUR = 86_400_000;
const dire = (e, texte, village = 'lohene') => appliquer(e, { type: 'fiche', canal: 'SMS', fiche: trier(texte, village) }, T);
const reparer = (e, id) => {
  appliquer(e, { type: 'statut', id, statut: 'transmis' }, T + JOUR);
  appliquer(e, { type: 'statut', id, statut: 'a_confirmer' }, T + JOUR);
};

test('parcours complet : signalement, réparation, confirmation par le village', () => {
  const e = etatVide();
  const { ticket } = dire(e, 'ndox amul 5 fan');
  assert.equal(ticket.statut, 'ouvert');
  assert.equal(joursCetteSemaine(e, 'lohene'), 2);
  assert.ok(enAlerte(e, 'lohene'));

  reparer(e, ticket.id);
  appliquer(e, creerAppel('lohene', ticket).touche('2'), T + JOUR);
  assert.equal(ticket.statut, 'ouvert', 'le village peut refuser la réparation');

  reparer(e, ticket.id);
  appliquer(e, creerAppel('lohene', ticket).touche('1'), T + 2 * JOUR);
  assert.equal(ticket.statut, 'clos');
  assert.equal(chiffres(e).delai, 2);
});

test('la Mairie ne peut pas fermer un ticket elle-même', () => {
  const e = etatVide();
  const { ticket } = dire(e, 'fuite');
  assert.throws(() => appliquer(e, { type: 'statut', id: ticket.id, statut: 'clos' }, T), { code: 'ACTION_INVALIDE' });
});

test('un problème déjà signalé complète le ticket au lieu d’en créer un autre', () => {
  const e = etatVide();
  dire(e, 'pas d’eau depuis hier');
  const { ticket } = dire(e, 'pas d’eau depuis 4 jours');
  assert.equal(e.tickets.length, 1);
  assert.deepEqual([ticket.signalements, ticket.urgence, ticket.jours], [2, 'haute', 4]);
});

test('« il y a de l’eau » au téléphone : la coupure en cours passe à confirmer', () => {
  const e = etatVide();
  const { ticket } = dire(e, 'pas d’eau depuis 4 jours');
  const { message } = appliquer(e, { type: 'jours', village: 'lohene', jours: 3, canal: 'WhatsApp' }, T);
  assert.deepEqual([ticket.statut, message.suite, message.canal], ['a_confirmer', ticket.id, 'WhatsApp']);
});

test('tous les services sont suivis : eau, équipements et état civil', () => {
  const e = etatVide();
  dire(e, 'le toit de l’école est cassé', 'ngiagne');
  dire(e, 'naissance d’une fille', 'ngiagne');
  const c = chiffres(e);
  assert.deepEqual([c.attendent, c.ouvertsEau, c.pannes, c.actes], [1, 0, 1, 1]);
  assert.equal(enAttente(e, 'ngiagne').length, 2);
});

test('un message incompris n’est jamais perdu : un agent le classe', () => {
  const e = etatVide();
  const { message } = dire(e, 'bonjour');
  assert.ok(message.aVerifier);
  assert.equal(e.tickets.length, 0);
  const correction = { type: 'corriger', id: message.id, nature: 'fuite', village: 'hafe' };
  assert.equal(appliquer(e, correction, T).ticket.village, 'hafe');
  assert.equal(message.aVerifier, false);
  assert.throws(() => appliquer(e, correction, T), { code: 'ACTION_INVALIDE' });
});

test('appel : les touches mènent à la bonne action', () => {
  const jouer = (...touches) => {
    const a = creerAppel('hafe');
    return touches.map((t) => a.touche(t)).at(-1);
  };
  assert.deepEqual(jouer('1', '1', '4'), { type: 'jours', village: 'hafe', jours: 4 });
  assert.equal(jouer('1', '1', '9'), null);
  assert.equal(jouer('1', '2', '3').fiche.urgence, 'haute');
  assert.equal(jouer('2', '1').fiche.type, 'piste');
  assert.equal(jouer('3', '1').fiche.libelle, 'Naissance d’une fille');
  assert.equal(jouer('2', '2').fiche.type, 'ecole');
  assert.equal(jouer('2', '3').fiche.urgence, 'haute');
  assert.equal(jouer('3', '3').fiche.domaine, 'etatcivil');
  assert.equal(jouer('3', '*', '1', '2', '1').fiche.type, 'sans_eau');
  assert.equal(jouer('7'), null);
});

test('les actions invalides sont refusées sans modifier l’état', () => {
  const e = etatDemo(T);
  const { message } = dire(e, 'bonjour');
  const avant = JSON.stringify(e);
  const invalides = [
    null, {},
    { type: 'jours', village: '__proto__', jours: 3 },
    { type: 'jours', village: 'hafe', jours: 8 },
    { type: 'statut', id: 'E-9999', statut: 'transmis' },
    { type: 'corriger', id: message.id, nature: 'constructor', village: 'hafe' },
    { type: 'corriger', id: message.id, nature: 'fuite', village: 'ailleurs' },
  ];
  for (const a of invalides) assert.throws(() => appliquer(e, a, T), { code: 'ACTION_INVALIDE' });
  assert.equal(JSON.stringify(e), avant);
});

test('assistant : les réponses viennent du registre', () => {
  const e = etatDemo(T);
  const question = 'Quels villages ont eu moins de 3 jours d’eau cette semaine ?';
  assert.deepEqual(repondre(question, e, T).liste, ['Keur Madiké : 1 jour', 'Mbitéyène Momat : 2 jours', 'Ndjigane Sérèr : 2 jours']);
  appliquer(e, { type: 'jours', village: 'lohene', jours: 0 }, T);
  assert.equal(repondre(question, e, T).liste[0], 'Lohène : 0 jour');
  assert.match(repondre('Quelle est la situation à Keur Madiké ?', e, T).texte, /1 jour d’eau/);
  assert.equal(repondre('Quelles pistes sont coupées ?', e, T).liste.length, 1);
  assert.equal(repondre('Quelles naissances restent à déclarer ?', e, T).liste.length, 1);
  assert.match(repondre('Que faut-il traiter en premier ?', e, T).liste[0], /Keur Madiké/);
  const titres = bilanSemaine(e, T).sections.map(([t]) => t).join();
  for (const mot of ['Eau', 'écoles', 'État civil']) assert.ok(titres.includes(mot), mot);
  assert.match(repondre('Qui gagnera la coupe du monde ?', e, T).texte, /ne sais pas/);
});

test('un registre plus ancien reçoit les villages ajoutés depuis', () => {
  const etat = etatVide();
  delete etat.villages.lohene;
  delete etat.etatcivil;
  const complet = completer(etat);
  const r = appliquer(complet, { type: 'fiche', canal: 'SMS', fiche: trier('pas d’eau depuis 5 jours', 'lohene') });
  assert.equal(r.ticket.village, 'lohene');
  assert.equal(joursCetteSemaine(complet, 'lohene'), 2);
});

test('« c’est réparé, merci » ne rouvre pas un ticket qui attend la confirmation', () => {
  const etat = etatVide();
  const { ticket } = appliquer(etat, { type: 'fiche', canal: 'SMS', fiche: trier('la piste est coupée', 'arwal') });
  appliquer(etat, { type: 'statut', id: ticket.id, statut: 'transmis' });
  appliquer(etat, { type: 'statut', id: ticket.id, statut: 'a_confirmer' });
  const r = appliquer(etat, { type: 'fiche', canal: 'SMS', fiche: trier('la piste est réparée merci', 'arwal') });
  assert.equal(ticket.statut, 'a_confirmer');
  assert.equal(r.message.aVerifier, true);
});

test('classer un message dix jours après garde sa date et son urgence', () => {
  const jour = 86_400_000;
  const etat = etatVide();
  const { message } = appliquer(etat, { type: 'fiche', canal: 'SMS', fiche: trier('bonjour, des enfants sont malades', 'arwal') }, 100 * jour);
  const { ticket } = appliquer(etat, { type: 'corriger', id: message.id, village: 'arwal', nature: 'equipement' }, 110 * jour);
  assert.deepEqual([ticket.ouvertLe, ticket.urgence], [100 * jour, 'haute']);
});
