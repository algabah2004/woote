// Les décodeurs peuvent émettre des annotations de bruit ou boucler sur la même syllabe.
// Une chaîne vide déclenche l'écoute humaine. Le fichier audio reste intact.
export function transcriptionUtile(texte) {
  const mots = String(texte ?? '').replace(/\[[^\]]*\]|<\|[^>]*\|>/g, ' ').replace(/\s+/g, ' ').trim();
  const termes = mots.toLowerCase().match(/[\p{L}\p{N}]+/gu);
  if (!termes || (termes.length >= 3 && new Set(termes).size === 1)) return '';
  return mots;
}
