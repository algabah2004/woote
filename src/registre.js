// Le registre : l'état de la commune et les règles qui le font évoluer.
// Le même code sert dans le navigateur (démonstration) et sur le serveur.
import { trier } from './tri.js';
import { VILLAGES, estVillage, nomVillage } from './villages.js';

const JOUR = 86_400_000;
export const SEUIL_JOURS = 3;
// Délai de déclaration rappelé aux familles. À confirmer avec l'officier d'état civil.
export const DELAI_ETAT_CIVIL = 30;

export const STATUTS = {
  ouvert: 'À traiter',
  transmis: 'Transmis',
  a_confirmer: 'Réparé, à confirmer',
  clos: 'Confirmé par le village',
};

// Types de signalement : [domaine, libellé, urgence par défaut].
export const TYPES = {
  sans_eau: ['eau', 'Pas d’eau', 'haute'],
  panne_eau: ['eau', 'Installation d’eau en panne', 'haute'],
  fuite: ['eau', 'Fuite d’eau', 'moyenne'],
  qualite: ['eau', 'Eau de mauvaise qualité', 'haute'],
  facture: ['eau', 'Facture d’eau contestée', 'basse'],
  eau_ok: ['eau', 'Il y a de l’eau', 'aucune'],
  piste: ['pannes', 'Piste coupée', 'moyenne'],
  lumiere: ['pannes', 'Panne d’éclairage ou de courant', 'basse'],
  ecole: ['pannes', 'École à réparer', 'moyenne'],
  sante: ['pannes', 'Problème au poste de santé', 'haute'],
  equipement: ['pannes', 'Autre équipement à réparer', 'moyenne'],
  naissance: ['etatcivil', 'Naissance à déclarer', 'basse'],
  deces: ['etatcivil', 'Décès à déclarer', 'basse'],
};

const SERVICE = {
  eau: 'l’opérateur de l’eau et au comité de suivi',
  pannes: 'la voirie et aux équipements de la Mairie',
};
const CANAUX = ['appel', 'SMS', 'WhatsApp', 'vocal WhatsApp', 'message vocal', 'message'];
const RANG = { haute: 0, moyenne: 1, basse: 2, aucune: 3 };

export function etatVide() {
  return {
    version: 1,
    prochain: 1,
    villages: Object.fromEntries(VILLAGES.map((v) => [v.id, { semaines: Array(6).fill(null) }])),
    tickets: [],
    etatcivil: [],
    messages: [],
  };
}

/** Ajoute ce qui manque à un registre plus ancien : par exemple, des villages chargés depuis. */
export function completer(etat) {
  const vide = etatVide();
  // Une réparation annoncée avant la confirmation par SMS n'a pas de date d'annonce.
  for (const t of etat.tickets ?? []) if (t.statut === 'a_confirmer') t.annonceLe ??= t.etapeLe ?? t.suivi?.at(-1)?.quand ?? t.ouvertLe;
  return { ...vide, ...etat, villages: { ...vide.villages, ...etat.villages } };
}

const numero = (etat, lettre) => `${lettre}-${String(etat.prochain++).padStart(4, '0')}`;

export const joursCetteSemaine = (etat, id) => etat.villages[id]?.semaines.at(-1) ?? null;

export const ticketsOuverts = (etat, domaine) =>
  etat.tickets.filter((t) => t.statut !== 'clos' && (!domaine || t.domaine === domaine));

/** Un village est en alerte s'il a reçu peu d'eau, ou si un problème d'eau grave n'y est pas réparé. */
export function enAlerte(etat, id) {
  const j = joursCetteSemaine(etat, id);
  if (j !== null && j < SEUIL_JOURS) return true;
  return etat.tickets.some((t) => t.village === id && t.domaine === 'eau' && t.urgence === 'haute'
    && (t.statut === 'ouvert' || t.statut === 'transmis'));
}

