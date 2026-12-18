import { transcriptionUtile } from '../src/qualite-voix.js';
// Les modèles sont installés avant la présentation. Aucun téléchargement par requête.
import { statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
const modeles = {
  wo: { dossier: 'wolof', decodeur: 79336408, encodeur: 23145769 },
  fr: { dossier: 'francais', decodeur: 53693315, encodeur: 23201314 },
};
const chemin = m => fileURLToPath(new URL('../donnees/modeles/' + m.dossier + '/', import.meta.url));

export function disponible(langue = 'wo') {
  const m = modeles[langue];
  return !!m && statSync(chemin(m) + 'onnx/decoder_model_merged_quantized.onnx', {throwIfNoEntry:false})?.size === m.decodeur
    && statSync(chemin(m) + 'onnx/encoder_model_quantized.onnx', {throwIfNoEntry:false})?.size === m.encodeur;
}
async function charger(m) {
  const { pipeline } = await import('@huggingface/transformers');
  return pipeline('automatic-speech-recognition', chemin(m), {
    dtype:'q8', local_files_only:true, session_options:{intraOpNumThreads:2},
  });
}

// Le serveur limite déjà les dépôts simultanés. Les traiter dans l'ordre évite de perdre le deuxième vocal.
let file = Promise.resolve();
export async function transcrire(audio, langue = 'wo') {
  if (!disponible(langue) || !audio?.startsWith('data:audio/wav;base64,')) return '';
  const wav = Buffer.from(audio.slice(22), 'base64');
  if (wav.length <= 44 || wav.length > 32000 * 31 + 44 || wav.length % 2 ||
      wav.toString('ascii', 0, 4) !== 'RIFF' || wav.toString('ascii', 36, 40) !== 'data' ||
      wav.readUInt32LE(24) !== 16000 || wav.readUInt16LE(22) !== 1 ||
      wav.readUInt16LE(20) !== 1 || wav.readUInt16LE(34) !== 16) return '';
  const signal = new Float32Array((wav.length - 44) / 2);
  for (let i = 0; i < signal.length; i++) signal[i] = wav.readInt16LE(44 + 2*i) / 32768;
  if (!signal.some(x => Math.abs(x) > 0.01)) return '';
  const m = modeles[langue];
  const resultat = file.then(async () => {
    m.modele ??= await charger(m);
    const options = langue === 'fr' ? {language:'fr',task:'transcribe'} : {};
    const r = await m.modele(signal, {max_new_tokens:100, ...options});
    return transcriptionUtile(r.text);
  });
  file = resultat.catch(()=>{});
  return resultat;
}
