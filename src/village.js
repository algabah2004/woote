import { attendreServeur } from './reveil.js';
import { VILLAGES, LANGUES, estVillage } from './villages.js';

import { joindrePhoto, precision } from './terrain.js';
import { installerSuivis, probleme } from './suivis.js';
if ('serviceWorker' in navigator) navigator.serviceWorker.register(document.querySelector('meta[name="woote-serveur"]') ? './hors-ligne.js?serveur' : './hors-ligne.js', { updateViaCache: 'none' }).catch(()=>{});
const el = id => document.getElementById(id);
const village = el('village');
const langue = el('langue');
const micro = el('micro');
const texte = el('texte');
const envoyer = el('envoyer');
const photo = joindrePhoto(envoyer, 'Joindre une photo');
const retour = joindrePhoto(el('fin-decision'), 'Ajouter une photo');
const complement = precision(texte);
const audio = el('audio');
const lecture = el('jouer');
const position = el('position');
const temps = el('temps');
const libelleEnvoi = envoyer.querySelector('span');
const guide = el('guide');
const choixMessage = document.querySelector('.choix');
const titre = document.querySelector('h1');
const aide = el('aide');
let dureeVocal = 0;
const trace = el('trace');
const barres = Array.from({length:52}, () => trace.appendChild(document.createElement('i')));
const motif = [5,9,17,8,20,32,16,7,15,29,46,34,13,26,16,40,12,23,6,17,30,11,9,14,8,5,9,12,7,4];
document.querySelector('.signal-voix').innerHTML = [...motif, 2, ...motif.reverse()]
  .map(h => `<i style="height:${h}px"></i>`).join('');
function minuterie(secondes) {
  const t = Math.max(0, Math.round(secondes));
  return Math.floor(t / 60) + ':' + String(t % 60).padStart(2, '0');
}
function afficherLecture() {
  const duree = Number.isFinite(audio.duration) ? audio.duration : dureeVocal;
  barres.forEach((b,i)=>b.classList.toggle('lu',!!audio.currentTime && i*duree/barres.length < audio.currentTime));
  position.max = duree || 1;
  position.value = audio.currentTime;
  temps.textContent = minuterie(audio.paused && !audio.currentTime ? duree : audio.currentTime);
  position.setAttribute('aria-valuetext', minuterie(audio.currentTime) + ' sur ' + minuterie(duree));
}
function changerLecture() {
  lecture.setAttribute('aria-label', audio.paused ? 'Écouter le vocal' : 'Mettre en pause');
  lecture.querySelector('path').setAttribute('d', audio.paused ? 'M7 4 20 12 7 20Z' : 'M6 5h3v14H6ZM15 5h3v14h-3Z');
  afficherLecture();
}
audio.onplay = audio.onpause = changerLecture;
audio.ontimeupdate = audio.ondurationchange = afficherLecture;
audio.onended = () => { audio.currentTime = 0; changerLecture(); };
position.oninput = () => {
  if (audio.readyState) {
    audio.currentTime = +position.value;
    afficherLecture();
  }
};
async function tracerVocal(fichier) {
  const reference = vocal;
  barres.forEach(b=>b.style.height = '5px');
  try {
    const contexte = new OfflineAudioContext(1,1,16000);
    const donnees = await contexte.decodeAudioData(await fichier.arrayBuffer());
    if (!reference || vocal !== reference) return;
    dureeVocal = donnees.duration;
    const signal = donnees.getChannelData(0);
    const pics = barres.map((_,i) => {
      let pic = 0;
      for (let n = Math.floor(i*signal.length/barres.length); n < (i+1)*signal.length/barres.length; n++) {
        pic = Math.max(pic,Math.abs(signal[n]));
      }
      return Math.sqrt(pic);
    });
    const max = Math.max(.01,...pics);
    barres.forEach((barre,i)=>barre.style.height = 4 + 39 * pics[i] / max + 'px');
    afficherLecture();
  } catch { /* Le lecteur peut encore lire le format natif. */ }
}
lecture.onclick = () => {
  arreterGuide();
  if (!audio.paused) audio.pause();
  else audio.play().catch(() => { el('erreur').textContent = 'Lecture impossible sur cet appareil. Vous pouvez recommencer.'; });
};

const dureeMax = 30;
const boite = self.wooteBoite;
const seance = !!document.querySelector('meta[name="woote-jury"]');
const demonstration = !document.querySelector('meta[name="woote-serveur"]');
// Préparer le petit registre de la démo dès l’ouverture, pour ne rien charger au clic.
const registreDemo = demonstration && import('./source.js?v=20261226suivi');
if (registreDemo) registreDemo.catch(()=>{});
const cle = demonstration ? 'woote-suivi-demo' : 'woote-suivi';
if (demonstration) {
  el('info-demo').hidden = false;
  if (location.origin === 'https://algabah2004.github.io') {
    const rejoindre = document.createElement('a');
    rejoindre.href = 'jury.html';
    rejoindre.textContent = 'Rejoindre la séance';
    el('info-demo').append(' · ', rejoindre);
  }
} else if (seance) {
  el('info-demo').textContent = 'Démo publique · Tout le jury peut écouter votre vocal. Utilisez un exemple fictif.';
  el('info-demo').hidden = false;
}
const statuts = {
  ouvert: 'Signalement reçu par la mairie',
  transmis: 'La mairie a pris en charge votre demande',
  a_confirmer: 'La mairie vous demande de confirmer',
  clos: 'C’est réparé, confirmé par le village',
  avis: 'Votre réponse est arrivée',
  refus: 'La mairie sait que ce n’est pas réparé',
  lu: 'La mairie a lu votre message',
  efface: 'Message effacé par la mairie',
  a_verifier: 'Reçu, en attente de vérification',
  a_declarer: 'Déclaration en attente',
  declare: 'Déclaration enregistrée',
  recu: 'Message reçu par la mairie',
};

