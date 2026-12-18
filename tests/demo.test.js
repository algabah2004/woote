import test from 'node:test';
import assert from 'node:assert/strict';
import { demandeLocale, ouvrirSource } from '../src/source.js';

test('Démo sans serveur, du vocal au retour du village', async t => {
  const valeurs = new Map();
  const simulation = {
    localStorage: { getItem: k => valeurs.get(k), setItem: (k,v) => valeurs.set(k,v) },
    document: { querySelector: () => null },
    addEventListener: () => {},
  };
  for (const [k,v] of Object.entries(simulation)) {
    const ancien = Object.getOwnPropertyDescriptor(globalThis,k);
    Object.defineProperty(globalThis,k,{configurable:true,value:v});
    t.after(() => ancien ? Object.defineProperty(globalThis,k,ancien) : delete globalThis[k]);
  }
  const audio = 'data:audio/webm;base64,AA==';
  const d = demandeLocale(null,{ village:'ndiedieng', langue:'wo', audio });
  assert.equal(d.statut,'a_verifier');
  const mairie = await ouvrirSource();
  assert.equal(mairie.etat.messages[0].audio,audio);
  const { ticket } = await mairie.agir({type:'corriger', id:d.reference, village:'ndiedieng', nature:'panne_eau'});
  for (const statut of ['transmis','a_confirmer']) {
    await mairie.agir({type:'statut',id:ticket.id,statut});
    assert.equal(demandeLocale(d.jeton).statut,statut);
  }
  assert.equal(demandeLocale(d.jeton,{confirme:false}).statut,'ouvert');
  mairie.recommencer();
  assert.throws(() => demandeLocale(d.jeton), /expiré/);
  const alerte = demandeLocale(null,{village:'lohene',langue:'fr',audio,transcription:'Coupure d’eau depuis trois jours'});
  assert.equal(alerte.alerte,'Pas d’eau · depuis 3 jours · priorité haute');
  assert.equal((await ouvrirSource()).etat.messages[0].aVerifier,false);
});
