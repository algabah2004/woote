// Les coordonnées sont en pixels écran. Le classement est stable pendant le zoom.
// Un groupe prend la couleur du signalement le plus urgent et s’ouvre au premier appui.
export function groupesVisibles(points, distance) {
  const groupes = [];
  const sensibles = [...points].sort((a,b) => b.priorite - a.priorite);
  for (const point of sensibles) {
    const voisin = groupes.find(g => Math.hypot(g.x-point.x,g.y-point.y)<distance);
    if (voisin) voisin.membres.push(point);
    else groupes.push({...point,membres:[point]});
  }
  return groupes;
}
