// Le registre en tableau, pour rendre des comptes au conseil municipal ou à un partenaire.
// Ni message, ni vocal : seulement le village, le problème et les dates.
import { DOMAINES } from './tri.js';
import { STATUTS } from './registre.js';
import { nomVillage } from './villages.js';

const URGENCES = { haute: 'Haute', moyenne: 'Moyenne', basse: 'Basse', aucune: '' };
const COLONNES = ['Référence', 'Village', 'Domaine', 'Demande', 'Urgence', 'Étape', 'Signalements', 'Reçu le', 'Confirmé le', 'Jours d’attente'];
const jour = (t) => (t ? new Date(t).toISOString().slice(0, 10) : '');

function cellule(v) {
  const texte = String(v ?? '').replace(/[\r\n\t]+/g, ' ');
  // Un tableur exécute une cellule qui commence par l'un de ces signes.
  const sur = /^\s*[=+\-@]/.test(texte) ? `'${texte}` : texte;
  return /[;"]/.test(sur) ? `"${sur.replaceAll('"', '""')}"` : sur;
}

export function enTableau(etat, maintenant = Date.now()) {
  const attente = (debut, fin) => Math.floor(((fin ?? maintenant) - debut) / 86_400_000);
  const lignes = [
    ...etat.tickets.map((t) => [t.ouvertLe, [t.id, nomVillage(t.village), DOMAINES[t.domaine], t.libelle, URGENCES[t.urgence], STATUTS[t.statut], t.signalements, jour(t.ouvertLe), jour(t.closLe), attente(t.ouvertLe, t.closLe)]]),
    ...etat.etatcivil.map((a) => [a.recuLe, [a.id, nomVillage(a.village), DOMAINES.etatcivil, a.libelle, '', a.statut === 'declare' ? 'Déclaré' : 'À déclarer', 1, jour(a.recuLe), '', a.statut === 'declare' ? '' : attente(a.recuLe)]]),
  ].sort((a, b) => b[0] - a[0]).map(([, l]) => l);
  // La marque de début et le point-virgule : Excel en français ouvre le fichier sans réglage, avec les accents.
  return '\uFEFF' + [COLONNES, ...lignes].map((l) => l.map(cellule).join(';')).join('\r\n') + '\r\n';
}

export function telechargerTableau(etat) {
  const lien = document.createElement('a');
  lien.href = URL.createObjectURL(new Blob([enTableau(etat)], { type: 'text/csv;charset=utf-8' }));
  lien.download = `woote-demandes-${jour(Date.now())}.csv`;
  lien.click();
  setTimeout(() => URL.revokeObjectURL(lien.href), 10_000);
}
