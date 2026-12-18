import { trier } from './tri.js';

const fiche = document.querySelector('#fiche-exemple');
const action = document.querySelector('#analyser');
const onde = document.querySelector('.frequence');
const vues = [...document.querySelector('.vues-ia').children];
const phases = [...document.querySelectorAll('.phases button')];
const lecture = document.querySelector('#lire-traduction');
const erreur = document.querySelector('#erreur-lecture');
const libelles = ['Analyser les mots →', 'Créer la fiche mairie →', 'Reprendre au début ↺'];

for (let n = 0; n < 69; n++) {
  const barre = document.createElement('i');
  barre.style.height = (12 + 85 * Math.abs(Math.sin(n*.23) * Math.cos(n*2.1))) + '%';
  barre.style.animationDelay = n * 10 + 'ms';
  onde.append(barre);
}

// La lecture est explicitement demandée et concerne uniquement la traduction.
let voix;
function arreterLecture() {
  if (!voix) return;
  voix = null;
  window.speechSynthesis.cancel();
  lecture.textContent = 'Écouter en français';
}
if (window.speechSynthesis && window.SpeechSynthesisUtterance) {
  lecture.hidden = false;
  lecture.onclick = () => {
    if (voix) return arreterLecture();
    erreur.textContent = '';
    const phrase = new SpeechSynthesisUtterance(document.querySelector('#traduction').textContent);
    phrase.lang = 'fr-FR';
    phrase.onend = phrase.onerror = e => {
      if (phrase !== voix) return;
      voix = null;
      if (e.type === 'error') erreur.textContent = 'Lecture indisponible sur cet appareil.';
      lecture.textContent = 'Écouter en français';
    };
    lecture.textContent = 'Arrêter la lecture';
    voix = phrase;
    window.speechSynthesis.speak(phrase);
  };
  window.addEventListener('pagehide', arreterLecture);
}
let etape = 0;
function afficher(numero) {
  arreterLecture();
  etape = numero;
  if (numero === 2) {
    const resultat = trier(vues[0].querySelector('blockquote').textContent, 'lohene');
    fiche.querySelector('strong').textContent = resultat.libelle;
    fiche.querySelector('span').textContent = 'Depuis ' + resultat.jours + ' jours';
    fiche.querySelector('b').textContent = 'Priorité ' + resultat.urgence;
  }
  phases.forEach((bouton, i) => {
    bouton.setAttribute('aria-pressed', String(i === numero));
    vues[i].hidden = i !== numero;
  });
  action.textContent = libelles[numero];
}
phases.forEach((bouton, i) => { bouton.onclick = () => afficher(i); });
action.onclick = () => afficher((etape + 1) % vues.length);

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
if ('IntersectionObserver' in window) {
  const observer = new IntersectionObserver(([e]) => {
    onde.classList.toggle('analyse', e.isIntersecting);
    if (!e.isIntersecting) arreterLecture();
  });
  observer.observe(document.querySelector('.demonstrateur'));
}
