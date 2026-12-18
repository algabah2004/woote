// Installe les poids quantifiés de Yvkwa/wolof-asr-base-onnx (Apache 2.0).
import { mkdir, rename, readFile, stat } from 'node:fs/promises';
import { createWriteStream } from 'node:fs';
import { createHash } from 'node:crypto';
import { pipeline } from 'node:stream/promises';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';

const francais = process.argv.includes('--fr');
const depot = francais ? 'onnx-community/whisper-base' : 'Yvkwa/wolof-asr-base-onnx';
const racine = fileURLToPath(new URL('../donnees/modeles/' + (francais ? 'francais/' : 'wolof/'), import.meta.url));
const revision = francais ? '27a07b4b52b3a4c5886134bb4320e93e1a4bbc7c' : '5e2ba2a56fc814c4444b9e4e2aef9d40510a0860';
const poids = francais ? {
  'onnx/decoder_model_merged_quantized.onnx': 'fa3ef9902734ce5ae6f9ef2bdb2ba9a6c4b5785b09f4f420ce036573dc9d090b',
  'onnx/encoder_model_quantized.onnx': '5862993336bf33acd23736071aae2b32261d3b1b2f37780194460d4ef974dd46',
} : {
  'onnx/decoder_model_merged_quantized.onnx': 'cda143886f591198f24749c5c07a07d7d7aa659892325ecf8e19590766853f8d',
  'onnx/encoder_model_quantized.onnx': '312c4d345d451acf1a4502e74d942a92acaf6dfe23c9934f0d3f796b8a577377',
};
await mkdir(join(racine, 'onnx'), { recursive: true });
async function valide(chemin, nom) {
  try {
    const contenu = await readFile(chemin);
    if (poids[nom]) return createHash('sha256').update(contenu).digest('hex') === poids[nom];
    return !!JSON.parse(contenu);
  } catch { return false; }
}
async function installer(nom) {
  const chemin = join(racine, nom);
  if (await valide(chemin, nom)) return;
  console.log('Téléchargement de', nom);
  const temporaire = chemin + '.part';
  const taille = (await stat(temporaire).catch(() => null))?.size;
  const url = 'https://huggingface.co/' + depot + '/resolve/' + revision + '/' + nom;
  const r = await fetch(url, {headers: taille ? {Range: 'bytes=' + taille + '-'} : {}});
  if (!r.ok) throw Error(nom + ' HTTP ' + r.status);
  await pipeline(r.body, createWriteStream(temporaire, {flags: r.status === 206 ? 'a' : 'w'}));
  if (!await valide(temporaire, nom)) throw Error('Fichier invalide ' + nom);
  await rename(temporaire, chemin);
}
for (const nom of ['config.json', 'generation_config.json', 'tokenizer.json', 'tokenizer_config.json', 'preprocessor_config.json']) await installer(nom);
await Promise.all(Object.keys(poids).map(installer));
console.log('Modèle prêt', depot);
