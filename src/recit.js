import { trier } from './tri.js';

const fiche = document.querySelector('#fiche-exemple');
const action = document.querySelector('#analyser');
const onde = document.querySelector('.frequence');
for (let n = 0; n < 69; n++) {
  const barre = document.createElement('i');
  barre.style.height = (12 + 85 * Math.abs(Math.sin(n*.23) * Math.cos(n*2.1))) + '%';
  barre.style.animationDelay = n * 10 + 'ms';
  onde.append(barre);
}
action.setAttribute('aria-controls', fiche.id);
action.setAttribute('aria-expanded', 'false');
action.onclick = () => {
  const ouvrir = fiche.hidden;
  if (ouvrir) {
    const resultat = trier(document.querySelector('.demonstrateur blockquote').textContent, 'lohene');
    fiche.innerHTML = '<strong></strong><span></span><b></b>';
    fiche.children[0].textContent = resultat.libelle;
    fiche.children[1].textContent = 'Depuis ' + resultat.jours + ' jours';
    fiche.children[2].textContent = 'Priorité ' + resultat.urgence;
  }
  fiche.hidden = !ouvrir;
  action.setAttribute('aria-expanded', String(ouvrir));
  action.textContent = ouvrir ? 'Revoir le vocal ↑' : 'Créer la fiche mairie →';
  onde.classList.toggle('analyse', ouvrir);
};
const choix = document.querySelectorAll('[data-reponse]');
for (const bouton of choix) {
  bouton.setAttribute('aria-pressed', 'false');
  bouton.onclick = () => {
    for (const b of choix) b.setAttribute('aria-pressed', String(b === bouton));
    document.querySelector('#conclusion').textContent = bouton.dataset.reponse === 'oui'
      ? 'Le village confirme la réparation. La mairie peut clôturer la demande.'
      : 'La demande est rouverte. La mairie sait qu’une nouvelle intervention est nécessaire.';
  };
}
