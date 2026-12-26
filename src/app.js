// L'interface : une vraie carte en plein écran, le téléphone du chef de village à gauche, la Mairie à droite.
import { LANGUES, VILLAGES, langueDe, nomVillage, parId } from './villages.js';
import { normaliser } from './tri.js';
import { STATUTS, TYPES, actesADeclarer, chiffres, enAlerte, enAttente, joursCetteSemaine, parPriorite, sansSuite, ticketsOuverts } from './registre.js';
import { telechargerTableau } from './tableau.js';
import { creerAppel } from './appel.js';
import { EXEMPLES } from './assistant.js';
import { creerCarte } from './carte.js?v=20261218b';
import { essaim, semaine } from './eau.js';
import { besoin, icone } from './pictos.js';
import { photo } from './photos.js?v=20261218b';
import { TISSUS, habitant, objet } from './gens.js';
import { glisser, petitEcran, signal } from './mouvement.js';
import { creerScenario } from './scenario.js';
import { installer as installerConsole } from './console.js?v=20261226suivi';
import { installer as installerOral } from './oral.js';
import { ouvrirSource } from './source.js';

const $ = (id) => document.getElementById(id);
const html = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const majuscule = (t) => t.charAt(0).toUpperCase() + t.slice(1);
const pluriel = (n, mot) => `${n} ${mot}${n > 1 ? 's' : ''}`;
const ONGLETS = { commune: 'Demandes', messages: 'Messages', assistant: 'Bilan' };
const FILTRES = { commune: ['Toutes', 'tout'], eau: ['Eau', 'eau'], pannes: ['Équipements', 'ecole'], etatcivil: ['État civil', 'naissance'] };
const ETAPES = { ouvert: 1, transmis: 2, a_confirmer: 3, clos: 4 };
// Phrases d'exemple par langue, à faire relire par des habitants.
const PHRASES = {
  wo: ['ndox amul ñetti fan', 'yoon bi yàqu na depuis hier'],
  ff: ['laawol ngol bonii gila hanki', 'ndiyam alaa gila balɗe tati'],
  srr: ['foofi ñaka depuis trois jours'],
  fr: ['le toit de l’école est cassé', 'naissance d’une fille ce matin', 'bonjour, rappelez-moi'],
};
const QUI = { wo: 'chef', ff: 'berger', srr: 'vocal', fr: 'mere' }; // l'habitant dessiné pour chaque langue
const URGENCES = { haute: 'urgent', moyenne: 'à traiter vite' };

const simulation = document.body.classList.contains('simulateur');
const mobile = matchMedia('(max-width:900px), (max-height:500px)');
const jury = !!document.querySelector('meta[name="woote-jury"]');
const source = await ouvrirSource();
// « fiche » est le village ouvert sur la carte ; « village » est celui du téléphone.
const vue = { village: 'lohene', onglet: 'commune', fiche: null, appareil: 'appel', langue: 'wo', semaine: 5, appel: null, fin: null, fils: {}, echange: null, dernierVu: null, recadrer: 0 };
const etat = () => source.etat;

function depuis(t) {
  const h = Math.floor((Date.now() - t) / 3_600_000);
  if (h < 1) return 'à l’instant';
  return h < 24 ? `${h} h` : pluriel(Math.floor(h / 24), 'jour');
}

/* ---------- Au village ---------- */

const aConfirmer = () => {
  const l = etat().tickets.filter((t) => t.village === vue.village && t.statut === 'a_confirmer');
  return l.find((t) => t.id === vue.rappel) ?? l[0] ?? null; // d'abord le ticket pour lequel l'appel est lancé
};

// Le tracé d'un vocal : sa forme dépend du texte, pour que deux vocaux ne se ressemblent pas.
const onde = (texte) => `<span class="trace">${Array.from({ length: 24 }, (_, i) => `<i style="--h:${20 + (texte.charCodeAt(i % texte.length) * (i + 3)) % 80}%;--n:${i}"></i>`).join('')}</span>`;

function rendreTelephone() {
  const message = vue.appareil !== 'appel', whatsapp = vue.appareil === 'whatsapp';
  $('village').dataset.langue = vue.langue;
  $('nom-village').textContent = nomVillage(vue.village);
  if ($('portrait').dataset.qui !== vue.langue) { $('portrait').dataset.qui = vue.langue; $('portrait').innerHTML = habitant(QUI[vue.langue]); }
  for (const b of $('langues').children) b.setAttribute('aria-pressed', String(b.dataset.langue === vue.langue));
  $('telephone').classList.toggle('tactile', whatsapp);
  $('mode-appel').hidden = message;
  $('mode-message').hidden = !message;
  for (const b of document.querySelectorAll('[data-appareil]')) b.setAttribute('aria-pressed', String(b.dataset.appareil === vue.appareil));
  $('portrait').classList.toggle('parle', Boolean(vue.appel || vue.enregistre));
  if (message) {
    const fil = vue.fils[vue.village + vue.appareil] ?? [];
    $('vocal').hidden = !whatsapp;
    $('exemples').innerHTML = [...PHRASES[vue.langue], ...(whatsapp || vue.langue === 'fr' ? [] : PHRASES.fr.slice(-1))].map((m) => `<button type="button" data-texte="${html(m)}" lang="${vue.langue}">${whatsapp ? icone('lecture') : ''}${html(m)}</button>`).join('');
    $('ecran').className = 'ecran discussion';
    $('telephone').classList.remove('sonne');
    const bulle = ([qui, texte, vocal], i) => `<div class="bulle ${qui}${i >= fil.length - 2 ? ' neuve' : ''}">${vocal ? `<span class="note-vocale">${icone('lecture')}${onde(texte)}<small>0:0${3 + (texte.length % 6)}</small></span><q lang="${vocal}">${html(texte)}</q>` : html(texte)}</div>`;
    $('ecran').innerHTML = `<p class="qui">Mairie de Ndiédieng</p>${fil.length ? fil.map(bulle).join('') : `<div class="bulle mairie">${whatsapp ? `Que se passe-t-il au village ? Envoyez un vocal en ${LANGUES[vue.langue][0].toLowerCase()}, ou écrivez.` : 'Que se passe-t-il au village ? Écrivez comme vous parlez.'}</div>`}
      ${vue.enregistre ? `<div class="bulle moi enregistre"><span class="note-vocale">${icone('micro')}${onde(vue.enregistre)}</span></div>` : ''}`;
    $('ecran').scrollTop = $('ecran').scrollHeight;
    return;
  }

  let contenu;
  let utiles = [];
  if (vue.appel) {
    const e = vue.appel.ecran();
    const choix = e.choix
      ? Object.entries(e.choix).map(([n, [libelle]]) => `<li><b>${n}</b>${html(libelle)}</li>`).join('')
      : `<li class="chiffre">Appuyez sur un chiffre, de ${e.nombre[0]} à ${e.nombre[1]}</li>`;
    utiles = e.choix ? Object.keys(e.choix) : Array.from({ length: e.nombre[1] - e.nombre[0] + 1 }, (_, i) => String(i + e.nombre[0]));
    contenu = `<div class="onde-voix" aria-hidden="true">${'<i></i>'.repeat(18)}</div>${e.dit?.[vue.langue] ? `<p class="gros" lang="${vue.langue}">${html(e.dit[vue.langue])}</p><p>${html(e.texte)}</p>` : `<p class="gros fr">${html(e.texte)}</p>`}<ul>${choix}</ul>`;
  } else if (vue.fin) {
    contenu = `<div class="rond fini">${icone('coche')}</div><p>${html(vue.fin)}</p>`;
  } else {
    contenu = `<div class="rond auto"><svg viewBox="0 0 64 64" aria-hidden="true"><path d="M20 43a17 17 0 0 1 0-22M44 21a17 17 0 0 1 0 22"/><circle cx="32" cy="32" r="6.5"/></svg></div><p class="gros">Appel automatique</p><p>${aConfirmer() ? 'La réparation est-elle bien faite ?' : `Les nouvelles de la semaine, pour ${html(nomVillage(vue.village))}`}</p>`;
  }
  $('ecran').className = `ecran ${vue.appel ? 'question' : 'centre'}`;
  $('ecran').innerHTML = contenu;
  $('telephone').classList.toggle('sonne', !vue.appel && !vue.fin);
  $('decrocher').disabled = Boolean(vue.appel);
  $('decrocher').setAttribute('aria-label', vue.fin ? 'Nouvel appel' : 'Décrocher');
  $('raccrocher').disabled = !vue.appel;
  for (const b of $('clavier').children) b.classList.toggle('utile', utiles.includes(b.dataset.touche));
}

