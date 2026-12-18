import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { generateKeyPairSync, verify } from 'node:crypto';
import { creerDictee } from '../serveur/dictee.js';
import { decoderVocal } from '../serveur/wolof.js';
import { creerFichiers } from '../serveur/fichiers.js';

test('le formulaire et son cache ne chargent aucun modèle ni moteur de transcription', () => {
  const lire = p => readFileSync(new URL('../'+p,import.meta.url),'utf8');
  for(const p of ['village.html','src/village.js','src/dictee.js','hors-ligne.js']) {
    assert.doesNotMatch(lire(p), /huggingface|transformers|\.onnx|\.wasm|transcription\.js|normaliserVocal|new Worker|130 Mo/i);
  }
  assert.match(lire('src/village.js'),/audioBitsPerSecond:\s*24000/);
  assert.doesNotMatch(lire('village.css')+lire('hors-ligne.js'),/satellite\.jpg/);
  assert.ok(readFileSync(new URL('../medias/commune-mobile.webp',import.meta.url)).length < 90000);
  assert.equal(creerFichiers()('/src/transcription.js'),null);
});

test('la démo vérifie le serveur, qui reçoit le son seul et limite les origines, langues et tailles', async t => {
  const {publicKey,privateKey}=generateKeyPairSync('ec',{namedCurve:'prime256v1'});
  const appels = [];
  const serveur=createServer(creerDictee(privateKey,async (a,l)=>{appels.push([a,l]);return 'texte';}));
  await new Promise(resolve=>serveur.listen(0,'127.0.0.1',resolve));
  t.after(()=>{serveur.close();serveur.closeAllConnections()});
  const url = 'http://127.0.0.1:'+serveur.address().port+'/api/dictee';
  const origin = 'https://algabah2004.github.io';
  const nonce = 'a'.repeat(32);
  const reponse = await fetch(url+'?nonce='+nonce,{headers:{origin}});
  assert.equal(reponse.headers.get('access-control-allow-origin'),origin);
  const {signature}=await reponse.json();
  assert.ok(verify('sha256',Buffer.from(nonce),{key:publicKey,dsaEncoding:'ieee-p1363'},Buffer.from(signature,'base64')));
  const post = (langue, taille, type, site=origin) => fetch(url+'/'+langue,{method:'POST',headers:{origin:site,'content-type':type},body:Buffer.alloc(taille,5)});
  assert.equal((await post('fr',120,'audio/webm','https://exemple.org')).status,403);
  assert.equal((await post('fr',120,'text/plain')).status,415);
  assert.equal((await post('ff',120,'audio/webm')).status,404);
  assert.equal((await post('wo',800001,'audio/webm')).status,413);
  assert.deepEqual(await (await post('wo',120,'audio/webm')).json(),{texte:'texte'});
  assert.deepEqual(appels,[['data:audio/webm;base64,'+Buffer.alloc(120,5).toString('base64'),'wo']]);
});

test('les formats non audio, les fichiers tronqués et les tailles excessives ne sont pas transcrits', async () => {
  assert.equal(await decoderVocal('data:text/plain;base64,YWJj'),null);
  assert.equal(await decoderVocal('data:audio/webm;base64,YWJj'),null);
  assert.equal(await decoderVocal('data:audio/wav;base64,'+'A'.repeat(1400000)),null);
  assert.ok(!(await decoderVocal('data:audio/ogg;base64,'+'A'.repeat(180)))?.length);
});

test('Le village envoie son vocal sans choisir le type d’alerte', () => {
  const page = readFileSync(new URL('../village.html', import.meta.url), 'utf8');
  const code = readFileSync(new URL('../src/village.js', import.meta.url), 'utf8');
  assert.doesNotMatch(page+code, /Quel sujet|Sujet choisi|choisirSujet|sujets/);
  assert.match(page, /id="trouver-village"/);
  assert.match(page, /id="choisir-langue"/);
  assert.match(code, /texte: complement\.lire\(\)/);
});