/** Ordre de traitement : urgence, puis villages qui reçoivent le moins d'eau, puis ancienneté. */
export function parPriorite(etat, tickets) {
  // Le village vient de dire non : cette demande passe avant tout le reste.
  const attente = (t) => (t.statut === 'a_confirmer' ? 1 : t.refusLe ? -1 : 0);
  const eau = (t) => joursCetteSemaine(etat, t.village) ?? 7;
  return [...tickets].sort((a, b) => attente(a) - attente(b)
    || RANG[a.urgence] - RANG[b.urgence] || eau(a) - eau(b) || a.ouvertLe - b.ouvertLe);
}

export const actesADeclarer = (etat) => etat.etatcivil.filter((a) => a.statut === 'a_declarer');

export const JOURS_SANS_SUITE = 7;
/** Une demande dont l'étape n'a pas bougé depuis sept jours, ou un acte dont le délai finit dans sept jours. */
export function sansSuite(x, maintenant = Date.now()) {
  if (x.statut === 'a_declarer') return x.rappelAvant - maintenant < JOURS_SANS_SUITE * JOUR;
  if (!['ouvert', 'transmis', 'a_confirmer'].includes(x.statut)) return false;
  // Un registre d'avant cette règle n'a pas « etapeLe » : son suivi en tient lieu.
  return maintenant - (x.etapeLe ?? x.suivi.at(-1)?.quand ?? x.ouvertLe) >= JOURS_SANS_SUITE * JOUR;
}

/** Ce qui attend la Mairie dans un village, tous services confondus : tickets en cours et actes à déclarer. */
export const enAttente = (etat, id) => [...ticketsOuverts(etat), ...actesADeclarer(etat)].filter((x) => x.village === id);

export function chiffres(etat) {
  const clos = etat.tickets.filter((t) => t.statut === 'clos');
  return {
    suivis: VILLAGES.length,
    reponses: VILLAGES.filter((v) => joursCetteSemaine(etat, v.id) !== null).length,
    alertes: VILLAGES.filter((v) => enAlerte(etat, v.id)).length,
    ouverts: ticketsOuverts(etat).length,
    ouvertsEau: ticketsOuverts(etat, 'eau').length,
    pannes: ticketsOuverts(etat, 'pannes').length,
    actes: actesADeclarer(etat).length,
    attendent: VILLAGES.filter((v) => enAttente(etat, v.id).length).length,
    delai: clos.length ? clos.reduce((s, t) => s + (t.closLe - t.ouvertLe), 0) / clos.length / JOUR : null,
  };
}

function refuser(message) {
  throw Object.assign(new Error(message), { code: 'ACTION_INVALIDE' });
}

// « Pas d'eau depuis 5 jours » borne le nombre de jours d'eau possibles sur la semaine.
function limiterSemaine(etat, village, sansEau) {
  const semaines = etat.villages[village].semaines;
  const max = Math.max(0, 7 - sansEau);
  if (semaines[5] !== null) semaines[5] = Math.min(semaines[5], max);
  else if (sansEau >= 4) semaines[5] = max; // plus de la moitié de la semaine est connue
}

export const MESSAGES_GARDES = 5000;
function ajouterMessage(etat, message) {
  etat.messages.unshift(message);
  if (etat.messages.length <= MESSAGES_GARDES) return;
  // On oublie le plus ancien message terminé. Jamais un message qui attend un agent ou dont la demande est en cours :
  // l'habitant perdrait son suivi, et la mairie le vocal.
  const enCours = new Set([...ticketsOuverts(etat), ...actesADeclarer(etat)].map((x) => x.id));
  const i = etat.messages.findLastIndex((m) => !m.aVerifier && !enCours.has(m.suite));
  if (i > 0) etat.messages.splice(i, 1);
}

// Le formulaire est ouvert à tous : on ne sait pas qui écrit. Un SMS ou un WhatsApp vient d'un contact connu du village.
const ANONYMES = ['message', 'message vocal'];

/** Le message qui a ouvert la demande. Avant la nuit du 26 décembre 2026, le ticket ne le notait pas. */
export function auteurDe(etat, t) {
  if (t.message) return t.message;
  const m = etat.messages.findLast((x) => x.suite === t.id);
  // Au-delà de 500 messages, l'ancien registre oubliait les premiers : le plus vieux restant peut être celui d'un voisin.
  return m && (etat.messages.length < 500 || m.quand === t.ouvertLe) ? m.id : undefined;
}

