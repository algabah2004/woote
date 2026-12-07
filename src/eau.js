// L'eau d'un village, en dessin : une jauge ronde pour la carte, des barres pour les semaines.

/** Une jauge de 40 × 40 : le niveau montre les jours d'eau de la semaine, et le chiffre le dit. */
export function jauge(jours) {
  const y = jours === null ? 46 : 38 - 34 * (jours / 7);
  return `<svg class="jauge${jours === null ? ' muette' : jours < 3 ? ' basse' : ''}" viewBox="0 0 40 40" aria-hidden="true"><circle class="j-fond" cx="20" cy="20" r="18"/>`
    + `<g class="j-eau" style="translate:0 ${y.toFixed(1)}px"><path d="M-40 2Q-35-2-30 2T-20 2T-10 2T0 2T10 2T20 2T30 2T40 2T50 2T60 2T70 2T80 2V44H-40Z"/></g>`
    + `<circle class="j-bord" cx="20" cy="20" r="18"/><text x="20" y="25.500" text-anchor="middle">${jours ?? '?'}</text></svg>`;
}

/** Sept traits, un par jour d'eau. */
export function semaine(jours) {
  if (jours === null) return '<span class="sans-reponse">Pas encore de réponse</span>';
  return `<span class="semaine${jours < 3 ? ' basse' : ''}" role="img" aria-label="${jours} jour${jours > 1 ? 's' : ''} d’eau sur 7">${Array.from({ length: 7 }, (_, i) => `<i${i < jours ? ' class="plein"' : ''}></i>`).join('')}</span>`;
}

/** Tous les villages rangés selon leurs jours d'eau : une bille par village. */
export function essaim(villages) {
  const colonnes = Array.from({ length: 8 }, (_, n) => villages.filter((v) => v.jours === n));
  return `<div class="essaim" role="group" aria-label="Villages selon leurs jours d’eau cette semaine">${colonnes.map((c, n) => `<div class="${n < 3 ? 'basse' : ''}">${c.map((v) => `<button type="button" data-action="voir" data-village="${v.id}" aria-label="${v.nom}, ${n} jour${n > 1 ? 's' : ''} d’eau" data-nom="${v.nom}"></button>`).join('')}<span>${n}</span></div>`).join('')}</div>`;
}