for (const { nom, id } of [...VILLAGES].sort((a,b) => a.nom.localeCompare(b.nom, 'fr'))) {
  village.add(new Option(nom, id));
}
const url = new URLSearchParams(location.search);
let dernier = {};
try { dernier = JSON.parse(localStorage.getItem('woote-preferences-village')) || {}; } catch {}
const choix = url.get('village');
village.value = estVillage(choix) ? choix : estVillage(dernier.village) ? dernier.village : 'ndiedieng';
// Personne ne doit envoyer sous le nom d'un village qu'il n'a pas choisi.
let villageChoisi = estVillage(choix) || estVillage(dernier.village), apresChoix = null;
for (const [code, [nom]] of Object.entries(LANGUES)) {
  langue.add(new Option(nom, code === 'srr' ? 'sr' : code));
}

const langueInitiale = url.get('langue') ?? dernier.langue;
if ([...langue.options].some(o=>o.value===langueInitiale)) langue.value = langueInitiale;

// Le point sélectionné reste visible, même quand le recadrage atteint les limites de la photo.
const carte = el('carte');
const localite = document.querySelector('.localite');
const ancrage = document.querySelector('.ancrage');
const positions = new Map();
for (const {id,nom,lon,lat} of VILLAGES) {
  const x = (lon + 16.215)/.158;
  const y = (14.007-lat)/.161;
  const point = carte.appendChild(document.createElement('i'));
  point.style.left = x*100 + '%';
  point.style.top = y*100 + '%';
  positions.set(id,{nom,x,y,point});
}
let villageDuSuivi;
function cadrerVillage() {
  // Sur un reçu, l'en-tête montre le village de la demande, pas celui choisi pour le prochain message.
  const {x,y,nom} = positions.get(villageDuSuivi ?? village.value);
  const w = carte.offsetWidth, h = carte.offsetHeight;
  const largeur = localite.clientWidth, hauteur = localite.clientHeight;
  if (!w || !h) return;
  const axe = hauteur * parseFloat(getComputedStyle(localite).getPropertyValue('--axe')) / 100;
  const gauche = Math.min(0,Math.max(largeur-w,largeur/2-w*x));
  const haut = Math.min(0,Math.max(hauteur-h,axe-h*y));
  carte.style.transform = 'translate(' + (gauche-largeur/2) + 'px,' + (haut-axe) + 'px)';
  ancrage.style.transform = 'translate(' + (gauche+w*x-largeur/2) + 'px,' + (haut+h*y-axe) + 'px)';
  el('localisation').textContent = nom;
  el('choisir-village').querySelector('strong').textContent = villageChoisi ? nom : 'À choisir';
  el('choisir-village').classList.toggle('a-choisir', !villageChoisi);
  el('choisir-langue').querySelector('strong').textContent = langue.selectedOptions[0].textContent;
  el('repere').textContent = nom + ' · ' + langue.selectedOptions[0].textContent;
}
new ResizeObserver(cadrerVillage).observe(localite);
function preferences() {
  cadrerVillage();
  try { localStorage.setItem('woote-preferences-village',JSON.stringify({village:villageChoisi ? village.value : undefined,langue:langue.value})); } catch {}
}
village.onchange = () => { villageChoisi = true; preferences(); };
cadrerVillage();

