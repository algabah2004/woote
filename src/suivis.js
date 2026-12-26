// « Mes demandes » : les reçus gardés sur ce téléphone, même après la fermeture du navigateur.
import { nomVillage } from './villages.js';
import { PROBLEMES } from './dessins.js';
const el = (id) => document.getElementById(id);
const boite = self.wooteBoite;

const quand = (t) => new Date(t).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' });
const etatDe = (x, statuts) => (x.etat === 'attente' ? 'Attend le réseau'
  : x.etat === 'refuse' ? 'Pas envoyé : ' + x.erreur : statuts[x.refus ? 'refus' : x.avis ? 'avis' : x.statut] ?? statuts.recu);

const MESSAGE = 'M4 4h16a1 1 0 0 1 1 1v12H9l-6 4V5a1 1 0 0 1 1-1ZM8 9h8M8 13h5';
/** Le dessin du problème : une demande se reconnaît sans savoir lire. */
export function probleme(nom) {
  const i = document.createElement('i');
  i.className = 'probleme ' + (nom === 'eau' || nom === 'etatcivil' ? nom : nom ? 'pannes' : '');
  i.setAttribute('aria-hidden', 'true');
  i.innerHTML = `<svg viewBox="0 0 24 24"><path d="${Object.hasOwn(PROBLEMES, nom ?? '') ? PROBLEMES[nom] : MESSAGE}"/></svg>`;
  return i;
}

/**
 * @param {object} o
 * @param {Record<string, string>} o.statuts
 * @param {(jeton: string) => Promise<object>} o.consulter
 * @param {(ligne: object) => void} o.ouvrir
 */
export function installerSuivis({ statuts, consulter, ouvrir }) {
  const bouton = el('mes-demandes'), feuille = el('historique'), liste = feuille.querySelector('ul');
  const lignes = () => boite.lister().catch(() => []);
  const attendReponse = (x) => (x.statut === 'a_confirmer' && !x.avis) || x.etat === 'refuse';

  async function rafraichir() {
    const toutes = await lignes();
    const refus = toutes.some((x) => x.etat === 'refuse');
    const reponses = toutes.some((x) => x.statut === 'a_confirmer' && !x.avis);
    const attente = toutes.filter((x) => x.etat === 'attente').length;
    bouton.hidden = !toutes.length || el('demande').hidden; // pas sur un reçu déjà ouvert
    bouton.classList.toggle('appel', reponses || refus);
    bouton.querySelector('span').textContent = reponses ? 'La mairie attend votre réponse'
      : refus ? 'Un message n’est pas parti'
      : attente ? `${attente} message${attente > 1 ? 's attendent' : ' attend'} le réseau`
        : `Mes demandes (${toutes.length})`;
    liste.replaceChildren(...toutes.map((x) => {
      const li = document.createElement('li');
      li.classList.toggle('appel', attendReponse(x));
      const voir = document.createElement('button');
      voir.type = 'button';
      const lieu = `${nomVillage(x.village)}, ${quand(x.quand)}`;
      const nom = document.createElement('span');
      nom.textContent = x.libelle ?? lieu;
      const detail = document.createElement('small');
      detail.textContent = [x.libelle && lieu, x.reference].filter(Boolean).join(' · ');
      const etat = document.createElement('small');
      etat.className = 'etat';
      etat.textContent = etatDe(x, statuts);
      nom.append(detail, etat);
      voir.append(nom);
      voir.onclick = () => { feuille.close(); ouvrir(x); };
      const retirer = document.createElement('button');
      retirer.type = 'button';
      retirer.setAttribute('aria-label', `Retirer la demande ${x.reference ?? ''} de ce téléphone`);
      retirer.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 6 12 12M6 18 18 6"/></svg>';
      retirer.onclick = async () => {
        const question = x.etat === 'envoye' ? 'Retirer cette demande de ce téléphone ? Vous ne pourrez plus la suivre ici.'
          : x.essais ? 'Retirer ce message ? Un envoi a déjà été tenté : la mairie l’a peut-être reçu.'
            : 'Ce message n’est pas encore parti. Le supprimer ?';
        if (!confirm(question)) return;
        await boite.retirer(x.jeton);
        await rafraichir();
        if (!liste.children.length) feuille.close();
      };
      voir.prepend(probleme(x.dessin));
      li.append(voir, retirer);
      return li;
    }));
    return toutes;
  }

  // Une seule vérification à l'ouverture, pour les demandes les plus récentes encore en cours.
  async function verifier() {
    const enCours = (await lignes()).filter((x) => x.etat === 'envoye' && !boite.FINIS.includes(x.statut)).slice(0, 5);
    for (const x of enCours) {
      try {
        const d = await consulter(x.jeton);
        await boite.changer(x.jeton, { statut: d.statut, reference: d.reference, libelle: d.libelle, dessin: d.dessin, avis: d.avis, refus: d.refus });
      } catch (e) {
        if (e.cause === 'suivi-absent') await boite.retirer(x.jeton).catch(() => {});
        else break; // pas de réseau : l'état connu reste affiché
      }
    }
    await rafraichir();
  }

  bouton.onclick = async () => { await rafraichir(); feuille.showModal(); feuille.querySelector('h2').focus(); };
  feuille.querySelector('.fermer').onclick = () => feuille.close();
  feuille.onclick = (e) => { if (e.target === feuille) feuille.close(); };
  return { rafraichir, verifier };
}
