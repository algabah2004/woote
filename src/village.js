import { VILLAGES, LANGUES, estVillage } from './villages.js';

const el = id => document.getElementById(id);
const village = el('village');
const langue = el('langue');
const micro = el('micro');
const texte = el('texte');
const envoyer = el('envoyer');
const audio = el('audio');
const lecture = el('jouer');
const position = el('position');
const temps = el('temps');
const motif = [5,9,17,8,20,32,16,7,15,29,46,34,13,26,16,40,12,23,6,17,30,11,9,14,8,5,9,12,7,4];
document.querySelector('.signal-voix').innerHTML = [...motif, 2, ...motif.reverse()]
  .map(h => `<i style="height:${h}px"></i>`).join('');
function minuterie(secondes) {
  const t = Math.max(0, Math.round(secondes));
  return Math.floor(t / 60) + ':' + String(t % 60).padStart(2, '0');
}
function afficherLecture() {
  const duree = Number.isFinite(audio.duration) ? audio.duration : 0;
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
position.oninput = () => { if (Number.isFinite(audio.duration)) audio.currentTime = +position.value; };
lecture.onclick = () => {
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
  a_verifier: 'Votre message est en attente de vérification',
  a_declarer: 'Déclaration en attente',
  declare: 'Déclaration enregistrée',
  recu: 'Message reçu par la mairie',
};

for (const { nom, id } of [...VILLAGES].sort((a,b) => a.nom.localeCompare(b.nom, 'fr'))) {
  village.add(new Option(nom, id));
}
const choix = new URLSearchParams(location.search).get('village');
village.value = estVillage(choix) ? choix : 'ndiedieng';
for (const [code, [nom]] of Object.entries(LANGUES)) {
  langue.add(new Option(nom, code === 'srr' ? 'sr' : code));
}

const Reconnaissance = window.SpeechRecognition || window.webkitSpeechRecognition;
let dictee;
let services = {};
function optionsVoix() {
  el('choix-dictee').hidden = !Reconnaissance || langue.value !== 'fr' || !!vocal || !texte.hidden;
  const local = langue.value === 'wo' && services.wolof;
  el('choix-ia').hidden = !(local || services.gemini);
  el('conditions').textContent = (local
    ? 'Transcrire en wolof sur Woote (expérimental)'
    : 'Envoyer le vocal à Google Gemini pour transcription. Google peut utiliser le message pour améliorer ses produits.')
    + (services.deepseek ? ' Le texte sera envoyé à DeepSeek pour résumé.' : '');
}
langue.onchange = () => {
  el('accord').checked = el('dictee').checked = false;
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
function dicter() {
  if (!Reconnaissance || langue.value !== 'fr' || !el('dictee').checked) return;
  const debut = texte.value.trim();
  try {
    dictee = new Reconnaissance();
    dictee.lang = 'fr-FR';
    dictee.interimResults = dictee.continuous = true;
    dictee.onresult = e => {
      texte.hidden = false;
      el('ecrire').setAttribute('aria-expanded', 'true');
      texte.value = [debut, ...Array.from(e.results, r => r[0].transcript)].join(' ').trim().slice(0, 500);
      el('legende').textContent = 'Vérifiez le texte avant l’envoi.';
    };
    dictee.onerror = () => { el('legende').textContent = 'Dictée indisponible. Vous pouvez envoyer le vocal seul.'; };
    dictee.start();
  } catch { el('legende').textContent = 'Dictée indisponible sur ce navigateur.'; }
}

let appareil;
let ouvertureMicro = false;
let vocal;
let attente;
let jeton;
function actualiser() {
  el('ecrire').querySelector('span').textContent = texte.hidden
    ? (vocal ? 'Ajouter une précision' : 'Écrire un message')
    : (vocal ? 'Retirer le texte' : 'Revenir au vocal');
  el('voix').hidden = !!vocal || (!texte.hidden && !appareil);
  optionsVoix();
  envoyer.hidden = !vocal && texte.hidden;
  envoyer.disabled = ouvertureMicro || !!appareil || !(vocal || texte.value.trim());
}
texte.oninput = actualiser;
el('ecrire').onclick = () => {
  texte.hidden = !texte.hidden;
  el('ecrire').setAttribute('aria-expanded', String(!texte.hidden));
  if (!texte.hidden) texte.focus();
  else {
    texte.value = '';
    el('legende').textContent = '';
  }
  actualiser();
};
function effacerVocal() {
  vocal = undefined;
  el('legende').textContent = '';
  el('dictee').checked = false;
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
  if (!texte.hidden) {
    texte.hidden = true;
    el('ecrire').setAttribute('aria-expanded', 'false');
    el('ecrire').querySelector('span').textContent = 'Revoir le texte';
    el('voix').hidden = false;
    envoyer.hidden = true;
  }
  micro.focus();
};

// Les barres représentent les pics successifs du signal capté.
function dessinerOnde(contexte, flux) {
  const analyse = contexte.createAnalyser();
  contexte.createMediaStreamSource(flux).connect(analyse);
  const donnees = new Float32Array(analyse.fftSize);
  const dessin = el('onde').getContext('2d');
  const pics = Array(52).fill(2);
  dessin.fillStyle = '#ffcf65';
  el('onde').hidden = false;
  return setInterval(() => {
    analyse.getFloatTimeDomainData(donnees);
    const pic = Math.max(...donnees, -Math.min(...donnees));
    pics.shift();
    pics.push(Math.max(2, Math.min(42, 95 * Math.sqrt(pic))));
    dessin.clearRect(0, 0, 520, 84);
    pics.forEach((h, i) => dessin.fillRect(i * 10, 42 - h, 6, h * 2));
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
    appareil.ondataavailable = e => { if (e.data.size) morceaux.push(e.data); };
    const termine = new Promise((resolve, reject) => {
      appareil.onstop = resolve;
      appareil.onerror = reject;
      appareil.start();
    });
    langue.disabled = el('dictee').disabled = true;
    dicter();
    micro.disabled = false;
    micro.classList.add('actif');
    el('instruction').textContent = 'Arrêter l’enregistrement';
    const debut = performance.now();
    el('duree').textContent = '0 / 30 s';
    horloge = setInterval(() => {
      const s = Math.floor((performance.now() - debut) / 1000);
      el('duree').textContent = s + ' / 30 s';
      if (s >= dureeMax) arreter();
    }, 200);
    try {
      contexte = new AudioContext();
      onde = dessinerOnde(contexte, flux);
    } catch { /* La visualisation est facultative. */ }
    await termine;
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
    langue.disabled = el('dictee').disabled = false;
    if (dictee) {
      dictee.onresult = dictee.onerror = null;
      dictee.abort();
      dictee = undefined;
    }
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

let version = 0;
let transcriptionAbsente = false;
function afficher(d) {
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
  if (el('statut').textContent !== statut) el('statut').textContent = statut;
  el('resume').textContent = d.resume || (transcriptionAbsente
    ? 'Transcription indisponible. La mairie a bien reçu votre enregistrement et peut l’écouter.' : '');
  el('detail').hidden = !d.transcription;
  el('transcription').textContent = d.transcription || '';
  el('decision').hidden = d.statut !== 'a_confirmer';
  if (!['clos', 'declare'].includes(d.statut)) attente = setTimeout(() => suivre(), 3000);
}

async function suivre(corps) {
  clearTimeout(attente);
  const tour = ++version;
  el('decision').disabled = true;
  el('nouveau').disabled = !!corps;
  try {
    const d = await requete(jeton, corps);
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
  jeton = undefined;
  try { sessionStorage.removeItem(cle); } catch { /* stockage bloqué */ }
  el('suivi').hidden = true;
  el('connexion').textContent = '';
  el('demande').hidden = false;
  document.querySelector('h1').focus();
};
el('demande').onsubmit = async e => {
  e.preventDefault();
  if (appareil || envoyer.disabled || envoyer.hidden) return;
  el('erreur').textContent = '';
  el('champs').disabled = true;
  audio.pause();
  envoyer.textContent = el('accord').checked ? 'Transcription et envoi…' : 'Envoi en cours…';
  try {
    const d = await requete(null, {
      village: village.value, langue: langue.value, texte: texte.value.trim(),
      audio: vocal, consentementIA: el('accord').checked,
    });
    transcriptionAbsente = el('accord').checked && !d.transcription;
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
    el('erreur').textContent = e instanceof TypeError ? 'Connexion impossible. Réessayez.' : e.message;
  } finally {
    el('champs').disabled = false;
    envoyer.textContent = 'Envoyer à la mairie';
  }
};

try { jeton = sessionStorage.getItem(cle); } catch { /* stockage bloqué */ }
if (jeton) {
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