let services = {};
const sansDictee = el('sans-dictee');
function transcriptionDisponible(code) {
  return (code === 'wo' && services.wolof === true) || (code === 'fr' && services.francais === true);
}
function automatique() {
  return !!vocal && transcriptionDisponible(langue.value);
}
function optionsVoix() {
  const auto = automatique();
  el('modele').hidden = !vocal;
  sansDictee.hidden = !demonstration || !auto;
  el('notice').textContent = auto
    ? (demonstration
      ? 'Woote transcrit le son sur son serveur, sans le conserver. Le signalement reste dans ce navigateur.'
      : 'Woote transcrit le vocal à la mairie et prépare l’alerte.')
    : demonstration ? 'Démo locale. Le vocal reste dans ce navigateur.'
      : 'Un agent écoutera le message en ' + langue.selectedOptions[0].textContent.toLowerCase() + '.';
  el('choix-ia').hidden = auto || !services.gemini;
  if (el('choix-ia').hidden) el('accord').checked = false;
  el('conditions').textContent = 'Autoriser la transcription par Google Gemini. Google peut utiliser ce message pour améliorer ses produits.'
    + (services.deepseek ? ' Le texte sera envoyé à DeepSeek pour résumé.' : '');
  if (!el('champs').disabled) libelleEnvoi.textContent = demonstration && auto ? 'Transcrire et envoyer' : 'Envoyer à la mairie';
}
langue.onchange = () => {
  preferences();
  el('accord').checked = false;
  optionsVoix();
};
// Les listes natives restent la source des valeurs et le repli des anciens navigateurs.
const selecteur = el('selecteur');
const recherche = el('trouver-village');
const options = el('options');
let champ;
function descriptionsLangues() {
  for (const b of options.children) {
    b.querySelector('small').textContent = transcriptionDisponible(b.value)
      ? 'Transcription automatique'
      : demonstration ? 'Écoute dans la démo locale' : 'Écoute par un agent';
  }
}
function filtrer() {
  const cle = t => t.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().replace(/[^a-z0-9]/g,'');
  const debut = cle(recherche.value);
  for (const b of options.children) b.hidden = !cle(b.textContent).includes(debut);
  options.scrollTop = 0;
  el('aucun-village').hidden = !!options.querySelector('button:not([hidden])');
}
function ouvrirChoix(source) {
  arreterGuide();
  audio.pause();
  champ = source;
  const lieu = source === village;
  el('titre-choix').textContent = lieu ? 'Votre village' : 'Langue du message';
  recherche.parentElement.hidden = !lieu;
  recherche.value = '';
  el('aucun-village').hidden = true;
  options.replaceChildren();
  const liste = [...source.options];
  if (lieu) liste.sort((a,b) => Number(b.selected) - Number(a.selected));
  for (const choix of liste) {
    const b = document.createElement('button');
    b.type = 'button';
    b.value = choix.value;
    b.setAttribute('aria-pressed',String(choix.selected && (!lieu || villageChoisi)));
    if (lieu) {
      const {x,y} = positions.get(choix.value);
      const photo = document.createElement('i');
      photo.setAttribute('aria-hidden','true');
      photo.style.backgroundPosition = (x*100) + '% ' + (y*100) + '%';
      b.append(photo);
    }
    const nom = document.createElement('span');
    nom.textContent = choix.text;
    if (!lieu) nom.append(document.createElement('small'));
    b.append(nom);
    b.insertAdjacentHTML('beforeend','<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5 12 4.5 4.5L19 7"/></svg>');
    b.onclick = () => {
      source.value = b.value;
      source.dispatchEvent(new Event('change',{bubbles:true}));
      const bouton = apresChoix;
      selecteur.close();
      if (bouton) el('demande').requestSubmit(bouton);
    };
    options.append(b);
  }
  if (!lieu) descriptionsLangues();
  selecteur.showModal();
  options.scrollTop = 0;
  // Ne pas ouvrir le clavier du téléphone avant que la personne souhaite chercher.
  if (lieu) (matchMedia('(pointer:fine)').matches ? recherche : el('titre-choix')).focus();
  else options.querySelector('[aria-pressed=true]').focus({preventScroll:true});
}
if (selecteur.showModal) {
  for (const source of [village,langue]) {
    const bouton = el('choisir-' + source.id);
    source.hidden = true;
    bouton.hidden = false;
    bouton.onclick = () => ouvrirChoix(source);
  }
}
el('fermer-choix').onclick = () => selecteur.close();
selecteur.onclick = e => { if (e.target === selecteur) selecteur.close(); };
selecteur.onclose = () => { apresChoix = null; };
recherche.oninput = filtrer;
selecteur.onkeydown = e => {
  if (e.isComposing) return;
  const touches = [...options.querySelectorAll('button:not([hidden])')];
  if (e.key === 'Enter' && e.target === recherche) {
    e.preventDefault();
    touches[0]?.click();
  }
  if (!touches.length || !['ArrowDown','ArrowUp'].includes(e.key)) return;
  e.preventDefault();
  const versBas = e.key === 'ArrowDown';
  const i = touches.indexOf(e.target);
  if (i === 0 && !versBas && champ === village) return recherche.focus();
  touches[i < 0 ? (versBas ? 0 : touches.length-1) : (i+(versBas ? 1 : -1)+touches.length)%touches.length].focus();
};

let verification;
function verifierServices() {
  if (verification) return verification;
  verification = (async () => {
    try {
      if (demonstration) {
        if (location.origin !== 'https://algabah2004.github.io' || typeof (await registreDemo).transcriptionLocale !== 'function') return;
        const { joindreDictee } = await import('./dictee.js');
        services = await joindreDictee() || {};
      } else {
        const r = await fetch('api/services', {cache:'no-store',signal:AbortSignal.timeout(4500)});
        services = r.ok ? await r.json() : {};
      }
    } catch { services = {}; }
    finally { optionsVoix(); if (selecteur.open && champ === langue) descriptionsLangues(); }
  })().finally(()=>{ verification = undefined; });
  return verification;
}
addEventListener('online', verifierServices);
addEventListener('offline', () => { services = {}; optionsVoix(); });
let appareil;
let ouvertureMicro = false;
let vocal;
let attente;
let jeton;
function actualiser() {
  el('champs').classList.toggle('pret', !!vocal);
  el('ecrire').querySelector('span').textContent = texte.hidden
    ? (vocal ? 'Ajouter une précision' : 'Écrire un message')
    : (vocal ? 'Retirer le texte' : 'Revenir au vocal');
  titre.textContent = vocal ? 'Votre message' : texte.hidden ? 'Parlez à la mairie' : 'Écrivez à la mairie';
  aide.textContent = vocal ? 'Vous pouvez le réécouter avant de l’envoyer.' : 'Dites ce qui se passe et depuis quand.';
  el('voix').hidden = !!vocal || (!texte.hidden && !appareil);
  optionsVoix();
  envoyer.hidden = !vocal && texte.hidden;
  complement.actualiser();
  photo.afficher(!envoyer.hidden);
  envoyer.disabled = ouvertureMicro || !!appareil || !(vocal || texte.value.trim());
}
actualiser();
texte.oninput = actualiser;
el('ecrire').onclick = () => {
  arreterGuide();
  texte.hidden = !texte.hidden;
  el('ecrire').setAttribute('aria-expanded', String(!texte.hidden));
  if (texte.hidden) {
    texte.value = '';
    el('legende').textContent = '';
  }
  actualiser();
  if (!texte.hidden) texte.focus();
};
function effacerVocal() {
  vocal = undefined;
  dureeVocal = 0;
  el('legende').textContent = '';
  optionsVoix();
  audio.pause();
  el('audio').removeAttribute('src');
  el('audio').load();
  el('accord').checked = false;
  el('lecture').hidden = true;
  el('voix').hidden = false;
  actualiser();
}
el('supprimer').onclick = () => {
  effacerVocal();
  texte.value = '';
  if (!texte.hidden) {
    texte.hidden = true;
    el('ecrire').setAttribute('aria-expanded', 'false');
    el('ecrire').querySelector('span').textContent = 'Écrire un message';
    el('voix').hidden = false;
    envoyer.hidden = true;
  }
  actualiser();
  micro.focus();
};