// Un contact du village annonce le retour de l'eau : sa coupure en cours passe « à confirmer ».
function annoncerRetour(etat, village, maintenant, groupe, anonyme = false) {
  const coupures = ticketsOuverts(etat, 'eau').filter((x) => x.groupe === groupe && x.village === village && ['sans_eau', 'panne_eau'].includes(x.type));
  if (anonyme && coupures.length) {
    coupures[0].suivi.push({ quand: maintenant, quoi: 'Un habitant signale le retour de l’eau' });
    return coupures[0].id;
  }
  const t = coupures.find((x) => x.statut !== 'a_confirmer');
  // La réparation est déjà annoncée : le message s'y rattache, et le village doit encore répondre OUI ou NON.
  if (!t) return coupures[0]?.id ?? null;
  Object.assign(t, { statut: 'a_confirmer', etapeLe: maintenant, annonceLe: maintenant });
  t.suivi.push({ quand: maintenant, quoi: 'Le village signale le retour de l’eau' });
  return t.id;
}

// Donne suite à une fiche : déclaration d'état civil, ticket, ou lecture par un agent.
function traiter(etat, message, maintenant) {
  const { fiche, canal, groupe } = message;
  const lieu = nomVillage(fiche.village);
  message.aVerifier = !fiche.village || fiche.domaine === 'averifier';
  if (message.aVerifier) return { reponse: 'Message bien reçu. Un agent de la Mairie va le lire.' };

  if (fiche.domaine === 'etatcivil') {
    const acte = {
      id: numero(etat, 'C'),
      ...(groupe && { groupe }),
      domaine: 'etatcivil',
      type: fiche.type,
      libelle: fiche.libelle,
      village: fiche.village,
      recuLe: maintenant,
      rappelAvant: maintenant + (DELAI_ETAT_CIVIL - (fiche.jours ?? 0)) * JOUR,
      statut: 'a_declarer',
    };
    etat.etatcivil.unshift(acte);
    message.suite = acte.id;
    return { acte, reponse: `C’est noté pour ${lieu}, numéro ${acte.id}. La déclaration officielle reste à faire à la Mairie.` };
  }

  if (fiche.type === 'eau_ok') {
    message.suite = annoncerRetour(etat, fiche.village, maintenant, groupe, ANONYMES.includes(canal)) ?? 'Noté';
    return { reponse: `Merci. La Mairie sait qu’il y a de l’eau à ${lieu}.` };
  }

  if (fiche.type === 'sans_eau' && fiche.jours) limiterSemaine(etat, fiche.village, fiche.jours);

  // Deux jurés peuvent tester le même incident sans partager une fiche.
  const existant = ticketsOuverts(etat).find((t) => t.groupe === groupe && t.village === fiche.village && t.type === fiche.type);
  if (existant) {
    existant.signalements += 1;
    if (RANG[fiche.urgence] < RANG[existant.urgence]) existant.urgence = fiche.urgence;
    if ((fiche.jours ?? 0) > (existant.jours ?? 0)) existant.jours = fiche.jours;
    if (existant.statut === 'a_confirmer') Object.assign(existant, { statut: 'ouvert', etapeLe: maintenant });
    existant.suivi.push({ quand: maintenant, quoi: `Signalé de nouveau par ${canal}` });
    message.suite = existant.id;
    return { ticket: existant, reponse: `C’est ajouté au ticket ${existant.id}, déjà ouvert pour ${lieu}.` };
  }

  const ticket = {
    id: numero(etat, fiche.domaine === 'eau' ? 'E' : 'P'),
    message: message.id,
    ...(groupe && { groupe }),
    village: fiche.village,
    domaine: fiche.domaine,
    type: fiche.type,
    libelle: fiche.libelle,
    urgence: fiche.urgence,
    jours: fiche.jours,
    statut: 'ouvert',
    signalements: 1,
    ouvertLe: maintenant,
    etapeLe: maintenant,
    closLe: null,
    suivi: [{ quand: maintenant, quoi: `Reçu par ${canal}` }],
  };
  etat.tickets.unshift(ticket);
  message.suite = ticket.id;
  return { ticket, reponse: `C’est noté. Ticket ${ticket.id} ouvert pour ${lieu}. La Mairie est prévenue.` };
}

