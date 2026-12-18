// Whisper wolof quantifié. Aucun téléchargement lors d'une requête citoyenne.
import { statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
const dossier = fileURLToPath(new URL('../donnees/modeles/wolof/', import.meta.url));
let modele, occupe = false;

export function disponible() {
  return statSync(dossier + 'onnx/decoder_model_merged_quantized.onnx', {throwIfNoEntry:false})?.size === 79336408
    && statSync(dossier + 'onnx/encoder_model_quantized.onnx', {throwIfNoEntry:false})?.size === 23145769;
}

async function charger() {
  const { pipeline } = await import('@huggingface/transformers');
  return pipeline('automatic-speech-recognition', dossier, {
    dtype: 'q8', local_files_only: true, session_options: { intraOpNumThreads: 2 },
  });
}

export async function transcrire(audio) {
  if (!disponible() || occupe || !audio?.startsWith('data:audio/wav;base64,')) return '';
  const wav = Buffer.from(audio.slice(22), 'base64');
  if (wav.length <= 44 || wav.length > 32000 * 31 + 44 || wav.length % 2 ||
      wav.toString('ascii', 0, 4) !== 'RIFF' || wav.toString('ascii', 36, 40) !== 'data' ||
      wav.readUInt32LE(24) !== 16000 || wav.readUInt16LE(22) !== 1 ||
      wav.readUInt16LE(20) !== 1 || wav.readUInt16LE(34) !== 16) return '';
  const signal = new Float32Array((wav.length - 44) / 2);
  for (let i = 0; i < signal.length; i++) signal[i] = wav.readInt16LE(44 + 2*i) / 32768;
  if (!signal.some(x => Math.abs(x) > 0.01)) return '';
  occupe = true;
  try {
    modele ??= charger().catch(e => { modele = null; throw e; });
    const reconnaitre = await modele;
    const resultat = await reconnaitre(signal, { max_new_tokens: 100 });
    return resultat.text.trim();
  } finally {
    occupe = false;
  }
}
