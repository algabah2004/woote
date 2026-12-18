import { test } from 'node:test';
import assert from 'node:assert/strict';
import { repondreMaire } from '../serveur/maire.js';
import { BRIEFING, repondre } from '../src/assistant.js';
import { etatDemo, etatVide } from '../src/registre.js';

const env = { WOOTE_MAIRE_IA:'1', DEEPSEEK_API_KEY:'test' };
const question = 'Où en sommes-nous, Woote ?';

test('Le point du jour distingue les urgences des confirmations attendues', () => {
  const r = repondre(BRIEFING, etatDemo());
  assert.match(r.texte,/3 urgences/);
  assert.match(r.texte,/1 réparation à confirmer/);
  assert.match(r.texte,/Priorité à Keur Madiké/);
  assert.match(repondre(BRIEFING, etatVide()).texte,/Aucune intervention/);
});

test('DeepSeek associe la demande à une requête sans recevoir le registre nominatif', async () => {
  const e = etatDemo();
  e.messages[0].fiche.texte = 'SENSIBLE';
  let corps;
  const envoyer = async (_,options) => {
    corps = options.body;
    return Response.json({ choices:[{ message:{ content:'{"requete":"situation","texte":"inventé"}' } }] });
  };
  const r = await repondreMaire(question + ' +221770000000', e, Date.now(), true, env, envoyer);
  assert.doesNotMatch(corps,/SENSIBLE|221770000000|Keur Madiké/);
  assert.match(r.texte,/DeepSeek/);
  assert.match(r.texte,/3 urgences/);
  assert.doesNotMatch(r.texte,/inventé/);
});

test('La mairie reste disponible sans clé, en cas de panne ou de réponse invalide', async () => {
  const e = etatDemo();
  const local = repondre(question,e);
  const simuler = async () => { throw Error('indisponible'); };
  assert.deepEqual(await repondreMaire(question,e,Date.now(),true,{},simuler),local);
  assert.deepEqual(await repondreMaire(question,e,Date.now(),true,env,simuler),local);
  assert.deepEqual(await repondreMaire(question,e,Date.now(),true,env,async () => Response.json({})),local);
});

test('Aucun appel payant sans accord explicite et activation de la mairie', async () => {
  const e = etatDemo();
  let appels = 0;
  const envoyer = () => { appels++; throw Error('indisponible'); };
  for (const accord of [false,'true',undefined,1]) {
    await repondreMaire(question,e,Date.now(),accord,env,envoyer);
  }
  await repondreMaire(question,e,Date.now(),true,{...env, WOOTE_MAIRE_IA:'0'},envoyer);
  await repondreMaire(BRIEFING,e,Date.now(),true,env,envoyer);
  assert.equal(appels,0);
});