// Le vocal est déjà dans le registre. Une réponse tardive ne doit ni créer de doublon,
// ni annuler le classement d’un agent pendant la transcription.
export function completerVocal(etat, id, texte) {
  const m = etat.messages.find(m => m.id === id);
  if (!m?.analyseDepuis) return;
  delete m.analyseDepuis;
  const transcription = typeof texte === 'string' ? texte.trim().slice(0,1000) : '';
  if (!transcription) return;
  m.transcription = transcription;
  if (!m.aVerifier || m.suite) return;
  const village = m.fiche.village;
  const contenu = [m.precision,transcription].filter(Boolean).join(' · ');
  m.fiche = { ...trier(contenu, village), village, texte:m.precision || transcription };
  traiter(etat,m,m.quand);
}

/** Point d'entrée unique : applique une action à l'état et renvoie ce qu'il faut répondre. */
export function appliquer(etat, action, maintenant = Date.now()) {
  const village = (id) => (estVillage(id) ? id : refuser('Village inconnu'));
  const ticket = (id) => etat.tickets.find((t) => t.id === id) ?? refuser('Ticket introuvable');

  switch (action?.type) {
    // Un message compris par le tri, par l'IA ou saisi avec les touches.
    case 'fiche': {
      const canal = CANAUX.includes(action.canal) ? action.canal : 'message';
      const message = { id: numero(etat, 'M'), quand: maintenant, canal, fiche: action.fiche, aVerifier: false, suite: null };
      if (action.groupe) message.groupe = action.groupe;
      ajouterMessage(etat, message);
      return { message, ...traiter(etat, message, maintenant) };
    }
    // Le baromètre : le nombre de jours d'eau de la semaine.
    case 'jours': {
      const id = village(action.village);
      const n = action.jours;
      if (!Number.isInteger(n) || n < 0 || n > 7) refuser('Nombre de jours invalide');
      etat.villages[id].semaines[5] = n;
      const texte = `${n} jour${n > 1 ? 's' : ''} d’eau cette semaine`;
      const fiche = {
        texte, village: id, domaine: 'eau', type: 'barometre', libelle: 'Jours d’eau de la semaine',
        jours: n, urgence: n < SEUIL_JOURS ? 'haute' : 'aucune', methode: 'touches', indices: [],
      };
      const canal = CANAUX.includes(action.canal) ? action.canal : 'appel';
      const suite = (n > 0 && annoncerRetour(etat, id, maintenant)) || 'Jours d’eau notés';
      const message = { id: numero(etat, 'M'), quand: maintenant, canal, fiche, aVerifier: false, suite };
      ajouterMessage(etat, message);
      return { message, reponse: `Merci. ${texte} à ${nomVillage(id)}, c’est noté.` };
    }
    // La Mairie fait avancer un ticket, mais ne peut pas le fermer elle-même.
    case 'statut': {
      const t = ticket(action.id);
      const suivant = { ouvert: 'transmis', transmis: 'a_confirmer' }[t.statut];
      if (!suivant || action.statut !== suivant) refuser('Ce ticket a déjà changé d’étape');
      delete t.refusLe;
      Object.assign(t, { statut: suivant, etapeLe: maintenant, ...(suivant === 'a_confirmer' && { annonceLe: maintenant }) });
      t.suivi.push({ quand: maintenant, quoi: suivant === 'transmis' ? `Transmis à ${SERVICE[t.domaine]}` : 'Réparation annoncée, village à rappeler' });
      return { ticket: t };
    }
    // Seul le village ferme un ticket.
    case 'confirmer': {
      const t = ticket(action.id);
      if (t.statut !== 'a_confirmer') refuser('Ce ticket n’attend pas de confirmation');
      const par = action.agent ? ', noté par la Mairie après un appel' : CANAUX.includes(action.canal) ? `, par ${action.canal}` : '';
      if (action.oui === true && action.tiers) {
        // Quelqu'un d'autre que l'auteur : son avis aide l'agent, mais ne ferme pas la demande.
        t.suivi.push({ quand: maintenant, quoi: 'Un autre habitant dit que c’est réparé' });
        return { ticket: t, reponse: 'Merci. La Mairie est prévenue.' };
      }
      if (action.oui === true) {
        Object.assign(t, { statut: 'clos', closLe: maintenant });
        t.suivi.push({ quand: maintenant, quoi: `Réparation confirmée par le village${par}` });
        return { ticket: t, reponse: `Merci. Le ticket ${t.id} est fermé.` };
      }
      Object.assign(t, { statut: 'ouvert', etapeLe: maintenant, refusLe: maintenant });
      t.suivi.push({ quand: maintenant, quoi: `Le village dit que le problème continue${par}` });
      return { ticket: t, reponse: `C’est noté, le problème continue. Le ticket ${t.id} est rouvert.` };
    }
    // Un agent classe à la main un message que le tri n'a pas compris.
    case 'corriger': {
      const m = etat.messages.find((x) => x.id === action.id) ?? refuser('Message introuvable');
      if (!m.aVerifier) refuser('Ce message est déjà classé');
      if (action.nature === 'rien') {
        // Un bonjour, un vocal vide : ni panne ni naissance à inventer. L'habitant voit que la mairie l'a lu.
        Object.assign(m, { aVerifier: false, suite: 'Lu', fiche: { ...m.fiche, libelle: 'Lu, rien à faire', urgence: 'aucune', methode: 'agent' } });
        return { message: m, reponse: 'Message classé sans demande.' };
      }
      if (typeof action.nature !== 'string' || !Object.hasOwn(TYPES, action.nature)) refuser('Type inconnu');
      const id = village(action.village);
      const [domaine, libelle, urgence] = TYPES[action.nature];
      m.fiche = { ...m.fiche, village: id, domaine, type: action.nature, libelle, methode: 'agent', urgence: m.fiche.urgence === 'haute' ? 'haute' : urgence };
      return { message: m, ...traiter(etat, m, m.quand) }; // le délai part du message, pas du classement
    }
    // Un habitant demande le retrait de sa voix ou de sa photo. La demande de réparation, elle, continue.
    case 'effacer': {
      const m = etat.messages.find((x) => x.id === action.id) ?? refuser('Message introuvable');
      const fichiers = [m.audio, m.photo, m.apres].filter(Boolean);
      for (const cle of ['audio', 'typeAudio', 'photo', 'apres', 'transcription', 'resume', 'precision', 'analyseDepuis']) delete m[cle];
      Object.assign(m, { fiche: { ...m.fiche, texte: 'Message effacé', indices: [] }, effaceLe: maintenant });
      if (m.aVerifier) Object.assign(m, { aVerifier: false, suite: 'Effacé' });
      return { message: m, fichiers };
    }
    case 'acte': {
      const a = etat.etatcivil.find((x) => x.id === action.id) ?? refuser('Déclaration introuvable');
      a.statut = 'declare';
      return { acte: a };
    }
    default:
      return refuser('Action inconnue');
  }
}

