// Espace mairie. Le registre et la carte restent pilotés par app.js.
import { actesADeclarer, chiffres, parPriorite, STATUTS, ticketsOuverts } from './registre.js';
import { nomVillage } from './villages.js';

const chemins = {
  commune: 'M9 5h11M9 12h11M9 19h11M3 5l1 1 2-2M3 12l1 1 2-2M3 19l1 1 2-2',
  messages: 'M4 4h16a1 1 0 0 1 1 1v12H9l-6 4V5a1 1 0 0 1 1-1ZM8 9h8M8 13h5',
  carte: 'M3 5l6-2 6 2 6-2v16l-6 2-6-2-6 2ZM9 3v16m6-14v16',
  villages: 'M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0ZM15 10a3 3 0 1 1-6 0 3 3 0 1 1 6 0Z',
  assistant: 'M4 3v17h17M9 15v-4m5 4V5m5 10V8',
  imprimer: 'M6 9V3h12v6M6 17H3V9h18v8h-3M6 14h12v7H6ZM17 11.5h1',
  trouver: 'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0Zm-2 5 6 6',
};
const icone = nom => `<svg viewBox="0 0 24 24" aria-hidden="true" class="outil-mairie"><path d="${chemins[nom]}"/></svg>`;
const nettoyer = valeur => valeur.toLocaleLowerCase('fr').normalize('NFD').replace(/\p{M}/gu, '').trim();
const dateLocale = () => new Date().toLocaleDateString('fr-FR', { day:'numeric', month:'long', year:'numeric', timeZone:'Africa/Dakar' });

function rapport(donnees) {
  const c = chiffres(donnees);
  const demandes = [...parPriorite(donnees, ticketsOuverts(donnees)), ...actesADeclarer(donnees)];
  const feuille = document.createElement('article');
  feuille.id = 'rapport-commune';
  feuille.innerHTML = `<p>Woote · Commune de Ndiédieng · ${dateLocale()}</p>
    <h1>Bilan des demandes</h1>
    <p>${document.querySelector('meta[name="woote-serveur"]') ? 'Registre de la mairie' : 'Données de démonstration'}</p>
    <dl><div><dt>Villages concernés</dt><dd>${c.attendent}</dd></div>
        <div><dt>Demandes en cours</dt><dd>${demandes.length}</dd></div>
        <div><dt>Demandes clôturées</dt><dd>${donnees.tickets.length + donnees.etatcivil.length - demandes.length}</dd></div>
        <div><dt>Messages à classer</dt><dd>${donnees.messages.filter(m => m.aVerifier).length}</dd></div></dl>
    <h2>Interventions et actes en attente</h2>
    <table><thead><tr><th>Réf.</th><th>Village</th><th>Demande</th><th>Statut</th></tr></thead><tbody></tbody></table>`;
  const corps = feuille.querySelector('tbody');
  for (const d of demandes) {
    const ligne = corps.insertRow();
    const urgent = d.urgence === 'haute' && d.statut !== 'a_confirmer';
    for (const texte of [d.id, nomVillage(d.village), d.libelle, (urgent ? 'Urgent · ' : '') + (STATUTS[d.statut] ?? 'À déclarer')]) {
      ligne.insertCell().textContent = texte;
    }
  }
  if (!demandes.length) feuille.querySelector('table').replaceWith('Aucune demande en attente.');
  return feuille;
}

export function installer({ etat }) {
  const barre = document.getElementById('onglets');
  if (barre.classList.contains('navigation-mairie')) return;
  const contenu = document.getElementById('contenu');
  const panneau = document.getElementById('panneau');
  const defilement = document.getElementById('defilement');
  const poignee = document.getElementById('agrandir-suivi');
  const seule = document.querySelector('[data-outil="seule"]');
  const replie = () => document.body.classList.contains('sans-panneau');
  document.body.classList.add('bureau-mairie');
  barre.classList.add('navigation-mairie');
  for (const bouton of barre.querySelectorAll('[data-onglet]')) {
    bouton.insertAdjacentHTML('afterbegin', icone(bouton.dataset.onglet));
  }
  barre.querySelector('[data-onglet="assistant"]').insertAdjacentHTML('beforebegin',
    `<button type="button" data-section="carte">${icone('carte')}Carte</button>
     <button type="button" data-section="villages">${icone('villages')}Villages</button>`);
  panneau.before(barre);
  barre.addEventListener('click', e => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.section === 'carte') {
      if (poignee.getAttribute('aria-expanded') === 'true') poignee.click();
      seule.click();
      return;
    }
    if (replie()) seule.click();
    if (b.dataset.section === 'villages') {
      document.querySelector('[data-outil="chercher"]').click();
      return;
    }
    if (poignee.offsetHeight && poignee.getAttribute('aria-expanded') === 'false') poignee.click();
  });

  const outils = document.createElement('div');
  outils.className = 'outils-registre';
  outils.innerHTML = `<label>${icone('trouver')}<input type="search" aria-label="Filtrer la liste" placeholder="Village, demande, référence…"></label>
    <button type="button" class="imprimer-bilan" title="Imprimer le bilan de toute la commune">${icone('imprimer')}Bilan PDF</button>`;
  defilement.before(outils);
  const champ = outils.querySelector('input');
  const compteur = document.createElement('p');
  compteur.className = 'compteur-resultats';
  compteur.setAttribute('role','status');
  contenu.before(compteur);
  const filtrer = () => {
    const mots = nettoyer(champ.value).split(/\s+/);
    const lignes = [...contenu.querySelectorAll('.tickets > li')];
    for (const ligne of lignes) {
      const texte = nettoyer([ligne.dataset.fiche, ...Array.from(ligne.querySelectorAll('h3,p,small,.urgent'), e => e.textContent)].join(' '));
      ligne.hidden = !mots.every(mot => texte.includes(mot));
    }
    const n = lignes.filter(l => !l.hidden).length;
    compteur.hidden = !lignes.length || !champ.value.trim();
    compteur.textContent = n ? n + (n > 1 ? ' résultats' : ' résultat') : 'Aucun résultat dans cette liste.';
    if (!compteur.hidden) defilement.scrollTop = 0;
  };
  champ.addEventListener('input', filtrer);
  let precedent = '';
  function actualiser() {
    const vue = contenu.dataset.ecran;
    const nom = {messages:'Messages reçus', assistant:'Bilan et analyse', eau:'Accès à l’eau', pannes:'Équipements', etatcivil:'État civil', commune:'Suivi des demandes'};
    panneau.querySelector('.mairie-titre h2').textContent = nom[vue] || 'Fiche du village';
    if (vue !== precedent) champ.value = '';
    precedent = vue;
    champ.parentElement.hidden = !contenu.querySelector('.tickets > li');
    outils.classList.toggle('sans-recherche', champ.parentElement.hidden);
    if (champ.parentElement.hidden) champ.value = '';
    filtrer();
    const c = chiffres(etat());
    barre.querySelector('[data-onglet="commune"] em').textContent = c.ouverts + c.actes;
    barre.querySelector('[data-onglet="commune"] em').hidden = !(c.ouverts + c.actes);
    barre.querySelector('[data-section="villages"]').classList.toggle('selection', !nom[vue]);
  }
  new MutationObserver(actualiser).observe(contenu, {childList:true});
  actualiser();

  const imprimer = () => {
    document.getElementById('rapport-commune')?.remove();
    document.body.append(rapport(etat()));
    window.print();
  };
  outils.querySelector('button').onclick = imprimer;
  window.addEventListener('afterprint', () => document.getElementById('rapport-commune')?.remove());
}
