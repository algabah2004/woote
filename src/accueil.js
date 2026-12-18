import { exemples } from './exemples.js?v=20261218c';
import { trier } from './tri.js';
import { nomVillage, parId } from './villages.js';

const $ = (id) => document.getElementById(id);
const tous = (selecteur) => document.querySelectorAll(selecteur);
const doux = matchMedia('(prefers-reduced-motion: reduce)');
const serveur = document.querySelector('meta[name=woote-serveur]');
$('simulateur').hidden = !!serveur;
if (serveur) $('mode').textContent = 'Prototype connecté au serveur Woote · Utilisez des données de démonstration.';
else if (location.origin === 'https://algabah2004.github.io') $('mode').textContent = 'Séance du jury · Utilisez des exemples fictifs.';
else $('mode').textContent = 'Démo locale · Vos essais restent sur cet appareil.';

const menu = document.querySelector('.ouvrir-menu');
function ouvrir(oui) {
  menu.setAttribute('aria-expanded', String(oui));
  $('menu').classList.toggle('ouvert', oui);
}
menu.onclick = () => ouvrir(!($('menu').classList.contains('ouvert')));
document.addEventListener('click', e => { if (!menu.contains(e.target)) ouvrir(false); });
document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && $('menu').classList.contains('ouvert')) { ouvrir(false); menu.focus(); }
});
document.addEventListener('focusin', e => { if (!e.target.closest('header')) ouvrir(false); });

const son = $('son');
const lecteurs = tous('[data-lecture]');
let courant = 0;
const barre = (valeur) => document.documentElement.style.setProperty('--avancement', valeur + '%');
function boutons() {
  const pause = son.paused;
  for (const b of lecteurs) {
    b.innerHTML = pause ? '<svg aria-hidden="true"><use href="#lecture"/></svg>' :
      '<svg aria-hidden="true" viewBox="0 0 24 24"><path stroke-width="4" d="M8 5v14m8-14v14"/></svg>';
    b.setAttribute('aria-label', (pause ? 'Écouter' : 'Suspendre') + ' l’exemple · ' + exemples[courant].titre);
  }
}
function minuter() {
  const duree = son.duration || exemples[courant].duree;
  const instant = son.paused && !son.currentTime || son.ended ? Math.round(duree) : Math.floor(son.currentTime);
  for (const t of tous('.temps')) t.textContent = '0:' + String(instant).padStart(2,'0');
  barre(son.ended ? 0 : 100 * son.currentTime / duree);
}
function progression() {
  minuter();
  if (!son.paused) requestAnimationFrame(progression);
}
son.onplay = () => { boutons(); progression(); };
son.onpause = son.onended = () => { boutons(); minuter(); };
function lire() {
  son.play().catch(err => {
    if (err.name !== 'AbortError') for (const t of tous('.temps')) t.textContent = 'Audio indisponible';
  });
}
for (const b of lecteurs) b.onclick = () => son.paused ? lire() : son.pause();

function choisir(i, animer = true) {
  const relancer = !son.paused;
  son.pause();
  courant = (i + exemples.length) % exemples.length;
  const exemple = exemples[courant];
  const fiche = trier(exemple.texte);
  for (const [j,b] of Array.from($('choix').children).entries()) b.setAttribute('aria-pressed', String(j === courant));
  $('apercu').srcset = 'medias/' + exemple.image + '.webp';
  $('illustration').src = 'medias/' + exemple.image + '.jpg';
  $('sujet').textContent = fiche.libelle;
  $('numero').textContent = '0' + (courant+1) + ' / 0' + exemples.length;
  $('citation').textContent = '« ' + exemple.texte + ' »';
  $('nature').textContent = fiche.libelle;
  $('urgence').textContent = 'Priorité ' + fiche.urgence;
  $('urgence').dataset.niveau = fiche.urgence;
  $('action').textContent = exemple.suite;
  const chemin = exemple.onde.map((h,j) => 'M'+ (2 + j*5) + ' ' + (51-h/2) + 'v' + h).join('');
  const masque = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 460 102" preserveAspectRatio="none"><path stroke="white" stroke-linecap="round" stroke-width="2.8" d="' + chemin + '"/></svg>';
  document.documentElement.style.setProperty('--wave','url("data:image/svg+xml,' + encodeURIComponent(masque) + '")');
  son.src = 'medias/' + exemple.image + '.mp3';
  boutons();
  minuter();
  if (relancer) lire();
  if (animer && !doux.matches) for (const el of tous('#illustration, #citation, .reponse, .emission, .forme')) {
    el.animate([{opacity:.35,transform:'translateY(4px)'},{opacity:1,transform:'none'}], {duration:270,easing:'cubic-bezier(.23,1,.32,1)'});
  }
}
exemples.forEach(({titre},i) => {
  const b = document.createElement('button');
  b.type = 'button';
  b.textContent = titre;
  b.onclick = () => {
    choisir(i);
    const groupe = $('choix');
    if (groupe.scrollWidth > groupe.clientWidth) {
      groupe.scrollTo({left: b.offsetLeft + (b.offsetWidth - groupe.clientWidth)/2, behavior: doux.matches ? 'instant' : 'smooth'});
    }
  };
  $('choix').append(b);
});
document.querySelector('.defiler .avant').onclick = () => choisir(courant-1);
document.querySelector('.defiler .apres').onclick = () => choisir(courant+1);
choisir(0,false);

