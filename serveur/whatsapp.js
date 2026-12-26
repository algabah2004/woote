// Le robot WhatsApp, avec l'API officielle de Meta (WhatsApp Cloud API).
// Il pose les mêmes questions que l'appel (src/appel.js) et remplit le même registre.
// Documentation : https://developers.facebook.com/documentation/business-messaging/whatsapp/
import { createHmac, randomBytes } from 'node:crypto';
import { creerAppel } from '../src/appel.js';
import { normaliser } from '../src/tri.js';

const DUREE_SESSION = 30 * 60_000;
const AUTRE_CHOSE = 'Écrivez « menu » pour signaler autre chose.';
const INCONNU = 'Message bien reçu. Votre numéro n’est pas dans la liste des villages : un agent de la Mairie va vérifier. Woote ne garde pas votre numéro. Si c’est urgent, appelez la Mairie.';

// Un message fait seulement de ces mots ouvre le menu. « Bonjour, pas d'eau » part au tri.
const SALUTATIONS = new Set(['menu', 'aide', 'woote', 'bonjour', 'bonsoir', 'salut', 'hello', 'salam', 'salaam', 'salamalekoum', 'salamaleykoum', 'assalamou', 'assalamu', 'asalaam', 'aleykoum', 'alaykoum', 'alaykum', 'maalekum', 'nanga', 'def']);
const OUI = ['oui', 'waaw', 'waw'];
const NON = ['non', 'deedeet', 'dedet'];

// Dans une liste, « Oui » tout seul n'est pas clair : on écrit la réponse en entier.
const TITRES = { Oui: 'Il y a de l’eau', Non: 'Pas d’eau' };

// Ce que le robot ne sait pas lire. Il le dit, et un agent rappelle.
const NON_LUS = { audio: 'Message vocal', image: 'Photo', video: 'Vidéo', document: 'Document', location: 'Position', contacts: 'Contact' };
const SANS_SUITE = ['reaction', 'sticker', 'system'];

/** Meta appelle une fois l'adresse pour vérifier qu'elle est à nous : on lui rend son « challenge ». */
export function verifierAbonnement(parametres, jetonAttendu, identiques) {
  const bonJeton = identiques(parametres.get('hub.verify_token') ?? '', jetonAttendu);
  return parametres.get('hub.mode') === 'subscribe' && bonJeton ? parametres.get('hub.challenge') : null;
}

/** Meta signe le corps exact de la demande avec la clé secrète de l'application. */
export const signer = (corpsBrut, secret) => `sha256=${createHmac('sha256', secret).update(corpsBrut).digest('hex')}`;

const liste = (v) => (Array.isArray(v) ? v : []);

/** Un envoi de Meta peut contenir plusieurs messages. Les accusés « statuses » (envoyé, lu) sont ignorés. */
export function lireMessages(corps, numeroId) {
  return liste(corps.entry)
    .flatMap((e) => liste(e?.changes))
    .filter((c) => c?.field === 'messages' && c.value?.metadata?.phone_number_id === numeroId)
    .flatMap((c) => liste(c.value.messages))
    .filter((m) => typeof m?.id === 'string' && (m.from || m.from_user_id) && !SANS_SUITE.includes(m.type));
}

