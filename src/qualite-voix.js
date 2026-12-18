// Les décodeurs peuvent émettre des annotations de bruit ou boucler sur la même syllabe.
// Une chaîne vide déclenche l'écoute humaine. Le fichier audio reste intact.
export function transcriptionUtile(texte, langue) {
  const mots = String(texte ?? '').replace(/\[[^\]]*\]|<\|[^>]*\|>/g, ' ').replace(/\s+/g, ' ').trim();
  const termes = mots.toLowerCase().match(/[\p{L}\p{N}]+/gu);
  if (!termes || (termes.length >= 3 && new Set(termes).size === 1)) return '';
  if (langue !== 'fr') return mots;
  // Homophones observés à la dictée. Conserver l’article et toute négation pour le tri.
  const dictee = mots
    .replace(/\blampadeur(s?)\b/gi, 'lampadaire$1')
    .replace(/\b(une|la|cette|aucune) coupeur(?= d['’ ]eau\b)/gi, '$1 coupure')
    .replace(/\b(monsieur le) mère\b/gi, '$1 maire');
  // Un « sansos » isolé ne suffit pas pour conclure à une coupure d’eau.
  return /\b(?:pompe|forage|robinet|puits)\b/i.test(dictee)
    ? dictee.replace(/\b(sommes|est|reste) sansos(?= depuis\b)/gi, '$1 sans eau')
    : dictee;
}