// Les deux fréquences de chaque touche d'un vrai téléphone.
let audio = null;
function bip(touche) {
  if (!$('son').checked) return;
  const i = '123456789*0#'.indexOf(touche);
  audio ??= new AudioContext();
  const volume = audio.createGain();
  volume.gain.value = 0.06;
  volume.connect(audio.destination);
  for (const f of [[697, 770, 852, 941][Math.floor(i / 3)], [1209, 1336, 1477][i % 3]]) {
    const o = audio.createOscillator();
    o.frequency.value = f;
    o.connect(volume);
    o.start();
    o.stop(audio.currentTime + 0.14);
  }
}

function dire(texte) {
  if (!('speechSynthesis' in window)) return;
  speechSynthesis.cancel();
  if (!$('son').checked || !texte) return;
  const voix = new SpeechSynthesisUtterance(texte);
  voix.lang = 'fr-FR';
  speechSynthesis.speak(voix);
}

function direEtape() {
  const e = vue.appel.ecran();
  const choix = e.choix ? Object.entries(e.choix).map(([n, [l]]) => `${l} : touche ${n}.`).join(' ') : '';
  dire(`${e.texte} ${choix}`);
}

function choisirVillage(id) {
  vue.village = id;
  vue.langue = langueDe(id);
  $('voir-mairie').hidden = true;
  vue.appel = null;
  vue.fin = null;
  dire('');
  rendreTout();
}

async function appuyer(touche) {
  bip(touche);
  if (!vue.appel) return;
  const appel = vue.appel;
  const avant = appel.ecran();
  const action = appel.touche(touche);
  if (!action) {
    rendreTelephone();
    if (appel.ecran() !== avant || touche === '*') direEtape();
    return;
  }
  vue.appel = null; // une seule réponse par appel, même en cas de double appui
  const village = vue.village;
  const r = await agir(action);
  if (vue.village !== village) return; // le visiteur a déjà changé de village
  vue.fin = r ? r.reponse : 'La réponse n’est pas passée. Rappelez pour recommencer.';
  dire(vue.fin);
  rendreTelephone();
}

async function envoyerMessage(canal, vocal = null) {
  const texte = vocal ?? $('texte').value.trim();
  if (!texte) { $('texte').focus(); return; }
  if (vue.envoi) return; // double clic
  vue.envoi = true;
  const village = vue.village;
  const fil = (vue.fils[village + vue.appareil] ??= []), langue = vocal && vue.langue;
  const r = await agir({ type: 'message', canal, texte, village });
  vue.envoi = false;
  fil.push(['moi', texte, langue], ['mairie', r ? r.reponse : 'Le message n’est pas parti. Réessayez.']);
  if (r) $('texte').value = '';
  rendreTelephone();
}

// Un vocal d'exemple : on voit l'enregistrement, puis le message part. La transcription est simulée.
function envoyerVocal(texte) {
  if (vue.enregistre || vue.envoi) return;
  const village = vue.village;
  vue.enregistre = texte;
  rendreTelephone();
  setTimeout(() => {
    vue.enregistre = null;
    if (vue.village === village && vue.appareil === 'whatsapp') envoyerMessage('vocal WhatsApp', texte); else rendreTelephone();
  }, 2200);
}

/* ---------- À la Mairie ---------- */

async function agir(action) {
  try {
    const r = await source.agir(action);
    if (r.reponse) {
      Object.assign(vue, { onglet: 'commune', fiche: null, confirme: r.message ? null : r.ticket });
      vue.recadrer++;
    }
    rendreTout();
    if (r.reponse) {
      const village = r.ticket?.village ?? r.message?.fiche.village;
      montrerFiche((r.ticket ?? r.acte)?.id);
      const arrivee = () => { if (village) carte?.onde(village, r.ticket?.statut === 'clos'); };
      if (carte && simulation && village && action.type !== 'corriger') signal($('ecran'), () => carte.position(village), arrivee); else arrivee();
      $('voir-mairie').hidden = false;
      clearTimeout(vue.minuteur); // sur un téléphone, la fiche laisse vite la place à la carte
      if (petitEcran()) vue.minuteur = setTimeout(() => { if (document.querySelector('main').dataset.vue === 'mairie' && !etat().messages[0]?.aVerifier) fermerDernier(); }, 7000);
    }
    return r;
  } catch (e) {
    signalerErreur(e.message);
    return null;
  }
}

// La liste défile jusqu'à la nouvelle demande, et la met en lumière.
function montrerFiche(cle) {
  const c = $('defilement'), li = cle && c.querySelector(`[data-fiche="${cle}"]`);
  c.scrollTop = li ? li.getBoundingClientRect().top - c.getBoundingClientRect().top + c.scrollTop - c.clientHeight / 3 : 0;
  li?.classList.add('neuf');
}

function signalerErreur(texte) {
  $('contenu').querySelector('.erreur')?.remove();
  $('contenu').insertAdjacentHTML('afterbegin', `<p class="erreur" role="alert">${html(texte)}</p>`);
}

const FERMER = `<button type="button" class="fermer" id="fermer-dernier" aria-label="Fermer">${icone('fermer')}</button>`;
// Met en lumière les mots du message qui ont guidé le tri.
function souligner(texte, indices) {
  const mots = new Set(indices.flatMap((x) => normaliser(x).split(' ')));
  return texte.split(/(\s+)/).map((m) => (normaliser(m).split(' ').some((x) => x && mots.has(x)) ? `<mark>${html(m)}</mark>` : html(m))).join('');
}

function pieceJointe(message, lecteur = false) {
  const local = !source.serveur && /^data:audio\/[\w.+-]+;base64,[a-z0-9+/=]+$/i.test(message.audio);
  const audio = message.audio && (local || !/^(?:[a-z]+:|[/]{2})/i.test(message.audio))
    ? `<audio controls preload="metadata" aria-label="Message vocal original" src="${html(message.audio)}"></audio>` : '';
  const pieceAudio = audio && !lecteur && !message.aVerifier ? `<details data-cle="son-${message.id}"><summary>Écouter le vocal original</summary>${audio}</details>` : audio;
  const transcription = message.transcription && message.transcription !== message.fiche.texte
    ? `<p>Transcription · ${html(message.transcription)}</p>` : '';
  const resume = message.resume && message.resume !== message.fiche.texte
    ? `<p>Résumé · ${html(message.resume)}</p>` : '';
  const photos = [[message.photo,'Signalement'],[message.apres,'Après intervention']].map(([src,titre]) => {
    if (!src || !(source.serveur ? /^api\/photo\/[a-f0-9]{40}$/ : /^data:image\/jpeg;base64,[a-z0-9+/=]+$/i).test(src)) return '';
    return `<details class="photo-suivi" data-cle="photo-${message.id}-${titre}"><summary>${titre} · photo</summary><img loading="lazy" src="${html(src)}" alt="${titre}"></details>`;
  }).join('');
  const retard = message.enregistreLe ? `<p>Enregistré hors réseau, ${depuis(message.enregistreLe).replace(/^(?=\d)/, 'il y a ')}</p>` : '';
  return audio || transcription || resume || photos || retard ? `<div class="piece">${retard}${pieceAudio}${transcription}${resume}${photos}</div>` : '';
}

