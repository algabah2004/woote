// L'eau d'un village, en dessin.

/** Sept traits, un par jour d'eau. */
export function semaine(jours) {
  if (jours === null) return '<span class="sans-reponse">Pas encore de réponse</span>';
  return `<span class="semaine${jours < 3 ? ' basse' : ''}" role="img" aria-label="${jours} jour${jours > 1 ? 's' : ''} d’eau sur 7">${Array.from({ length: 7 }, (_, i) => `<i${i < jours ? ' class="plein"' : ''}></i>`).join('')}</span>`;
}

/** Tous les villages rangés selon leurs jours d'eau : un rond par village. */
export function essaim(villages) {
  const colonnes = Array.from({ length: 8 }, (_, n) => villages.filter((v) => v.jours === n));
  return `<div class="essaim" role="group" aria-label="Villages selon leurs jours d’eau cette semaine">${colonnes.map((c, n) => `<div class="${n < 3 ? 'basse' : ''}">${c.map((v) => `<button type="button" data-action="voir" data-village="${v.id}" aria-label="${v.nom}, ${n} jour${n > 1 ? 's' : ''} d’eau" data-nom="${v.nom}"></button>`).join('')}<span>${n}</span></div>`).join('')}</div>`;
}