// Les barres représentent les pics successifs du signal capté.
function dessinerOnde(contexte, flux) {
  const analyse = contexte.createAnalyser();
  contexte.createMediaStreamSource(flux).connect(analyse);
  const donnees = new Float32Array(analyse.fftSize);
  const dessin = el('onde').getContext('2d');
  const pics = Array(46).fill(2);
  const couleur = getComputedStyle(document.documentElement).getPropertyValue('--rouge').trim();
  dessin.fillStyle = couleur;
  contexte.resume().catch(()=>{});
  el('onde').hidden = false;
  return setInterval(() => {
    analyse.getFloatTimeDomainData(donnees);
    const pic = Math.max(...donnees, -Math.min(...donnees));
    pics.shift();
    pics.push(Math.max(3, Math.min(76, 125 * Math.sqrt(pic))));
    dessin.clearRect(0, 0, 920, 160);
    pics.forEach((h, i) => {
      const x = i * 10;
      dessin.fillRect(x,80-h,6,h*2);
      dessin.fillRect(914-x,80-h,6,h*2);
    });
  }, 55);
}

function arreter() {
  if (appareil?.state === 'recording') {
    micro.disabled = true;
    appareil.stop();
  }
}
window.addEventListener('pagehide', arreter);
document.addEventListener('visibilitychange', () => { if (document.hidden) arreter(); });

micro.onclick = async () => {
  if (appareil) return arreter();
  arreterGuide();
  el('erreur').textContent = '';
  if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) {
    el('erreur').textContent = 'Micro indisponible. Ouvrez la page en HTTPS dans un navigateur récent ou écrivez votre message.';
    return;
  }
  if (!services.wolof && !services.francais) verifierServices();
  ouvertureMicro = choixMessage.disabled = true;
  el('instruction').textContent = 'Accès au micro…';
  micro.disabled = envoyer.disabled = el('ecrire').disabled = true;
  let flux, contexte, onde, horloge;
  const morceaux = [];
  try {
    flux = await navigator.mediaDevices.getUserMedia({ audio:{ channelCount:{ideal:1} } });
    if (document.hidden) throw new Error();
    const mimeType = ['audio/webm;codecs=opus','audio/ogg;codecs=opus','audio/mp4'].find(t => MediaRecorder.isTypeSupported?.(t));
    try { appareil = new MediaRecorder(flux, { audioBitsPerSecond:24000, ...(mimeType && {mimeType}) }); }
    catch { appareil = new MediaRecorder(flux); }
    flux.getAudioTracks()[0].onended = arreter;
    appareil.ondataavailable = e => { if (e.data.size) morceaux.push(e.data); };
    const termine = new Promise((resolve, reject) => {
      appareil.onstop = resolve;
      appareil.onerror = reject;
      appareil.start();
    });
    choixMessage.disabled = guide.disabled = true;
    micro.disabled = false;
    micro.focus({preventScroll:true});
    micro.classList.add('actif');
    aide.textContent = 'Enregistrement en cours…';
    el('ecoule').style.strokeDashoffset = 100;
    el('instruction').textContent = 'Touchez pour arrêter';
    const debut = performance.now();
    el('duree').textContent = '0:00 / 0:30';
    horloge = setInterval(() => {
      const duree = Math.min(dureeMax,(performance.now()-debut)/1000);
      const s = Math.floor(duree);
      el('duree').textContent = minuterie(s) + ' / 0:30';
      el('ecoule').style.strokeDashoffset = 100*(1-duree/dureeMax);
      if (s >= dureeMax) arreter();
    }, 200);
    try {
      contexte = new AudioContext();
      onde = dessinerOnde(contexte, flux);
    } catch { /* La visualisation est facultative. */ }
    await termine;
    flux.getTracks().forEach(piste => piste.stop());
    clearInterval(horloge);
    dureeVocal = (performance.now() - debut)/1000;
    const fichier = new Blob(morceaux, { type: (appareil.mimeType || morceaux[0]?.type || 'audio/webm').split(';')[0] });
    if (!fichier.size || fichier.size > 4 * 1024 * 1024) {
      el('erreur').textContent = 'Vocal vide ou trop volumineux. Réessayez avec un message de 10 secondes.';
      return;
    }
    vocal = await new Promise((resolve, reject) => {
      const lecteur = new FileReader();
      lecteur.onload = () => resolve(lecteur.result);
      lecteur.onerror = reject;
      lecteur.readAsDataURL(fichier);
    });
    el('audio').src = vocal;
    tracerVocal(fichier);
    el('lecture').hidden = false;
    if (texte.value.trim()) {
      texte.hidden = false;
      el('ecrire').setAttribute('aria-expanded', 'true');
    }
    el('voix').hidden = true;
  } catch {
    el('erreur').textContent = 'Enregistrement impossible. Autorisez le microphone ou écrivez votre message.';
  } finally {
    choixMessage.disabled = guide.disabled = false;
    flux?.getTracks().forEach(piste => piste.stop());
    clearInterval(horloge);
    clearInterval(onde);
    contexte?.close();
    ouvertureMicro = false;
    appareil = undefined;
    el('onde').hidden = true;
    micro.disabled = el('ecrire').disabled = false;
    micro.classList.remove('actif');
    el('instruction').textContent = 'Appuyez pour parler';
    el('duree').textContent = '30 secondes maximum';
    actualiser();
    if (vocal) {
      envoyer.focus({preventScroll:true});
      if (envoyer.getBoundingClientRect().bottom > innerHeight) envoyer.scrollIntoView({block:'center'});
    }
  }
};

