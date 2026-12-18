import { transcriptionUtile } from './qualite-voix.js';
// Chargement à la demande uniquement sur la démo statique.
// L'enregistrement reste dans le navigateur et seul le modèle est téléchargé.
let modele;
self.onmessage = async ({data:{signal,langue}}) => {
  try {
    const { pipeline, env } = await import('https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.8.1/dist/transformers.min.js');
    env.allowLocalModels = false;
    env.backends.onnx.wasm.numThreads = 1;
    const fr = langue === 'fr';
    modele ??= pipeline('automatic-speech-recognition',fr ? 'onnx-community/whisper-base' : 'Yvkwa/wolof-asr-base-onnx',{
      revision:fr ? '27a07b4b52b3a4c5886134bb4320e93e1a4bbc7c' : '5e2ba2a56fc814c4444b9e4e2aef9d40510a0860', dtype:'q8',
      progress_callback: p => {
        if (p.status === 'progress' && p.file.endsWith('.onnx')) {
          postMessage({progression:Math.round(p.progress), fichier:p.file.includes('decoder') ? 2 : 1});
        }
      },
    });
    const reconnaitre = await modele;
    postMessage({calcul:true});
    const resultat = await reconnaitre(signal, {max_new_tokens:100,...(fr ? {language:"fr",task:"transcribe"} : {})});
    postMessage({texte:transcriptionUtile(resultat.text)});
  } catch { postMessage({erreur:true}); }
};
