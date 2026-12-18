import { VILLAGES, LANGUES, estVillage } from './villages.js';

import { joindrePhoto, precision } from './terrain.js';
if ('serviceWorker' in navigator) navigator.serviceWorker.register(document.querySelector('meta[name="woote-serveur"]') ? './hors-ligne.js?serveur' : './hors-ligne.js').catch(()=>{});
const el = id => document.getElementById(id);
const village = el('village');
const langue = el('langue');
const micro = el('micro');
const texte = el('texte');
const envoyer = el('envoyer');
const photo = joindrePhoto(envoyer, 'Joindre une photo');
const retour = joindrePhoto(el('oui'), 'Photo après intervention');
const complement = precision(texte);
const audio = el('audio');
const lecture = el('jouer');
const position = el('position');
const temps = el('temps');
const libelleEnvoi = envoyer.querySelector('span');
const guide = el('guide');
const sujets = el('sujets');
function choisirSujet(titre) {
  for (const b of sujets.querySelectorAll('button')) b.setAttribute('aria-pressed',String(b.textContent === titre));
}
function sujet() {
  return sujets.hidden ? '' : sujets.querySelector('[aria-pressed=true]')?.textContent || '';
}
for (const b of sujets.querySelectorAll('button')) b.onclick = () => {
  choisirSujet(sujet() === b.textContent ? '' : b.textContent);
};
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
const demonstration = !document.querySelector('meta[name="woote-serveur"]');
const cle = demonstration ? 'woote-suivi-demo' : 'woote-suivi';
if (demonstration) {
  el('info-demo').hidden = false;
  el('voir-demo').hidden = false;
}
const statuts = {
  ouvert: 'Signalement reçu par la mairie',
  transmis: 'La mairie a pris en charge votre demande',
  a_confirmer: 'La mairie vous demande de confirmer',
  clos: 'Résolution confirmée par le village',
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
function cadrerVillage() {
  const {x,y,nom} = positions.get(village.value);
  const w = carte.offsetWidth, h = carte.offsetHeight;
  const largeur = localite.clientWidth, hauteur = localite.clientHeight;
  if (!w || !h) return;
  const axe = hauteur * parseFloat(getComputedStyle(localite).getPropertyValue('--axe')) / 100;
  const gauche = Math.min(0,Math.max(largeur-w,largeur/2-w*x));
  const haut = Math.min(0,Math.max(hauteur-h,axe-h*y));
  carte.style.transform = 'translate(' + (gauche-largeur/2) + 'px,' + (haut-axe) + 'px)';
  ancrage.style.transform = 'translate(' + (gauche+w*x-largeur/2) + 'px,' + (haut+h*y-axe) + 'px)';
  el('localisation').textContent = nom;
  el('repere').textContent = nom + ' · ' + langue.selectedOptions[0].textContent;
}
new ResizeObserver(cadrerVillage).observe(localite);
function preferences() {
  cadrerVillage();
  try { localStorage.setItem('woote-preferences-village',JSON.stringify({village:village.value,langue:langue.value})); } catch {}
}
village.onchange = preferences;
cadrerVillage();

let services = {};
let analyseEnCours;
const avance = el('avance');
function annulerAnalyse() {
  analyseEnCours?.abort();
  analyseEnCours = null;
  avance.textContent = '';
}
async function transcrireIci(signal) {
  const contexte = new OfflineAudioContext(1,1,16000);
  const son = await contexte.decodeAudioData(await (await fetch(vocal)).arrayBuffer());
  const echantillons = son.getChannelData(0);
  if (signal.aborted || !echantillons.some(x=>Math.abs(x)>.01)) return '';
  return new Promise(resolve => {
    const worker = new Worker(new URL('./transcription.js', import.meta.url), {type:'module'});
    const terminer = resultat => { worker.terminate(); resolve(resultat); };
    signal.addEventListener('abort', () => terminer(''), {once:true});
    worker.onerror = () => terminer('');
    worker.onmessage = ({data}) => {
      if (data.calcul) avance.textContent = 'Transcription sur votre appareil…';
      else if (data.progression != null) avance.textContent = 'Modèle ' + data.fichier + '/2 · ' + data.progression + ' %';
      else terminer(data.texte || '');
    };
    worker.postMessage({signal:echantillons, langue:langue.value});
  });
}
function automatique() {
  return !!vocal && (langue.value === 'wo' && services.wolof !== false || langue.value === 'fr' && services.francais !== false);
}
function optionsVoix() {
  const auto = automatique();
  el('modele').hidden = !vocal;
  sujets.hidden = !vocal || auto;
  if (sujets.hidden) choisirSujet('');
  el('notice').textContent = auto
    ? (demonstration
      ? 'Analyse sur cet appareil. Le premier envoi télécharge le modèle vocal (100 à 130 Mo).'
      : 'À l’envoi, l’IA de Woote transcrit le vocal. La mairie reçoit l’alerte et peut écouter l’original.')
    : 'Un agent écoutera le message en ' + langue.selectedOptions[0].textContent.toLowerCase() + '.';
  el('choix-ia').hidden = auto || !services.gemini;
  if (el('choix-ia').hidden) el('accord').checked = false;
  el('conditions').textContent = 'Autoriser la transcription par Google Gemini. Google peut utiliser ce message pour améliorer ses produits.'
    + (services.deepseek ? ' Le texte sera envoyé à DeepSeek pour résumé.' : '');
  if (!el('champs').disabled) libelleEnvoi.textContent = auto ? 'Analyser et envoyer' : 'Envoyer à la mairie';
}
langue.onchange = () => {
  preferences();
  annulerAnalyse();
  el('accord').checked = false;
  optionsVoix();
};
async function verifierServices() {
  if (demonstration) return;
  try {
    const r = await fetch('api/services', { cache: 'no-store' });
    if (r.ok) services = await r.json();
  } catch { /* Le vocal peut être enregistré hors connexion avant son envoi. */ }
  optionsVoix();
}
verifierServices();
let appareil;
let ouvertureMicro = false;
let vocal;
let attente;
let jeton;
function actualiser() {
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
  el('garder').hidden = demonstration || envoyer.hidden || navigator.onLine;
  envoyer.disabled = ouvertureMicro || !!appareil || !(vocal || texte.value.trim());
}
actualiser();
texte.oninput = () => { annulerAnalyse(); actualiser(); };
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
  annulerAnalyse();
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
  ouvertureMicro = true;
  el('instruction').textContent = 'Accès au micro…';
  micro.disabled = envoyer.disabled = el('ecrire').disabled = true;
  let flux, contexte, onde, horloge;
  const morceaux = [];
  try {
    flux = await navigator.mediaDevices.getUserMedia({ audio: true });
    if (document.hidden) throw new Error();
    appareil = new MediaRecorder(flux, { audioBitsPerSecond: 64000 });
    flux.getAudioTracks()[0].onended = arreter;
    appareil.ondataavailable = e => { if (e.data.size) morceaux.push(e.data); };
    const termine = new Promise((resolve, reject) => {
      appareil.onstop = resolve;
      appareil.onerror = reject;
      appareil.start();
    });
    langue.disabled = guide.disabled = village.disabled = true;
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
    const fichier = new Blob(morceaux, { type: appareil.mimeType.split(';')[0] });
    if (!fichier.size || fichier.size > 4 * 1024 * 1024) {
      el('erreur').textContent = 'Vocal vide ou trop volumineux. Réessayez avec un message de 10 secondes.';
      return;
    }
    vocal = await new Promise((resolve, reject) => {
      const lecteur = new FileReader();
      lecteur.onload = () => resolve(lecteur.result);
      lecteur.onerror = reject;
      if (demonstration) lecteur.readAsDataURL(fichier);
      else normaliserVocal(fichier).then(wav => lecteur.readAsDataURL(wav), () => lecteur.readAsDataURL(fichier));
    });
    el('audio').src = vocal;
    tracerVocal(fichier);
    verifierServices();
    el('lecture').hidden = false;
    if (texte.value.trim()) {
      texte.hidden = false;
      el('ecrire').setAttribute('aria-expanded', 'true');
    }
    el('voix').hidden = true;
  } catch {
    el('erreur').textContent = 'Enregistrement impossible. Autorisez le microphone ou écrivez votre message.';
  } finally {
    langue.disabled = guide.disabled = village.disabled = false;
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

async function requete(id, corps) {
  if (demonstration) return (await import('./source.js')).demandeLocale(id, corps);
  const chemin = 'api/village' + (id ? '/' + encodeURIComponent(id) : '');
  const r = await fetch(chemin, {
    cache: 'no-store',
    ...(corps && { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(corps) }),
  });
  const d = await r.json().catch(() => null);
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
    ? el('statut').textContent + '. ' + el('resume').textContent + (el('decision').hidden ? '' : ' Le problème est-il résolu ? Confirmez ou refusez la réparation.')
    : vocal ? 'Votre vocal est prêt. Vous pouvez le réécouter avec le bouton de lecture. Appuyez sur le bouton bleu pour envoyer votre message à la mairie.'
    : texte.hidden ? 'Vous êtes à ' + lieu + '. Vérifiez votre village et la langue choisie. Touchez le micro jaune et décrivez le problème. Touchez le carré rouge pour terminer. Vous pourrez ensuite envoyer votre message.'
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
let transcriptionAbsente = false;
function afficher(d) {
  document.querySelector('.choix').hidden = true;
  el('repere').hidden = false;
  el('demande').hidden = true;
  el('suivi').hidden = false;
  const etape = ['ouvert','transmis','a_confirmer','clos'].indexOf(d.statut);
  el('etapes').hidden = etape < 0;
  [...el('etapes').children].forEach((li, i) => {
    li.classList.toggle('atteint', i <= etape);
    if (i === etape) li.setAttribute('aria-current', 'step');
    else li.removeAttribute('aria-current');
  });
  el('reference').textContent = 'Votre demande ' + d.reference;
  const statut = statuts[d.statut] || statuts.recu;
  if (el('statut').textContent !== statut && el('notifier').checked) lireEtat(statut);
  if (el('statut').textContent !== statut) el('statut').textContent = statut;
  el('resume').textContent = d.alerte || d.resume || (transcriptionAbsente
    ? 'Transcription indisponible. La mairie a bien reçu votre enregistrement et peut l’écouter.' : '');
  el('detail').hidden = !d.transcription;
  el('transcription').textContent = d.transcription || '';
  if (!el('resume').textContent && d.statut === 'a_verifier') {
    el('resume').textContent = 'Un agent vérifiera votre message pour pouvoir le traiter.';
  }
  el('decision').hidden = d.statut !== 'a_confirmer';
  if (!['clos', 'declare'].includes(d.statut)) attente = setTimeout(() => suivre(), 3000);
}

async function suivre(corps) {
  clearTimeout(attente);
  const tour = ++version;
  el('decision').disabled = true;
  el('nouveau').disabled = !!corps;
  try {
    if (corps) corps.photo = retour.lire();
    const d = await requete(jeton, corps);
    if (corps) retour.vider();
    if (tour !== version) return;
    el('connexion').textContent = '';
    afficher(d);
  } catch (e) {
    if (tour !== version) return;
    if (demonstration) { el('connexion').textContent = e.message; return; }
    el('connexion').textContent = corps ? 'Réponse non confirmée. Réessayez.' : 'Suivi indisponible. Nouvelle tentative dans 5 secondes.';
    if (!corps) attente = setTimeout(() => suivre(), 5000);
  } finally {
    el('decision').disabled = el('nouveau').disabled = false;
  }
}

el('oui').onclick = () => suivre({ confirme: true });
el('non').onclick = () => suivre({ confirme: false });
el('nouveau').onclick = () => {
  version++;
  clearTimeout(attente);
  retour.vider();
  jeton = undefined;
  try { sessionStorage.removeItem(cle); } catch { /* stockage bloqué */ }
  el('suivi').hidden = true;
  el('connexion').textContent = '';
  document.querySelector('.choix').hidden = false;
  el('repere').hidden = true;
  el('demande').hidden = false;
  document.querySelector('h1').focus();
};
el('annuler-analyse').onclick = annulerAnalyse;
el('demande').onsubmit = async e => {
  e.preventDefault();
  if (appareil || envoyer.disabled || envoyer.hidden || el('champs').disabled) return;
  el('erreur').textContent = '';
  annulerAnalyse();
  arreterGuide();
  preferences();
  envoyer.setAttribute('aria-busy','true');
  langue.disabled = village.disabled = guide.disabled = el('champs').disabled = true;
  audio.pause();
  const auto = automatique();
  const accord = auto || (!!vocal && !el('choix-ia').hidden && el('accord').checked);
  libelleEnvoi.textContent = accord ? 'Analyse du message…' : 'Envoi en cours…';
  try {
    let transcription = '';
    if (auto && demonstration) {
      const controle = analyseEnCours = new AbortController();
      el('annuler-analyse').hidden = false;
      avance.textContent = 'Préparation du modèle…';
      const limite = setTimeout(() => controle.abort(),240000);
      try {
        transcription = await transcrireIci(controle.signal).catch(()=>'');
        if (analyseEnCours !== controle) return;
      } finally {
        clearTimeout(limite);
        el('annuler-analyse').hidden = true;
        annulerAnalyse();
      }
    }
    const d = await requete(null, {
      village: village.value, langue: langue.value, texte: [sujet() && 'Sujet choisi · ' + sujet(),complement.lire()].filter(Boolean).join(' · '), photo: photo.lire(),
      audio: vocal, consentementIA: accord, analyseLocale: auto, transcription,
    });
    transcriptionAbsente = accord && !d.transcription;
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
    afficher(d);
    el('statut').focus();
  } catch (e) {
    el('garder').hidden = demonstration;
    el('erreur').textContent = e instanceof TypeError ? 'Connexion impossible. Réessayez.' : e.message;
  } finally {
    envoyer.removeAttribute('aria-busy');
    langue.disabled = village.disabled = guide.disabled = el('champs').disabled = false;
    optionsVoix();
  }
};

try { jeton = sessionStorage.getItem(cle); } catch { /* stockage bloqué */ }
if (jeton) {
  document.querySelector('.choix').hidden = true;
  el('repere').hidden = false;
  el('demande').hidden = true;
  el('suivi').hidden = false;
  el('statut').textContent = 'Chargement du suivi…';
  suivre();
}

// Le modèle local consomme un canal PCM 16 bits à 16 kHz.
async function normaliserVocal(blob) {
  const contexte = new OfflineAudioContext(1, 1, 16000);
  const donnees = await contexte.decodeAudioData(await blob.arrayBuffer());
  const echantillons = donnees.getChannelData(0);
  const tampon = new ArrayBuffer(44 + 2 * echantillons.length);
  const vue = new DataView(tampon);
  const ascii = (index, chaine) => new Uint8Array(tampon, index, chaine.length).set(new TextEncoder().encode(chaine));
  ascii(0, 'RIFF');
  vue.setUint32(4, tampon.byteLength - 8, true);
  ascii(8, 'WAVEfmt ');
  vue.setUint32(16, 16, true);
  vue.setUint16(20, 1, true);
  vue.setUint16(22, 1, true);
  vue.setUint32(24, 16000, true);
  vue.setUint32(28, 32000, true);
  vue.setUint16(32, 2, true);
  vue.setUint16(34, 16, true);
  ascii(36, 'data');
  vue.setUint32(40, tampon.byteLength - 44, true);
  for (let i = 0; i < echantillons.length; i++) {
    vue.setInt16(44 + i * 2, Math.max(-1, Math.min(1, echantillons[i])) * 32767, true);
  }
  return new Blob([tampon], { type: 'audio/wav' });
}
// L'envoi reste explicite après un retour en ligne, même si le brouillon est restauré.
const brouillon = cle + '-brouillon';
const reseau = el('reseau');
function connexion() {
  reseau.hidden = demonstration || navigator.onLine;
  reseau.textContent = 'Hors connexion. Gardez votre message ici et envoyez-le au retour du réseau.';
  el('garder').hidden = demonstration || envoyer.hidden || navigator.onLine;
}
for (const evenement of ['online','offline']) addEventListener(evenement,connexion);
el('garder').onclick = () => {
  try {
    localStorage.setItem(brouillon,JSON.stringify({village:village.value,langue:langue.value,texte:complement.lire(),sujet:sujet(),vocal,photo:photo.lire()}));
    el('erreur').textContent = 'Brouillon enregistré sur cet appareil jusqu’à l’envoi ou à sa suppression.';
    el('oublier').hidden = false;
  } catch { el('erreur').textContent = 'Impossible de garder le brouillon. Gardez cette page ouverte.'; }
};
function oublier() {
  try { localStorage.removeItem(brouillon); } catch {}
  el('oublier').hidden = true;
}
el('oublier').onclick = () => { oublier(); el('erreur').textContent = 'Copie sauvegardée supprimée.'; };
try {
  const d = JSON.parse(localStorage.getItem(brouillon));
  if (!jeton && d && estVillage(d.village)) {
    village.value = d.village;
    langue.value = d.langue;
    texte.value = d.texte || '';
    texte.hidden = !texte.value;
    el('ecrire').setAttribute('aria-expanded', String(!texte.hidden));
    if (d.vocal && /^data:audio\//.test(d.vocal)) {
      audio.src = vocal = d.vocal;
      fetch(vocal).then(r=>r.blob()).then(tracerVocal).catch(()=>{});
      el('lecture').hidden = false;
    }
    if (d.photo) photo.restaurer(d.photo);
    if (d.sujet) choisirSujet(d.sujet);
    cadrerVillage();
    el('oublier').hidden = false;
    el('legende').textContent = 'Brouillon retrouvé. Vérifiez le message avant de l’envoyer.';
    actualiser();
  }
} catch {}
connexion();