const suivis = demonstration ? null : installerSuivis({ statuts, consulter: id => requete(id), ouvrir: ouvrirDemande });

async function requete(id, corps) {
  if (demonstration) return (await registreDemo).demandeLocale(id, corps);
  const chemin = 'api/village' + (id ? '/' + encodeURIComponent(id) : '');
  const r = await fetch(chemin, {
    cache: 'no-store',
    ...(corps && { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(corps) }),
  });
  const d = await r.json().catch(() => null);
  if (id && r.status === 404 && d?.erreur === 'Signalement introuvable.') {
    throw new Error('Ce suivi n’est plus disponible.', {cause:'suivi-absent'});
  }
  if (id && r.status === 409) throw new Error(d?.erreur, {cause:'deja-repondu'});
  if (!r.ok || !d?.statut) throw new Error(d?.erreur || 'Service indisponible. Vérifiez la connexion au serveur Woote.');
  return d;
}

let instruction;
function arreterGuide() {
  if (!instruction) return;
  instruction = undefined;
  speechSynthesis.cancel();
  guide.setAttribute('aria-pressed','false');
}
guide.hidden = !(window.speechSynthesis && window.SpeechSynthesisUtterance);
guide.onclick = () => {
  if (instruction) { arreterGuide(); return; }
  audio.pause();
  const lieu = village.selectedOptions[0]?.textContent;
  const messages = !el('suivi').hidden
    ? el('statut').textContent + '. ' + el('resume').textContent + (el('decision').hidden ? '' : ' Est-ce réparé ? Touchez oui ou non.')
    : vocal ? 'Votre vocal est prêt. Vous pouvez le réécouter avec le bouton de lecture. Appuyez sur le bouton bleu pour envoyer votre message à la mairie.'
    : texte.hidden ? (villageChoisi ? 'Vous êtes à ' + lieu + '. Vérifiez votre village' : 'Choisissez votre village en haut de l’écran') + ' et la langue. Touchez le micro jaune et décrivez le problème. Touchez le carré rouge pour terminer. Vous pourrez ensuite envoyer votre message.'
    : 'Décrivez le problème et sa durée puis appuyez sur le bouton bleu pour envoyer votre message.';
  const phrase = new SpeechSynthesisUtterance(messages);
  phrase.lang = 'fr-FR';
  phrase.rate = .94;
  instruction = phrase;
  guide.setAttribute('aria-pressed','true');
  phrase.onend = phrase.onerror = e => {
    if (instruction !== phrase) return;
    instruction = undefined;
    guide.setAttribute('aria-pressed','false');
    if (e.type === 'error') {
      const zone = el('suivi').hidden ? aide : el('connexion');
      zone.textContent = 'Guide audio indisponible sur cet appareil.';
    }
  };
  speechSynthesis.speak(phrase);
};
function lireEtat(texte) {
  if (!window.speechSynthesis) return;
  const phrase = new SpeechSynthesisUtterance(texte);
  phrase.lang = 'fr-FR';
  speechSynthesis.cancel();
  speechSynthesis.speak(phrase);
}
el('lecture-etat').hidden = !window.speechSynthesis;
el('notifier').onchange = () => { if (el('notifier').checked) lireEtat(el('statut').textContent); };
let version = 0;

