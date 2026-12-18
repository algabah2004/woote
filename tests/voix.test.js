import test from 'node:test';
import assert from 'node:assert/strict';
import { analyserVocal } from '../serveur/voix.js';

const vocal = { langue: 'ff', audio: 'data:audio/webm;base64,YQ==' };
function configuration(t) {
  t.mock.property(process, 'env', { GEMINI_API_KEY: 'test', DEEPSEEK_API_KEY: 'test2' });
}

test('Un vocal sans service configuré reste disponible pour traitement manuel', async t => {
  configuration(t);
  delete process.env.GEMINI_API_KEY;
  assert.equal(await analyserVocal(vocal), null);
});

test('Le vocal va à Gemini et le résumé est utilisable même si DeepSeek échoue', async t => {
  configuration(t);
  const appels = [];
  const resultat = { transcription: 'Alaa ndiyam', resume: 'Pas d’eau' };
  t.mock.method(globalThis, 'fetch', async (url, requete) => {
    appels.push({url, corps: JSON.parse(requete.body)});
    if (url.includes('deepseek')) return new Response('', {status:503});
    return Response.json({ candidates: [{ content: { parts: [{ text: JSON.stringify(resultat) }] } }] });
  });
  assert.deepEqual(await analyserVocal(vocal), { ...resultat, texte: resultat.resume });
  assert.equal(appels.length, 1);
  assert.deepEqual(appels[0].corps.contents[0].parts[1].inlineData, {mimeType:'audio/webm', data:'YQ=='});
  process.env.WOOTE_DEEPSEEK = '1';
  assert.equal((await analyserVocal(vocal)).resume, resultat.resume);
  assert.equal(appels[2].corps.messages[1].content, resultat.transcription);
});

test('Pas de résumé inventé si la transcription est vide', async t => {
  configuration(t);
  t.mock.method(globalThis, 'fetch', async () => Response.json({
    candidates: [{ content: { parts: [{ text: '{"transcription":"","resume":"panne"}' }] } }],
  }));
  assert.equal(await analyserVocal(vocal), null);
});

test('aucun recours au cloud lorsque Gemini est désactivé', async t => {
  configuration(t);
  process.env.WOOTE_GEMINI = '0';
  const appel = t.mock.method(globalThis, 'fetch', async () => assert.fail('Aucun appel externe attendu'));
  assert.equal(await analyserVocal(vocal), null);
  assert.equal(appel.mock.callCount(), 0);
});

test('l’analyse locale ne transmet rien aux services externes, même en cas d’échec', async t => {
  configuration(t);
  process.env.WOOTE_DEEPSEEK='1';
  const appel=t.mock.method(globalThis,'fetch',async()=>assert.fail('Aucun appel externe attendu'));
  for (const langue of ['fr','wo']) {
    assert.equal(await analyserVocal({...vocal,langue,analyseLocale:true}),null);
  }
  assert.equal(appel.mock.callCount(),0);
});
