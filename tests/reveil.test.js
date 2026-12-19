import test from 'node:test';
import assert from 'node:assert/strict';
import { attendreServeur } from '../src/reveil.js';

test('le réveil recommence uniquement la lecture après une indisponibilité temporaire', async t => {
  const appels = [];
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    appels.push([url,options.method ?? 'GET']);
    return new Response(null,{status:appels.length === 1 ? 503 : 200});
  });
  assert.equal((await attendreServeur('api/sante')).status,200);
  assert.deepEqual(appels,[['api/sante','GET'],['api/sante','GET']]);
});

test('le réveil respecte un refus sans multiplier les requêtes', async t => {
  const lire = t.mock.method(globalThis,'fetch',async()=>new Response(null,{status:403}));
  assert.equal((await attendreServeur('api/sante')).status,403);
  assert.equal(lire.mock.callCount(),1);
});
