import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { creerServeur } from '../serveur/application.js';

const JOUR = 86_400_000;
async function lancer(t, dossier, horloge) {
  const journal = [];
  const s = creerServeur({ dossier, horloge, journal: (m) => journal.push(String(m)) });
  await new Promise((r) => s.listen(0, '127.0.0.1', r));
  t.after(() => { s.close(); s.closeAllConnections(); });
  const url = `http://127.0.0.1:${s.address().port}/`;
  const deposer = (texte, plus) => fetch(url + 'api/village', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ village: 'lohene', texte, ...plus }) });
  return { deposer, journal };
}
const neuf = (t) => {
  const d = mkdtempSync(join(tmpdir(), 'woote-disque-'));
  t.after(() => rmSync(d, { recursive: true, force: true }));
  return d;
};

test('une copie par jour d’usage, sept au plus, et chacune se relit', async (t) => {
  const dossier = neuf(t);
  let maintenant = Date.UTC(2026, 11, 1, 9);
  const { deposer } = await lancer(t, dossier, () => maintenant);
  for (let i = 0; i < 10; i++, maintenant += JOUR) {
    await deposer(`panne ${i}`);
    await deposer(`panne ${i} bis`);
  }
  const copies = readdirSync(join(dossier, 'copies')).sort();
  assert.equal(copies.length, 7);
  assert.equal(copies.at(-1), 'registre-2026-12-10.json');
  // La copie du 10 est l'état laissé le 9 au soir : neuf jours de deux messages.
  assert.equal(JSON.parse(readFileSync(join(dossier, 'copies', copies.at(-1)))).etat.messages.length, 18);
});

test('un registre abîmé arrête le démarrage et nomme la dernière copie lisible', async (t) => {
  const dossier = neuf(t);
  let maintenant = Date.UTC(2026, 11, 1, 9);
  const { deposer } = await lancer(t, dossier, () => maintenant);
  for (let i = 0; i < 4; i++, maintenant += JOUR) await deposer('panne');
  writeFileSync(join(dossier, 'registre.json'), '');
  writeFileSync(join(dossier, 'copies', 'registre-2026-12-04.json'), '{"eta');
  assert.throws(() => creerServeur({ dossier }), /Rien n’a été effacé.*registre-2026-12-03\.json/s);
  assert.equal(readFileSync(join(dossier, 'registre.json'), 'utf8'), '');
  const suivi = readFileSync(join(dossier, 'copies', 'registre-2026-12-03.json'));
  writeFileSync(join(dossier, 'registre.json'), suivi); // la reprise annoncée fonctionne
  assert.doesNotThrow(() => creerServeur({ dossier }));
});

test('une copie de secours impossible n’empêche pas un signalement', async (t) => {
  const dossier = neuf(t);
  writeFileSync(join(dossier, 'copies'), 'un fichier à la place du dossier');
  const { deposer, journal } = await lancer(t, dossier);
  assert.equal((await deposer('panne')).status, 200);
  assert.ok(journal.some((m) => m.includes('Copie de secours impossible')));
});

test('si le registre ne peut pas être écrit, le village reçoit une erreur et aucun fichier ne traîne', async (t) => {
  const dossier = neuf(t);
  mkdirSync(join(dossier, 'registre.json.tmp')); // l'écriture échoue, même pour root
  const { deposer } = await lancer(t, dossier);
  const jpeg = Buffer.from([0xff, 0xd8, 1, 0xff, 0xd9]).toString('base64');
  const r = await deposer('panne', { audio: 'data:audio/webm;base64,YWJj', photo: 'data:image/jpeg;base64,' + jpeg });
  assert.equal(r.status, 500);
  assert.deepEqual(readdirSync(join(dossier, 'vocaux')), []);
});

test('une horloge en avance ne fait pas reprendre un vieux registre', async (t) => {
  const dossier = neuf(t);
  let maintenant = Date.UTC(2026, 11, 1, 9);
  const { deposer } = await lancer(t, dossier, () => maintenant);
  await deposer('panne');
  maintenant = Date.UTC(2030, 0, 1);
  await deposer('panne');
  for (let i = 2; i < 12; i++) { maintenant = Date.UTC(2026, 11, i, 9); await deposer('panne'); }
  assert.equal(readdirSync(join(dossier, 'copies')).filter((n) => n.includes('2026')).length, 7);
  writeFileSync(join(dossier, 'registre.json'), '');
  assert.throws(() => creerServeur({ dossier }), /reprendre au 2026-12-11/);
});

test('un registre absent alors que des copies existent arrête le démarrage', async (t) => {
  const dossier = neuf(t);
  const { deposer } = await lancer(t, dossier);
  await deposer('panne');
  await deposer('panne');
  rmSync(join(dossier, 'registre.json'));
  assert.throws(() => creerServeur({ dossier }), /Registre absent.*copies de secours existent/s);
  rmSync(join(dossier, 'copies'), { recursive: true });
  assert.doesNotThrow(() => creerServeur({ dossier }));
});
