import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { groupesVisibles } from '../src/groupes.js';
import { VILLAGES } from '../src/villages.js';

test('Le bureau ne possède plus d’ancien accueil à peindre avant le script', () => {
  const page = readFileSync(new URL('../bureau.html', import.meta.url), 'utf8');
  assert.doesNotMatch(page, /id="accueil"|class="projet"|id="essayer"|id="parcours"/);
  assert.doesNotMatch(page, /rel="modulepreload"[^>]+maplibre-gl\.mjs/);
  assert.match(page, /<body[^>]+class="serveur bureau-mairie sans-village"/);
  assert.match(page, /<main class="scene" data-vue="mairie" inert>/);
  assert.match(page, /id="ouverture" role="status"/);
});

test('Deux points très proches gardent une seule cible et la priorité de l’urgence', () => {
  const villages = [
    { id:'a',x:1,y:2,priorite:0 },
    { id:'b',x:3,y:2,priorite:8 },
    { id:'c',x:70,y:70,priorite:4 },
  ];
  const groupes = groupesVisibles(villages,32);
  assert.equal(groupes.length,2);
  assert.equal(groupes[0].id,'b');
  assert.deepEqual(groupes[0].membres.map(v => v.id), ['b','a']);
  assert.deepEqual(villages.map(v => v.id), ['a','b','c']);
  assert.equal(groupesVisibles(villages.map(v=>({...v,x:v.x*20})),32).length,3);
});

test('Tous les villages restent représentés à chaque niveau de zoom', () => {
  for (const largeur of [160, 320, 540, 1024, 2048, 3200]) {
    const points = VILLAGES.map((v,i)=>({
      x: largeur * (v.lon + 16.215) / .158,
      y: largeur * (14.007 - v.lat) / .161,
      priorite: i%3, id:v.id,
    }));
    const groupes = groupesVisibles(points,32);
    assert.deepEqual(groupes.flatMap(g=>g.membres.map(m=>m.id)).sort(), points.map(p=>p.id).sort());
    for (const g of groupes) {
      assert.ok(g.membres.every(m=>m.priorite<=g.priorite));
      for (const h of groupes) if (h!==g) assert.ok(Math.hypot(h.x-g.x,h.y-g.y)>=32);
    }
    if (largeur===3200) assert.equal(groupes.length,VILLAGES.length);
  }
});
