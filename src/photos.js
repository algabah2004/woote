// Une vraie photo satellite d'un lieu, assemblée avec les mêmes carreaux que la carte (Esri, Maxar, Earthstar Geographics).
// Par l'adresse « server », et non « services » comme la carte : sinon les photos attendent derrière elle.
const Z = 16, COTE = 2 ** Z; // à ce zoom, un carreau montre environ 600 m
const TOUR = 2 * Math.PI * 6378137;

/** Les carreaux qui couvrent le lieu, placés en pourcentage du cadre. @param {number} metres  largeur du terrain montré */
function carreaux(lon, lat, metres, rapport) {
  const r = lat * Math.PI / 180;
  const x = (lon / 360 + 0.5) * COTE, y = (0.5 - Math.asinh(Math.tan(r)) / (2 * Math.PI)) * COTE;
  const l = metres / (TOUR * Math.cos(r)) * COTE, h = l / rapport, liste = [];
  for (let j = Math.floor(y - h / 2); j < y + h / 2; j++) for (let i = Math.floor(x - l / 2); i < x + l / 2; i++) {
    liste.push({ adresse: `https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/${Z}/${j}/${i}`, gauche: (i - x + l / 2) / l * 100, haut: (j - y + h / 2) / h * 100, largeur: 100 / l, hauteur: 100 / h });
  }
  return liste;
}
/** Plus il y a de bâtiments, plus on prend de recul. */
const recul = (batiments) => 440 + Math.sqrt(batiments) * 22;

export function photo(lon, lat, batiments, rapport = 1.5) {
  // Un peu plus grands que leur place, pour ne pas laisser de trait entre deux carreaux.
  return `<i class="vue" style="aspect-ratio:${rapport}"><i>${carreaux(lon, lat, recul(batiments), rapport).map((c) => `<img loading="lazy" decoding="async" src="${c.adresse}" alt="" style="left:${c.gauche.toFixed(2)}%;top:${c.haut.toFixed(2)}%;width:${(c.largeur + 0.6).toFixed(2)}%;height:${(c.hauteur + 0.6).toFixed(2)}%">`).join('')}</i></i>`;
}
/** Charge d'avance les photos de ces lieux. */
export const preparer = (lieux) => lieux.flatMap(([lon, lat, n]) => carreaux(lon, lat, recul(n), 1.5)).map((c) => Object.assign(new Image(), { src: c.adresse }));