const film = document.querySelector('dialog');
const video = film.querySelector('video');
for (const lien of tous('.film, #archives')) lien.onclick = e => {
  if (!film.showModal) return;
  e.preventDefault();
  son.pause();
  if (video.src !== lien.href) {
    video.querySelector('track').src = lien.href.replace(/\.mp4(?=\?|$)/, '.vtt');
    video.src = lien.href;
    film.setAttribute('aria-label', lien.textContent.trim());
  }
  film.showModal();
  video.play().catch(() => {});
};
film.querySelector('button').onclick = () => film.close();
film.onclick = e => { if (e.target === film) film.close(); };
film.onclose = () => video.pause();
addEventListener('pagehide', () => { son.pause(); video.pause(); });

// Le premier survol fonctionne sans WebGL, sans tuiles et sans bibliothèque graphique.
async function preparerSurvol() {
  const { creerCarte, PAROLES } = await import('./carte.js?v=20261218c');
  const fond = document.querySelector('.fond-carte');
  const detail = $('detail-carte');
  let indice = 0;
  function afficher(p,i,n) {
    indice = i;
    const { lon, lat } = parId[p.id];
    fond.style.setProperty('--x', (lon + 16.215) / .158 * 100 + '%');
    fond.style.setProperty('--y', (14.007 - lat) / .161 * 100 + '%');
    $('village').textContent = nomVillage(p.id);
    $('langue').textContent = p.langue;
    $('parole').textContent = '« ' + p.dit + ' »';
    $('traduction').textContent = p.compris;
    $('compteur').textContent = (i+1) + ' / ' + n;
  }
  function changer(delta) {
    const i = (indice + PAROLES.length + delta) % PAROLES.length;
    afficher(PAROLES[i],i,PAROLES.length);
  }
  changer(0);
  $('commune').classList.add('chargee');
  $('precedent').onclick = () => changer(-1);
  $('suivant').onclick = () => changer(1);
  async function chargerDetail() {
    detail.disabled = true;
    detail.textContent = 'Chargement…';
    const css = document.createElement('link');
    css.rel = 'stylesheet';
    css.href = 'maplibre/maplibre-gl.css';
    document.head.append(css);
    try {
      const carte = await creerCarte($('carte'), {
        surChoix() {}, surDeplacement() {},
        marges: () => ({left:innerWidth > 700 ? Math.round(innerWidth * .33) : 0, right:0, top:0, bottom:0}),
        surParole: afficher,
        indiceInitial: indice,
      });
      const legere = $('carte').classList.contains('legere');
      $('pause-vol').hidden = $('credits-detail').hidden = legere;
      carte.survoler(true);
    } finally {
      detail.hidden = true;
    }
  }
  if (navigator.connection?.saveData || matchMedia('(max-width: 1000px), (pointer: coarse)').matches) {
    detail.hidden = false;
    detail.onclick = () => chargerDetail().catch(() => {});
  } else await chargerDetail().catch(() => {});
}
const observer = new IntersectionObserver(entries => {
  for (const entry of entries) if (entry.isIntersecting) {
    observer.unobserve(entry.target);
    if (entry.target === $('commune')) preparerSurvol().catch(() => { document.querySelector('.commandes').hidden = true; });
    else entry.target.classList.add('revele');
  }
});
for (const el of tous('.entete,.scene,#commune,.fin')) observer.observe(el);