// Le message est rangé sur le téléphone. Il n'est pas encore à la mairie, et on le dit.
const DELAIS = [5, 15, 30, 60, 120, 300];
let essais = 0, relance;
function programmerEnvoi() {
  clearTimeout(relance);
  if (document.hidden || !navigator.onLine) return; // « online » et le retour sur la page relancent
  relance = setTimeout(reprendreEnvois, DELAIS[Math.min(essais++, DELAIS.length-1)] * 1000);
}
async function reprendreEnvois() {
  clearTimeout(relance);
  await suivis.rafraichir(); // avant l'envoi : un réseau muet peut le bloquer plusieurs minutes
  const restants = await boite.vider().catch(() => 0);
  if (restants) programmerEnvoi();
  else essais = 0;
  await suivis.rafraichir();
  if (!jeton || el('attente').hidden) return;
  const ligne = await boite.lire(jeton).catch(() => null);
  if (ligne && ligne.etat !== 'attente') ouvrirDemande(ligne);
}
function afficherEnvoi(ligne) {
  const refuse = ligne.etat === 'refuse';
  montrerSuivi();
  el('suivi').classList.add('attend');
  el('attente').hidden = false;
  el('reessayer').hidden = refuse;
  el('reprendre').hidden = !refuse;
  el('etapes').hidden = el('decision').hidden = el('detail').hidden = true;
  el('lecture-etat').hidden = true;
  el('connexion').textContent = '';
  el('reference').textContent = '';
  el('statut').textContent = refuse ? 'Message non envoyé' : 'Message gardé sur ce téléphone';
  el('resume').textContent = refuse ? ligne.erreur
    : 'La mairie ne l’a pas encore reçu. Il partira au retour du réseau. S’il attend toujours, rouvrez cette page.';
}
function ouvrirDemande(ligne) {
  arreter();
  version++;
  lectures = 0;
  clearTimeout(attente);
  jeton = ligne.jeton;
  villageDuSuivi = positions.has(ligne.village) ? ligne.village : undefined;
  cadrerVillage();
  try { sessionStorage.setItem(cle, jeton); } catch { /* stockage bloqué */ }
  if (ligne.etat !== 'envoye') return afficherEnvoi(ligne);
  afficher(ligne);
  suivre();
}
function montrerSuivi() {
  choixMessage.hidden = true;
  el('repere').hidden = false;
  el('demande').hidden = el('mes-demandes').hidden = true;
  el('suivi').hidden = false;
  connexion();
}

// Chaque lecture coûte de la data. Une réparation prend des jours : on demande de moins en moins souvent.
let lectures = 0;
function delaiSuivi(enAnalyse) {
  if (enAnalyse && lectures < 15) return 1200;
  if (demonstration || seance) return 3000; // en séance, la réponse de la mairie doit se voir tout de suite
  return lectures < 10 ? 6000 : lectures < 20 ? 20_000 : 60_000;
}

function afficher(d) {
  montrerSuivi();
  el('suivi').classList.remove('attend');
  el('attente').hidden = true;
  el('lecture-etat').hidden = !window.speechSynthesis;
  const etape = ['ouvert','transmis','a_confirmer','clos'].indexOf(d.statut);
  el('etapes').hidden = etape < 0;
  [...el('etapes').children].forEach((li, i) => {
    li.classList.toggle('atteint', i <= etape);
    if (i === etape) li.setAttribute('aria-current', 'step');
    else li.removeAttribute('aria-current');
  });
  el('dessin').replaceChildren(probleme(d.dessin));
  el('reference').textContent = 'Votre demande ' + d.reference;
  const statut = d.enAnalyse ? 'Message reçu' : statuts[d.refus ? 'refus' : d.avis ? 'avis' : d.statut] || statuts.recu;
  if (el('statut').textContent !== statut && el('notifier').checked) lireEtat(statut);
  if (el('statut').textContent !== statut) el('statut').textContent = statut;
  el('resume').textContent = d.enAnalyse ? 'Woote transcrit votre vocal…' : d.alerte || d.resume || d.libelle || '';
  el('detail').hidden = !d.transcription;
  el('transcription').textContent = d.transcription || '';
  if (!el('resume').textContent && d.statut === 'a_verifier') {
    el('resume').textContent = demonstration
      ? 'Cet essai reste sur cet appareil.'
      : 'Un agent vérifiera votre message pour pouvoir le traiter.';
  }
  // Sans réponse du serveur, le téléphone montre ce qu'il a gardé. S'il ne sait pas quel problème c'est, il ne pose pas la question.
  el('decision').hidden = d.statut !== 'a_confirmer' || !!d.avis || !el('resume').textContent;
  if (d.avis) el('resume').textContent = 'Merci. La personne qui a signalé en premier doit encore confirmer.';
  if (d.refus) el('resume').textContent = 'Le « non » du village est arrivé. La mairie reprend la demande.';
  if (d.statut === 'a_confirmer') dejaRepondu = undefined; // nouvelle question : la phrase n'a plus de sens
  const voisin = !!jeton && dejaRepondu === jeton;
  if (d.statut === 'clos') el('resume').textContent = (voisin ? 'Une autre personne du village a déjà répondu. ' : '') + 'Si le problème continue ou revient, signalez-le de nouveau.';
  else if (voisin) el('resume').textContent = 'Une autre personne du village a déjà répondu.';
  if (d.statut === 'efface') el('resume').textContent = 'Si le problème continue, signalez-le de nouveau.';
  if (d.statut === 'lu') el('resume').textContent = 'Il ne contenait pas de demande précise. S’il y a un problème, dites lequel et depuis quand.';
  if (!['clos', 'declare', 'lu', 'efface'].includes(d.statut) && !document.hidden) {
    attente = setTimeout(() => suivre(), delaiSuivi(d.enAnalyse));
    lectures++;
  }
}