// Reconstituer le baromètre depuis les seuls signalements visibles sur ce téléphone.
// L'historique commun, y compris celui d'avant la séance, reste sur le poste du jury.
export function etatEssai(etat, groupe, maintenant) {
  const vue = etatVide();
  for (const cle of ['messages', 'tickets', 'etatcivil']) {
    vue[cle] = etat[cle].filter(x => x.groupe === groupe).map(({groupe, ...ligne}) => ligne);
  }
  for (const m of [...vue.messages].reverse()) {
    const f = m.fiche;
    if (f.type !== 'sans_eau' || !f.jours || !f.village) continue;
    tournerSemaine(vue, m.quand);
    limiterSemaine(vue, f.village, f.jours);
  }
  tournerSemaine(vue, maintenant);
  return vue;
}

/** Le lundi, la semaine écoulée rejoint l'historique et le baromètre repart à vide (heure de Dakar = UTC). */
export function tournerSemaine(etat, maintenant) {
  const lundi = Math.floor((maintenant / JOUR + 3) / 7); // numéro de semaine depuis 1970
  const passees = lundi - (etat.semaine ?? lundi);
  for (let i = 0; i < Math.min(passees, 6); i++) {
    for (const v of Object.values(etat.villages)) v.semaines = [...v.semaines.slice(1), null];
  }
  etat.semaine = lundi;
}

