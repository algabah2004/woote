// D'où viennent les données : du serveur s'il répond, sinon du navigateur (démonstration).
import { dessinDe } from './dessins.js';
import { appliquer, completer, completerVocal, etatDemo } from './registre.js?v=20261226suivi';
import { trier, decrireAlerte } from './tri.js';

const CLE = 'woote-demo-2';

function lire() {
  try {
    const s = JSON.parse(localStorage.getItem(CLE));
    if (s?.etat?.version === 1 && Date.now() - s.debut < 7 * 86_400_000) return { ...s, etat: completer(s.etat) };
    if (s) localStorage.removeItem(CLE);
  } catch { /* stockage bloqué */ }
  return null;
}
function neuf() {
  const debut = Date.now();
  return { etat: etatDemo(debut), debut };
}
function garder({ etat, debut }) {
  try { localStorage.setItem(CLE, JSON.stringify({ etat, debut })); }
  catch { throw new Error('Stockage du navigateur plein ou indisponible. Essayez un message court ou réinitialisez la démo dans la mairie.'); }
}

// Sur GitHub Pages le registre reste local, y compris lorsqu'une transcription est demandée.
export function transcriptionLocale(jeton, texte) {
  const session = lire();
  const message = session?.etat.messages.find(m => m.suivi === jeton);
  if (!message) return;
  completerVocal(session.etat,message.id,texte);
  garder(session);
}

export function demandeLocale(jeton, corps) {
  const session = lire() ?? neuf();
  const { etat } = session;
  let message;
  if (!jeton) {
    const transcription = corps.transcription || '';
    const fiche = trier([corps.texte,transcription].filter(Boolean).join(' · '), corps.village);
    fiche.village = corps.village;
    fiche.texte = corps.texte || transcription || 'Message vocal à écouter';
    message = appliquer(etat, { type:'fiche', canal:corps.audio ? 'message vocal' : 'message', fiche }).message;
    if (corps.differe && corps.audio) {
      message.analyseDepuis = Date.now();
      if (corps.texte) message.precision = corps.texte;
    }
    Object.assign(message, { transcription, langue:corps.langue, photo:corps.photo, audio:corps.audio, suivi:crypto.randomUUID() });
  } else {
    message = etat.messages.find(m => m.suivi === jeton);
    if (!message) throw new Error('Cet essai a expiré. Faites un nouveau signalement.');
  }
  const ticket = etat.tickets.find(t => t.id === message.suite);
  const acte = etat.etatcivil.find(a => a.id === message.suite);
  if (jeton && corps) appliquer(etat, {type:'confirmer', id:message.suite, oui:corps.confirme});
  if (jeton && corps?.photo) message.apres = corps.photo;
  if (corps) garder(session);
  return {
    ...(ticket?.statut === 'ouvert' && ticket.refusLe && { refus:true }),
    libelle: (ticket ?? acte)?.libelle, dessin: dessinDe(ticket ?? acte),
    enAnalyse: Date.now() - message.analyseDepuis < 45000, jeton:message.suivi, reference:message.id, transcription:message.transcription, alerte:decrireAlerte(message),
    statut:message.aVerifier ? 'a_verifier' : ticket?.statut ?? acte?.statut ?? 'recu',
  };
}

function sourceLocale() {
  const source = {
    serveur: false,
    ...(lire() ?? neuf()),
    surChangement: () => {},
    async agir(action) {
      const a = action.type === 'message'
        ? { type: 'fiche', canal: action.canal, fiche: trier(action.texte, action.village) }
        : action;
      const session = lire() ?? structuredClone({etat:source.etat, debut:source.debut});
      const resultat = appliquer(session.etat, a);
      garder(session);
      Object.assign(source, session);
      return resultat;
    },
    async demander(question) {
      const { repondre } = await import('./assistant.js');
      return repondre(question, source.etat);
    },
    recommencer() { Object.assign(source, neuf()); garder(source); },
  };
  addEventListener('storage', e => {
    if (e.key !== CLE) return;
    Object.assign(source, lire() ?? neuf());
    source.surChangement();
  });
  return source;
}

async function appeler(chemin, corps) {
  let r;
  try {
    r = await fetch(chemin, corps && { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(corps) });
  } catch {
    throw new Error('Le serveur ne répond pas. Vérifiez la connexion.');
  }
  const d = await r.json().catch(() => null);
  if (!r.ok || !d) throw new Error(d?.erreur ?? `Erreur du serveur (${r.status})`);
  return d;
}

function sourceServeur(premier) {
  let revision = premier.revision;
  const recevoir = (d) => {
    if (d.inchange) return;
    if (d.revision < revision) return; // une réponse plus ancienne est arrivée en retard
    revision = d.revision;
    source.etat = d.etat;
  };
  const source = {
    serveur: true,
    ia: premier.ia,
    deepseek: premier.deepseek,
    etat: premier.etat,
    debut: 0,
    surChangement: () => {},
    async agir(action) {
      const d = await appeler('api/action', action);
      recevoir(d);
      return d.resultat;
    },
    demander: (question, accord) => appeler('api/question', { question, accord }),
    recommencer() {},
  };
  let passages = 0;
  setInterval(async () => {
    if (document.hidden && passages++ % 10) return; // page cachée : toutes les 30 secondes suffisent
    try {
      const avant = revision;
      recevoir(await appeler(`api/etat?revision=${revision}&semaine=${source.etat.semaine}`));
      source.surConnexion?.(true);
      if (revision !== avant) source.surChangement();
    } catch { source.surConnexion?.(false); }
  }, 3000);
  return source;
}

export async function ouvrirSource() {
  // Seul le serveur Woote ajoute cette balise à la page : la version en ligne n'appelle rien.
  if (!document.querySelector('meta[name="woote-serveur"]')) return sourceLocale();
  return sourceServeur(await appeler('api/etat'));
}
