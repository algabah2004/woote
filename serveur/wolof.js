import { Worker } from 'node:worker_threads';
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
export function decoderVocal(audio) {
  const format = /^data:audio\/(webm|mp4|ogg|wav)(?:;codecs=[\w.," -]{1,80})?;base64,/i.exec(audio || '');
  if (!format || audio.length > 1400000) return null;
  const octets = Buffer.from(audio.slice(format[0].length), 'base64');
  if (octets.length < 32) return null;
  if (format[1] === 'wav') return lireWav(octets);
  return new Promise(resolve => {
    const worker = new Worker(new URL('./decoder.js', import.meta.url), {
      workerData:{format:format[1],donnees:new Uint8Array(octets)}, execArgv:[],
      resourceLimits:{ maxOldGenerationSizeMb:64, maxYoungGenerationSizeMb:12 },
    });
    function terminer(signal) {
      clearTimeout(limite);
      worker.terminate().catch(()=>{});
      resolve(signal);
    }
    const limite = setTimeout(()=>terminer(null), 4500);
    worker.once('message',terminer);
    worker.once('error',()=>terminer(null));
    worker.once('exit',()=>{ clearTimeout(limite); resolve(null); });
  });
}

function lireWav(wav) {
  if (wav.length <= 44 || wav.length > 32000 * 31 + 44 || wav.length % 2 ||
      wav.toString('ascii', 0, 4) !== 'RIFF' || wav.toString('ascii', 36, 40) !== 'data' ||
      wav.readUInt32LE(24) !== 16000 || wav.readUInt16LE(22) !== 1 ||
      wav.readUInt16LE(20) !== 1 || wav.readUInt16LE(34) !== 16) return null;
  const signal = new Float32Array((wav.length - 44) / 2);
  for (let i = 0; i < signal.length; i++) signal[i] = wav.readInt16LE(44 + 2*i) / 32768;
  return signal;
}

let nombre = 0;
export async function transcrire(audio, langue = 'wo') {
  if (!disponible(langue) || !audio || nombre >= 6) return '';
  nombre++;
  const m = modeles[langue];
  const resultat = file.then(async () => {
    const signal = await decoderVocal(audio);
    if (!signal?.some(x => Math.abs(x) > 0.01)) return '';
    m.modele ??= await charger(m);
    const options = langue === 'fr' ? {language:'fr',task:'transcribe'} : {};
    const r = await m.modele(signal, {max_new_tokens:100, ...options});
    return transcriptionUtile(r.text, langue);
  });
  file = resultat.catch(()=>{});
  return resultat.finally(() => { nombre--; });
}
