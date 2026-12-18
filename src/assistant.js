// Assistant de la Mairie, version sans IA : il reconnaît quelques familles de questions
// et calcule toujours la réponse à partir du registre. Il n'invente jamais un chiffre.
import { normaliser, trouverVillage } from './tri.js';
import { VILLAGES, TOTAL_VILLAGES, nomVillage } from './villages.js';
import { STATUTS, actesADeclarer, chiffres, enAlerte, joursCetteSemaine, parPriorite, ticketsOuverts } from './registre.js';

const s = (n) => (n > 1 ? 's' : '');
const nb = (x) => x.toLocaleString('fr-FR', { maximumFractionDigits: 1 });
const dateFr = (t) => new Date(t).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' });
const ligneTicket = (t) => `${nomVillage(t.village)} : ${t.libelle.toLowerCase()} (${t.id}, ${STATUTS[t.statut].toLowerCase()})`;

export const BRIEFING = 'Quelle est la situation de ma commune aujourd’hui ?';

export function pointCommune(etat) {
  const ouverts = ticketsOuverts(etat);
  const attentes = ouverts.filter(t => t.statut === 'a_confirmer').length;
  const prioritaires = parPriorite(etat, ouverts.filter(t => t.statut !== 'a_confirmer'));
  const urgences = prioritaires.filter(t => t.urgence === 'haute').length;
  const villages = new Set(ouverts.filter(t => t.domaine === 'eau').map(t => t.village)).size;
  const messages = etat.messages.filter(m => m.aVerifier).length;
  const premier = prioritaires[0];
  const texte = [
    ouverts.length ? `${ouverts.length} demande${s(ouverts.length)} en cours, dont ${urgences} urgence${s(urgences)}.` : 'Aucune intervention en cours.',
    villages ? `Des signalements concernent l’eau dans ${villages} village${s(villages)}.` : '',
    premier ? `Priorité à ${nomVillage(premier.village)} pour le motif « ${premier.libelle.toLowerCase()} ».` : '',
    attentes ? `${attentes} réparation${s(attentes)} à confirmer par les villages.` : '',
    messages ? `${messages} message${s(messages)} à vérifier.` : '',
    actesADeclarer(etat).length ? `Il reste ${actesADeclarer(etat).length} déclaration${s(actesADeclarer(etat).length)} à finaliser.` : '',
  ].filter(Boolean).join(' ');
  return { texte, liste: prioritaires.slice(0,3).map(ligneTicket) };
}

export const EXEMPLES = [
  'Prépare le bilan de la semaine',
  'Que faut-il traiter en premier ?',
  'Quels villages ont eu moins de 3 jours d’eau cette semaine ?',
  'Quelle est la situation à Keur Madiké ?',
  'Quelles naissances restent à déclarer ?',
];

const ligneActe = (a) => `${nomVillage(a.village)} : ${a.libelle.toLowerCase()}, rappel avant le ${dateFr(a.rappelAvant)}`;

/** Le bilan de la semaine, pour le Maire et les comités : tout vient du registre. */
export function bilanSemaine(etat, maintenant = Date.now()) {
  const c = chiffres(etat);
  const eau = parPriorite(etat, ticketsOuverts(etat, 'eau'));
  const jours = (v) => joursCetteSemaine(etat, v.id);
  const alertes = VILLAGES.filter((v) => enAlerte(etat, v.id)).sort((a, b) => (jours(a) ?? 8) - (jours(b) ?? 8));
  return {
    titre: 'Bilan de la semaine',
    date: dateFr(maintenant),
    sections: [
      ['En bref', [
        `${c.attendent} village${s(c.attendent)} attend${c.attendent > 1 ? 'ent' : ''} une action de la Mairie : ${c.ouvertsEau} problème${s(c.ouvertsEau)} d’eau, ${c.pannes} sur les pistes et les équipements, ${c.actes} acte${s(c.actes)} d’état civil.`,
        `${c.reponses} villages sur ${c.suivis} suivis ont répondu cette semaine. La commune en compte ${TOTAL_VILLAGES}.`,
        c.delai === null ? 'Aucune réparation confirmée pour le moment.' : `Délai moyen entre le signalement et la confirmation du village : ${nb(c.delai)} jours.`,
      ]],
      ['Eau : villages en alerte', alertes.map((v) => {
        const j = jours(v);
        const causes = eau.filter((t) => t.village === v.id).map((t) => `${t.libelle.toLowerCase()}, ${t.id}`);
        return `${v.nom} : ${j === null ? 'pas encore de réponse' : `${j} jour${s(j)} d’eau`}${causes.length ? ` (${causes.join(' ; ')})` : ''}`;
      })],
      ['Eau : autres problèmes en cours', eau.filter((t) => !alertes.some((v) => v.id === t.village)).map(ligneTicket)],
      ['Pistes, écoles, santé, éclairage', parPriorite(etat, ticketsOuverts(etat, 'pannes')).map(ligneTicket)],
      ['État civil : à déclarer au guichet', actesADeclarer(etat).map(ligneActe)],
      ['Villages à rappeler', VILLAGES.filter((v) => jours(v) === null).map((v) => v.nom)],
    ].filter(([, lignes]) => lignes.length),
  };
}

