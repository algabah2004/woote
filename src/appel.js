// Le serveur vocal simulé : un arbre de questions auquel on répond avec les touches.
// En production, chaque question sera un enregistrement fait par une voix du terrain.
// Wolof (wo), pulaar (ff) et sérère (srr) : phrases à faire relire par des habitants.
import { TYPES } from './registre.js';

const ETAPES = {
  racine: {
    dit: { wo: 'Lu bees ci dëkk bi ?', ff: 'No wuro ngo wayi ?', srr: 'Nam fi’o ?' },
    texte: 'Quoi de neuf au village ?',
    choix: { 1: ['L’eau', 'eau'], 2: ['Piste, école, santé', 'panne'], 3: ['Naissance ou décès', 'famille'] },
  },
  eau: {
    dit: { wo: 'Ndox am na tey ?', ff: 'Ndiyam ina woodi hannde ?', srr: 'Foofi jega ?' },
    texte: 'Y a-t-il de l’eau aujourd’hui ?',
    choix: { 1: ['Oui', 'jours'], 2: ['Non', 'depuis'], 3: ['Forage en panne', 'panne_eau'] },
  },
  jours: { texte: 'Cette semaine, combien de jours avez-vous eu de l’eau ?', nombre: [0, 7] },
  depuis: { texte: 'Depuis combien de jours n’avez-vous pas d’eau ?', nombre: [1, 9] },
  panne: {
    texte: 'Qu’est-ce qui ne va pas ?',
    choix: { 1: ['Piste coupée', 'piste'], 2: ['École à réparer', 'ecole'], 3: ['Poste de santé', 'sante'], 4: ['Éclairage', 'lumiere'] },
  },
  famille: {
    texte: 'Que voulez-vous annoncer ?',
    choix: { 1: ['Une fille est née', 'fille'], 2: ['Un garçon est né', 'garcon'], 3: ['Un décès', 'deces'] },
  },
};

export function creerAppel(village, ticketAConfirmer = null) {
  let etape = ticketAConfirmer ? 'confirmation' : 'racine';
  const confirmation = ticketAConfirmer && {
    texte: `Une réparation est annoncée : ${ticketAConfirmer.libelle.toLowerCase()}. Le problème est-il réglé ?`,
    choix: { 1: ['Oui, réglé'], 2: ['Non, ça continue'] },
  };
  const ecran = () => (etape === 'confirmation' ? confirmation : ETAPES[etape]);

  const signaler = (nature, precisions = {}) => {
    const [domaine, libelle, urgence] = TYPES[nature];
    const fiche = { texte: libelle, village, domaine, type: nature, libelle, urgence, jours: null, methode: 'touches', indices: [], ...precisions };
    return { type: 'fiche', canal: 'appel', fiche };
  };

  return {
    ecran,
    /** Renvoie l'action à appliquer, ou null si l'appel continue. */
    touche(t) {
      const e = ecran();
      if (t === '*') {
        if (etape !== 'confirmation') etape = 'racine';
        return null;
      }
      if (!/^\d$/.test(t)) return null;
      const n = Number(t);

      if (e.nombre) {
        if (n < e.nombre[0] || n > e.nombre[1]) return null;
        if (etape === 'jours') return { type: 'jours', village, jours: n };
        return signaler('sans_eau', { jours: n, urgence: n >= 3 ? 'haute' : 'moyenne', texte: `Pas d’eau depuis ${n} jour${n > 1 ? 's' : ''}` });
      }

      if (!Object.hasOwn(e.choix, t)) return null;
      if (etape === 'confirmation') return { type: 'confirmer', id: ticketAConfirmer.id, oui: n === 1 };
      const suite = e.choix[t][1];
      if (Object.hasOwn(ETAPES, suite)) {
        etape = suite;
        return null;
      }
      if (suite === 'fille' || suite === 'garcon') {
        const libelle = suite === 'fille' ? 'Naissance d’une fille' : 'Naissance d’un garçon';
        return signaler('naissance', { libelle, texte: libelle });
      }
      return signaler(suite);
    },
  };
}