const enAnalyse = m => m.aVerifier && Date.now() - m.analyseDepuis < 45000;
function rendreDernier() {
  const zone = $('dernier');
  const m = etat().messages[0];
  const c = vue.confirme;
  if (c) {
    const regle = c.statut === 'clos';
    zone.hidden = false;
    zone.className = `dernier${regle ? ' regle' : ''}`;
    zone.innerHTML = `${habitant(QUI[langueDe(c.village)])}
      <div><p class="recu">${html(nomVillage(c.village))} a répondu</p><p class="fort">${regle ? 'Oui, c’est réglé.' : 'Non, ça continue.'}</p><p>${regle ? 'Le ticket est fermé.' : 'Le ticket est rouvert.'}</p></div>${FERMER}`;
    vue.dernierVu = null;
    return;
  }
  // Les messages de départ sont fictifs et déjà traités : on n'affiche que les nouveaux.
  zone.hidden = !m || m.quand < source.debut || m.id === vue.ferme;
  if (zone.hidden) { zone.querySelector('audio')?.pause(); vue.dernierVu = null; return; }
  const traitement = enAnalyse(m);
  const cle = `${m.id} ${m.suite} ${m.aVerifier} ${traitement} ${Boolean(m.apres)}`;
  if (vue.dernierVu === cle) return;
  vue.dernierVu = cle;
  const f = m.fiche;
  const details = [];
  if (f.domaine === 'etatcivil') details.push(`à déclarer avant le ${jourMois(etat().etatcivil.find((a) => a.id === m.suite)?.rappelAvant)}`);
  else {
    if (f.jours) details.push(`depuis ${pluriel(f.jours, 'jour')}`);
    if (URGENCES[f.urgence]) details.push(URGENCES[f.urgence]);
  }
  const titre = [f.village ? nomVillage(f.village) : 'Village inconnu', m.canal,
    LANGUES[m.langue === 'sr' ? 'srr' : m.langue]?.[0]].filter(Boolean).join(' · ');
  const compris = m.audio && !m.aVerifier;
  if (compris && f.type !== 'eau_ok') details.unshift(m.suite);
  zone.className = m.aVerifier || !m.suite || f.type === 'eau_ok' ? 'dernier' : 'dernier classe';
  zone.innerHTML = `${habitant(QUI[f.village === vue.village ? vue.langue : langueDe(f.village)])}
    <div><p class="recu">${html(titre)}</p><p class="fort">${compris ? html(f.libelle) : f.methode === 'touches' ? html(f.texte) : `« ${souligner(f.texte, f.indices)} »`}</p>
    <p>${traitement ? 'Transcription en cours…' : compris ? html(details.filter(Boolean).join(' · ')) : m.aVerifier ? (m.audio ? 'Écoutez le vocal et choisissez une catégorie.' : 'Un agent doit vérifier la catégorie.') : `${f.methode === 'touches' ? '' : `<b>${html(f.libelle)}</b>${details.length ? ', ' : ''}`}${html(f.methode === 'touches' ? majuscule(details.filter((d) => !d.startsWith('depuis')).join(', ')) : details.join(', '))}`}</p>
    ${compris && m.transcription ? `<p>« ${html(m.transcription)} »</p>` : ''}
    ${pieceJointe(m)}
    ${m.aVerifier && !traitement ? '<button type="button" class="bouton doux" id="classer-dernier">Classer ce message</button>' : ''}</div>${FERMER}`;
  if ($('contenu').closest('main').dataset.vue === 'village') $('pastille').hidden = false;
}

const enMairie = () => document.body.classList.contains('serveur');
const lienVillage = (id) => `<button type="button" class="lien" data-action="voir" data-village="${id}">${html(nomVillage(id))}</button>`;
const signe = (x) => objet(besoin(x));

// Sur téléphone, garder le vocal et la photo à portée de la fiche, sans
// intercaler une seconde copie du message entre le titre et les actions.
function boutonMessage(id) {
  const m = etat().messages.find(m => m.suite === id);
  if (!m) return '';
  return `<button type="button" class="voir-message" data-action="message" data-id="${m.id}" aria-haspopup="dialog">
    ${m.audio ? icone('lecture') + ' Vocal' : 'Message'}${m.photo ? ' + photo' : ''}</button>`;
}
const detailDemande = $('detail-demande');
const boutonEffacer = (m, discret) => jury || m.effaceLe ? '' : `<button type="button" class="effacer-message" data-action="effacer" data-id="${m.id}"${discret ? ` aria-label="Effacer ce message" title="Effacer ce message"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M9 7V4h6v3m3 0-1 13H7L6 7m4 4v5m4-5v5"/></svg>` : '>Effacer ce message'}</button>`;
// Le village répond souvent au téléphone : l'agent note ce qu'il a entendu.
function noterReponse(id) {
  const t = etat().tickets.find(t => t.id === id);
  if (!t) return;
  $('titre-detail').textContent = nomVillage(t.village);
  detailDemande.querySelector('div').innerHTML = `<small>${html(t.id)} · ${html(t.libelle)}</small><p>Appelez le village. Est-ce réparé ?</p>
    <div class="reponse-appel"><button type="button" class="bouton doux" data-action="reponse" data-id="${t.id}" data-oui="1">Le village dit oui</button><button type="button" class="bouton doux" data-action="reponse" data-id="${t.id}">Le village dit non</button></div>
    <small>Le suivi dira que la Mairie a noté cette réponse après un appel.</small>`;
  detailDemande.showModal();
}
function ouvrirMessage(id) {
  const m = etat().messages.find(m => m.id === id);
  if (!m) return;
  $('titre-detail').textContent = nomVillage(m.fiche.village);
  const langue = LANGUES[m.langue === 'sr' ? 'srr' : m.langue]?.[0];
  const titre = [m.suite, langue, depuis(m.quand)].filter(Boolean).join(' · ');
  detailDemande.querySelector('div').innerHTML = `<small>${html(titre)}</small><p>${html(m.fiche.texte)}</p>${pieceJointe(m, true)}${boutonEffacer(m)}`;
  detailDemande.showModal();
  detailDemande.querySelector('audio')?.play().catch(() => {});
}
detailDemande.onclose = () => {
  detailDemande.querySelector('audio')?.pause();
  detailDemande.querySelector('div').replaceChildren();
};
detailDemande.onclick = e => {
  const b = e.target.closest('button[data-action]');
  if (b?.dataset.action === 'reponse') { detailDemande.close(); agir({ type: 'confirmer', id: b.dataset.id, oui: Boolean(b.dataset.oui) }); return; }
  if (b?.dataset.action === 'effacer') { if (effacerMessage(b.dataset.id)) detailDemande.close(); return; }
  if (e.target === detailDemande && e.clientY < detailDemande.getBoundingClientRect().top) detailDemande.close();
};

function effacerMessage(id) {
  const aClasser = etat().messages.find(m => m.id === id)?.aVerifier;
  if (!confirm('Effacer le texte, la voix et la photo de ce message ? On ne pourra pas revenir en arrière. ' + (aClasser
    ? 'Attention : ce message n’est pas classé, aucune demande n’existe encore. S’il signale un problème, classez-le d’abord.'
    : 'La demande liée à ce message continue.'))) return false;
  agir({ type: 'effacer', id });
  return true;
}

function suiviUnique(t) {
  const message = etat().messages.find(m => m.suite === t.id);
  const texte = message?.transcription || message?.fiche.texte;
  const citation = texte && texte !== t.libelle && texte !== 'Message vocal à écouter';
  return `<div class="suivi-unique">
    ${citation ? `<blockquote>« ${html(texte)} »</blockquote>` : ''}
    <h4>Suivi de la demande <span>${html(t.id)}</span></h4>
    <ol>${t.suivi.map(x => `<li>${html(x.quoi)} <small>${depuis(x.quand)}</small></li>`).join('')}</ol>
    ${jury && t.statut === 'a_confirmer' ? '<p>Revenez dans l’onglet du village pour confirmer la réparation.</p>' : ''}
  </div>`;
}

function ligneTicket(t, plus = '') {
  const bouton = {
    ouvert: `<button type="button" class="bouton doux" data-action="statut" data-id="${t.id}" data-statut="transmis">Transmettre</button>`,
    transmis: `<button type="button" class="bouton doux" data-action="statut" data-id="${t.id}" data-statut="a_confirmer">Réparé</button>`,
    a_confirmer: enMairie() ? (jury ? '<span class="attente-village">Retour du village attendu</span>' : `<button type="button" class="bouton doux" data-action="noter" data-id="${t.id}">Noter la réponse</button>`) : `<button type="button" class="bouton fort" data-action="rappeler" data-id="${t.id}" data-village="${t.village}">Lancer l’appel</button>`,
    clos: '',
  }[t.statut];
  const n = ETAPES[t.statut], presse = t.urgence === 'haute' && n < 3;
  if (enMairie() && !vue.fiche) {
    return `<li data-domaine="${t.domaine}" data-nature="${html(t.type)}" data-village="${t.village}" data-fiche="${t.id}" data-pas="${n}">
      <div><small class="etat-demande">${t.refusLe || presse ? `<span class="urgent">${[presse && 'Urgent', t.refusLe && 'le village dit non'].filter(Boolean).join(', ')}</span>` : ''}<span class="statut">${html(STATUTS[t.statut])}</span> ${depuis(t.ouvertLe)}</small>
      <h3>${lienVillage(t.village)}</h3>
      <p>${html(t.libelle)}${t.jours ? `, ${pluriel(t.jours, 'jour')}` : ''}</p></div>
      <div class="pied">${boutonMessage(t.id)}${bouton}</div>${plus}</li>`;
  }
  return `<li data-village="${t.village}" data-fiche="${t.id}" data-pas="${n}">${signe(t)}<div>${vue.fiche ? '' : `<h3>${lienVillage(t.village)}</h3>`}<p>${html(t.libelle)}${t.jours ? `, ${pluriel(t.jours, 'jour')}` : ''}</p></div><div class="pied">${presse ? '<span class="urgent">Urgent</span>' : ''}${bouton}</div>${plus}
    ${vue.fiche ? `<div class="pas" role="img" aria-label="Étape ${n} sur 4">${[1, 2, 3, 4].map((i) => `<i${i <= n ? ' class="fait"' : ''}></i>`).join('')}</div><details data-cle="${t.id}"><summary>${STATUTS[t.statut]}${icone('bas')}</summary><ol>${t.suivi.map((x) => `<li>${html(x.quoi)}<span>${depuis(x.quand)}</span></li>`).join('')}</ol><small>Ticket ${t.id}${t.signalements > 1 ? `, signalé ${t.signalements} fois` : ''}</small></details>` : ''}</li>`;
}

