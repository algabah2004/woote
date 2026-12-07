// L'interface : le téléphone du chef de village à gauche, l'écran de la Mairie à droite.
import { VILLAGES, nomVillage, parId } from './villages.js';
import { DOMAINES } from './tri.js';
import { STATUTS, TYPES, actesADeclarer, chiffres, enAlerte, enAttente, joursCetteSemaine, parPriorite, ticketsOuverts } from './registre.js';
import { creerAppel } from './appel.js';
import { EXEMPLES } from './assistant.js';
import { creerCarte } from './carte.js';
import { dessinBidon, semaine } from './bidon.js';
import { pictogramme } from './pictos.js';
import { creerScenario } from './scenario.js';
import { ouvrirSource } from './source.js';

const $ = (id) => document.getElementById(id);
const html = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const pluriel = (n, mot) => `${n} ${mot}${n > 1 ? 's' : ''}`;
const ONGLETS = { commune: 'Toute la commune', eau: 'Eau', pannes: 'Pistes et équipements', etatcivil: 'État civil', messages: 'Messages', assistant: 'Bilan et questions' };
const AVEC_CARTE = ['commune', 'eau', 'pannes', 'etatcivil'];
const MESSAGES = ['ndox amul ñetti fan', 'le toit de l’école est cassé', 'naissance d’une fille ce matin', 'bonjour, rappelez-moi'];
const URGENCES = { haute: 'urgence haute', moyenne: 'urgence moyenne', basse: 'urgence basse', aucune: 'rien à traiter' };

const source = await ouvrirSource();
// « fiche » est le village ouvert sur la carte ; « village » est celui du téléphone.
const vue = { village: 'lohene', onglet: 'commune', fiche: null, appareil: 'appel', appel: null, fin: null, fils: {}, echange: null, dernierVu: null, neuf: null };
const etat = () => source.etat;

function depuis(t) {
  const h = Math.floor((Date.now() - t) / 3_600_000);
  if (h < 1) return 'à l’instant';
  return h < 24 ? `il y a ${h} h` : `il y a ${pluriel(Math.floor(h / 24), 'jour')}`;
}

/* ---------- Au village ---------- */

const aConfirmer = () => {
  const l = etat().tickets.filter((t) => t.village === vue.village && t.statut === 'a_confirmer');
  return l.find((t) => t.id === vue.rappel) ?? l[0] ?? null; // d'abord le ticket pour lequel la Mairie rappelle
};

