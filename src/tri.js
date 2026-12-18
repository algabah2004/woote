// Tri des messages : transforme un texte libre (français, wolof, quelques mots de pulaar et de sérère, souvent mélangés)
// en fiche structurée. Règles simples et lisibles : chaque décision garde les mots
// qui l'ont provoquée (« indices »), pour qu'un agent puisse la vérifier.
import { VILLAGES } from './villages.js';

export function normaliser(texte) {
  return String(texte ?? '')
    .toLowerCase()
    .normalize('NFD').replace(/[̀-ͯ]/g, '')
    .replace(/ŋ/g, 'ng').replace(/œ/g, 'oe').replace(/ɗ/g, 'd').replace(/ɓ/g, 'b').replace(/ƴ/g, 'y') // lettres du pulaar et du sérère
    .replace(/[’'`´-]/g, ' ')
    .replace(/[^a-z0-9 ]+/g, ' ')
    .replace(/\b([ld])(eau|ecole|electricite|eclairage)\b/g, '$1 $2') // « leau », « lecole »
    .replace(/\s+/g, ' ')
    .trim();
}

const motif = (...mots) => new RegExp(`\\b(?:${mots.join('|')})\\b`);

// Vocabulaire. Les mots wolof, pulaar et sérères sont à faire valider et compléter avec les habitants.
const MOTS = {
  eau: motif('eau', 'eaux', 'ndox', 'ndokh', 'ndiyam', 'foofi', 'robinets?', 'robine', 'bornes? fontaines?', 'forages?', 'foras', 'pompes?', 'chateau d eau', 'puits', 'conduites?', 'tuyaux?'),
  sansEau: motif('pas encore (?:d |de l )?eau', 'eau n est (?:toujours )?pas (?:encore )?revenue?', '(?:ndox|ndokh)(?: \\w+){0,1} (?:newul|dikkul)', '(?:pas?|plus|manque|sans|ni) (?:d |de l |de )?eau', 'eau (?:est |a ete )?coupee?', 'coupures? d eau', '(?:eau|robinets?) (?:ne )?(?:coule|coulent|vient|vien|sort) (?:pas?|plus)', '(?:ndox|ndokh)(?: \\w+){0,2} (?:amul|amoul)', '(?:amunu|amounou|amul|amoul)(?: \\w+){0,1} (?:ndox|ndokh)', 'robinets? (?:est |sont )?(?:a )?secs?',
    'ndiyam(?: \\w+){0,1} alaa', 'alaa ndiyam', 'foofi naka', 'naka foofi', 'jegee foofi'), // pulaar, puis sérère
  retour: motif('eau (?:est |a ete )?(?:revenue?|retablie)', '(?:ndox|ndokh)(?: \\w+){0,1} (?:niow na|dikk na)'),
  // Seulement si la phrase s'arrête là : « l'eau vient pa », « il y a de l'eau dans la classe » vont à un agent.
  eauRevenue: motif('(?:eau (?:coule|marche|vient)(?: bien)?|il y a (?:de l |d )?eau|(?:on|nous) (?:a|avons) (?:de l |d )eau|(?:ndox|ndokh)(?: \\w+){0,1} am na|am na (?:ndox|ndokh))(?= (?:tey|aujourd hui|maintenant|merci|a|ci)\\b(?! \\w)|$)'),
  panne: motif('pannes?', 'casse(?:e|es|s)?', 'gate(?:e|es|s)?', 'abime(?:e|es|s)?', 'arret(?:e|ee)?', '(?:marche|fonctionne|tourne)(?:nt)? (?:pas|plus)', 'yaqu', 'yakhou', 'yaxu', 'doxul', 'dokhoul', 'bonii?'),
  sale: motif('salee?s?', 'gout de sel', 'xorom', 'khorom'),
  sale2: motif('eau (?:est )?(?:trouble|sale|rouge|jaune)', 'mauvaise odeur', 'pas potable'),
  toiture: motif('toits?', 'toitures?', 'plafonds?', 'prend l eau'),
  fuite: motif('fuites?', 'fuit', 'tuyaux? (?:est )?(?:perce|casse)s?'),
  facture: motif('factures?', 'facturation', 'trop cher'),
  piste: motif('pistes?', '(?<!en )routes?', 'ponts?', '(?<!naari |netti |benn )yoon', 'yone', 'laawol'),
  coupee: motif('coupee?s?', 'bloquee?s?', 'inondee?s?', 'impraticables?', 'passe(?:r)? (?:pas|plus)', 'effondree?s?'),
  lumiere: motif('lampadaires?', 'lampes?', 'lumieres?', 'eclairage', 'electricite', '(?<!au )courant', 'kurang', 'kouran'),
  ecole: motif('ecoles?', 'classes?', 'ekool', 'daaras?', 'dudal'),
  sante: motif('cases? de sante', 'postes? de sante', 'maternite', 'dispensaire'),
  equipement: motif('marche couvert', 'foirail', 'magasin', 'moulin'),
  naissance: motif('naissances?', 'nouveau nes?', 'est nee?', 'sont nees?', 'a accouche', 'juddu', 'diouddou', 'jibinaama'),
  deces: motif('deces', 'decedee?s?', 'est morte?', 'faatu na', '(?:ku|dafa) faatu', 'fatou na'),
  garcon: motif('garcons?', 'fils', 'goor', 'gour'),
  fille: motif('filles?', 'jigeen', 'diguene', 'jigen'),
  // Le message dit le contraire du mot clé, ou parle d'autre chose : un agent le lit.
  doute: motif(
    '(?:pas|plus|aucune?|sans) (?:de |d |une? |la |le )?(?:fuites?|pannes?|coupures?|naissances?|deces|problemes?)', '(?:naissances?|deces) aucune?', '(?:plus|pas) en panne', 'manqu\\w+ pas',
    '(?<!pas |pas encore |pas ete |jamais )reparee?s?', '(?:piste|route|pont|ecole|courant|lumiere|electricite)s? est (?:revenue?|bonne?|reglee?)',
    '(?:marche|fonctionne|tourne)(?:nt)? (?:bien|maintenant)', 'baax na', 'tak na',
    '(?:ndox|ndokh)(?: \\w+)? dikk na (?:benn|naari|netti) yoon', '(?:amul|amoul) (?:benn )?(?:jafe|probleme?s?|xorom|khorom)', 'revenue? .*(?:mais|salee?|plus|puis|coupee?)', '(?:est ce que|quand) l eau',
    '(?:actes?|extraits?|certificats?) de (?:naissance|deces)', '(?:pompe|forage|moteur|batterie|lampe|robinet|vache|boeuf|ane|cheval|mouton|chevre)s? est morte?',
    'toits? .*fui\\w*', 'pris la fuite', 'eau de javel', 'vacances', '(?:camion|voiture|moto)s? .*en panne'),
  grave: motif('urgente?', 'urgence', 'malades?', 'diarrhees?', 'blessee?s?', 'danger', 'feebar', 'febar'),
};

// Nombres écrits. Les composés wolof passent avant les simples (juróom ñaar = 5 + 2).
const NOMBRES = [
  ['juroom ?benn', 6], ['juroom ?naar', 7], ['juroom ?nett', 8], ['juroom ?neent', 9],
  ['benn', 1], ['naar', 2], ['nett', 3], ['neent', 4], ['nent', 4], ['juroom', 5], ['fukk', 10],
  ['une?', 1], ['deux', 2], ['trois', 3], ['quatre', 4], ['cinq', 5], ['six', 6],
  ['sept', 7], ['huit', 8], ['neuf', 9], ['dix', 10], ['quinze', 15], ['vingt', 20],
];
const CHIFFRE = `(\\d{1,3}|${NOMBRES.map(([m]) => m).join('|')})`;
// En wolof, un « i » ou « y » de liaison suit le nombre : « ñetti fan ».
const DUREE = new RegExp(`\\b${CHIFFRE}(?: ?[iy])? (jours?|j|fan|semaines?|ayu ?bis|ayubes|mois|weer)\\b`);

function valeur(mot) {
  if (/^\d+$/.test(mot)) return Number(mot);
  return NOMBRES.find(([m]) => new RegExp(`^(?:${m})$`).test(mot))?.[1] ?? null;
}

export function lireDuree(t) {
  const m = t.match(DUREE) ?? t.match(/\b(\d{1,2})(j)\b/);
  if (m) {
    const unite = /^(sem|ayu)/.test(m[2]) ? 7 : /^(mois|weer)/.test(m[2]) ? 30 : 1;
    return { jours: valeur(m[1]) * unite, mot: m[0] };
  }
  const pulaar = t.match(/\bbalde (didi|tati|nayi?|joyi|jowi)\b/); // en pulaar, le nombre suit le mot « jours »
  if (pulaar) return { jours: { d: 2, t: 3, n: 4, j: 5 }[pulaar[1][0]], mot: pulaar[0] };
  const passe = t.match(/\b(avant hier|berki demb|hier|demb|hanki|ce matin|aujourd hui|tey|hannde)\b/);
  if (!passe) return null;
  const jours = /avant|berki/.test(passe[1]) ? 2 : /hier|demb|hanki/.test(passe[1]) ? 1 : 0;
  return { jours, mot: passe[0] };
}

// Distance d'édition, pour tolérer les fautes dans les noms de villages.
function distance(a, b) {
  let prec = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const ligne = [i];
    for (let j = 1; j <= b.length; j++) {
      ligne[j] = Math.min(prec[j] + 1, ligne[j - 1] + 1, prec[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
    prec = ligne;
  }
  return prec[b.length];
}

export function trouverVillage(t, villages = VILLAGES) {
  const mots = t.split(' ');
  const candidats = [];
  for (const v of villages) {
    const nom = normaliser(v.nom);
    const n = nom.split(' ').length;
    const tolerance = nom.length >= 10 ? 2 : nom.length >= 6 ? 1 : 0;
    for (let i = 0; i + n <= mots.length; i++) {
      const extrait = mots.slice(i, i + n).join(' ');
      const d = distance(extrait, nom);
      if (d <= tolerance) candidats.push({ village: v, d, mot: extrait, taille: nom.length });
    }
  }
  // Le nom le plus long d'abord : « Ndiobène Talène » avant « Ndiobène ».
  candidats.sort((a, b) => b.taille - a.taille || a.d - b.d);
  const [premier, second] = candidats;
  if (!premier) return null;
  // Deux villages aussi plausibles l'un que l'autre : on ne devine pas.
  if (second && second.village !== premier.village && second.mot === premier.mot && second.d === premier.d) return null;
  return premier;
}

export const DOMAINES = {
  eau: 'Eau',
  pannes: 'Pistes et équipements',
  etatcivil: 'État civil',
  averifier: 'À vérifier',
};

/**
 * @param {string} texte message libre
 * @param {string|null} villageAppelant id du village associé au numéro qui écrit
 */
export function trier(texte, villageAppelant = null) {
  const t = normaliser(texte);
  const indices = [];
  const voir = (cle, source = t) => {
    const m = source.match(MOTS[cle]);
    if (m && !indices.includes(m[0])) indices.push(m[0]);
    return Boolean(m);
  };

  const trouve = trouverVillage(t);
  if (trouve) indices.push(trouve.mot);
  // On retire le nom du village : il ne doit pas compter comme vocabulaire.
  const reste = trouve ? t.replace(trouve.mot, ' ').replace(/\s+/g, ' ').trim() : t;
  const d = lireDuree(reste);
  const v = (cle) => voir(cle, reste);

  const fiche = {
    texte: String(texte ?? ''),
    village: trouve?.village.id ?? villageAppelant,
    domaine: 'averifier',
    type: 'incompris',
    libelle: 'Message à lire par un agent',
    jours: null,
    urgence: 'moyenne',
    methode: 'regles',
    indices,
  };
  const classer = (domaine, type, libelle, urgence) => Object.assign(fiche, { domaine, type, libelle, urgence });

  const grave = v('grave');
  if (v('doute')) {
    classer('averifier', 'incompris', 'Message à préciser', 'moyenne');
  } else if (v('deces')) {
    classer('etatcivil', 'deces', 'Décès à déclarer', 'basse');
  } else if (v('naissance')) {
    const f = v('fille');
    const g = v('garcon');
    classer('etatcivil', 'naissance', f === g ? 'Naissance à déclarer' : f ? 'Naissance d’une fille' : 'Naissance d’un garçon', 'basse');
  } else if (v('retour')) {
    classer('eau', 'eau_ok', 'L’eau est revenue', 'aucune');
  } else if (v('sansEau') && v('piste')) {
    classer('averifier', 'incompris', 'Plusieurs demandes dans un message', 'haute');
  } else if (v('sansEau')) {
    classer('eau', 'sans_eau', v('panne') ? 'Pas d’eau, installation en panne' : 'Pas d’eau', !d || d.jours < 3 ? 'moyenne' : 'haute');
  } else if (v('piste')) {
    const libelle = v('coupee') ? 'Piste coupée' : v('panne') ? 'Piste abîmée' : 'Piste à contrôler';
    classer('pannes', 'piste', libelle, libelle === 'Piste à contrôler' ? 'basse' : 'moyenne');
  } else if (v('toiture') && v('ecole')) {
    classer('pannes', 'ecole', 'École à réparer', 'moyenne');
  } else if (v('fuite')) {
    classer('eau', 'fuite', 'Fuite d’eau', 'moyenne');
  } else if (v('eau')) {
    // « sale » et « salé » ne se distinguent que par l'accent du message d'origine.
    if (v('facture')) classer('eau', 'facture', 'Facture d’eau contestée', 'basse');
    else if (v('sale') || v('sale2')) classer('eau', 'qualite', /salé|sel|xorom|khorom/i.test(texte) ? 'Eau salée' : 'Eau de mauvaise qualité', 'haute');
    else if (v('panne')) classer('eau', 'panne_eau', 'Installation d’eau en panne', 'haute');
    else if (v('eauRevenue')) classer('eau', 'eau_ok', 'Il y a de l’eau', 'aucune');
    else classer('averifier', 'incompris', 'Message sur l’eau, à préciser', 'moyenne');
  } else if (v('lumiere')) {
    classer('pannes', 'lumiere', 'Panne d’éclairage ou de courant', 'basse');
  } else if (v('sante')) {
    classer('pannes', 'sante', 'Problème au poste de santé', 'haute');
  } else if (v('ecole')) {
    classer('pannes', 'ecole', 'École à réparer', 'moyenne');
  } else if (v('equipement')) {
    classer('pannes', 'equipement', 'Autre équipement à réparer', 'moyenne');
  }

  if (d && fiche.type !== 'incompris') {
    fiche.jours = d.jours;
    indices.push(d.mot);
  }
  if (grave) fiche.urgence = 'haute';
  return fiche;
}

export function decrireAlerte({ fiche, aVerifier }) {
  if (aVerifier) return '';
  return [fiche.libelle, fiche.jours ? 'depuis ' + fiche.jours + (fiche.jours === 1 ? ' jour' : ' jours') : '',
    fiche.urgence === 'haute' ? 'priorité haute' : ''].filter(Boolean).join(' · ');
}
