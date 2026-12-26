// Démarrage : lit la configuration dans l'environnement (ou .env) et lance le serveur.
import { existsSync, readFileSync } from 'node:fs';
import { analyserVocal } from './voix.js';
import { creerServeur } from './application.js';
import { creerEnvoi } from './whatsapp.js';

if (existsSync('.env')) process.loadEnvFile('.env');
const { PORT = '8080', HOTE = '127.0.0.1', DOSSIER = 'donnees', MOT_DE_PASSE, CLE_SMS, PASSERELLE_URL, PASSERELLE_ID, PASSERELLE_MDP, WOOTE_IA, ENTETE_ADRESSE } = process.env;
const { WHATSAPP_JETON, WHATSAPP_NUMERO_ID, WHATSAPP_SECRET, WHATSAPP_VERIFICATION, WHATSAPP_VERSION = 'v27.0' } = process.env;

if (!['127.0.0.1', 'localhost', '::1'].includes(HOTE) && !MOT_DE_PASSE) {
  console.error('Définissez MOT_DE_PASSE avant d’ouvrir Woote à d’autres appareils.');
  process.exit(1);
}

if (MOT_DE_PASSE && MOT_DE_PASSE.length < 12) console.warn('MOT_DE_PASSE est court. Choisissez au moins 12 caractères, par exemple quatre mots.');

// WhatsApp est éteint par défaut. Il faut les quatre valeurs, ou aucune.
const reglagesWhatsapp = [WHATSAPP_JETON, WHATSAPP_NUMERO_ID, WHATSAPP_SECRET, WHATSAPP_VERIFICATION];
const avecWhatsapp = reglagesWhatsapp.some(Boolean);
if (avecWhatsapp && !reglagesWhatsapp.every(Boolean)) {
  console.error('WhatsApp : il faut WHATSAPP_JETON, WHATSAPP_NUMERO_ID, WHATSAPP_SECRET et WHATSAPP_VERIFICATION.');
  process.exit(1);
}
// Meta doit joindre le serveur par Internet : la page de la Mairie devient donc joignable elle aussi.
if (avecWhatsapp && !MOT_DE_PASSE) {
  console.error('Définissez MOT_DE_PASSE avant d’activer WhatsApp.');
  process.exit(1);
}
const whatsapp = avecWhatsapp ? {
  secret: WHATSAPP_SECRET,
  verification: WHATSAPP_VERIFICATION,
  numeroId: WHATSAPP_NUMERO_ID,
  envoyer: creerEnvoi({ jeton: WHATSAPP_JETON, numeroId: WHATSAPP_NUMERO_ID, version: WHATSAPP_VERSION }),
} : undefined;

const fichierContacts = `${DOSSIER}/contacts.json`;
const contacts = existsSync(fichierContacts) ? JSON.parse(readFileSync(fichierContacts, 'utf8')) : {};
const ia = WOOTE_IA === '1' ? await (await import('./ia.js')).ouvrirIA() : undefined;

// Réponse au village par la même passerelle Android (mode « Local Server »).
const envoyerSms = PASSERELLE_URL && (async (numero, texte) => {
  const r = await fetch(new URL('/message', PASSERELLE_URL), {
    method: 'POST',
    headers: { 'content-type': 'application/json', authorization: `Basic ${Buffer.from(`${PASSERELLE_ID}:${PASSERELLE_MDP}`).toString('base64')}` },
    body: JSON.stringify({ textMessage: { text: texte }, phoneNumbers: [numero] }),
    signal: AbortSignal.timeout(15_000),
  });
  if (!r.ok) throw new Error(`la passerelle répond ${r.status}`);
});

creerServeur({ enteteAdresse: ENTETE_ADRESSE?.toLowerCase(), analyserVocal, dossier: DOSSIER, contacts, cleSms: CLE_SMS, motDePasse: MOT_DE_PASSE, ia, envoyerSms, whatsapp }).listen(Number(PORT), HOTE, () => {
  console.log(`Woote : http://${HOTE}:${PORT}`);
  console.log(`Tri : ${ia ? 'IA, avec les règles en secours' : 'règles'}. SMS : ${CLE_SMS ? `activés, ${Object.keys(contacts).length} numéro(s) connu(s)` : 'désactivés (CLE_SMS absente)'}. WhatsApp : ${whatsapp ? 'activé' : 'désactivé'}.`);
});