/** Données FICTIVES pour la démonstration. Seuls les noms de villages sont réels. */
export function etatDemo(maintenant = Date.now()) {
  const etat = etatVide();
  const semaines = {
    'ndiedieng': [7, 6, 7, 6, 6, 6], 'ndawene': [7, 7, 6, 7, 7, 7], 'arwal': [5, 6, 6, 5, 6, 6],
    'darou-mbiteyene': [6, 6, 5, 5, 4, 5], 'hafe': [5, 5, 4, 4, 4, 4], 'keur-bokar-diallo': [7, 7, 7, 6, 7, 7],
    'keur-guirane': [6, 6, 7, 6, 6, 6], 'keur-madike': [6, 5, 3, 2, 1, 1], 'keur-omar-khoudia': [4, 4, 3, 4, 3, 3],
    'keur-sakou-baidi': [7, 6, 7, 7, 6, 7], 'lohene': [6, 5, 5, 4, 4, null], 'mbiteyene-abdou': [5, 6, 5, 5, 5, 5],
    'mbiteyene-momat': [6, 6, 5, 3, 2, 2], 'mboudaye-serer': [6, 7, 6, 6, 6, 6], 'ndaisse-babou': [7, 7, 6, 7, 7, 7],
    'ndaisse-sadio': [6, 6, 6, 7, 6, 6], 'ndiobene-talene': [5, 5, 4, 5, 4, 4], 'ndiobene': [6, 6, 6, 5, 6, null],
    'ndjigane-serer': [4, 3, 3, 2, 3, 2], 'ndondiaye-peul': [5, 5, 6, 5, 5, 5], 'ngiagne': [7, 7, 7, 7, 6, 7],
    'taiba-nianghene': [6, 5, 4, 4, 4, 4], 'tiakho-ndjigane': [5, 5, 4, 4, 4, 4], 'keur-aliou-beyta': [7, 7, 6, 7, 7, null],
  };
  for (const [id, s] of Object.entries(semaines)) etat.villages[id].semaines = [...s];

  const passe = (jours) => maintenant - jours * JOUR;
  const creer = (village, nature, age, sms) => {
    const [domaine, libelle, urgence] = TYPES[nature];
    const fiche = { texte: sms ?? libelle, village, domaine, type: nature, libelle, urgence, jours: null, methode: sms ? 'regles' : 'touches', indices: [] };
    return appliquer(etat, { type: 'fiche', canal: sms ? 'SMS' : 'appel', fiche }, passe(age)).ticket;
  };
  const avancer = (t, age, statut) => appliquer(etat, { type: 'statut', id: t.id, statut }, passe(age));
  const fermer = (t, transmis, repare, confirme) => {
    avancer(t, transmis, 'transmis');
    avancer(t, repare, 'a_confirmer');
    appliquer(etat, { type: 'confirmer', id: t.id, oui: true }, passe(confirme));
  };
  fermer(creer('arwal', 'fuite', 19), 18, 16, 15.5);
  fermer(creer('ndiobene', 'panne_eau', 14), 13.5, 12, 11.8);
  avancer(creer('taiba-nianghene', 'piste', 9, 'la piste est coupé, les charette ne passe plus'), 8, 'transmis');
  creer('ngiagne', 'ecole', 7, 'le toit de lecole est tombé');
  creer('hafe', 'lumiere', 6);
  avancer(creer('mbiteyene-momat', 'qualite', 5), 4, 'transmis');
  creer('ndondiaye-peul', 'naissance', 4);
  creer('mboudaye-serer', 'sante', 3.5, 'probleme au poste de santé, la porte est cassé');
  creer('keur-madike', 'panne_eau', 3);
  creer('darou-mbiteyene', 'deces', 2.8);
  const fuite = creer('ndjigane-serer', 'fuite', 2.5);
  avancer(fuite, 2, 'transmis');
  avancer(fuite, 0.3, 'a_confirmer');
  return etat;
}