let echecs = 0, reponseEnRoute = false, dejaRepondu; // le jeton de la demande à laquelle un voisin a répondu avant
async function suivre(corps) {
  clearTimeout(attente);
  const tour = ++version;
  el('decision').disabled = true;
  el('nouveau').disabled = reponseEnRoute = !!corps;
  try {
    if (corps) corps.photo = retour.lire();
    const d = await requete(jeton, corps);
    if (corps) retour.vider();
    boite?.changer(jeton, { statut: d.statut, reference: d.reference, libelle: d.libelle, dessin: d.dessin, avis: d.avis, refus: d.refus }).catch(() => {});
    if (tour !== version) return;
    el('connexion').textContent = '';
    echecs = 0;
    afficher(d);
  } catch (e) {
    if (tour !== version) return;
    if (e.cause === 'suivi-absent') {
      el('statut').textContent = e.message;
      el('etapes').hidden = el('decision').hidden = true;
      el('connexion').textContent = '';
      try { sessionStorage.removeItem(cle); } catch {}
      if (!demonstration) boite.retirer(jeton).catch(() => {});
      return;
    }
    if (demonstration) { el('connexion').textContent = e.message; return; }
    if (e.cause === 'deja-repondu') { dejaRepondu = jeton; attente = setTimeout(() => suivre(), 0); return; }
    // Un serveur en panne n'a pas besoin d'une demande toutes les cinq secondes, et le téléphone paie chacune.
    const dans = DELAIS[Math.min(echecs, DELAIS.length-1)];
    el('connexion').textContent = corps ? 'Réponse non confirmée. Réessayez.'
      : `Suivi indisponible. Nouvelle tentative dans ${dans < 60 ? dans + ' secondes' : dans / 60 + ' min'}.`;
    if (!corps && !document.hidden) { echecs++; attente = setTimeout(() => suivre(), dans * 1000); }
  } finally {
    el('decision').disabled = el('nouveau').disabled = reponseEnRoute = false;
  }
}

el('oui').onclick = () => suivre({ confirme: true });
el('non').onclick = () => suivre({ confirme: false });
el('reessayer').onclick = async () => {
  el('reessayer').disabled = true;
  el('connexion').textContent = 'Envoi en cours…';
  essais = 0;
  await reprendreEnvois();
  el('reessayer').disabled = false;
  if (!el('attente').hidden) el('connexion').textContent = 'Toujours pas de réponse de la mairie. Le message reste gardé.';
};
el('annuler-envoi').onclick = async () => {
  const tente = (await boite.lire(jeton).catch(() => null))?.essais;
  if (!confirm(tente ? 'Supprimer ce message ? Un envoi a déjà été tenté : la mairie l’a peut-être reçu.' : 'Supprimer ce message ? La mairie ne le recevra pas.')) return;
  await boite.retirer(jeton).catch(() => {});
  el('nouveau').click();
};
el('reprendre').onclick = async () => {
  const ligne = await boite.lire(jeton).catch(() => null);
  if (!ligne?.corps) return;
  remplace = ligne.jeton;
  el('nouveau').click();
  remplir(ligne.corps);
};
el('nouveau').onclick = () => {
  suivis?.rafraichir();
  version++;
  clearTimeout(attente);
  retour.vider();
  jeton = undefined;
  villageDuSuivi = undefined;
  cadrerVillage();
  try { sessionStorage.removeItem(cle); } catch { /* stockage bloqué */ }
  el('suivi').hidden = true;
  el('connexion').textContent = '';
  choixMessage.hidden = false;
  el('repere').hidden = true;
  el('demande').hidden = false;
  connexion();
  document.querySelector('h1').focus();
};
// Range d'abord, envoie ensuite. Renvoie false si le téléphone refuse de garder le message.
let remplace, sansBoite;
async function deposer(corps) {
  const id = boite.nouveauJeton();
  try { await boite.ranger(id, corps); } catch { return false; }
  if (remplace) boite.retirer(remplace).catch(() => {});
  remplace = undefined;
  if (location.hostname.endsWith('.up.railway.app')) {
    await attendreServeur('api/sante', () => { libelleEnvoi.textContent = 'Connexion à la mairie…'; }).catch(() => null);
    libelleEnvoi.textContent = 'Envoi en cours…';
  }
  // Un réseau faible peut rester muet plusieurs minutes. Passé ce délai, on dit où est le message et l'envoi continue.
  const envoi = boite.vider().catch(() => 1);
  let minuteur;
  const restants = await Promise.race([envoi, new Promise(r => { minuteur = setTimeout(r, 8000, 'lent'); })]);
  clearTimeout(minuteur);
  const ligne = await boite.lire(id);
  if (restants === 'lent') {
    envoi.then(reprendreEnvois);
    return ligne;
  }
  if (ligne.etat === 'refuse') {
    await boite.retirer(id);
    throw new Error(ligne.erreur);
  }
  if (restants) {
    essais = 0;
    programmerEnvoi();
  }
  return ligne;
}
async function dicteeDemo(id, audio, langue, transcrire) {
  const texte = await transcrire(audio,langue).catch(()=>'');
  const {transcriptionLocale} = await registreDemo;
  transcriptionLocale(id,texte);
  if (jeton === id) await suivre();
}
el('demande').onsubmit = async e => {
  e.preventDefault();
  if (appareil || envoyer.disabled || envoyer.hidden || el('champs').disabled) return;
  el('erreur').textContent = '';
  if (!villageChoisi && selecteur.showModal) {
    ouvrirChoix(village);
    el('titre-choix').textContent = 'D’abord, quel est votre village ?';
    apresChoix = e.submitter ?? envoyer; // l'envoi reprend dès que le village est touché
    return;
  }
  arreterGuide();
  preferences();
  envoyer.setAttribute('aria-busy','true');
  choixMessage.disabled = guide.disabled = el('champs').disabled = true;
  audio.pause();
  // Hors réseau, on ne sait pas si la mairie transcrit. On le demande quand même : sinon, un agent devra écouter.
  // Le son ne quitte jamais son serveur dans ce mode.
  const inconnu = !demonstration && !!vocal && services.wolof === undefined && ['fr','wo'].includes(langue.value);
  const auto = e.submitter !== sansDictee && (automatique() || inconnu);
  const accord = auto || (!!vocal && !el('choix-ia').hidden && el('accord').checked);
  libelleEnvoi.textContent = 'Envoi en cours…';
  try {
    const corps = {
      village: village.value, langue: langue.value,
      texte: complement.lire(),
      photo: photo.lire(), audio:vocal, consentementIA:accord, analyseLocale:auto, differe:auto,
    };
    const transcrire = services.transcrire;
    const ligne = !demonstration && await deposer(corps);
    let d = ligne;
    if (!d) {
      // Sans rangement possible, le même jeton sert à chaque essai : pas de doublon à la mairie.
      // Un message corrigé est un autre message : il prend un autre jeton.
      if (!demonstration) {
        const contenu = JSON.stringify(corps);
        if (sansBoite?.contenu !== contenu) sansBoite = { contenu, jeton: boite.nouveauJeton() };
        corps.jeton = sansBoite.jeton;
      }
      d = await requete(null, corps);
      sansBoite = undefined;
    }
    if (demonstration && auto) {
      dicteeDemo(d.jeton,corps.audio,corps.langue,transcrire).catch(()=>{
        if (d.jeton === jeton) el('connexion').textContent = 'Transcription indisponible. Le vocal est enregistré.';
      });
    }
    oublier();
    photo.vider();
    jeton = d.jeton;
    try { sessionStorage.setItem(cle, jeton); } catch { /* stockage bloqué */ }
    effacerVocal();
    if (!texte.hidden) {
      texte.value = '';
      texte.hidden = true;
      el('ecrire').setAttribute('aria-expanded', 'false');
      actualiser();
    }
    if (ligne) ouvrirDemande(ligne);
    else afficher(d);
    el('statut').focus();
  } catch (e) {
    el('erreur').textContent = e instanceof TypeError ? 'Connexion impossible. Réessayez.' : e.message;
  } finally {
    envoyer.removeAttribute('aria-busy');
    choixMessage.disabled = guide.disabled = el('champs').disabled = false;
    optionsVoix();
  }
};