const liste = (elements, vide) => (elements.length ? `<ul class="tickets">${elements.join('')}</ul>` : `<p class="vide-liste">${vide}</p>`);

const jourMois = (t) => new Date(t).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' });
const ligneActe = (a) => `<li data-domaine="etatcivil" data-village="${a.village}" data-fiche="${a.id}" data-pas="${a.statut === 'declare' ? 2 : 1}">${signe(a)}<div>${vue.fiche ? '' : `<h3>${lienVillage(a.village)}</h3>`}<p>${html(a.libelle)}${a.statut === 'declare' ? '' : `, avant le ${jourMois(a.rappelAvant)}`}</p></div>
  <div class="pied">${vue.fiche ? '' : boutonMessage(a.id)}${a.statut === 'declare' ? '<span>Déclaré</span>' : `<button type="button" class="bouton doux" data-action="acte" data-id="${a.id}">Déclaré</button>`}</div></li>`;

// La fiche d'un village, ouverte depuis la carte : ce qu'il a demandé, et son eau sur six semaines.
function ficheVillage(id) {
  const v = parId[id];
  const tickets = parPriorite(etat(), ticketsOuverts(etat()).filter((t) => t.village === id));
  const actes = actesADeclarer(etat()).filter((a) => a.village === id);
  const clos = etat().tickets.filter(t => t.village === id && t.statut === 'clos');
  const semaines = etat().villages[id].semaines;
  const derniere = semaines.at(-1);
  return `<button type="button" class="retour" data-action="voir" data-village="">${icone('retour')}Toute la commune</button>
    <h2>${html(v.nom)}</h2>
    ${enMairie() ? '' : `<button type="button" class="bouton fort entier" data-action="rappeler" data-village="${id}">Lancer un appel automatique</button>`}
    <section class="bloc"><h3>L’eau depuis six semaines</h3><p>${derniere === null ? 'Pas encore de réponse cette semaine.' : `${pluriel(derniere, 'jour')} d’eau sur 7 cette semaine.`}</p>
    <ol class="histoire">${semaines.map((j, i) => `<li class="${j !== null && j < 3 ? 'basse' : ''}" style="--n:${i}"><div aria-hidden="true">${Array.from({ length: 7 }, (_, n) => `<i${j !== null && n < j ? ' class="plein"' : ''}></i>`).join('')}</div><b>${j ?? '?'}</b></li>`).join('')}</ol></section>
    <h3 class="sous">Demandes en cours</h3>${liste([...tickets.map((t) => ligneTicket(t)), ...actes.map(ligneActe)], 'Rien en attente dans ce village.')}
    ${clos.length ? `<h3 class="sous">Interventions terminées</h3>${liste(clos.map(t=>ligneTicket(t)), '')}` : ''}`;
}

// Les quatre filtres. La carte suit : elle n'allume que les villages concernés.
const filtres = () => `<div class="filtres" role="group" aria-label="Filtrer les demandes">${Object.entries(FILTRES).map(([k, [nom, dessin]]) => {
  const n = k === 'commune' ? ticketsOuverts(etat()).length + actesADeclarer(etat()).length : k === 'etatcivil' ? actesADeclarer(etat()).length : ticketsOuverts(etat(), k).length;
  return `<button type="button" data-onglet="${k}" aria-pressed="${k === vue.onglet}">${objet(dessin)}<span>${nom}</span><b>${n}</b></button>`;
}).join('')}</div>`;
const compte = (n) => `<span class="compte">${n}</span>`;

const quelleSemaine = () => (vue.semaine === 5 ? 'Cette semaine' : `Il y a ${pluriel(5 - vue.semaine, 'semaine')}`);

// Un même filtre pilote la liste et les points de la carte.
const priorites = {
  tout: ['En cours', () => true],
  urgent: ['Urgences', (t) => t.urgence === 'haute' && t.statut !== 'a_confirmer'],
  sans_suite: ['À relancer', (t) => sansSuite(t)],
  ouvert: ['À traiter', (t) => t.statut === 'ouvert' || t.statut === 'a_declarer'],
  transmis: ['Transmis', (t) => t.statut === 'transmis'],
  confirmation: ['À confirmer', (t) => t.statut === 'a_confirmer'],
};
function parEtat(t) {
  return vue.onglet !== 'commune' || !enMairie() || priorites[vue.priorite ?? 'tout'][1](t);
}
function commandesSuivi(elements) {
  return `<label class="tri-suivi"><select aria-label="Filtrer par priorité ou statut" id="tri-suivi">
    ${Object.entries(priorites).map(([cle, [nom, filtre]]) => `<option value="${cle}" ${cle === (vue.priorite ?? 'tout') ? 'selected' : ''}>${nom} (${elements.filter(filtre).length})</option>`).join('')}
  </select></label>`;
}

function synthese() {
  const { tickets, etatcivil, messages } = etat();
  const total = tickets.length + etatcivil.length;
  const termines = tickets.filter(t => t.statut === 'clos').length + etatcivil.filter(a => a.statut === 'declare').length;
  const taux = total ? Math.round(100 * termines / total) : null;
  const ouverts = [...ticketsOuverts(etat()), ...actesADeclarer(etat())];
  return `<section class="bilan-commune">
    <h2>Bilan de la commune</h2>
    <div class="resultat"><span>Demandes clôturées · ${termines} sur ${total}</span><strong>${taux === null ? '—' : taux + ' %'}</strong></div>
    <div class="progression" aria-hidden="true"><i style="width:${taux ?? 0}%"></i></div>
    <div class="raccourcis">
      <button type="button" data-action="priorite" data-etat="urgent"><b>${ouverts.filter(priorites.urgent[1]).length}</b>Urgences</button>
      <button type="button" data-action="priorite" data-etat="confirmation"><b>${ouverts.filter(priorites.confirmation[1]).length}</b>À confirmer</button>
      <button type="button" data-onglet="messages"><b>${messages.filter(m => m.aVerifier).length}</b>À classer</button>
    </div>
    <button type="button" class="bouton doux entier" data-action="tableau">Télécharger le tableau (Excel)</button>
  </section>`;
}

