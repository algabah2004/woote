import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { creerServeur } from '../serveur/application.js';

const basic = (m) => 'Basic ' + Buffer.from('mairie:' + m).toString('base64');
async function lancer(t, options = {}) {
  const dossier = mkdtempSync(join(tmpdir(), 'woote-acces-'));
  const s = creerServeur({ dossier, motDePasse: 'quatre mots bien longs', ...options });
  await new Promise((r) => s.listen(0, '127.0.0.1', r));
  t.after(() => { s.close(); s.closeAllConnections(); rmSync(dossier, { recursive: true, force: true }); });
  const url = `http://127.0.0.1:${s.address().port}/`;
  return { url, entrer: async (m, plus) => (await fetch(url + 'api/etat', { headers: { ...(m && { authorization: basic(m) }), ...plus } })).status };
}

test('dix mots de passe faux bloquent la mairie cinq minutes, jamais les habitants', async (t) => {
  let maintenant = Date.UTC(2026, 11, 26);
  const { url, entrer } = await lancer(t, { horloge: () => maintenant });
  for (let i = 0; i < 30; i++) assert.equal(await entrer(), 401); // ouvrir la page n'est pas un essai
  for (let i = 0; i < 10; i++) assert.equal(await entrer('faux' + i), 401);
  assert.equal(await entrer('quatre mots bien longs'), 429);
  const depot = await fetch(url + 'api/village', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ village: 'lohene', texte: 'piste coupée' }) });
  assert.equal(depot.status, 200);
  maintenant += 5 * 60_000;
  assert.equal(await entrer('quatre mots bien longs'), 200);
});

test('un agent connecté sur la même adresse ne remet pas les essais à zéro, et n’est pas bloqué par eux', async (t) => {
  const { url, entrer } = await lancer(t);
  const bon = { authorization: basic('quatre mots bien longs') };
  const r = await fetch(url + 'api/etat', { headers: bon });
  assert.match(r.headers.get('set-cookie'), /^woote-poste=[0-9a-f]{64}; Path=\/; HttpOnly; SameSite=Strict$/);
  const cookie = r.headers.get('set-cookie').split(';')[0];
  const codes = [];
  for (let i = 0; i < 40; i++) {
    codes.push(await entrer('faux' + i));
    assert.equal(await entrer('quatre mots bien longs', { cookie }), 200);
  }
  assert.equal(codes.filter((c) => c === 401).length, 10);
  assert.equal(await entrer('quatre mots bien longs'), 429); // poste inconnu
  assert.equal(await entrer('', { cookie }), 401); // le cookie seul n'ouvre rien
  assert.equal(await entrer('faux', { cookie: 'woote-poste=' + '0'.repeat(64) }), 429);
  for (let i = 0; i < 10; i++) assert.equal(await entrer('faux', { cookie }), 401);
  assert.equal(await entrer('quatre mots bien longs', { cookie }), 429); // volé, il ne donne pas d'essais illimités
});

test('un visiteur ne change pas d’adresse avec un en-tête, sauf si l’hébergeur est configuré', async (t) => {
  const direct = await lancer(t);
  for (let i = 0; i < 10; i++) await direct.entrer('faux', { 'x-real-ip': '10.0.0.' + i });
  assert.equal(await direct.entrer('faux', { 'x-real-ip': '10.0.1.1' }), 429);
  const heberge = await lancer(t, { enteteAdresse: 'x-real-ip' });
  for (let i = 0; i < 10; i++) await heberge.entrer('faux', { 'x-real-ip': '10.0.0.1' });
  assert.equal(await heberge.entrer('quatre mots bien longs', { 'x-real-ip': '10.0.0.1' }), 429);
  assert.equal(await heberge.entrer('quatre mots bien longs', { 'x-real-ip': '10.0.0.2' }), 200);
});

test('chaque page n’autorise que les scripts de Woote', async (t) => {
  const { url } = await lancer(t, { motDePasse: undefined });
  for (const page of ['', 'bureau.html', 'village.html', 'pitch.html', 'credits.html']) {
    const r = await fetch(url + page);
    const regle = /script-src ([^;]+)/.exec(r.headers.get('content-security-policy'))[1];
    assert.doesNotMatch(regle, /unsafe|https:|data:/);
    const texte = await r.text();
    for (const [, attributs, code] of texte.matchAll(/<script([^>]*)>([\s\S]*?)<\/script>/g)) {
      if (!/src=/.test(attributs)) assert.ok(regle.includes(createHash('sha256').update(code).digest('base64')), page);
    }
    assert.equal(r.headers.get('referrer-policy'), 'same-origin');
  }
});
