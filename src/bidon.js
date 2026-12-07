// Le bidon : un village, c'est un bidon, et son niveau montre les jours d'eau de la semaine.
// Dessin dans un carré de 40 × 48, à placer dans un <svg>.
const CORPS = 'M4 15 10 8H31Q36 8 36 13V42Q36 47 31 47H9Q4 47 4 42Z';

export function dessinBidon(jours) {
  const haut = 27 * (Math.min(jours ?? 0, 7) / 7);
  return `<g class="bidon${jours === null ? ' muet' : ''}"><rect class="b-bouchon" x="6" y="1" width="10" height="7" rx="1.5"/><path class="b-corps" d="${CORPS}"/>`
    + `<rect class="b-poignee" x="18" y="12" width="13" height="4" rx="2"/>`
    + (haut ? `<rect class="b-eau" x="7.5" y="${(44 - haut).toFixed(1)}" width="25" height="${haut.toFixed(1)}" rx="2"/>` : '')
    + (jours === null ? '<text class="b-question" x="20" y="38" text-anchor="middle">?</text>' : '') + '</g>';
}

/** Les sept jours de la semaine : un bidon plein par jour d'eau, un bidon vide par jour sans eau. */
export function semaine(jours) {
  if (jours === null) return '<span class="sans-reponse">Pas encore de réponse</span>';
  const bidons = Array.from({ length: 7 }, (_, i) => `<g transform="translate(${i * 46} 0)">${dessinBidon(i < jours ? 7 : 0)}</g>`).join('');
  return `<svg class="semaine" viewBox="-2 -1 320 50" role="img" aria-label="${jours} jour${jours > 1 ? 's' : ''} d’eau sur 7">${bidons}</svg>`;
}