const VUES = {
  commune() {
    const c = chiffres(etat());
    const incompris = etat().messages.filter(m => m.aVerifier).length;
    if (enMairie() && !c.attendent) {
      const premierEssai = jury && !etat().messages.length;
      const resolu = jury && !incompris && etat().tickets.find(t => t.statut === 'clos' && t.id === etat().messages[0]?.suite);
      if (resolu) return `<div class="vide-mairie confirme-village">
        <svg viewBox="0 0 48 48" aria-hidden="true"><circle cx="24" cy="24" r="20"/><path d="m15 24 6 6 12-13"/></svg>
        <h2>Réparation confirmée</h2><p>Le village de ${html(nomVillage(resolu.village))} a confirmé la résolution de la demande ${resolu.id}.</p>
        <button class="bouton doux" data-action="voir" data-village="${resolu.village}">Voir l’historique</button></div>`;
      const texte = premierEssai ? 'Votre première alerte' : incompris ? (incompris === 1 ? 'Un message à classer' : incompris + ' messages à classer') : 'Aucune demande en cours';
      return `${filtres()}<div class="vide-mairie${incompris === 1 ? ' unique' : ''}${premierEssai ? ' premier-essai' : ''}">
        ${premierEssai ? $('illustration-village').innerHTML : '<svg viewBox="0 0 48 48" aria-hidden="true"><path d="M7 13a6 6 0 0 1 6-6h22a6 6 0 0 1 6 6v17a6 6 0 0 1-6 6H21L9 43v-8a6 6 0 0 1-2-5Z"/><path d="M15 20v4m6-10v15m6-12v9m6-7v4"/></svg>'}
        <h2>${texte}</h2>${premierEssai ? `<p>Envoyez un vocal depuis le village. Retrouvez ici l’alerte créée par Woote et suivez son traitement.</p>
            <a class="bouton fort" href="village.html" target="_blank" rel="noopener">${icone('micro')}Faire un signalement</a>
            <a class="bouton doux" href="https://algabah2004.github.io/woote/bureau.html?mairie=1" target="_blank" rel="noopener">Explorer des exemples</a>`
          : incompris ? '<button class="bouton doux" data-onglet="messages">Ouvrir les messages</button>'
          : '<p>Les signalements apparaîtront sur la carte. Consultez une fiche pour voir l’historique de l’eau dans un village.</p><button type="button" class="bouton doux" data-action="chercher-village">Choisir un village</button>'}
        </div>`;
    }
    const tickets = parPriorite(etat(), ticketsOuverts(etat()));
    const actes = actesADeclarer(etat());
    const retenus = tickets.filter(parEtat);
    const annonces = actes.filter(parEtat);
    const n = new Set([...retenus, ...annonces].map(x => x.village)).size;
    return `${filtres()}<div class="entete-liste">
      <h2>${n ? `${compte(n)} village${n > 1 ? 's' : ''} concerné${n > 1 ? 's' : ''}` : 'Aucune demande'}</h2>
      ${enMairie() ? commandesSuivi([...tickets, ...actes]) : ''}</div>
      ${liste([...retenus.map((t) => ligneTicket(t)), ...annonces.map(ligneActe)], enMairie() ? 'Aucun résultat pour ce filtre.' : 'Aucune demande en cours.')}
      ${enMairie() && tickets.length === 1 && !actes.length && retenus.length ? suiviUnique(retenus[0]) : ''}`;
  },
  eau() {
    const c = chiffres(etat());
    const bilan = c.alertes === 0 ? 'Aucune alerte d’eau enregistrée' : c.alertes === 1 ? `${compte(1)} village manque d’eau` : `${compte(c.alertes)} villages manquent d’eau`;
    const delai = c.delai === null ? '' : `Il faut en moyenne ${c.delai.toLocaleString('fr-FR', { maximumFractionDigits: 1 })} jours entre le premier appel et la confirmation du village.`;
    const villages = VILLAGES.map((v) => ({ ...v, jours: joursCetteSemaine(etat(), v.id) })).sort((a, b) => a.nom.localeCompare(b.nom, 'fr'));
    const vigilance = villages.filter(v => etat().villages[v.id].semaines.slice(-3).filter(j=>j!==null && j<3).length>=2);
    const risque = vigilance.length ? `<section class="bloc"><h3>Vigilance · manque d’eau récurrent</h3><p>Moins de trois jours d’eau sur au moins deux des trois dernières semaines renseignées ou en cours.</p>${vigilance.map(v=>lienVillage(v.id)).join(' · ')}</section>` : '';
    return `${filtres()}<h2>${bilan}</h2><section class="bloc temps"><h3>Revoir les six semaines</h3>
      <div><button type="button" class="bouton fort" data-action="jouer-semaines" aria-label="Voir défiler les six semaines">${icone('lecture')}</button><input type="range" id="semaine" min="0" max="5" value="${vue.semaine}" aria-label="Semaine affichée sur la carte"><output id="quelle-semaine">${quelleSemaine()}</output></div></section>
      ${risque}<section class="bloc"><h3>Jours d’eau cette semaine</h3><p>Un rond, un village.</p>${essaim(villages)}</section>
      ${liste(parPriorite(etat(), ticketsOuverts(etat(), 'eau')).map((t) => ligneTicket(t, semaine(joursCetteSemaine(etat(), t.village)))), 'Aucun problème d’eau en cours.')}${delai ? `<p class="intro">${delai}</p>` : ''}`;
  },
  pannes() {
    const tickets = parPriorite(etat(), ticketsOuverts(etat(), 'pannes'));
    return `${filtres()}<h2>${tickets.length ? `${compte(tickets.length)} équipement${tickets.length > 1 ? 's' : ''} à réparer` : 'Aucune panne en cours'}</h2>${liste(tickets.map((t) => ligneTicket(t)), 'Tout est réparé.')}`;
  },
  etatcivil() {
    const n = actesADeclarer(etat()).length;
    return `${filtres()}<h2>${n ? `${compte(n)} acte${n > 1 ? 's' : ''} à déclarer` : 'Tous les actes sont déclarés'}</h2>${liste(etat().etatcivil.map(ligneActe), 'Aucune annonce.')}`;
  },
  messages() {
    const options = (paires, choisi) => paires.map(([v, l]) => `<option value="${v}"${v === choisi ? ' selected' : ''}>${html(l)}</option>`).join('');
    const tous = [...etat().messages].sort((a, b) => Number(b.aVerifier) - Number(a.aVerifier)).slice(0, 60);
    const lignes = tous.map((m) => `<li data-fiche="m${m.id}" data-village="${html(m.fiche.village)}">${objet(m.aVerifier ? 'incompris' : besoin(m.fiche))}<div><h3>${html(m.fiche.texte)}</h3><p>${html(nomVillage(m.fiche.village))}, par ${html(m.canal)}${m.aVerifier || m.fiche.texte === m.fiche.libelle || m.fiche.type === 'barometre' ? '' : `. Compris : ${html(m.fiche.libelle.toLowerCase())}`}</p></div>
      <div class="heure-message">${enAnalyse(m) ? '<span>Transcription…</span>' : m.aVerifier ? '<span class="urgent">À classer</span>' : ''}<span>${depuis(m.quand)}</span>${boutonEffacer(m, true)}</div>
      ${pieceJointe(m)}
      ${m.aVerifier ? `<form class="classer" data-id="${m.id}"><select name="village" aria-label="Village" required><option value="">Village…</option>${options(VILLAGES.map((v) => [v.id, v.nom]), m.fiche.village)}</select><select name="nature" aria-label="Type de message" required><option value="">Type…</option><option value="rien">Rien à faire, message lu</option>${options(Object.entries(TYPES).map(([k, [, l]]) => [k, l]))}</select><button type="submit" class="bouton fort">Classer</button></form>` : ''}</li>`);
    return `<h2>Messages reçus</h2><p class="intro">Les messages à classer apparaissent en premier.</p>${liste(lignes, 'Aucun message.')}`;
  },
  assistant() {
    const e = vue.echange;
    const c = chiffres(etat());
    const chiffre = (k, n, t) => `<li>${objet(k)}<b>${n}</b><span>${t}</span></li>`;
    const note = e?.note && `<div class="note"><h3>${html(e.note.titre)}</h3><p>Commune de Ndiédieng, ${html(e.note.date)}${source.serveur ? '' : '. Données de démonstration.'}</p>
      <ul class="chiffres">${chiffre('eau', c.ouvertsEau, 'eau')}${chiffre('piste', c.pannes, 'équipements')}${chiffre('naissance', c.actes, 'état civil')}</ul>
      ${e.note.sections.map(([t, l]) => `<h4>${html(t)}</h4><ul>${l.map((x) => `<li>${html(x)}</li>`).join('')}</ul>`).join('')}<button type="button" class="bouton doux" data-action="imprimer">Imprimer</button></div>`;
    return `${enMairie() ? synthese() : ''}<h2>Que voulez-vous savoir ?</h2><div class="assistant"><form id="form-question"><input type="text" name="question" maxlength="300" aria-label="Votre question" placeholder="Une question sur la commune" required><button type="submit" class="bouton fort" aria-label="Demander">${icone('envoyer')}</button></form>
      <div class="exemples">${EXEMPLES.map((x) => `<button type="button" data-action="question">${html(x)}</button>`).join('')}</div>
      ${e ? `<div class="reponse" aria-live="polite"><p class="question">${html(e.question)}</p><div class="bloc"><p class="texte">${html(e.texte)}</p>${e.liste?.length ? `<ul>${e.liste.map((x) => `<li>${html(x)}</li>`).join('')}</ul>` : ''}${note || ''}</div></div>` : ''}</div>`;
  },
};

