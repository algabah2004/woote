import test from 'node:test';
import assert from 'node:assert/strict';
import { appliquer, etatVide, sansSuite } from '../src/registre.js';
import { trier } from '../src/tri.js';
import { enTableau } from '../src/tableau.js';

const JOUR = 86_400_000, T0 = Date.UTC(2026, 11, 1, 9);
const signaler = (etat, texte, quand = T0) => appliquer(etat, { type: 'fiche', canal: 'SMS', fiche: trier(texte, 'lohene') }, quand);

test('une demande est « sans suite » après sept jours à la même étape', () => {
  const etat = etatVide();
  const { ticket } = signaler(etat, 'ndox amul 4 fan');
  assert.equal(sansSuite(ticket, T0 + 7 * JOUR - 1), false);
  assert.equal(sansSuite(ticket, T0 + 7 * JOUR), true);
  signaler(etat, 'ndox amul 5 fan', T0 + 6 * JOUR); // le village insiste : ce n'est pas une réponse de la mairie
  assert.equal(sansSuite(ticket, T0 + 7 * JOUR), true);
  appliquer(etat, { type: 'statut', id: ticket.id, statut: 'transmis' }, T0 + 8 * JOUR);
  assert.equal(sansSuite(ticket, T0 + 9 * JOUR), false);
  appliquer(etat, { type: 'statut', id: ticket.id, statut: 'a_confirmer' }, T0 + 9 * JOUR);
  assert.equal(sansSuite(ticket, T0 + 16 * JOUR), true); // le village n'a pas répondu
  appliquer(etat, { type: 'confirmer', id: ticket.id, oui: true }, T0 + 16 * JOUR);
  assert.equal(sansSuite(ticket, T0 + 60 * JOUR), false);
});

test('un acte d’état civil remonte sept jours avant la fin du délai', () => {
  const { acte } = signaler(etatVide(), 'naissance d’une fille');
  assert.equal(sansSuite(acte, T0 + 22 * JOUR), false);
  assert.equal(sansSuite(acte, T0 + 24 * JOUR), true);
});

test('un ticket d’avant cette règle utilise son suivi', () => {
  assert.equal(sansSuite({ statut: 'ouvert', ouvertLe: T0, suivi: [{ quand: T0 }] }, T0 + 8 * JOUR), true);
});

test('le tableau s’ouvre dans un tableur, sans formule et sans le texte des messages', () => {
  const etat = etatVide();
  signaler(etat, 'ndox amul 4 fan, appelez Awa');
  signaler(etat, 'naissance d’une fille', T0 + JOUR);
  etat.tickets[0].libelle = '=HYPERLINK("http://x";"clic")';
  const csv = enTableau(etat, T0 + 3 * JOUR);
  assert.ok(csv.startsWith('\uFEFFRéférence;Village;'));
  const lignes = csv.trimEnd().split('\r\n');
  assert.equal(lignes.length, 3);
  assert.match(lignes[1], /^C-\d+;Lohène;État civil;Naissance d’une fille;;À déclarer;1;2026-12-02;;2$/);
  assert.match(lignes[2], /;"'=HYPERLINK\(""http:\/\/x"";""clic""\)";Haute;À traiter;1;2026-12-01;;3$/);
  assert.doesNotMatch(csv, /Awa/);
});
