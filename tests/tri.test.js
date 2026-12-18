import test from 'node:test';
import assert from 'node:assert/strict';
import { trier, trouverVillage, normaliser } from '../src/tri.js';

// [message, type attendu, jours attendus, village attendu (par défaut celui de l'appelant)]
// Messages écrits par l'équipe : à remplacer par de vrais messages recueillis sur le terrain.
const CAS = [
  ['ndox amul ñetti fan', 'sans_eau', 3],
  ['ndiyam alaa gila balɗe tati', 'sans_eau', 3],
  ['laawol ngol bonii gila hanki', 'piste', 1],
  ['foofi ñaka depuis trois jours', 'sans_eau', 3],
  ['Ndox amul ci Keur Madike, ñaari fan', 'sans_eau', 2, 'keur-madike'],
  ['amunu ndox depuis hier', 'sans_eau', 1],
  ['lohene ndox amul 3 fan, robinet bi dafa yàqu', 'sans_eau', 3],
  ['ndox bi amul juróom ñaari fan', 'sans_eau', 7],
  ["il n'y a pas d'eau depuis 5 jours", 'sans_eau', 5],
  ['Il y a pas deau', 'sans_eau', null],
  ['plus d’eau à Ngiagne depuis deux semaines', 'sans_eau', 14, 'ngiagne'],
  ["l'eau ne coule plus", 'sans_eau', null],
  ['robinet sec depuis 4j', 'sans_eau', 4],
  ['coupure d’eau depuis avant-hier', 'sans_eau', 2],
  ['robinet bi dafa yàqu', 'panne_eau', null],
  ['le forage est en panne depuis hier', 'panne_eau', 1],
  ['la pompe ne marche plus', 'panne_eau', null],
  ['leau es salé', 'qualite', null],
  ['ndox mi dafa am xorom', 'qualite', null],
  ["l'eau est trouble", 'qualite', null],
  ['il y a une fuite sur la conduite', 'fuite', null],
  ["facture d'eau trop chère", 'facture', null],
  ["l'eau est revenue", 'eau_ok', null],
  ["l'eau est revenue après 3 jours sans eau", 'eau_ok', 3],
  ['ndox am na tey', 'eau_ok', 0],
  ["il y a de l'eau", 'eau_ok', null],
  ['la piste est coupée depuis hier', 'piste', 1],
  ['yoon wi dafa yàqu', 'piste', null],
  ['route inondée à Taiba Niangene', 'piste', null, 'taiba-nianghene'],
  ['le lampadaire ne marche pas', 'lumiere', null],
  ['pas de courant depuis 2 jours', 'lumiere', 2],
  ["le toit de l'école est cassé", 'ecole', null],
  ['yoon bi yàqu na depuis hier', 'piste', 1],
  ['pas de sage-femme au poste de santé', 'sante', null],
  ["pas encore d'eau", 'sans_eau', null],
  ["l'eau n'est pas revenue", 'sans_eau', null],
  ["l'eau est revenue hier mais coupée aujourd'hui", 'incompris', null],
  ["il n'y a pas de fuite", 'incompris', null],
  ['naissance garçon ce matin', 'naissance', 0],
  ['naissance d’une fille à Hafé', 'naissance', null, 'hafe'],
  ['un décès dans le village hier', 'deces', 1],
  ['bonjour, rappelez-moi', 'incompris', null],
  ['', 'incompris', null],
  // Le contraire du mot clé, ou autre chose : un agent lit.
  ['la piste est réparée merci', 'incompris', null],
  ["la piste n'est toujours pas réparée", 'piste', null],
  ["l'école est réparée merci", 'incompris', null],
  ['le courant est revenu', 'incompris', null],
  ["l'eau vient pa", 'sans_eau', null],
  ['ya pa deau depui 3 jour', 'sans_eau', 3],
  ["l'eau vient seulement la nuit", 'incompris', null],
  ["il y a de l'eau dans les salles de classe", 'incompris', null],
  ['ndox mi am na xet', 'incompris', null],
  ["pas d'eau et la piste est coupée", 'incompris', null],
  ['aucun décès cette semaine', 'incompris', null],
  ['la pompe est morte', 'incompris', null],
  ['le toit de lecole est tombé', 'ecole', null],
  ['ndox amul ñenti fan', 'sans_eau', 4],
];

for (const [texte, type, jours, village = 'lohene'] of CAS) {
  test(`tri : « ${texte} »`, () => {
    const f = trier(texte, 'lohene');
    assert.deepEqual([f.type, f.jours, f.village], [type, jours, village]);
  });
}

test('urgence : 3 jours sans eau est une urgence haute, 1 jour non', () => {
  assert.equal(trier('pas d’eau depuis 3 jours', 'hafe').urgence, 'haute');
  assert.equal(trier('pas d’eau depuis hier', 'hafe').urgence, 'moyenne');
  assert.equal(trier('pas d’eau depuis hier, des enfants sont malades', 'hafe').urgence, 'haute');
});

test('villages : fautes tolérées, nom le plus précis retenu, rien d’inventé', () => {
  const v = (t) => trouverVillage(normaliser(t))?.village.id;
  assert.equal(v('a keur madikey'), 'keur-madike');
  assert.equal(v('ndiobene talene'), 'ndiobene-talene');
  assert.equal(v('ndiobene'), 'ndiobene');
  assert.equal(v('mbiteyene'), undefined, 'ambigu : Abdou, Momat ou Darou');
  assert.equal(v('kaolack'), undefined);
});

test('sans numéro connu ni village cité, le village reste vide', () => {
  assert.equal(trier('pas d’eau').village, null);
});

test("Une toiture d’école qui prend l’eau ne signale pas un forage en panne", () => {
  assert.equal(trier("Le toit de l’école est abîmé. Quand il pleut, la classe prend l’eau.").type, 'ecole');
  assert.equal(trier("Il n’y a plus d’eau à l’école.").type, 'sans_eau');
});