// La place que prennent les panneaux : la carte centre la commune dans ce qui reste.
let scenario = null;
function marges() {
  const petit = petitEcran(), couche = petit && innerWidth >= 560 && innerHeight <= 480;
  if (!simulation) {
    // Dans la mairie, le conteneur a déjà les dimensions de la surface visible.
    const zone = $('carte');
    const h = zone.clientHeight, w = zone.clientWidth;
    const reduite = h < 330;
    return {
      left: w < 420 ? 14 : 30,
      right: w < 340 ? 40 : 58,
      top: reduite ? 12 : h < 480 ? 30 : 76,
      bottom: reduite ? 23 : h < 480 ? 43 : 66,
    };
  }
  const demo = scenario?.enCours;
  if (couche) return { left: 24, right: document.querySelector('main').dataset.vue === 'mairie' && !document.body.classList.contains('sans-panneau') ? innerWidth - $('panneau').offsetLeft + 70 : 84, top: 48, bottom: scenario?.enCours ? 106 : 84 };
  if (petit) return { left: 14, right: 65, top: 70, bottom: document.querySelector('main').dataset.vue === 'mairie' && !document.body.classList.contains('sans-panneau') ? Math.min(innerHeight * 0.58, Math.max(0, innerHeight - $('panneau').getBoundingClientRect().top)) + 10 : 100 };
  const plie = (c) => document.body.classList.contains(c);
  const gauche = plie('sans-village') ? 0 : $('village').offsetWidth, droite = plie('sans-panneau') ? 0 : $('panneau').offsetWidth;
  const bord = Math.min(70, (innerWidth - gauche - droite) * 0.06); // sur un écran étroit, la commune prend toute la place
  return { left: gauche + bord, right: droite + bord * 1.2, top: 40, bottom: demo ? 130 : 64 };
}
let carte, villageEnAttente;

function rendreCarte() {
  if (!carte) return;
  const mode = vue.onglet === 'eau' ? 'eau' : 'commune';
  const domaine = { pannes: 'pannes', etatcivil: 'etatcivil' }[vue.onglet];
  carte.montrer({
    mode,
    zoom: vue.fiche,
    recadrer: vue.recadrer,
    choisi: vue.fiche ?? (enMairie() ? etat().messages[0]?.fiche.village ?? 'ndiedieng' : vue.village),
    alerte: (id) => (mode === 'eau' ? vue.semaine === 5 && enAlerte(etat(), id) : enAttente(etat(), id).filter(parEtat).some((x) => (!domaine || x.domaine === domaine) && x.urgence === 'haute' && x.statut !== 'a_confirmer')),
    jours: (id) => (vue.semaine === 5 ? joursCetteSemaine(etat(), id) : etat().villages[id].semaines[vue.semaine]),
    attente: (id) => enAttente(etat(), id).filter(parEtat).filter((x) => !domaine || x.domaine === domaine),
  });
}

function fermerDernier() {
  Object.assign(vue, { ferme: etat().messages[0]?.id, confirme: null });
  rendreDernier();
}

function voirVillage(id) {
  if (!id && !vue.fiche) return;
  if (id && enMairie() && document.body.classList.contains('sans-panneau')) plier('panneau', false);
  vue.fiche = id || null;
  if (id) fermerDernier();
  rendreMairie();
  $('defilement').scrollTop = 0;
}

function actualiserNavigation() {
  const section = !simulation && document.body.classList.contains('sans-panneau') ? 'carte'
    : vue.onglet in FILTRES ? 'commune' : vue.onglet;
  for (const b of $('onglets').querySelectorAll('button')) {
    if ((b.dataset.onglet || b.dataset.section) === section) b.setAttribute('aria-current','page');
    else b.removeAttribute('aria-current');
  }
}

const noteMode = $('note-mode');
function rendreMairie() {
  const aClasser = etat().messages.filter((m) => m.aVerifier).length;
  if (!$('onglets').childElementCount) $('onglets').innerHTML = `<i class="glisse" aria-hidden="true"></i>${Object.entries(ONGLETS).map(([k, l]) => `<button type="button" data-onglet="${k}"><span>${l}</span><em hidden></em></button>`).join('')}`;
  actualiserNavigation();
  const aLire = $('onglets').querySelector('[data-onglet="messages"] em');
  aLire.hidden = !aClasser;
  aLire.textContent = aClasser;
  placerGlisse();
  // Ce que l'agent est en train de remplir est gardé.
  const cleForm = (f) => f.dataset.id ?? f.id;
  const saisies = new Map([...$('contenu').querySelectorAll('form')].map((f) => [cleForm(f), [...f.elements].map((x) => x.value)]));
  const actifAvant = $('contenu').contains(document.activeElement) && document.activeElement.form ? [cleForm(document.activeElement.form), document.activeElement.name] : null;
  const ouverts = [...$('contenu').querySelectorAll('details[open]')].map((d) => d.dataset.cle);
  const ecran = vue.fiche ?? vue.onglet, change = $('contenu').dataset.ecran !== ecran;
  const avant = $('contenu').querySelector('.compte')?.textContent;
  const dessiner = () => { $('contenu').innerHTML = vue.fiche ? ficheVillage(vue.fiche) : VUES[vue.onglet](); $('contenu').append(noteMode); }; // la note suit la liste, tout en bas
  if (change) dessiner(); else glisser($('contenu'), dessiner);
  $('contenu').dataset.ecran = ecran;
  $('contenu').classList.toggle('entre', change);
  if (change || $('contenu').querySelector('.compte')?.textContent !== avant) $('contenu').querySelector('.compte')?.classList.add('tourne');
  for (const d of $('contenu').querySelectorAll('details')) d.open = ouverts.includes(d.dataset.cle);
  for (const f of $('contenu').querySelectorAll('form')) {
    saisies.get(cleForm(f))?.forEach((v, i) => { if (f.elements[i].name) f.elements[i].value = v; });
    if (actifAvant?.[0] === cleForm(f)) f.elements[actifAvant[1]]?.focus({ preventScroll: true });
  }
  rendreCarte();
}

// Le fond coloré glisse d'un onglet à l'autre.
function placerGlisse() {
  const actif = $('onglets').querySelector('[aria-current]');
  if (!actif?.offsetWidth) return;
  Object.assign($('onglets').firstElementChild.style, { width: `${actif.offsetWidth}px`, translate: `${actif.offsetLeft}px` });
}

function rendreTout() {
  if (simulation) rendreTelephone();
  rendreDernier();
  rendreMairie();
}

function montrer(cote) {
  const scene = document.querySelector('main'), change = scene.dataset.vue !== cote;
  scene.dataset.vue = cote;
  for (const b of document.querySelectorAll('.bascule button')) b.setAttribute('aria-pressed', String(b.dataset.vue === cote));
  if (cote === 'mairie') $('pastille').hidden = true;
  if (change && petitEcran()) { vue.recadrer++; rendreCarte(); placerGlisse(); }
}

async function demander(question) {
  try {
    const option = $('accord-deepseek');
    const accord = option?.checked === true;
    if (option) option.checked = false;
    vue.echange = { question, ...(await source.demander(question, accord)) };
    rendreMairie();
    if (vue.onglet === 'assistant' && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
      const lieu = VILLAGES.find(v => vue.echange.texte.includes(v.nom));
      if (lieu) carte?.montrerVillage(lieu.id);
    }
  } catch (e) {
    signalerErreur(e.message);
  }
  document.querySelector('.reponse')?.scrollIntoView({ block: 'start', behavior: 'smooth' }); // la réponse, pas les questions
}

/* ---------- Événements ---------- */

document.body.insertAdjacentHTML('afterbegin', TISSUS);

$('langues').innerHTML = Object.entries(LANGUES).map(([k, [l]]) => `<button type="button" data-langue="${k}">${l}</button>`).join('');
$('langues').onclick = (e) => { const l = e.target.dataset.langue; if (l) { vue.langue = l; rendreTelephone(); } };