export function repondre(question, etat, maintenant = Date.now()) {
  const q = normaliser(question);
  const parle = (...mots) => new RegExp(`\\b(?:${mots.join('|')})`).test(q);

  if (parle('note\\b', 'rapport', 'compte rendu', 'bilan')) {
    return { texte: 'Voici le bilan, calculé à partir des réponses des villages.', note: bilanSemaine(etat, maintenant) };
  }

  const trouve = trouverVillage(q);
  if (trouve) {
    const { id, nom } = trouve.village;
    const semaines = etat.villages[id].semaines;
    const j = semaines.at(-1);
    const ouverts = ticketsOuverts(etat).filter((t) => t.village === id);
    const actes = actesADeclarer(etat).filter((a) => a.village === id);
    return {
      texte: `${nom} : ${j === null ? 'pas encore de réponse cette semaine' : `${j} jour${s(j)} d’eau cette semaine`}. ${ouverts.length ? `${ouverts.length} ticket${s(ouverts.length)} en cours.` : 'Aucun ticket en cours.'}${actes.length ? ` ${actes.length} acte${s(actes.length)} à déclarer.` : ''}`,
      liste: [
        `Jours d’eau sur 6 semaines : ${semaines.map((x) => x ?? '–').join(', ')}`,
        ...ouverts.map((t) => `${t.id} : ${t.libelle.toLowerCase()}, ${STATUTS[t.statut].toLowerCase()}`),
        ...actes.map((a) => `${a.id} : ${a.libelle.toLowerCase()}, rappel avant le ${dateFr(a.rappelAvant)}`),
      ],
    };
  }

  if (parle('situation', 'briefing', 'resume', 'tour d horizon', 'point du jour', 'le point', 'vue d ensemble')) {
    return pointCommune(etat);
  }

  if (parle('confirmer', 'confirmation', 'repare')) {
    const l = ticketsOuverts(etat).filter(t => t.statut === 'a_confirmer');
    return { texte: l.length ? `${l.length} réparation${s(l.length)} à confirmer par les villages.` : 'Aucune réparation en attente de confirmation.', liste: l.map(ligneTicket) };
  }

  if (parle('piste', 'route')) {
    const l = ticketsOuverts(etat).filter((t) => t.type === 'piste');
    return { texte: l.length ? `${l.length} signalement${s(l.length)} de piste en cours.` : 'Aucune piste coupée signalée.', liste: l.map(ligneTicket) };
  }

  if (parle('naissance', 'deces', 'etat civil')) {
    const seulement = parle('naissance') ? 'naissance' : parle('deces') ? 'deces' : null;
    const l = actesADeclarer(etat).filter((x) => !seulement || x.type === seulement);
    return {
      texte: `${l.length} déclaration${s(l.length)} à finaliser à la Mairie.`,
      liste: l.map(ligneActe),
    };
  }

  if (parle('repondu', 'reponse', 'rappeler')) {
    const l = VILLAGES.filter((v) => joursCetteSemaine(etat, v.id) === null);
    return { texte: `Villages suivis sans réponse cette semaine : ${l.length}.`, liste: l.map((v) => v.nom) };
  }

  if (parle('delai', 'combien de temps')) {
    const { delai } = chiffres(etat);
    return { texte: delai === null ? 'Aucune réparation confirmée pour le moment.' : `En moyenne ${nb(delai)} jours entre le signalement et la confirmation par le village.` };
  }

  if (parle('ticket', 'panne', 'urgen', 'priorit', 'probleme', 'premier', 'traiter')) {
    const l = parPriorite(etat, ticketsOuverts(etat));
    return { texte: `${l.length} ticket${s(l.length)} en cours, du plus urgent au moins urgent.`, liste: l.map(ligneTicket) };
  }

  if (parle('eau\\b', 'ndox')) {
    const seuil = Number(q.match(/moins de (\d)/)?.[1] ?? 3);
    const l = VILLAGES.map((v) => [v, joursCetteSemaine(etat, v.id)])
      .filter(([, j]) => j !== null && j < seuil)
      .sort((a, b) => a[1] - b[1]);
    return {
      texte: `Villages ayant déclaré moins de ${seuil} jours d’eau cette semaine : ${l.length}.`,
      liste: l.map(([v, j]) => `${v.nom} : ${j} jour${s(j)}`),
    };
  }

  return { texte: 'Je ne sais pas répondre à cette question dans cette version. Essayez par exemple :', liste: EXEMPLES };
}