function rendreTelephone() {
  const message = vue.appareil === 'message';
  $('mode-appel').hidden = message;
  $('mode-message').hidden = !message;
  for (const b of document.querySelectorAll('[data-appareil]')) b.setAttribute('aria-pressed', String(b.dataset.appareil === vue.appareil));
  if (message) {
    const fil = vue.fils[vue.village] ?? [];
    $('ecran').innerHTML = `<p class="qui">Messages avec la Mairie</p>${fil.length
      ? fil.map(([qui, texte]) => `<p class="bulle ${qui}">${html(texte)}</p>`).join('')
      : '<p>Écrivez comme vous parlez, ou essayez un exemple ci-dessous.</p>'}`;
    $('ecran').scrollTop = $('ecran').scrollHeight;
    return;
  }

  let contenu;
  let utiles = [];
  if (vue.appel) {
    const e = vue.appel.ecran();
    const choix = e.choix
      ? Object.entries(e.choix).map(([n, [libelle]]) => `<li><b>${n}</b>${html(libelle)}</li>`).join('')
      : `<li>Appuyez sur un chiffre, de ${e.nombre[0]} à ${e.nombre[1]}</li>`;
    utiles = e.choix ? Object.keys(e.choix) : Array.from({ length: e.nombre[1] - e.nombre[0] + 1 }, (_, i) => String(i + e.nombre[0]));
    contenu = `${e.wolof ? `<p class="gros" lang="wo">${html(e.wolof)}</p>` : ''}<p>${html(e.texte)}</p><ul>${choix}</ul>`;
  } else if (vue.fin) {
    contenu = `<p class="qui">Appel terminé</p><p>${html(vue.fin)}</p>`;
  } else {
    contenu = `<p class="gros">La Mairie vous appelle</p><p>${aConfirmer() ? 'Elle veut savoir si la réparation est bien faite.' : 'C’est l’appel de la semaine. Décrochez pour donner des nouvelles du village.'}</p>`;
  }
  $('ecran').innerHTML = contenu;
  $('telephone').classList.toggle('sonne', !vue.appel && !vue.fin);
  $('decrocher').disabled = Boolean(vue.appel);
  $('decrocher').textContent = vue.fin ? 'Nouvel appel' : 'Décrocher';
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
  vue.appel = null;
  vue.fin = null;
  dire('');
  $('choix-village').value = id;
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

async function envoyerMessage(canal) {
  const texte = $('texte').value.trim();
  if (!texte) { $('texte').focus(); return; }
  if (vue.envoi) return; // double clic
  vue.envoi = true;
  const village = vue.village;
  const fil = (vue.fils[village] ??= []);
  const r = await agir({ type: 'message', canal, texte, village });
  vue.envoi = false;
  fil.push(['moi', texte], ['mairie', r ? r.reponse : 'Le message n’est pas parti. Réessayez.']);
  if (r) $('texte').value = '';
  rendreTelephone();
}

function noterDansLeFil(texte) {
  (vue.fils[vue.village] ??= []).push(['mairie', texte]);
  rendreTelephone();
}

function preparerDictee() {
  const Reconnaissance = window.SpeechRecognition ?? window.webkitSpeechRecognition;
  if (!Reconnaissance) return;
  const bouton = $('dicter');
  let ecoute = null;
  bouton.hidden = false;
  bouton.onclick = () => {
    if (ecoute) { ecoute.stop(); return; }
    ecoute = new Reconnaissance();
    ecoute.lang = 'fr-FR';
    ecoute.onresult = (e) => {
      $('texte').value = e.results[0][0].transcript;
      envoyerMessage('message vocal');
    };
    ecoute.onerror = () => noterDansLeFil('La dictée n’a pas marché. Vérifiez le micro, ou écrivez le message.');
    ecoute.onend = () => { ecoute = null; bouton.textContent = 'Dicter'; };
    bouton.textContent = 'J’écoute…';
    noterDansLeFil('Parlez en français. La dictée utilise le service vocal de votre navigateur.');
    ecoute.start();
  };
}

/* ---------- À la Mairie ---------- */

async function agir(action) {
  try {
    const r = await source.agir(action);
    vue.neuf = (r.ticket ?? r.acte)?.id ?? null;
    if (r.reponse) Object.assign(vue, { onglet: 'commune', fiche: null, confirme: r.message ? null : r.ticket });
    rendreTout();
    vue.neuf = null;
    if (r.reponse) {
      montrerNouveau();
      if (action.type !== 'corriger') relier(r.ticket?.village ?? r.message?.fiche.village);
      $('voir-mairie').hidden = false;
    }
    return r;
  } catch (e) {
    signalerErreur(e.message);
    return null;
  }
}

// Sur grand écran, la liste défile seule jusqu'à la nouvelle demande, sans bouger la page.
function montrerNouveau() {
  const c = $('contenu'), li = c.querySelector('.neuf');
  c.scrollTop = li ? li.getBoundingClientRect().top - c.getBoundingClientRect().top + c.scrollTop - c.clientHeight / 3 : 0;
}

// Montre le trajet de l'information : un trait part du téléphone et arrive au village sur la carte.
function relier(village) {
  const cible = village && carte.position(village);
  const depart = $('ecran').getBoundingClientRect();
  if (!cible || !depart.width || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  document.querySelector('.fil')?.remove();
  const [x1, y1, x2, y2] = [depart.right, depart.top + depart.height / 2, ...cible];
  document.body.insertAdjacentHTML('beforeend', `<svg class="fil" aria-hidden="true"><path pathLength="1" d="M${x1} ${y1}C${x1 + (x2 - x1) * 0.45} ${y1 - 130} ${x1 + (x2 - x1) * 0.7} ${y2 - 110} ${x2} ${y2}"/><circle cx="${x2}" cy="${y2}" r="24" opacity="0"/></svg>`);
  const svg = document.querySelector('.fil');
  svg.querySelector('path').animate(
    [{ strokeDasharray: '0 2', strokeDashoffset: 0 }, { strokeDasharray: '.35 2', offset: 0.4 }, { strokeDasharray: '.35 2', strokeDashoffset: -1 }],
    { duration: 950, easing: 'ease-in-out', fill: 'both' },
  );
  svg.querySelector('circle').animate([{ r: 8, opacity: 1 }, { r: 44, opacity: 0 }], { duration: 800, delay: 600 }).finished.then(() => svg.remove(), () => {});
}

function signalerErreur(texte) {
  $('contenu').querySelector('.erreur')?.remove();
  $('contenu').insertAdjacentHTML('afterbegin', `<p class="erreur" role="alert">${html(texte)}</p>`);
}

function rendreDernier() {
  const zone = $('dernier');
  const m = etat().messages[0];
  const c = vue.confirme;
  if (c) {
    zone.hidden = false;
    zone.className = 'dernier';
    zone.innerHTML = `<div><h3>Le village répond</h3><p class="fort">${c.statut === 'clos' ? 'Oui, c’est réglé' : 'Non, ça continue'}</p></div>
      <div><h3>${html(nomVillage(c.village))}</h3><p class="fort">${html(c.libelle)} : ticket ${c.id} ${c.statut === 'clos' ? 'fermé' : 'rouvert'}</p></div>
      <p class="apres">Seul le village peut fermer un ticket.</p><button type="button" class="lien" id="fermer-dernier">Fermer</button>`;
    void zone.offsetWidth;
    zone.classList.add('arrive');
    vue.dernierVu = null;
    return;
  }
  // Les messages de départ sont fictifs et déjà traités : on n'affiche que les nouveaux.
  zone.hidden = !m || m.quand < source.debut || m.id === vue.ferme;
  if (zone.hidden) { vue.dernierVu = null; return; }
  const cle = `${m.id} ${m.suite} ${m.aVerifier}`;
  if (vue.dernierVu === cle) return;
  vue.dernierVu = cle;
  const f = m.fiche;
  const titre = m.aVerifier ? 'Woote n’a pas compris' : { touches: 'La Mairie voit', agent: 'Un agent a classé' }[f.methode] ?? 'Woote a compris';
  const details = [DOMAINES[f.domaine]];
  if (f.jours !== null && !['barometre', 'eau_ok'].includes(f.type)) details.push(f.jours ? `depuis ${pluriel(f.jours, 'jour')}` : 'aujourd’hui');
  if (f.domaine === 'etatcivil') details.push(`à déclarer avant le ${jourMois(etat().etatcivil.find((a) => a.id === m.suite)?.rappelAvant)}`);
  else details.push(`<span class="${f.urgence === 'haute' ? 'haute' : ''}">${URGENCES[f.urgence]}</span>`);
  const comment = { touches: '', agent: '', ia: ' Lu par l’IA.' }[f.methode] ?? ` Mots reconnus : ${html(f.indices.join(', '))}.`;
  const suite = /^[EPC]-/.test(m.suite) ? `${m.suite.startsWith('C') ? 'Déclaration' : 'Ticket'} ${m.suite}` : 'Enregistré';
  zone.className = 'dernier';
  zone.innerHTML = `<div><h3>Reçu par ${html(m.canal)}</h3><p class="fort">${html(f.texte)}</p></div>
    <div><h3>${titre}</h3><p class="fort">${html(nomVillage(f.village))} : ${m.aVerifier ? 'un agent va lire ce message' : html(f.libelle.toLowerCase())}</p><small>${m.aVerifier ? 'Dans le doute, Woote ne devine pas.' : `${details.join(', ')}.${comment}`}</small></div>
    <p class="apres">${m.aVerifier ? '<button type="button" id="classer-dernier">Classer ce message</button>' : `<b>${suite}.</b>`}</p><button type="button" class="lien" id="fermer-dernier">Fermer</button>`;
  void zone.offsetWidth;
  zone.classList.add('arrive');
  if ($('contenu').closest('main').dataset.vue === 'village') $('pastille').hidden = false;
}

const lienVillage = (id) => `<button type="button" class="lien" data-action="voir" data-village="${id}">${html(nomVillage(id))}</button>`;
const signe = (x) => (x.domaine === 'eau'
  ? `<svg class="signe-liste bidon-liste" viewBox="-1 -1 42 50" aria-hidden="true">${dessinBidon(joursCetteSemaine(etat(), x.village))}</svg>`
  : `<span class="signe-liste${x.urgence === 'haute' ? ' haute' : ''}">${pictogramme(x.type)}</span>`);

function ligneTicket(t) {
  const bouton = {
    ouvert: `<button type="button" data-action="statut" data-id="${t.id}" data-statut="transmis">${t.domaine === 'eau' ? 'Transmettre à l’opérateur' : 'Transmettre au service'}</button>`,
    transmis: `<button type="button" data-action="statut" data-id="${t.id}" data-statut="a_confirmer">Réparation faite</button>`,
    a_confirmer: `<button type="button" data-action="rappeler" data-id="${t.id}" data-village="${t.village}">Rappeler le village</button>`,
    clos: '',
  }[t.statut];
  const infos = [t.id, depuis(t.ouvertLe)];
  if (t.signalements > 1) infos.push(`signalé ${t.signalements} fois`);
  return `<li data-village="${t.village}"${vue.neuf === t.id ? ' class="neuf"' : ''}>${signe(t)}<div>${vue.fiche ? '' : `<h4>${lienVillage(t.village)}</h4>`}<p><span class="${t.urgence === 'haute' ? 'haute' : ''}">${html(t.libelle)}</span>${t.jours ? `, ${pluriel(t.jours, 'jour')}` : ''}</p><p>${infos.join(', ')}</p></div>
    <div class="suite"><span class="statut ${t.statut}">${STATUTS[t.statut]}</span></div>
    <div class="pied"><details data-cle="${t.id}"><summary>Historique</summary><ol>${t.suivi.map((x) => `<li>${html(x.quoi)}, ${depuis(x.quand)}</li>`).join('')}</ol></details>${bouton}</div></li>`;
}

const liste = (elements, vide) => (elements.length ? `<ul class="tickets">${elements.join('')}</ul>` : `<p class="vide-liste">${vide}</p>`);

const jourMois = (t) => new Date(t).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' });
const ligneActe = (a) => `<li data-village="${a.village}"${vue.neuf === a.id ? ' class="neuf"' : ''}>${signe(a)}<div>${vue.fiche ? '' : `<h4>${lienVillage(a.village)}</h4>`}<p>${html(a.libelle)}</p><p>${a.id}, ${a.statut === 'declare' ? depuis(a.recuLe) : `avant le ${jourMois(a.rappelAvant)}`}</p></div>
  <div class="suite"><span class="statut">${a.statut === 'declare' ? 'Déclaré à la Mairie' : 'À déclarer'}</span></div>
  ${a.statut === 'declare' ? '' : `<div class="pied"><span></span><button type="button" data-action="acte" data-id="${a.id}">Déclaration faite</button></div>`}</li>`;

// La fiche d'un village, ouverte depuis la carte : ce qu'il a demandé, et son eau sur six semaines.
function ficheVillage(id) {
  const v = parId[id];
  const tickets = parPriorite(etat(), ticketsOuverts(etat()).filter((t) => t.village === id));
  const actes = actesADeclarer(etat()).filter((a) => a.village === id);
  const semaines = etat().villages[id].semaines;
  const quand = ['il y a 5 sem.', '', '', '', '', 'cette sem.'];
  return `<button type="button" class="lien retour" data-action="voir" data-village="">Revenir à toute la commune</button>
    <div class="bilan"><h3>${html(v.nom)}</h3><p>Environ ${v.batiments.toLocaleString('fr-FR')} bâtiments repérés par satellite à moins de 800 m.</p>
    <button type="button" class="appeler" data-action="rappeler" data-village="${id}">Appeler ce village</button></div>
    <h4 class="sous">Jours d’eau par semaine</h4>
    <ol class="histoire">${semaines.map((j, i) => `<li><svg viewBox="-1 -1 42 50" aria-hidden="true">${dessinBidon(j)}</svg><b>${j ?? '?'}</b><small>${quand[i]}</small></li>`).join('')}</ol>
    <h4 class="sous">Demandes en cours</h4>${liste([...tickets.map(ligneTicket), ...actes.map(ligneActe)], 'Rien en attente dans ce village.')}`;
}

const VUES = {
  commune() {
    const c = chiffres(etat());
    const tickets = parPriorite(etat(), ticketsOuverts(etat()));
    const part = (onglet, dessin, n, texte) => `<button type="button" data-onglet="${onglet}">${dessin}<b>${n}</b><span>${texte}</span></button>`;
    return `<div class="bilan"><h3>${c.attendent ? `${pluriel(c.attendent, 'village')} attend${c.attendent > 1 ? 'ent' : ''} la Mairie.` : 'Aucun village n’attend la Mairie.'}</h3></div>
      <div class="parts">${part('eau', `<svg class="picto" viewBox="-1 -1 42 50" aria-hidden="true">${dessinBidon(4)}</svg>`, c.ouvertsEau, 'eau')}${part('pannes', pictogramme('piste'), c.pannes, 'pistes et équipements')}${part('etatcivil', pictogramme('naissance'), c.actes, 'état civil')}</div>
      <h4 class="sous">À traiter en premier</h4>${liste([...tickets.map(ligneTicket), ...actesADeclarer(etat()).map(ligneActe)], 'Aucune demande en cours.')}`;
  },
  eau() {
    const c = chiffres(etat());
    const bilan = c.alertes === 0 ? 'Aucun village en alerte sur l’eau.' : c.alertes === 1 ? 'Un village est en alerte sur l’eau.' : `${c.alertes} villages sont en alerte sur l’eau.`;
    const delai = c.delai === null ? '' : ` Il faut en moyenne ${c.delai.toLocaleString('fr-FR', { maximumFractionDigits: 1 })} jours entre le premier appel et la confirmation du village.`;
    return `<div class="bilan"><h3>${bilan}</h3><p>${c.reponses} villages sur ${c.suivis} ont répondu cette semaine.${delai}</p></div>
      <h4 class="sous">À traiter en premier</h4>${liste(parPriorite(etat(), ticketsOuverts(etat(), 'eau')).map((t) => ligneTicket(t).replace('<div class="suite">', `<div class="suite">${semaine(joursCetteSemaine(etat(), t.village))}`)), 'Aucun problème d’eau en cours.')}`;
  },
  pannes() {
    const tickets = parPriorite(etat(), ticketsOuverts(etat(), 'pannes'));
    return `<div class="bilan"><h3>${tickets.length ? `${pluriel(tickets.length, 'équipement')} à réparer.` : 'Aucune panne en cours.'}</h3><p>Pistes, écoles, postes de santé, éclairage : le village signale, la Mairie transmet, le village confirme.</p></div>${liste(tickets.map(ligneTicket), 'Aucune panne en cours.')}`;
  },
  etatcivil() {
    const n = actesADeclarer(etat()).length;
    return `<div class="bilan"><h3>${n ? `${pluriel(n, 'acte')} à déclarer.` : 'Tous les actes sont déclarés.'}</h3><p>L’appel du chef de village prévient la Mairie. La déclaration officielle se fait toujours au guichet.</p></div>${liste(etat().etatcivil.map(ligneActe), 'Aucune annonce.')}`;
  },
  messages() {
    const options = (paires, choisi) => paires.map(([v, l]) => `<option value="${v}"${v === choisi ? ' selected' : ''}>${html(l)}</option>`).join('');
    const tous = [...etat().messages].sort((a, b) => Number(b.aVerifier) - Number(a.aVerifier)).slice(0, 60);
    const lignes = tous.map((m) => `<li><div><h4>${html(m.fiche.texte)}</h4><p>${html(nomVillage(m.fiche.village))}, par ${html(m.canal)}, ${depuis(m.quand)}${m.aVerifier || m.fiche.texte === m.fiche.libelle || m.fiche.type === 'barometre' ? '' : `<br>Compris : ${html(m.fiche.libelle.toLowerCase())}`}</p></div>
      <div class="suite"><span class="${m.aVerifier ? 'haute' : ''}">${m.aVerifier ? 'À classer' : html(m.suite)}</span></div>
      ${m.aVerifier ? `<form class="classer" data-id="${m.id}"><select name="village" aria-label="Village" required><option value="">Village…</option>${options(VILLAGES.map((v) => [v.id, v.nom]), m.fiche.village)}</select><select name="nature" aria-label="Type de message" required><option value="">Type…</option>${options(Object.entries(TYPES).map(([k, [, l]]) => [k, l]))}</select><button type="submit">Classer</button></form>` : ''}</li>`);
    return `<div class="etroite"><h3 class="sous">Messages reçus</h3><p class="intro">Quand Woote ne comprend pas un message, il ne devine pas : un agent le classe ici.</p>${liste(lignes, 'Aucun message.')}</div>`;
  },
  assistant() {
    const e = vue.echange;
    const note = e?.note && `<div class="note"><h3>${html(e.note.titre)}</h3><p>Commune de Ndiédieng, ${html(e.note.date)}${source.serveur ? '' : '. Données de démonstration.'}</p>${e.note.sections.map(([t, l]) => `<h4>${html(t)}</h4><ul>${l.map((x) => `<li>${html(x)}</li>`).join('')}</ul>`).join('')}<button type="button" data-action="imprimer">Imprimer la note</button></div>`;
    return `<div class="assistant"><form id="form-question"><input type="text" name="question" maxlength="300" aria-label="Votre question" placeholder="Posez une question sur la commune" required><button type="submit">Demander</button></form>
      <div class="exemples">${EXEMPLES.map((x) => `<button type="button" data-action="question">${html(x)}</button>`).join('')}</div>
      ${e ? `<div class="reponse" aria-live="polite"><p class="question">${html(e.question)}</p><p class="texte">${html(e.texte)}</p>${e.liste?.length ? `<ul>${e.liste.map((x) => `<li>${html(x)}</li>`).join('')}</ul>` : ''}${note || ''}</div>` : ''}</div>`;
  },
};

const LEGENDES = {
  eau: () => [[7, '7 jours d’eau sur 7'], [2, '2 jours'], [null, 'Pas de réponse']].map(([j, t]) => `<span><svg viewBox="-1 -1 42 50" aria-hidden="true">${dessinBidon(j)}</svg>${t}</span>`).join(''),
  commune: () => `<span><svg viewBox="-1 -1 42 50" aria-hidden="true">${dessinBidon(4)}</svg>Eau</span>${[['piste', 'Piste'], ['ecole', 'École'], ['sante', 'Santé'], ['lumiere', 'Éclairage'], ['naissance', 'Naissance'], ['deces', 'Décès']].map(([p, t]) => `<span>${pictogramme(p)}${t}</span>`).join('')}<span><i class="cadre-urgent"></i>Urgent</span>`,
};

const carte = creerCarte($('carte'), { surChoix: voirVillage });

function rendreCarte() {
  const mode = vue.onglet === 'eau' ? 'eau' : 'commune';
  $('plan').hidden = !AVEC_CARTE.includes(vue.onglet);
  if ($('plan').hidden) return;
  $('legende').innerHTML = LEGENDES[mode]();
  const domaine = { pannes: 'pannes', etatcivil: 'etatcivil' }[vue.onglet];
  carte.montrer({
    mode,
    zoom: vue.fiche,
    choisi: vue.fiche ?? vue.village,
    reserve: $('dernier').hidden || getComputedStyle($('dernier')).position !== 'absolute' ? 0 : $('dernier').offsetHeight + 8,
    alerte: (id) => enAlerte(etat(), id) || (mode !== 'eau' && enAttente(etat(), id).some((x) => x.urgence === 'haute')),
    jours: (id) => joursCetteSemaine(etat(), id),
    attente: (id) => enAttente(etat(), id).filter((x) => !domaine || x.domaine === domaine),
  });
}

function fermerDernier() {
  Object.assign(vue, { ferme: etat().messages[0]?.id, confirme: null });
  rendreDernier();
}

function voirVillage(id) {
  if (!id && !vue.fiche) return;
  vue.fiche = id || null;
  if (id) fermerDernier();
  rendreMairie();
  $('contenu').scrollTop = 0;
}

function rendreMairie() {
  const aClasser = etat().messages.filter((m) => m.aVerifier).length;
  $('onglets').innerHTML = Object.entries(ONGLETS).map(([k, l]) =>
    `<button type="button" data-onglet="${k}"${vue.onglet === k ? ' aria-current="page"' : ''}>${l}${k === 'messages' && aClasser ? ` (${aClasser} à classer)` : ''}</button>`).join('');
  // Ce que l'agent est en train de remplir est gardé.
  const cleForm = (f) => f.dataset.id ?? f.id;
  const saisies = new Map([...$('contenu').querySelectorAll('form')].map((f) => [cleForm(f), [...f.elements].map((x) => x.value)]));
  const actifAvant = $('contenu').contains(document.activeElement) && document.activeElement.form ? [cleForm(document.activeElement.form), document.activeElement.name] : null;
  const ouverts = [...$('contenu').querySelectorAll('details[open]')].map((d) => d.dataset.cle);
  $('contenu').innerHTML = vue.fiche ? ficheVillage(vue.fiche) : VUES[vue.onglet]();
  for (const d of $('contenu').querySelectorAll('details')) d.open = ouverts.includes(d.dataset.cle);
  for (const f of $('contenu').querySelectorAll('form')) {
    saisies.get(cleForm(f))?.forEach((v, i) => { if (f.elements[i].name) f.elements[i].value = v; });
    if (actifAvant?.[0] === cleForm(f)) f.elements[actifAvant[1]]?.focus({ preventScroll: true });
  }
  const actif = $('onglets').querySelector('[aria-current]');
  $('onglets').scrollLeft = actif.offsetLeft - $('onglets').offsetLeft - 20; // sur un téléphone, les onglets défilent
  rendreCarte();
}

function rendreTout() {
  rendreTelephone();
  rendreDernier();
  rendreMairie();
}

function montrer(cote) {
  document.querySelector('main').dataset.vue = cote;
  for (const b of document.querySelectorAll('.bascule button')) b.setAttribute('aria-pressed', String(b.dataset.vue === cote));
  if (cote === 'mairie') { $('pastille').hidden = true; rendreCarte(); }
}

async function demander(question) {
  try {
    vue.echange = { question, ...(await source.demander(question)) };
    rendreMairie();
  } catch (e) {
    signalerErreur(e.message);
  }
}

/* ---------- Événements ---------- */

$('choix-village').innerHTML = [...VILLAGES].sort((a, b) => a.nom.localeCompare(b.nom, 'fr')).map((v) => `<option value="${v.id}">${html(v.nom)}</option>`).join('');
$('choix-village').value = vue.village;
$('choix-village').onchange = (e) => choisirVillage(e.target.value);
$('clavier').innerHTML = [...'123456789*0#'].map((t) => `<button type="button" data-touche="${t}"${t === '*' ? ' aria-label="Étoile, revenir au début"' : t === '#' ? ' aria-label="Dièse"' : ''}>${t}</button>`).join('');
$('clavier').onclick = (e) => { const t = e.target.closest('button')?.dataset.touche; if (t) appuyer(t); };
$('decrocher').onclick = () => { vue.fin = null; vue.appel = creerAppel(vue.village, aConfirmer()); rendreTelephone(); direEtape(); if (!scenario.enCours) $('clavier').querySelector('.utile').focus({ preventScroll: true }); };
// Pendant un appel, les touches de l'ordinateur marchent aussi.
document.addEventListener('keydown', (e) => {
  if (vue.appel && /^[0-9*#]$/.test(e.key) && !e.ctrlKey && !e.metaKey && !/^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) appuyer(e.key);
});
$('raccrocher').onclick = () => { vue.appel = null; dire(''); rendreTelephone(); };
$('son').onchange = () => { if (vue.appel) direEtape(); else dire(''); };
$('mode-message').onsubmit = (e) => { e.preventDefault(); envoyerMessage('SMS'); };
$('exemples').innerHTML = MESSAGES.map((m) => `<button type="button">${html(m)}</button>`).join('');
$('exemples').onclick = (e) => { if (e.target.tagName === 'BUTTON') { $('texte').value = e.target.textContent; envoyerMessage('SMS'); } };
$('onglets').onclick = (e) => { const o = e.target.closest('button')?.dataset.onglet; if (o) ouvrirOnglet(o); };
document.querySelector('.appareils').onclick = (e) => {
  const a = e.target.closest('button')?.dataset.appareil;
  if (a) { vue.appareil = a; vue.appel = null; vue.fin = null; dire(''); rendreTelephone(); }
};
$('voir-mairie').onclick = () => { montrer('mairie'); window.scrollTo(0, 0); };
document.querySelector('.bascule').onclick = (e) => { const v = e.target.closest('button')?.dataset.vue; if (v) montrer(v); };
function ouvrirOnglet(o) {
  Object.assign(vue, { onglet: o, fiche: null });
  rendreMairie();
  $('contenu').scrollTop = 0;
  $('onglets').querySelector('[aria-current]').focus({ preventScroll: true });
}
$('dernier').onclick = (e) => {
  if (e.target.id === 'classer-dernier') ouvrirOnglet('messages');
  if (e.target.id === 'fermer-dernier') { fermerDernier(); rendreCarte(); }
};
$('contenu').onclick = (e) => {
  const part = e.target.closest('button[data-onglet]');
  if (part) { ouvrirOnglet(part.dataset.onglet); return; }
  const b = e.target.closest('button[data-action]');
  if (!b) return;
  const { action, id, statut, village } = b.dataset;
  // La liste est redessinée : on rend le clavier à la même demande.
  const reprendre = () => $('contenu').querySelector(`button[data-id="${id}"], [data-cle="${id}"] ~ button`)?.focus({ preventScroll: true });
  if (action === 'statut') agir({ type: 'statut', id, statut }).then(reprendre);
  else if (action === 'acte') agir({ type: 'acte', id }).then(reprendre);
  else if (action === 'rappeler') { Object.assign(vue, { appareil: 'appel', rappel: id }); choisirVillage(village); montrer('village'); $('decrocher').focus({ preventScroll: true }); if (!scenario.enCours) $('telephone').scrollIntoView({ block: 'nearest' }); }
  else if (action === 'voir') voirVillage(village);
  else if (action === 'question') demander(b.textContent);
  else if (action === 'imprimer') window.print();
};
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
$('recommencer').onclick = remettreAZero;

const scenario = creerScenario({
  // Sur un téléphone, un seul côté est visible : la page suit l'histoire.
  montrer(cote) {
    montrer(cote);
    if (innerWidth <= 900) $(cote === 'village' ? 'telephone' : 'plan').scrollIntoView({ block: 'start' });
  },
  preparer(village, { garder = false } = {}) {
    if (!garder) { vue.appareil = 'appel'; remettreAZero(); window.scrollTo(0, 0); }
    choisirVillage(village);
  },
  dire(texte) {
    $('sous-titre').hidden = !texte;
    $('sous-titre').firstElementChild.textContent = texte ?? '';
    $('jouer').disabled = Boolean(texte);
  },
});
$('jouer').onclick = () => scenario.lancer();
$('jouer').disabled = false; // avant la fin du chargement, un clic serait perdu
// Si le visiteur touche à quelque chose, il prend la main : la démonstration s'arrête. Ses propres clics ne sont pas « isTrusted ».
for (const geste of ['click', 'input']) {
  document.querySelector('main').addEventListener(geste, (e) => { if (e.isTrusted && scenario.enCours && !e.target.closest('#jouer')) scenario.arreter(); }, true);
}
$('arreter').onclick = () => scenario.arreter();

if (source.serveur) {
  $('mode').textContent = source.ia ? 'Connecté au serveur, tri par IA. ' : 'Connecté au serveur, tri par règles. ';
  $('mode').textContent += 'Le téléphone à gauche est simulé, mais ses réponses sont enregistrées.';
  $('pied-mode').textContent = 'Si la passerelle SMS ou WhatsApp est branchée, les messages s’affichent ici automatiquement.';
  $('recommencer').hidden = true;
  $('jouer').hidden = true;
  document.querySelector('.projet').hidden = true;
}
// Quand le serveur reçoit un SMS, on rafraîchit sans effacer ce que l'agent est en train de remplir.
let dernierRecu = etat().messages[0]?.id;
source.surChangement = () => {
  if (etat().messages[0]?.id !== dernierRecu) { dernierRecu = etat().messages[0]?.id; vue.confirme = null; }
  rendreDernier();
  if (!vue.appel) rendreTelephone();
  rendreMairie();
};
preparerDictee();
rendreTout();
if (!source.serveur) import('./batiments-vue.js').then((m) => m.dessinerBatiments($('batiments')), () => {});
