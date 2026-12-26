// Espace mairie. Le registre et la carte restent pilotés par app.js.
import { actesADeclarer, chiffres, parPriorite, sansSuite, STATUTS, ticketsOuverts } from './registre.js';
import { nomVillage } from './villages.js';

const chemins = {
  commune: 'M9 5h11M9 12h11M9 19h11M3 5l1 1 2-2M3 12l1 1 2-2M3 19l1 1 2-2',
  messages: 'M4 4h16a1 1 0 0 1 1 1v12H9l-6 4V5a1 1 0 0 1 1-1ZM8 9h8M8 13h5',
  carte: 'M3 5l6-2 6 2 6-2v16l-6 2-6-2-6 2ZM9 3v16m6-14v16',
  villages: 'M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0ZM15 10a3 3 0 1 1-6 0 3 3 0 1 1 6 0Z',
  assistant: 'M4 3v17h17M9 15v-4m5 4V5m5 10V8',
  imprimer: 'M6 9V3h12v6M6 17H3V9h18v8h-3M6 14h12v7H6ZM17 11.5h1',
  eau: 'M12 2C9 7 5 11 5 15a7 7 0 0 0 14 0c0-4-4-8-7-13ZM8 15a4 4 0 0 0 4 4',
  etatcivil: 'M5 3h14v18H5ZM9 7h6m-6 5h6m-6 5h3',
  pannes: 'M3 21V9l9-6 9 6v12ZM9 21v-8h6v8M11 9h2',
  trouver: 'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0Zm-2 5 6 6',
  filtrer: 'M3 7h4m5 0h9M3 17h9m5 0h4M12 7a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0Zm5 10a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0Z',
  sante: 'M9 3h6v6h6v6h-6v6H9v-6H3V9h6z',
  piste: 'M8 3 3 21M16 3l5 18M12 3v3m0 5v2m0 5v3',
  ecole: 'M2 9 12 4l10 5-10 5ZM6 12v5l6 3 6-3v-5m4-3v7',
  lumiere: 'M9 21h6m-6-4c0-4-4-4-4-8a7 7 0 0 1 14 0c0 4-4 4-4 8z',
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

// La carte légère n’a pas le moteur de placement de MapLibre.
// On garde tous les points et on n’affiche que les noms qui tiennent entre eux.
function nommerPoints(plan) {
  const points = [...plan.querySelectorAll('button:not(.regroupe)')];
  const { left, top, width, height } = plan.parentElement.getBoundingClientRect();
  const positions = points.map(b => {
    b.dataset.nom = b.textContent;
    const urgence = b.classList.contains('prioritaire');
    const r = b.getBoundingClientRect();
    return { b, x: r.x + r.width/2 - left, y: r.y + r.height/2 - top,
      rang: (b.classList.contains('selection') ? 8 : 0) + (urgence ? 4 : 0)
        + (b.classList.contains('demande') ? 2 : 0) + (b.textContent === 'Ndiédieng' ? 1 : 0) };
  });
  const prises = positions.map(({x,y,b}) => {
    const r = b.dataset.nombre ? 17 : 10;
    return [x-r,y-r,x+r,y+r];
  });
  for (const o of document.querySelectorAll('.atlas .outils, .atlas .legende-mairie, .atlas .sources-carte, .atlas .mesure')) {
    const r = o.getBoundingClientRect();
    if (r.width) prises.push([r.x-left-4,r.y-top-4,r.right-left+4,r.bottom-top+4]);
  }
  for (const {b,x,y,rang} of positions.sort((a,b) => b.rang - a.rang)) {
    delete b.dataset.place;
    if (b.dataset.nombre || (!rang && height<200)) continue;
    const l = 15 + b.textContent.length * 7.1;
    for (const [place, dx, dy] of [['bas',-l/2,13],['haut',-l/2,-38],['droite',13,-13],['gauche',-l-13,-13]]) {
      const a = x+dx, c = y+dy;
      if (a < 0 || a+l > width || c < 0 || c+25 > height-15) continue;
      if (prises.some(([x1,y1,x2,y2]) => a < x2 && a+l > x1 && c < y2 && c+25 > y1)) continue;
      b.dataset.place = place;
      prises.push([a-3,c-3,a+l+3,c+28]);
      break;
    }
  }
}

export function installer({ etat, ouvrirOnglet }) {
  const barre = document.getElementById('onglets');
  if (barre.classList.contains('navigation-mairie')) return;
  const contenu = document.getElementById('contenu');
  const panneau = document.getElementById('panneau');
  const defilement = document.getElementById('defilement');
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
  const haut = document.getElementById('entete-carte');
  haut.firstElementChild.insertAdjacentHTML('afterend', `<span class="territoire-mairie">Commune de Ndiédieng</span>
    <time class="jour-mairie">${dateLocale()}</time>`);
  haut.querySelector('[data-theme-toggle]').before(document.getElementById('nature-vue'));
  barre.querySelector('[data-onglet="assistant"] span').textContent = 'Bilan';
  const resume = document.createElement('div');
  resume.className = 'resume-mairie';
  resume.innerHTML = '<button type="button" data-urgent></button><button type="button" data-sans-suite></button><span></span>';
  panneau.querySelector('.mairie-titre h2').after(resume);
  resume.firstElementChild.onclick = () => ouvrirOnglet('commune', 'urgent');
  const oubliees = resume.children[1];
  oubliees.onclick = () => ouvrirOnglet('commune', 'sans_suite');
  const legende = document.createElement('div');
  legende.className = 'legende-mairie';
  legende.innerHTML = '<span>Urgence</span><span>Demande</span><span>Village</span><span class="groupes">Villages groupés</span>';
  document.getElementById('fonds').after(legende);
  document.getElementById('apercu-commune').onclick = () => seule.click();
  barre.addEventListener('click', e => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.section === 'carte') {
      seule.click();
      return;
    }
    if (replie()) seule.click();
    if (b.dataset.section === 'villages') {
      document.querySelector('[data-outil="chercher"]').click();
      return;
    }
  });

  const outils = document.createElement('div');
  outils.className = 'outils-registre';
  outils.innerHTML = `<label>${icone('trouver')}<input type="search" aria-label="Filtrer la liste" placeholder="Village, demande, référence…"></label>
    <button type="button" class="imprimer-bilan" title="Imprimer le bilan de toute la commune">${icone('imprimer')}Bilan PDF</button>`;
  defilement.before(outils);
  const champ = outils.querySelector('input');
  const imprimerBilan = outils.querySelector('button');
  const titre = panneau.querySelector('.mairie-titre');
  const commandes = document.createElement('div');
  commandes.className = 'commandes-registre';
  commandes.innerHTML = `<button type="button" aria-label="Rechercher" aria-expanded="false" aria-controls="recherche-registre">${icone('trouver')}</button>
    <button type="button" aria-label="Filtrer les demandes" aria-expanded="false" aria-controls="contenu">${icone('filtrer')}</button>`;
  const [rechercher, filtres] = commandes.children;
  outils.id = 'recherche-registre';
  titre.append(imprimerBilan,commandes);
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
    const compte = titre.querySelector('.nombre-mobile');
    if (compte) compte.textContent = n;
    compteur.hidden = !lignes.length || !champ.value.trim();
    compteur.textContent = n ? n + (n > 1 ? ' résultats' : ' résultat') : 'Aucun résultat dans cette liste.';
    if (!compteur.hidden) defilement.scrollTop = 0;
  };
  champ.addEventListener('input', filtrer);
  function recherche(visible) {
    panneau.classList.toggle('recherche-active', visible);
    rechercher.setAttribute('aria-expanded', String(visible));
    if (visible) champ.focus();
    else { champ.value = ''; filtrer(); }
  }
  function montrerFiltres(visible) {
    panneau.classList.toggle('filtres-actifs', visible);
    filtres.setAttribute('aria-expanded', String(visible));
  }
  rechercher.onclick = () => recherche(!panneau.classList.contains('recherche-active'));
  champ.addEventListener('keydown', e => {
    if (e.key === 'Escape' && rechercher.offsetWidth) { e.stopPropagation(); recherche(false); rechercher.focus(); }
  });
  filtres.onclick = () => {
    montrerFiltres(!panneau.classList.contains('filtres-actifs'));
    defilement.scrollTop = 0;
  };
  const zone = document.getElementById('carte');
  // Le lien entre fiche et géographie reste visible au survol comme au clavier.
  let cible;
  function reperer(ligne) {
    cible?.classList.remove('situe');
    const id = ligne?.dataset.village;
    if (!id) return;
    cible = zone.querySelector('[data-id="' + CSS.escape(id) + '"]');
    if (cible?.dataset.parent) cible = document.querySelector('.atlas [data-id="' + CSS.escape(cible.dataset.parent) + '"]');
    cible?.classList.add('situe');
  }
  for (const type of ['pointerover', 'focusin']) {
    contenu.addEventListener(type, e => reperer(e.target.closest('li[data-village]')));
  }
  contenu.addEventListener('pointerleave', () => reperer(null));
  contenu.addEventListener('focusout', () => reperer(null));
  let placement;
  function etiquette() {
    if (!zone.classList.contains('legere')) return;
    placement ||= requestAnimationFrame(() => {
      placement = null;
      const plan = zone.querySelector('.plan-local');
      if (plan) nommerPoints(plan);
    });
  }
  zone.addEventListener('vue-locale', etiquette);
  let precedent = '';
  function actualiser() {
    reperer(null);
    const vue = contenu.dataset.ecran;
    const nom = {messages:'Messages reçus', assistant:'Bilan et analyse', eau:'Accès à l’eau', pannes:'Équipements', etatcivil:'État civil', commune:'Suivi des demandes'};
    const rubrique = titre.querySelector('h2');
    const court = {commune:'Demandes',messages:'Messages',assistant:'Bilan'};
    if (court[vue]) rubrique.innerHTML = `<span class="titre-long">${nom[vue]}</span><span class="titre-mobile">${court[vue]}</span>`;
    else rubrique.textContent = nom[vue] || 'Fiche du village';
    panneau.dataset.page = vue;
    const ouverts = ticketsOuverts(etat());
    const urgence = ouverts.filter(t => t.urgence === 'haute' && t.statut !== 'a_confirmer').length;
    const aTraiter = ouverts.filter(t => t.statut === 'ouvert').length + actesADeclarer(etat()).length;
    resume.hidden = vue !== 'commune' || !ouverts.length && !aTraiter;
    resume.firstElementChild.hidden = !urgence;
    resume.firstElementChild.textContent = urgence === 1 ? '1 urgence' : urgence + ' urgences';
    const dorment = [...ouverts, ...actesADeclarer(etat())].filter(x => sansSuite(x)).length;
    oubliees.hidden = !dorment;
    oubliees.textContent = dorment + ' à relancer';
    resume.lastElementChild.textContent = aTraiter + ' à traiter';
    legende.hidden = vue === 'eau';
    etiquette();
    for (const ligne of contenu.querySelectorAll('li[data-domaine]')) {
      if (!ligne.querySelector('.outil-mairie') && !ligne.querySelector('.pas')) {
        const nature = ligne.dataset.nature;
        ligne.insertAdjacentHTML('afterbegin', icone(Object.hasOwn(chemins,nature) ? nature : ligne.dataset.domaine));
      }
    }
    if (vue !== precedent) {
      recherche(false);
      montrerFiltres(false);
    }
    precedent = vue;
    champ.parentElement.hidden = !contenu.querySelector('.tickets > li');
    outils.hidden = champ.parentElement.hidden;
    if (champ.parentElement.hidden) champ.value = '';
    const c = chiffres(etat());
    const total = c.ouverts + c.actes;
    const premier = !!contenu.querySelector('.premier-essai');
    panneau.classList.toggle('premier', premier);
    const parService = !!contenu.querySelector('.filtres');
    const tri = contenu.querySelector('#tri-suivi');
    const avecFiltre = parService && (vue !== 'commune' || (tri && tri.value !== 'tout'));
    rechercher.hidden = outils.hidden || contenu.querySelectorAll('.tickets > li').length < 2;
    if (rechercher.hidden && panneau.classList.contains('recherche-active')) recherche(false);
    filtres.hidden = !parService || (total < 2 && !avecFiltre);
    if (filtres.hidden) montrerFiltres(false);
    commandes.hidden = filtres.hidden && rechercher.hidden;
    if (avecFiltre) montrerFiltres(true);
    if (vue === 'commune' && total) {
      const compte = document.createElement('span');
      compte.className = 'nombre-mobile';
      rubrique.append(compte);
    }
    filtrer();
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
  imprimerBilan.onclick = imprimer;
  window.addEventListener('afterprint', () => document.getElementById('rapport-commune')?.remove());
}