/** Envoie une réponse. Depuis 2026, Meta peut cacher le numéro et donner seulement un identifiant (from_user_id). */
export function creerEnvoi({ jeton, numeroId, version, appeler = fetch }) {
  return async (message, contenu) => {
    const r = await appeler(`https://graph.facebook.com/${version}/${numeroId}/messages`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${jeton}` },
      body: JSON.stringify({
        messaging_product: 'whatsapp',
        recipient_type: 'individual',
        ...(message.from ? { to: message.from } : { recipient: message.from_user_id }),
        ...contenu,
      }),
      signal: AbortSignal.timeout(15_000),
    });
    if (!r.ok) throw new Error(`WhatsApp répond ${r.status}`);
  };
}

const enTexte = (texte) => ({ type: 'text', text: { body: texte } });

// WhatsApp accepte 3 boutons (20 lettres) ou une liste de 10 lignes (24 lettres).
function enQuestion(texte, ecran, idQuestion) {
  const reponses = ecran.nombre
    ? Array.from({ length: ecran.nombre[1] - ecran.nombre[0] + 1 }, (_, i) => ecran.nombre[0] + i).map((n) => [n, `${n} jour${n > 1 ? 's' : ''}`])
    : Object.entries(ecran.choix).map(([touche, [titre]]) => [touche, TITRES[titre] ?? titre]);
  const lignes = reponses.map(([touche, titre]) => ({ id: `${idQuestion}:${touche}`, title: titre }));
  const action = lignes.length <= 3
    ? { buttons: lignes.map((reply) => ({ type: 'reply', reply })) }
    : { button: 'Répondre', sections: [{ title: 'Votre réponse', rows: lignes }] };
  return { type: 'interactive', interactive: { type: lignes.length <= 3 ? 'button' : 'list', body: { text: texte }, action } };
}

// Une réponse écrite au clavier au lieu d'un appui : « 4 », « 4 jours », « oui », « non ».
function toucheEcrite(texte, ecran) {
  if (ecran.nombre) return /^(\d)(?: jours?| fan)?$/.exec(texte)?.[1] ?? null;
  if (!ecran.choix[1][0].startsWith('Oui')) return null;
  return OUI.includes(texte) ? '1' : NON.includes(texte) ? '2' : null;
}

/**
 * La conversation. Elle ne connaît ni le réseau ni les fichiers : on lui donne ce dont elle a besoin.
 * @param {object} o
 * @param {(message:object, contenu:object)=>Promise<void>} o.envoyer
 * @param {(numero:string)=>string|null} o.villageDe         l'annuaire des contacts
 * @param {(texte:string, village:string|null)=>Promise<object>} o.ficheDe  le tri, le même que pour les SMS
 * @param {(action:object|null, id:string)=>object} o.modifier  écrit dans le registre, et retient l'id du message
 * @param {(id:string)=>boolean} o.dejaRecu
 * @param {(village:string)=>object|undefined} o.ticketAConfirmer
 */
export function creerConversation({ envoyer, villageDe, ficheDe, modifier, dejaRecu, ticketAConfirmer, horloge, journal }) {
  // Les questions en cours restent en mémoire, rangées sous une empreinte du numéro, jamais sous le numéro.
  const sessions = new Map();
  const sel = randomBytes(32);
  const empreinte = (texte, cle = sel) => createHmac('sha256', cle).update(texte).digest('hex');

  function poser(cle, appel, avant = '') {
    // Chaque question a son identifiant : un appui sur un ancien menu ne répond pas à la question en cours.
    const idQuestion = randomBytes(4).toString('hex');
    sessions.set(cle, { appel, idQuestion, expire: horloge() + DUREE_SESSION });
    const ecran = appel.ecran();
    const question = ecran.dit ? `${ecran.dit.wo}\n${ecran.texte}` : ecran.texte;
    return enQuestion(avant + question, ecran, idQuestion);
  }

  // Comme au téléphone : on demande d'abord si une réparation annoncée est vraiment faite.
  const ouvrirMenu = (cle, village, avant) => poser(cle, creerAppel(village, ticketAConfirmer(village)), avant);

  function enregistrer(action, id, cle, village) {
    sessions.delete(cle);
    const { reponse } = modifier({ ...action, canal: 'WhatsApp' }, id);
    return ticketAConfirmer(village) ? ouvrirMenu(cle, village, `${reponse}\n\n`) : enTexte(`${reponse}\n\n${AUTRE_CHOSE}`);
  }

  async function preparerReponse(m, id) {
    const cle = empreinte(m.from || m.from_user_id);
    const village = m.from ? villageDe(m.from) : null;
    const texte = m.type === 'text' ? String(m.text?.body ?? '').slice(0, 1000) : null;
    const choisi = m.type === 'interactive' ? String((m.interactive?.list_reply ?? m.interactive?.button_reply)?.id ?? '') : null;

    // Vocal, photo... : on ne devine pas le contenu.
    if (texte === null && choisi === null) {
      const nature = NON_LUS[m.type] ?? 'Message';
      const legende = String(m[m.type]?.caption ?? '').slice(0, 1000);
      const fiche = {
        texte: `${nature} WhatsApp, non lu par Woote${legende ? `. Légende : ${legende}` : ''}`,
        village, domaine: 'averifier', type: 'incompris', libelle: village ? `${nature} : village à rappeler` : 'Numéro inconnu, à vérifier',
        jours: null, urgence: 'moyenne', methode: 'regles', indices: [],
      };
      modifier({ type: 'fiche', canal: 'WhatsApp', fiche }, id);
      return enTexte(village ? `Bien reçu : ${nature.toLowerCase()}. Woote ne sait pas encore lire ce type de message. Un agent de la Mairie va vous rappeler. Vous pouvez aussi écrire le problème, ou écrire « menu ».` : INCONNU);
    }

    // Numéro inconnu : pas de menu, un agent vérifie, comme pour les SMS.
    if (!village) {
      modifier({ type: 'fiche', canal: 'WhatsApp', fiche: await ficheDe(texte ?? 'Réponse au menu', null) }, id);
      return enTexte(INCONNU);
    }

    const session = sessions.get(cle);
    const t = normaliser(texte);
    let touche = null;
    if (session && choisi !== null) {
      const [question, reponse] = choisi.split(':');
      if (question === session.idQuestion) touche = reponse;
    } else if (session) touche = toucheEcrite(t, session.appel.ecran());

    if (touche !== null) {
      const action = session.appel.touche(touche);
      if (action) return enregistrer(action, id, cle, village);
      modifier(null, id);
      return poser(cle, session.appel);
    }
    if (choisi !== null) {
      modifier(null, id);
      return ouvrirMenu(cle, village, 'Ce menu n’est plus valable. ');
    }
    if (t.split(' ').filter(Boolean).every((mot) => SALUTATIONS.has(mot))) {
      modifier(null, id);
      return ouvrirMenu(cle, village);
    }
    return enregistrer({ type: 'fiche', fiche: await ficheDe(texte, village) }, id, cle, village);
  }

  async function traiter(m) {
    for (const [cle, s] of sessions) if (s.expire <= horloge()) sessions.delete(cle);
    // L'identifiant donné par Meta contient le numéro, encodé : on n'en garde qu'une empreinte.
    const id = `wa-${empreinte(m.id, 'woote')}`;
    if (dejaRecu(id)) return;
    let contenu;
    try {
      contenu = await preparerReponse(m, id);
    } catch (e) {
      if (e.code !== 'ACTION_INVALIDE') throw e;
      // Exemple : un agent a changé le ticket pendant que le chef répondait.
      modifier(null, id);
      contenu = enTexte(`Ce ticket a changé entre-temps. ${AUTRE_CHOSE}`);
    }
    // On n'attend pas l'envoi : une panne de WhatsApp ne doit pas bloquer les autres messages.
    envoyer(m, contenu).catch((e) => journal(`Réponse WhatsApp non envoyée : ${e.message}`));
  }

  // Une seule file : les messages sont traités un par un, dans l'ordre d'arrivée.
  let file = Promise.resolve();
  return (messages) => {
    const faits = messages.map((m) => {
      const fait = file.then(() => traiter(m));
      file = fait.catch((e) => journal(`Message WhatsApp non traité : ${e.message}`));
      return fait;
    });
    return Promise.allSettled(faits).then((r) => { for (const x of r) if (x.reason) throw x.reason; });
  };
}
