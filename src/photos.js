// Une vraie photo satellite d'un lieu, demandée au service public d'Esri (Maxar, Earthstar Geographics).
// Par l'adresse « server », et non « services » comme la carte : sinon les photos attendent derrière les tuiles.
const RAYON = 6378137;

/** @param {number} metres  largeur du terrain montré */
export function photo(lon, lat, metres, l = 400, h = 266) {
  const x = RAYON * lon * Math.PI / 180, y = RAYON * Math.asinh(Math.tan(lat * Math.PI / 180));
  const a = metres / Math.cos(lat * Math.PI / 180) / 2, b = a * h / l; // la projection étire un peu le terrain
  return `https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/export?bbox=${[x - a, y - b, x + a, y + b].map(Math.round)}&bboxSR=3857&imageSR=3857&size=${l},${h}&format=jpg&f=image`;
}
/** Plus il y a de bâtiments, plus on prend de recul. */
export const recul = (batiments) => 440 + Math.sqrt(batiments) * 22;
