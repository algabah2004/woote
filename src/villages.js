// Villages : © contributeurs OpenStreetMap (licence ODbL).
// OpenStreetMap ne nomme que 24 des 58 villages : la liste officielle de la commune complétera.
export const TOTAL_VILLAGES = 58;

// id, nom, longitude, latitude, bâtiments repérés par satellite à moins de 800 m.
// Bâtiments : Google Open Buildings v3 (CC BY 4.0), comptés avec Google Earth Engine.
const lignes = [
  ['ndiedieng', 'Ndiédieng', -16.1526, 13.9499, 1676],
  ['ndawene', 'Ndawene', -16.1893, 13.9539, 61],
  ['arwal', 'Arwal', -16.1035, 13.8997, 244],
  ['darou-mbiteyene', 'Darou Mbitéyène', -16.1391, 13.984, 596],
  ['hafe', 'Hafé', -16.1764, 13.9069, 415],
  ['keur-bokar-diallo', 'Keur Bokar Diallo', -16.1564, 13.979, 141],
  ['keur-guirane', 'Keur Guirane', -16.1436, 13.9662, 277],
  ['keur-madike', 'Keur Madiké', -16.1742, 13.8865, 525],
  ['keur-omar-khoudia', 'Keur Omar Khoudia', -16.1784, 13.8997, 235],
  ['keur-sakou-baidi', 'Keur Sakou Baïdi', -16.1837, 13.9529, 276],
  ['lohene', 'Lohène', -16.1577, 13.8768, 160],
  ['mbiteyene-abdou', 'Mbitéyène Abdou', -16.1449, 13.9189, 530],
  ['mbiteyene-momat', 'Mbitéyène Momat', -16.1518, 13.8945, 101],
  ['mboudaye-serer', 'Mboudaye Sérèr', -16.1803, 13.9317, 904],
  ['ndaisse-babou', 'Ndaissé Babou', -16.159, 13.9179, 136],
  ['ndaisse-sadio', 'Ndaissé Sadio', -16.1643, 13.924, 259],
  ['ndiobene-talene', 'Ndiobène Talène', -16.1235, 13.9423, 565],
  ['ndiobene', 'Ndiobène', -16.1191, 13.9478, 541],
  ['ndjigane-serer', 'Ndjigane Sérèr', -16.1206, 13.8803, 182],
  ['ndondiaye-peul', 'Ndondiaye Peul', -16.1326, 13.9086, 223],
  ['ngiagne', 'Ngiagne', -16.1094, 13.9257, 485],
  ['taiba-nianghene', 'Taïba Nianghène', -16.0902, 13.9398, 515],
  ['tiakho-ndjigane', 'Tiakho Ndjigane', -16.1447, 13.8828, 316],
  ['keur-aliou-beyta', 'Keur Aliou Beyta', -16.1785, 13.9531, 30],
];

export const VILLAGES = lignes.map(([id, nom, lon, lat, batiments]) => ({ id, nom, lon, lat, batiments }));
export const parId = Object.fromEntries(VILLAGES.map((v) => [v.id, v]));
export const estVillage = (id) => typeof id === 'string' && Object.hasOwn(parId, id);
export const nomVillage = (id) => (estVillage(id) ? parId[id].nom : 'Village inconnu');

// Groupes d'au moins 20 bâtiments, à plus de 400 m de tout village nommé dans OpenStreetMap :
// [longitude, latitude, bâtiments]. Leur nom est à demander à la Mairie.
export const SANS_NOM = [[-16.1696, 13.8843, 258], [-16.1598, 13.9635, 124], [-16.09, 13.8931, 123], [-16.1717, 13.9477, 107], [-16.0999, 13.8957, 95], [-16.135, 13.8929, 84], [-16.1356, 13.9128, 79], [-16.1427, 13.9612, 76], [-16.1302, 13.9676, 67], [-16.1526, 13.9654, 67], [-16.1389, 13.8949, 51], [-16.1466, 13.9612, 48], [-16.1224, 13.8769, 47], [-16.1527, 13.9123, 42]];

// Les langues les plus parlées dans la région de Kaolack : recensement RGPH-5 de 2023 (ANSD), population de 3 ans ou plus.
export const LANGUES = { wo: ['Wolof', 69], ff: ['Pulaar', 16], srr: ['Sérère', 11], fr: ['Français', 0] };
/** Langue proposée au départ. Le nom du village guide ; la vraie langue est à demander à chaque chef. */
export const langueDe = (id) => (/serer/.test(id) ? 'srr' : /peul|diallo/.test(id) ? 'ff' : 'wo');