function relireSuivi() {
  if (reponseEnRoute) return; // une lecture cacherait l'échec d'un « Oui » encore en route
  clearTimeout(attente);
  const fini = !el('etapes').hidden && el('etapes').lastElementChild.classList.contains('atteint');
  if (!document.hidden && jeton && !fini && !el('suivi').hidden && el('attente').hidden) { lectures = echecs = 0; suivre(); }
}
document.addEventListener('visibilitychange', relireSuivi);
addEventListener('online', relireSuivi);
try { jeton = sessionStorage.getItem(cle); } catch { /* stockage bloqué */ }
if (jeton) {
  montrerSuivi();
  el('statut').textContent = 'Chargement du suivi…';
  if (demonstration) suivre();
  else boite.lire(jeton).catch(() => null).then(ligne => ligne ? ouvrirDemande(ligne) : suivre());
}
if (!demonstration) {
  addEventListener('online', () => { essais = 0; reprendreEnvois(); });
  document.addEventListener('visibilitychange', () => { if (!document.hidden) reprendreEnvois(); });
  boite.lister().then(l => { if (l.some(x => x.etat === 'attente')) boite.reveiller(); }).catch(() => {});
  reprendreEnvois().then(() => suivis.verifier()).catch(() => {});
}

// Les brouillons gardés par les versions précédentes restent lisibles.
const brouillon = cle + '-brouillon';
function connexion() {
  const reseau = el('reseau');
  reseau.hidden = demonstration || navigator.onLine || !el('suivi').hidden;
  reseau.textContent = 'Pas de réseau. Envoyez quand même : le message sera gardé ici et partira au retour du réseau.';
}
for (const evenement of ['online','offline']) addEventListener(evenement,connexion);
function oublier() {
  try { localStorage.removeItem(brouillon); } catch {}
  el('oublier').hidden = true;
}
el('oublier').onclick = () => { oublier(); el('erreur').textContent = 'Copie sauvegardée supprimée.'; };
function remplir(d) {
  village.value = d.village;
  langue.value = d.langue;
  texte.value = d.texte || '';
  texte.hidden = !texte.value;
  el('ecrire').setAttribute('aria-expanded', String(!texte.hidden));
  const son = d.vocal || d.audio;
  if (son && /^data:audio\//.test(son)) {
    audio.src = vocal = son;
    fetch(vocal).then(r=>r.blob()).then(tracerVocal).catch(()=>{});
    el('lecture').hidden = false;
  }
  if (d.photo) photo.restaurer(d.photo);
  cadrerVillage();
  actualiser();
}
try {
  const d = JSON.parse(localStorage.getItem(brouillon));
  if (!jeton && d && estVillage(d.village)) {
    remplir(d);
    el('oublier').hidden = false;
    el('legende').textContent = 'Brouillon retrouvé. Vérifiez le message avant de l’envoyer.';
  }
} catch {}
connexion();
verifierServices();
