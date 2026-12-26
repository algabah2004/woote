// Les SMS avec les chefs de village : comprendre un OUI ou un NON, et écrire court pour payer moins.
import { normaliser } from '../src/tri.js';
import { nomVillage } from '../src/villages.js';

const REPONSES = { oui: true, waaw: true, waw: true, 1: true, non: false, deedeet: false, dedet: false, deet: false, 2: false };
// Ce qui peut entourer la réponse sans la changer. Tout autre mot part au tri, puis chez un agent.
const POLITESSES = new Set(['merci', 'jerejef', 'jerejeuf', 'bonjour', 'c', 'est', 'bon', 'regle', 'reglee', 'repare', 'reparee']);

/**
 * Lit « OUI », « non E-0004 », « E4 waaw merci » ou « oui 0004 ». Renvoie null si ce n'est pas une réponse claire.
 * « E-0004 » seul donne { oui: null } : on sait de quoi parle le village, pas ce qu'il répond.
 */
export function lireConfirmation(texte) {
  let reference = null;
  const mots = normaliser(texte).replace(/\b([ep]) ?0*(\d{1,6})\b/, (_, lettre, n) => {
    reference = `${lettre.toUpperCase()}-${n.padStart(4, '0')}`;
    return ' ';
  }).split(' ').filter(Boolean);
  if (!reference) {
    // Sans la lettre. « 1 » et « 2 » restent des réponses, sauf à côté d'un oui ou d'un non écrit.
    const ecrite = mots.some((m) => /\D/.test(m) && Object.hasOwn(REPONSES, m));
    const i = mots.findIndex((m) => /^\d{3,6}$/.test(m) || (ecrite && /^\d{1,2}$/.test(m)));
    if (i >= 0) reference = `-${mots.splice(i, 1)[0].replace(/^0+/, '').padStart(4, '0')}`;
  }
  if (!mots.length && reference) return { oui: null, reference };
  const reponses = new Set(mots.filter((m) => Object.hasOwn(REPONSES, m)).map((m) => REPONSES[m]));
  if (reponses.size !== 1 || mots.some((m) => !Object.hasOwn(REPONSES, m) && !POLITESSES.has(m))) return null;
  const [oui] = reponses;
  // « non c'est réglé » se contredit : un agent le lit.
  if (!oui && mots.some((m) => /^(regle|repare|bon$)/.test(m))) return null;
  return { oui, reference };
}

const RECENT = 14 * 86_400_000;
// Une question a été posée, et l'annonce, la réponse ou l'étape suivante est récente. L'annonce seule ne suffit pas :
// réglée hier, une demande annoncée il y a un mois peut encore recevoir le OUI d'un second contact.
const poseeRecemment = (t, maintenant) => Boolean(t.annonceLe || t.closLe)
  && maintenant - Math.max(t.annonceLe ?? 0, t.etapeLe ?? 0, t.closLe ?? 0) < RECENT;

/**
 * De quelle réparation parle cette réponse ? Sans numéro, on ne le sait que si une seule question a été posée
 * récemment, même déjà réglée : un autre contact du village a pu répondre entre-temps.
 */
export function viser(lue, tickets, maintenant) {
  const attendues = tickets.filter((t) => t.statut === 'a_confirmer');
  if (lue.reference) return { attendues, ticket: attendues.find((t) => t.id.endsWith(lue.reference)) };
  const posees = tickets.filter((t) => t.statut === 'a_confirmer' || poseeRecemment(t, maintenant));
  const seule = posees.length === 1 ? posees[0] : null;
  return { attendues, ticket: attendues.includes(seule) ? seule : undefined, dejaClos: seule?.statut === 'clos' ? seule : undefined };
}

export const enDemande = (t) => `${t.libelle} (${t.id})`;

export const question = (t) =>
  `Mairie : réparation annoncée à ${nomVillage(t.village)}. ${enDemande(t)}. Est-ce réglé ? Répondez OUI ${t.id} ou NON ${t.id}`;

export const resultat = (t, oui) => (oui
  ? `Merci. ${enDemande(t)} : c'est réglé, demande fermée. Si c'est une erreur, écrivez le problème.`
  : `C'est noté. ${enDemande(t)} : le problème continue, demande rouverte.`);

/** Redemander avec les numéros, dans un seul SMS : ce qui ne tient pas est compté, jamais caché. */
export function choisirDemande(tickets) {
  if (tickets.length === 1) return question(tickets[0]);
  for (let n = Math.min(3, tickets.length); ; n--) {
    const reste = tickets.length - n;
    const texte = `Quelle réparation ? ${tickets.slice(0, n).map(enDemande).join(', ')}${reste ? ` et ${reste} autre${reste > 1 ? 's' : ''}` : ''}. Répondez avec le numéro. Exemple : OUI ${tickets[0].id}`;
    if (n === 1 || enSms(texte).length <= 160) return texte;
  }
}

// Un seul caractère hors de l'alphabet GSM (une apostrophe courbe, un « ê ») réduit un SMS de 160 à 70 lettres :
// la mairie paierait deux ou trois SMS au lieu d'un.
const GSM = /[@£$¥èéùìòÇ\nØøÅåÆæßÉ !"#%&'()*+,\-./0-9:;<=>?¡A-ZÄÖÑÜ§¿a-zäöñüà_]/;
export const enSms = (texte) => [...texte.replace(/[’‘]/g, "'").replace(/«\s*|\s*»/g, '"').replace(/ŋ/g, 'ng').replace(/\s/g, ' ')]
  .map((c) => (GSM.test(c) ? c : [...c.normalize('NFD')].find((x) => GSM.test(x)) ?? '')).join('');
