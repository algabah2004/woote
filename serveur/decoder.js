// Décodage isolé des enregistrements MediaRecorder. Ce code ne part jamais sur le téléphone.
import { parentPort, workerData } from 'node:worker_threads';

const codecs = {
  webm: () => import('@audio/decode-webm'),
  mp4: () => import('@audio/decode-mp4'),
  ogg: () => import('@audio/decode-opus'),
};

async function lire({format, donnees}) {
  const { default: decoder } = await codecs[format]();
  const { channelData, sampleRate } = await decoder(donnees);
  const longueur = channelData[0].length;
  if (!(sampleRate >= 8000 && sampleRate <= 96000) || !longueur || longueur > 31 * sampleRate ||
      channelData.length > 2 || channelData.some(p => p.length !== longueur)) return;
  // Un seul canal à 16 kHz pour Whisper, même si le téléphone produit du 48 kHz.
  const pas = sampleRate / 16000;
  const signal = new Float32Array(Math.floor(longueur / pas));
  for (let i = 0; i < signal.length; i++) {
    const debut = Math.floor(i*pas);
    const fin = Math.max(debut+1,Math.floor((i+1)*pas));
    let somme = 0;
    for (let j = debut; j < fin; j++) {
      somme += channelData[0][j];
      if (channelData[1]) somme += channelData[1][j];
    }
    signal[i] = somme / ((fin-debut) * channelData.length);
  }
  return signal;
}

const signal = await lire(workerData).catch(()=>null);
parentPort.postMessage(signal,signal ? [signal.buffer] : []);