// Le téléphone recadre la mosaïque Sentinel déjà utilisée par le bandeau.
// Les coordonnées sont celles du fond de secours de carte.js, à un zoom de 10×.
function vignette(v) {
  const position = u => (u * 10 - 0.5) * 100 / 9;
  const x = position((v.lon + 16.215) / .158);
  const y = position((14.007 - v.lat) / .161);
  if (mobile.matches && !simulation) return `<i class="vue" aria-hidden="true" style="background-position:${x}% ${y}%"></i>`;
  // Sur ordinateur, la photo détaillée vient d'Internet. L'image du dossier reste dessous : sans réseau, le lieu se voit quand même.
  const haut = 10 * 161 / 158, cadre = 1 / 1.5;
  const bas = ((14.007 - v.lat) / .161 * haut - cadre / 2) * 100 / (haut - cadre);
  return photo(v.lon, v.lat, v.batiments).replace('style="', `style="background:url(medias/satellite.jpg) ${x}% ${bas}% / 1000% auto;`);
}
let suiteChoix = null;
function choisir(suite) {
  suiteChoix = suite;
  $('chercher').value = '';
  $('vignettes').innerHTML = [...VILLAGES].sort((a, b) => a.nom.localeCompare(b.nom, 'fr')).map((v) => {
    const x = parPriorite(etat(), enAttente(etat(), v.id).filter((y) => y.statut))[0];
    return `<button type="button" data-village="${v.id}">${vignette(v)}<b>${html(v.nom)}</b>${x ? `<span>${html(x.libelle)}</span>` : ''}</button>`;
  }).join('');
  $('aucun-village').hidden = true;
  $('vignettes').scrollTop = 0;
  $('choix').showModal();
  $('chercher').focus({preventScroll:true});
}
$('choisir').onclick = () => choisir((id) => { choisirVillage(id); carte?.montrerVillage(id); });
$('vignettes').onclick = (e) => { const b = e.target.closest('button'); if (b) { $('choix').close(); suiteChoix(b.dataset.village); } };
$('chercher').oninput = () => {
  const t = normaliser($('chercher').value);
  for (const b of $('vignettes').children) b.hidden = !normaliser(nomVillage(b.dataset.village)).includes(t);
  $('aucun-village').hidden = !!$('vignettes').querySelector('button:not([hidden])');
};
$('chercher').onkeydown = (e) => { if (e.key === 'Enter') { e.preventDefault(); $('vignettes').querySelector('button:not([hidden])')?.click(); } };
$('fermer-choix').onclick = () => $('choix').close();
$('choix').onclick = (e) => { if (e.target === $('choix')) $('choix').close(); };
$('clavier').innerHTML = [...'123456789*0#'].map((t) => `<button type="button" data-touche="${t}"${t === '*' ? ' aria-label="Étoile, revenir au début"' : t === '#' ? ' aria-label="Dièse"' : ''}>${t}</button>`).join('');
$('clavier').onclick = (e) => { const t = e.target.closest('button')?.dataset.touche; if (t) appuyer(t); };
$('decrocher').onclick = () => { vue.fin = null; vue.appel = creerAppel(vue.village, aConfirmer()); rendreTelephone(); direEtape(); if (!scenario.enCours) $('clavier').querySelector('.utile').focus({ preventScroll: true }); };
// Pendant un appel, les touches de l'ordinateur marchent aussi.
document.addEventListener('keydown', (e) => {
  if (vue.appel && /^[0-9*#]$/.test(e.key) && !e.ctrlKey && !e.metaKey && !/^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) appuyer(e.key);
});
$('raccrocher').onclick = () => { vue.appel = null; dire(''); rendreTelephone(); };
$('son').onchange = () => { if (vue.appel) direEtape(); else dire(''); };
$('mode-message').onsubmit = (e) => { e.preventDefault(); envoyerMessage(vue.appareil === 'whatsapp' ? 'WhatsApp' : 'SMS'); };
$('exemples').onclick = (e) => {
  const texte = e.target.closest('button')?.dataset.texte;
  if (!texte) return;
  if (vue.appareil === 'whatsapp') envoyerVocal(texte); else { $('texte').value = texte; envoyerMessage('SMS'); }
};
// En français, le micro écoute vraiment, avec le service vocal du navigateur. Dans les autres langues, un exemple part.
const Reconnaissance = window.SpeechRecognition ?? window.webkitSpeechRecognition;
function dicter() {
  if (vue.enregistre) return;
  const ecoute = new Reconnaissance(), repondre = (texte) => (vue.fils[vue.village + vue.appareil] ??= []).push(['mairie', texte]);
  let entendu = '';
  ecoute.lang = 'fr-FR';
  ecoute.onresult = (e) => { entendu = e.results[0][0].transcript; };
  ecoute.onerror = () => { repondre('Le micro n’a pas marché. Choisissez un exemple, ou écrivez.'); };
  ecoute.onend = () => { vue.enregistre = null; if (entendu) envoyerMessage('vocal WhatsApp', entendu); else rendreTelephone(); };
  vue.enregistre = 'parlez maintenant';
  rendreTelephone();
  ecoute.start();
}
$('vocal').onclick = (e) => {
  if (vue.langue === 'fr' && Reconnaissance && e.isTrusted) { dicter(); return; }
  const faits = (vue.fils[vue.village + vue.appareil] ?? []).map((x) => x[1]);
  envoyerVocal(PHRASES[vue.langue].find((x) => !faits.includes(x)) ?? PHRASES[vue.langue][0]);
};
$('onglets').onclick = (e) => { const o = e.target.closest('button')?.dataset.onglet; if (o) ouvrirOnglet(o); };
document.querySelector('.appareils').onclick = (e) => {
  const a = e.target.closest('button')?.dataset.appareil;
  if (a) { $('voir-mairie').hidden = true; vue.appareil = a; vue.appel = null; vue.fin = null; dire(''); rendreTelephone(); }
};
$('voir-mairie').onclick = () => montrer('mairie');
document.querySelector('.bascule').onclick = (e) => { const v = e.target.closest('button')?.dataset.vue; if (v) montrer(v); };
function ouvrirOnglet(o, priorite = 'tout') {
  Object.assign(vue, { onglet: o, priorite, fiche: null, semaine: 5 });
  clearInterval(defile);
  fermerDernier();
  rendreMairie();
  $('defilement').scrollTop = 0;
}
$('dernier').onclick = (e) => {
  if (e.target.closest('#classer-dernier')) {
    ouvrirOnglet('messages');
    montrer('mairie');
    $('contenu').querySelector('[name="nature"]')?.focus({ preventScroll: true });
  }
  if (e.target.closest('#fermer-dernier')) fermerDernier();
};
$('contenu').addEventListener('change', e => {
  if (e.target.id !== 'tri-suivi') return;
  ouvrirOnglet('commune', e.target.value);
  $('tri-suivi')?.focus({ preventScroll: true });
});
$('contenu').onclick = (e) => {
  const part = e.target.closest('button[data-onglet]');
  if (part) { ouvrirOnglet(part.dataset.onglet); return; }
  const b = e.target.closest('button[data-action]');
  if (!b) return;
  const { action, id, statut, village } = b.dataset;
  if (action === 'message') return ouvrirMessage(id);
  if (action === 'chercher-village') { choisir(voirVillage); return; }
  if (action === 'priorite') {
    ouvrirOnglet('commune', b.dataset.etat);
    $('tri-suivi')?.focus({ preventScroll: true });
    return;
  }
  if (action === 'jouer-semaines') { defiler(); return; }
  // La liste est redessinée : on rend le clavier à la même demande.
  const reprendre = () => $('contenu').querySelector(`button[data-id="${id}"], [data-cle="${id}"] ~ button`)?.focus({ preventScroll: true });
  // « Réparé » prend la place de « Transmettre » : un double appui annoncerait au village une réparation jamais faite.
  if (action === 'statut') {
    const t = etat().tickets.find(x => x.id === id);
    if (statut === 'a_confirmer' && !confirm(`${nomVillage(t?.village)}, ${t?.libelle}. Le village va être interrogé. La réparation est-elle vraiment faite ?`)) return;
    agir({ type: 'statut', id, statut }).then(reprendre);
  }
  else if (action === 'noter') noterReponse(id);
  else if (action === 'effacer') effacerMessage(id);
  else if (action === 'acte') agir({ type: 'acte', id }).then(reprendre);
  else if (action === 'rappeler') { Object.assign(vue, { appareil: 'appel', rappel: id }); choisirVillage(village); montrer('village'); $('decrocher').focus({ preventScroll: true }); }
  else if (action === 'voir') voirVillage(village);
  else if (action === 'question') demander(b.textContent);
  else if (action === 'tableau') telechargerTableau(etat());
  else if (action === 'imprimer') window.print();
};
// L'eau dans le temps : la carte s'allume et s'éteint semaine après semaine.
function voirSemaine(n) {
  vue.semaine = n;
  if ($('semaine')) { $('semaine').value = n; $('quelle-semaine').textContent = quelleSemaine(); }
  rendreCarte();
}
let defile = 0;
function defiler() {
  clearInterval(defile);
  voirSemaine(0);
  defile = setInterval(() => { if (vue.semaine >= 5 || vue.onglet !== 'eau') { clearInterval(defile); voirSemaine(5); } else voirSemaine(vue.semaine + 1); }, 1100);
}
$('contenu').oninput = (e) => { if (e.target.id === 'semaine') { clearInterval(defile); voirSemaine(Number(e.target.value)); } };
$('contenu').onsubmit = (e) => {
  e.preventDefault();
  const d = new FormData(e.target);
  if (e.target.id === 'form-question') demander(d.get('question'));
  else agir({ type: 'corriger', id: e.target.dataset.id, village: d.get('village'), nature: d.get('nature') });
};
function remettreAZero() {
  source.recommencer();
  Object.assign(vue, { onglet: 'commune', fiche: null, ferme: null, confirme: null, appel: null, fin: null, fils: {}, echange: null, dernierVu: null });
  $('pastille').hidden = true;
  $('voir-mairie').hidden = true;
  rendreTout();
}
$('recommencer').onclick = () => {
  if (confirm('Supprimer les messages et vocaux de cette démonstration dans ce navigateur ?')) remettreAZero();
};

scenario = creerScenario({
  montrer,
  precharger: (id) => carte?.precharger(id),
  preparer(village, { garder = false } = {}) {
    if (!garder) { plier('village', false); plier('panneau', false); vue.appareil = 'appel'; remettreAZero(); }
    choisirVillage(village);
  },
  dire(texte, avance) {
    $('sous-titre').hidden = !texte;
    $('sous-titre').firstElementChild.textContent = texte ?? '';
    $('sous-titre').style.setProperty('--avance', avance ?? 0);
    document.body.classList.toggle('en-demo', Boolean(texte));
  },
});
$('rejouer').onclick = () => scenario.lancer();
$('logo').onclick = () => { location.href = './'; };
// Si le visiteur touche à quelque chose, il prend la main : la démonstration s'arrête. Ses propres clics ne sont pas « isTrusted ».
for (const geste of ['click', 'input']) {
  document.querySelector('main').addEventListener(geste, (e) => { if (e.isTrusted && scenario.enCours && !e.target.closest('#rejouer')) scenario.arreter(); }, true);
}

const presse = (b, oui) => b.setAttribute('aria-pressed', String(oui));
$('outils').onclick = (e) => {
  const b = e.target.closest('button');
  if (b?.dataset.outil === 'plus') carte?.zoomer(1);
  else if (b?.dataset.outil === 'moins') carte?.zoomer(-1);
  else if (b?.dataset.outil === 'cadrer') { if (vue.fiche) voirVillage(null); else carte?.cadrer(); }
  else if (b?.dataset.outil === 'incliner') carte?.incliner();
  else if (b?.dataset.outil === 'chercher') choisir((id) => voirVillage(id));
  else if (b?.dataset.outil === 'seule') { const seule = b.getAttribute('aria-pressed') !== 'true'; plier('village', !simulation || seule); plier('panneau', seule); }
};

// Les panneaux se replient ensemble, et celui de la Mairie s'élargit en tirant son bord : la carte prend la place libre.
const plie = (cote) => document.body.classList.contains(`sans-${cote}`);
function plier(cote, oui) {
  if (plie(cote) === oui) return;
  document.body.classList.toggle(`sans-${cote}`, oui);
  $(cote).inert = oui;
  presse(document.querySelector('[data-outil="seule"]'), plie('village') && plie('panneau'));
  const seule = document.querySelector('[data-outil="seule"]');
  seule.title = oui ? 'Rouvrir le registre' : 'Agrandir la carte';
  seule.setAttribute('aria-label', seule.title);
  if (simulation) { vue.recadrer++; rendreCarte(); }
  else if (cote === 'panneau') {
    actualiserNavigation();
    actualiserAtlas();
  }
}
const bureau = () => document.body.classList.contains('bureau-mairie');
const elargir = (px) => {
  const largeurMax = innerWidth - (bureau() ? $('onglets').offsetWidth + 320 : 640);
  document.querySelector('main').style.setProperty('--panneau', `${Math.round(Math.max(340, Math.min(px, largeurMax)))}px`);
  placerGlisse();
};
new ResizeObserver(([entree]) => {
  const taille = Math.round(entree.contentRect.width);
  if (!taille) return;
  $('largeur').setAttribute('aria-valuenow', Math.min(100, Math.round(taille * 100 / innerWidth)));
  $('largeur').setAttribute('aria-valuetext', taille + ' pixels');
}).observe($('panneau'));
$('largeur').onpointerdown = (e) => {
  $('largeur').setPointerCapture(e.pointerId);
  document.body.classList.add('tire');
  $('largeur').onpointermove = (m) => elargir(bureau() ? m.clientX - $('panneau').offsetLeft : innerWidth - m.clientX);
  $('largeur').onpointerup = $('largeur').onpointercancel = () => { $('largeur').onpointermove = null; document.body.classList.remove('tire'); vue.recadrer++; rendreCarte(); };
};
$('largeur').onkeydown = (e) => { const d = { ArrowLeft: 30, ArrowRight: -30 }[e.key]; if (d) { elargir($('panneau').offsetWidth + (bureau() ? -d : d)); vue.recadrer++; rendreCarte(); } };
$('fonds').onclick = (e) => {
  const b = e.target.closest('button');
  if (!b) return;
  carte?.fond(b.dataset.fond);
  for (const x of $('fonds').querySelectorAll('[data-fond]')) presse(x, x === b);
};
addEventListener('resize', () => {
  placerGlisse();
});
document.addEventListener('keydown', e => {
  if (e.key !== 'Escape' || document.querySelector('dialog[open]') || simulation) return;
  if (plie('panneau')) plier('panneau',false);
  else if (vue.fiche) voirVillage(null);
  else carte?.cadrer();
});
for (const b of document.querySelectorAll('[data-icone]')) b.insertAdjacentHTML('afterbegin', icone(b.dataset.icone));
$('arreter').onclick = () => scenario.arreter();

if (source.serveur) {
  $('mode').textContent = source.ia ? 'Connecté au serveur, tri par IA. ' : 'Connecté au serveur, tri par règles. ';

  source.surConnexion = (ok) => {
    $('nature-vue').textContent = ok ? (jury ? 'Séance du jury' : 'Connecté') : 'Hors ligne';
    $('nature-vue').classList.toggle('hors-ligne', !ok);
  };
  source.surConnexion(true);
  $('note-mode').hidden = true;
  $('recommencer').hidden = true;
}
// Quand le serveur reçoit un SMS, on rafraîchit sans effacer ce que l'agent est en train de remplir.
let dernierRecu = etat().messages[0]?.id;
source.surChangement = () => {
  const message = etat().messages[0];
  const nouveau = message?.id !== dernierRecu;
  if (nouveau) {
    dernierRecu = message?.id;
    vue.confirme = null;
    if (!$('contenu').contains(document.activeElement)) $('defilement').scrollTop = 0;
  }
  rendreDernier();
  if (simulation && !vue.appel) rendreTelephone();
  rendreMairie();
  const id = message?.fiche.village;
  if (nouveau && id && parId[id] && document.body.dataset.mode === 'essai') {
    if (!carte) villageEnAttente = id;
    else { carte.montrerVillage(id); carte.onde(id, false); }
  }
};
// Un carreau de photo n'apparaît qu'une fois complet. S'il se perd en route, on le redemande.
document.addEventListener('load', (e) => { if (e.target.matches?.('.vue img')) e.target.classList.add('la'); }, true);
document.addEventListener('error', ({ target: i }) => {
  if (!i.matches?.('.vue img') || i.dataset.essais > 2) return;
  i.dataset.essais = Number(i.dataset.essais ?? 0) + 1;
  setTimeout(() => { i.src = `${i.src.split('?')[0]}?${i.dataset.essais}`; }, 1500 * i.dataset.essais);
}, true);
if (simulation) {
  montrer('village');
} else {
  document.body.dataset.deepseek = source.deepseek ? 'oui' : 'non';
  $('entete-carte').hidden = false;
  $('village').inert = true;
}
rendreTout();
if (!simulation) {
  const actions = { etat, ouvrirOnglet, voirVillage, demander };
  installerConsole(actions);
  installerOral(actions);
}
document.querySelector('main').inert = false;
document.body.classList.add('pret');
window.dispatchEvent(new Event('woote-pret'));

// Le premier rendu du registre précède le chargement et la compilation de MapLibre.
// On applique l'état courant à l'arrivée du moteur, y compris une fiche déjà ouverte.
async function ouvrirCarte() {
  const atlas = document.querySelector('.atlas');
  const indication = atlas.querySelector('.etat-carte');
  try {
    carte = await creerCarte($('carte'), {
      surChoix: voirVillage, marges,
      surDeplacement: oui => document.body.classList.toggle('deplacee',oui),
    });
    rendreCarte();
    carte.survoler(false);
    if (villageEnAttente && !vue.fiche) {
      carte.montrerVillage(villageEnAttente);
      carte.onde(villageEnAttente);
    }
    indication.hidden = true;
    atlas.setAttribute('aria-busy','false');
  } catch (erreur) {
    indication.textContent = 'Carte indisponible. Le registre reste accessible.';
    console.error('Chargement de la carte', erreur);
  }
}
// Tant que la liste occupe l'écran, le téléphone n'a besoin que de l'aperçu.
let ouvertureAtlas;
function actualiserAtlas() {
  const visible = simulation || !mobile.matches || plie('panneau');
  document.querySelector('.atlas').inert = !visible;
  if (visible) ouvertureAtlas ??= ouvrirCarte();
}
mobile.addEventListener('change', actualiserAtlas);
requestAnimationFrame(actualiserAtlas);
