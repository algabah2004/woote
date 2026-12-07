// D'où viennent les données : du serveur s'il répond, sinon du navigateur (démonstration).
import { appliquer, completer, etatDemo } from './registre.js';
import { repondre } from './assistant.js';
import { trier } from './tri.js';

const CLE = 'woote-demo-2';

function sourceLocale() {
  const lire = () => {
    try {
      const s = JSON.parse(localStorage.getItem(CLE));
      // Après une semaine, « cette semaine » ne voudrait plus rien dire : la démo repart à neuf.
      return s?.etat?.version === 1 && Date.now() - s.debut < 7 * 86_400_000 ? { ...s, etat: completer(s.etat) } : null;
    } catch {
      return null;
    }
  };
  const garder = () => {
    try { localStorage.setItem(CLE, JSON.stringify({ etat: source.etat, debut: source.debut })); } catch { /* navigation privée : tant pis */ }
  };
  const neuf = () => { const debut = Date.now(); return { etat: etatDemo(debut), debut }; };
  const source = {
    serveur: false,
    ...(lire() ?? neuf()),
    surChangement: () => {},
    async agir(action) {
      const a = action.type === 'message'
        ? { type: 'fiche', canal: action.canal, fiche: trier(action.texte, action.village) }
        : action;
      const r = appliquer(source.etat, a);
      garder();
      return r;
    },
    async demander(question) { return repondre(question, source.etat); },
    recommencer() { Object.assign(source, neuf()); garder(); },
  };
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
    if (d.revision < revision) return; // une réponse plus ancienne est arrivée en retard
    revision = d.revision;
    source.etat = d.etat;
  };
  const source = {
    serveur: true,
    ia: premier.ia,
    etat: premier.etat,
    debut: 0,
    surChangement: () => {},
    async agir(action) {
      const d = await appeler('api/action', action);
      recevoir(d);
      return d.resultat;
    },
    demander: (question) => appeler('api/question', { question }),
    recommencer() {},
  };
  setInterval(async () => {
    try {
      const avant = revision;
      recevoir(await appeler('api/etat'));
      if (revision !== avant) source.surChangement();
    } catch { /* on réessaie dans 3 secondes */ }
  }, 3000);
  return source;
}

export async function ouvrirSource() {
  // Seul le serveur Woote ajoute cette balise à la page : la version en ligne n'appelle rien.
  if (!document.querySelector('meta[name="woote-serveur"]')) return sourceLocale();
  return sourceServeur(await appeler('api/etat'));
}
