// L'interface : une vraie carte en plein écran, le téléphone du chef de village à gauche, la Mairie à droite.
import { VILLAGES, nomVillage, parId } from './villages.js';
import { normaliser } from './tri.js';
import { STATUTS, TYPES, actesADeclarer, chiffres, enAlerte, enAttente, joursCetteSemaine, parPriorite, ticketsOuverts } from './registre.js';
import { creerAppel } from './appel.js';
import { EXEMPLES } from './assistant.js';
import { creerCarte } from './carte.js';
import { essaim, semaine } from './eau.js';
import { besoin, icone } from './pictos.js';
import { glisser, quandVisible, signal } from './mouvement.js';
import { creerScenario } from './scenario.js';
import { ouvrirSource } from './source.js';

const $ = (id) => document.getElementById(id);
const html = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const pluriel = (n, mot) => `${n} ${mot}${n > 1 ? 's' : ''}`;
const ONGLETS = { commune: ['Commune', 'carte'], eau: ['Eau', 'eau'], pannes: ['Équipements', 'piste'], etatcivil: ['État civil', 'naissance'], messages: ['Messages', 'message'], assistant: ['Bilan', 'bilan'] };
const LARGES = ['messages', 'assistant'];
const ETAPES = { ouvert: 1, transmis: 2, a_confirmer: 3, clos: 4 };
const MESSAGES = ['ndox amul ñetti fan', 'le toit de l’école est cassé', 'naissance d’une fille ce matin', 'bonjour, rappelez-moi'];
const URGENCES = { haute: 'Urgent', moyenne: 'À traiter vite', basse: 'Pas urgent', aucune: 'Rien à traiter' };

const source = await ouvrirSource();
// « fiche » est le village ouvert sur la carte ; « village » est celui du téléphone.
const vue = { village: 'lohene', onglet: 'commune', fiche: null, appareil: 'appel', appel: null, fin: null, fils: {}, echange: null, dernierVu: null, recadrer: 0 };
const etat = () => source.etat;

function depuis(t) {
  const h = Math.floor((Date.now() - t) / 3_600_000);
  if (h < 1) return 'à l’instant';
  return h < 24 ? `${h} h` : pluriel(Math.floor(h / 24), 'jour');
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
    $('ecran').className = 'ecran discussion';
    $('telephone').classList.remove('sonne');
    $('ecran').innerHTML = `<p class="qui">Mairie de Ndiédieng</p>${fil.length
      ? fil.map(([qui, texte], i) => `<p class="bulle ${qui}${i >= fil.length - 2 ? ' neuve' : ''}">${html(texte)}</p>`).join('')
      : '<p class="bulle mairie">Que se passe-t-il au village ? Écrivez comme vous parlez.</p>'}`;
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
    contenu = `<div class="onde-voix" aria-hidden="true">${'<i></i>'.repeat(18)}</div>${e.wolof ? `<p class="gros" lang="wo">${html(e.wolof)}</p><p>${html(e.texte)}</p>` : `<p class="gros fr">${html(e.texte)}</p>`}<ul>${choix}</ul>`;
  } else if (vue.fin) {
    contenu = `<div class="rond fini">${icone('coche')}</div><p>${html(vue.fin)}</p>`;
  } else {
    contenu = `<div class="rond">${icone('appel')}</div><p class="gros">La Mairie appelle</p><p>${aConfirmer() ? 'La réparation est-elle bien faite ?' : `L’appel de la semaine, pour ${html(nomVillage(vue.village))}`}</p>`;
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
    ecoute.onend = () => { ecoute = null; bouton.classList.remove('ecoute'); };
    bouton.classList.add('ecoute');
    noterDansLeFil('Parlez en français. La dictée utilise le service vocal de votre navigateur.');
    ecoute.start();
  };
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
      const arrivee = () => { if (village) carte.onde(village, r.ticket?.statut === 'clos'); };
      if (village && action.type !== 'corriger') signal($('ecran'), () => carte.position(village), arrivee); else arrivee();
      $('voir-mairie').hidden = false;
      clearTimeout(vue.minuteur); // sur un téléphone, la fiche laisse vite la place à la carte
      if (innerWidth <= 900) vue.minuteur = setTimeout(() => { if (document.querySelector('main').dataset.vue === 'mairie' && !etat().messages[0]?.aVerifier) fermerDernier(); }, 7000);
    }
    return r;
  } catch (e) {
    signalerErreur(e.message);
    return null;
  }
}

// La liste défile jusqu'à la nouvelle demande, et la met en lumière.
function montrerFiche(cle) {
  const c = $('contenu'), li = cle && c.querySelector(`[data-fiche="${cle}"]`);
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

function rendreDernier() {
  const zone = $('dernier');
  const m = etat().messages[0];
  const c = vue.confirme;
  if (c) {
    const regle = c.statut === 'clos';
    zone.hidden = false;
    zone.className = `dernier t-${regle ? 'naissance' : besoin(c)}`;
    zone.innerHTML = `<div class="sceau${regle ? ' regle' : ''}">${regle ? '<svg viewBox="0 0 48 48" aria-hidden="true"><circle cx="24" cy="24" r="21"/><path d="M14 25l7 7 14-15"/></svg>' : icone('recommencer')}</div>
      <div><p class="recu">${html(nomVillage(c.village))} a répondu</p><p class="fort">${regle ? 'Oui, c’est réglé. Le ticket est fermé.' : 'Non, ça continue. Le ticket est rouvert.'}</p></div>${FERMER}`;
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
  const puces = [[f.village ? nomVillage(f.village) : 'Village inconnu', 'village']];
  if (!m.aVerifier) {
    puces.push([f.libelle, besoin(f), 'nature']);
    if (f.domaine === 'etatcivil') puces.push([`Avant le ${jourMois(etat().etatcivil.find((a) => a.id === m.suite)?.rappelAvant)}`, 'montre']);
    else {
      if (f.jours !== null && !['barometre', 'eau_ok'].includes(f.type)) puces.push([f.jours ? pluriel(f.jours, 'jour') : 'Aujourd’hui', 'montre']);
      puces.push([URGENCES[f.urgence], 'alerte', f.urgence === 'haute' ? 'urgente' : '']);
    }
  }
  const titre = m.aVerifier ? 'Woote n’a pas compris, et ne devine pas' : { touches: 'Reçu par appel', agent: 'Classé par un agent', ia: `Reçu par ${m.canal}, lu par l’IA` }[f.methode] ?? `Reçu par ${m.canal}, compris par Woote`;
  zone.className = `dernier t-${m.aVerifier ? 'equipement' : besoin(f)}`;
  zone.innerHTML = `<div class="sceau">${icone(m.canal === 'appel' ? 'appel' : 'message')}</div>
    <div><p class="recu">${html(titre)}</p><p class="fort">${f.methode === 'touches' ? html(f.texte) : `« ${souligner(f.texte, f.indices)} »`}</p>
    <ul class="puces">${puces.map(([t, i, c = ''], n) => `<li class="${c}" style="--n:${n}">${icone(i)}${html(t)}</li>`).join('')}</ul>
    ${m.aVerifier ? '<button type="button" class="bouton doux" id="classer-dernier">Classer ce message</button>' : ''}</div>${FERMER}`;
  if ($('contenu').closest('main').dataset.vue === 'village') $('pastille').hidden = false;
}

const lienVillage = (id) => `<button type="button" class="lien" data-action="voir" data-village="${id}">${html(nomVillage(id))}</button>`;
const signe = (x) => `<span class="pastille">${icone(besoin(x))}</span>`;

function ligneTicket(t, plus = '') {
  const bouton = {
    ouvert: `<button type="button" class="bouton doux" data-action="statut" data-id="${t.id}" data-statut="transmis">Transmettre</button>`,
    transmis: `<button type="button" class="bouton doux" data-action="statut" data-id="${t.id}" data-statut="a_confirmer">Réparation faite</button>`,
    a_confirmer: `<button type="button" class="bouton fort" data-action="rappeler" data-id="${t.id}" data-village="${t.village}">${icone('decrocher')}Rappeler</button>`,
    clos: '',
  }[t.statut];
  const n = ETAPES[t.statut];
  return `<li data-village="${t.village}" data-fiche="${t.id}" data-pas="${n}" class="t-${besoin(t)}">${signe(t)}<div>${vue.fiche ? '' : `<h3>${lienVillage(t.village)}</h3>`}<p>${html(t.libelle)}${t.jours ? `, ${pluriel(t.jours, 'jour')}` : ''}</p></div>
    <div class="suite">${t.urgence === 'haute' && n < 3 ? '<span class="urgent">Urgent</span>' : ''}<span>${depuis(t.ouvertLe)}</span></div>${plus}
    <div class="pas" role="img" aria-label="Étape ${n} sur 4">${[1, 2, 3, 4].map((i) => `<i${i <= n ? ' class="fait"' : ''}></i>`).join('')}</div>
    <div class="pied"><details data-cle="${t.id}"><summary>${STATUTS[t.statut]}${icone('bas')}</summary><ol>${t.suivi.map((x) => `<li>${html(x.quoi)}<span>${depuis(x.quand)}</span></li>`).join('')}</ol><small>Ticket ${t.id}${t.signalements > 1 ? `, signalé ${t.signalements} fois` : ''}</small></details>${bouton}</div></li>`;
}

const liste = (elements, vide) => (elements.length ? `<ul class="tickets">${elements.join('')}</ul>` : `<p class="vide-liste">${vide}</p>`);

const jourMois = (t) => new Date(t).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' });
const ligneActe = (a) => `<li data-village="${a.village}" data-fiche="${a.id}" data-pas="${a.statut === 'declare' ? 2 : 1}" class="t-${besoin(a)}">${signe(a)}<div>${vue.fiche ? '' : `<h3>${lienVillage(a.village)}</h3>`}<p>${html(a.libelle)}</p></div>
  <div class="suite"><span>${depuis(a.recuLe)}</span></div>
  <div class="pas" role="img" aria-label="${a.statut === 'declare' ? 'Déclaré' : 'À déclarer'}"><i class="fait"></i><i${a.statut === 'declare' ? ' class="fait"' : ''}></i></div>
  <div class="pied"><span>${a.statut === 'declare' ? 'Déclaré à la Mairie' : `À déclarer avant le ${jourMois(a.rappelAvant)}`}</span>${a.statut === 'declare' ? '' : `<button type="button" class="bouton doux" data-action="acte" data-id="${a.id}">C’est déclaré</button>`}</div></li>`;

// La fiche d'un village, ouverte depuis la carte : ce qu'il a demandé, et son eau sur six semaines.
function ficheVillage(id) {
  const v = parId[id];
  const tickets = parPriorite(etat(), ticketsOuverts(etat()).filter((t) => t.village === id));
  const actes = actesADeclarer(etat()).filter((a) => a.village === id);
  const semaines = etat().villages[id].semaines;
  const derniere = semaines.at(-1);
  return `<button type="button" class="retour" data-action="voir" data-village="">${icone('retour')}Toute la commune</button>
    <h2>${html(v.nom)}</h2><p class="intro">Environ ${v.batiments.toLocaleString('fr-FR')} bâtiments à moins de 800 m.</p>
    <button type="button" class="bouton fort entier" data-action="rappeler" data-village="${id}">${icone('decrocher')}Appeler ce village</button>
    <section class="bloc"><h3>L’eau depuis six semaines</h3><p>${derniere === null ? 'Pas encore de réponse cette semaine.' : `${pluriel(derniere, 'jour')} d’eau sur 7 cette semaine.`}</p>
    <ol class="histoire">${semaines.map((j, i) => `<li class="${j !== null && j < 3 ? 'basse' : ''}" style="--n:${i}"><div aria-hidden="true">${Array.from({ length: 7 }, (_, n) => `<i${j !== null && n < j ? ' class="plein"' : ''}></i>`).join('')}</div><b>${j ?? '?'}</b></li>`).join('')}</ol></section>
    <h3 class="sous">Demandes en cours</h3>${liste([...tickets.map((t) => ligneTicket(t)), ...actes.map(ligneActe)], 'Rien en attente dans ce village.')}`;
}

const NOMS = { eau: 'Eau', piste: 'Piste', ecole: 'École', sante: 'Santé', lumiere: 'Éclairage', equipement: 'Équipement', naissance: 'Naissance', deces: 'Décès' };
const compte = (n) => `<span class="compte">${n}</span>`;

const VUES = {
  commune() {
    const c = chiffres(etat());
    const tickets = parPriorite(etat(), ticketsOuverts(etat()));
    const actes = actesADeclarer(etat());
    const besoins = {};
    for (const x of [...tickets, ...actes]) (besoins[besoin(x)] ??= { x, n: 0 }).n++;
    return `<h2>${c.attendent ? `${compte(c.attendent)} village${c.attendent > 1 ? 's attendent' : ' attend'} une réponse` : 'Aucun village n’attend'}</h2>
      <div class="besoins">${Object.entries(besoins).map(([k, { x, n }]) => `<button type="button" class="t-${k}" data-onglet="${x.domaine}" aria-label="${NOMS[k]} : ${n}" data-nom="${NOMS[k]}">${icone(k)}${n}</button>`).join('')}</div>
      ${liste([...tickets.map((t) => ligneTicket(t)), ...actes.map(ligneActe)], 'Aucune demande en cours.')}`;
  },
  eau() {
    const c = chiffres(etat());
    const bilan = c.alertes === 0 ? 'Aucun village ne manque d’eau' : c.alertes === 1 ? `${compte(1)} village manque d’eau` : `${compte(c.alertes)} villages manquent d’eau`;
    const delai = c.delai === null ? '' : `Il faut en moyenne ${c.delai.toLocaleString('fr-FR', { maximumFractionDigits: 1 })} jours entre le premier appel et la confirmation du village.`;
    const villages = VILLAGES.map((v) => ({ ...v, jours: joursCetteSemaine(etat(), v.id) })).sort((a, b) => a.nom.localeCompare(b.nom, 'fr'));
    return `<h2>${bilan}</h2><section class="bloc"><h3>Jours d’eau cette semaine</h3><p>Une bille par village. ${c.reponses} villages sur ${c.suivis} ont répondu.</p>${essaim(villages)}</section>
      ${liste(parPriorite(etat(), ticketsOuverts(etat(), 'eau')).map((t) => ligneTicket(t, semaine(joursCetteSemaine(etat(), t.village)))), 'Aucun problème d’eau en cours.')}${delai ? `<p class="intro">${delai}</p>` : ''}`;
  },
  pannes() {
    const tickets = parPriorite(etat(), ticketsOuverts(etat(), 'pannes'));
    return `<h2>${tickets.length ? `${compte(tickets.length)} équipement${tickets.length > 1 ? 's' : ''} à réparer` : 'Aucune panne en cours'}</h2><p class="intro">Pistes, écoles, postes de santé, éclairage.</p>${liste(tickets.map((t) => ligneTicket(t)), 'Tout est réparé.')}`;
  },
  etatcivil() {
    const n = actesADeclarer(etat()).length;
    return `<h2>${n ? `${compte(n)} acte${n > 1 ? 's' : ''} à déclarer` : 'Tous les actes sont déclarés'}</h2><p class="intro">L’appel prévient la Mairie. La déclaration se fait toujours au guichet.</p>${liste(etat().etatcivil.map(ligneActe), 'Aucune annonce.')}`;
  },
  messages() {
    const options = (paires, choisi) => paires.map(([v, l]) => `<option value="${v}"${v === choisi ? ' selected' : ''}>${html(l)}</option>`).join('');
    const tous = [...etat().messages].sort((a, b) => Number(b.aVerifier) - Number(a.aVerifier)).slice(0, 60);
    const lignes = tous.map((m) => `<li class="t-${m.aVerifier ? 'equipement' : besoin(m.fiche)}" data-fiche="m${m.id}"><span class="pastille">${icone(m.aVerifier ? 'message' : besoin(m.fiche))}</span><div><h3>${html(m.fiche.texte)}</h3><p>${html(nomVillage(m.fiche.village))}, par ${html(m.canal)}${m.aVerifier || m.fiche.texte === m.fiche.libelle || m.fiche.type === 'barometre' ? '' : `. Compris : ${html(m.fiche.libelle.toLowerCase())}`}</p></div>
      <div class="suite">${m.aVerifier ? '<span class="urgent">À classer</span>' : ''}<span>${depuis(m.quand)}</span></div>
      ${m.aVerifier ? `<form class="classer" data-id="${m.id}"><select name="village" aria-label="Village" required><option value="">Village…</option>${options(VILLAGES.map((v) => [v.id, v.nom]), m.fiche.village)}</select><select name="nature" aria-label="Type de message" required><option value="">Type…</option>${options(Object.entries(TYPES).map(([k, [, l]]) => [k, l]))}</select><button type="submit" class="bouton fort">Classer</button></form>` : ''}</li>`);
    return `<h2>Messages reçus</h2><p class="intro">Quand Woote ne comprend pas, il ne devine pas : un agent classe le message ici.</p>${liste(lignes, 'Aucun message.')}`;
  },
  assistant() {
    const e = vue.echange;
    const c = chiffres(etat());
    const chiffre = (k, n, t) => `<li class="t-${k}">${icone(k)}<b>${n}</b><span>${t}</span></li>`;
    const note = e?.note && `<div class="note"><h3>${html(e.note.titre)}</h3><p>Commune de Ndiédieng, ${html(e.note.date)}${source.serveur ? '' : '. Données de démonstration.'}</p>
      <ul class="chiffres">${chiffre('eau', c.ouvertsEau, 'eau')}${chiffre('piste', c.pannes, 'équipements')}${chiffre('naissance', c.actes, 'état civil')}</ul>
      ${e.note.sections.map(([t, l]) => `<h4>${html(t)}</h4><ul>${l.map((x) => `<li>${html(x)}</li>`).join('')}</ul>`).join('')}<button type="button" class="bouton doux" data-action="imprimer">Imprimer</button></div>`;
    return `<h2>Que voulez-vous savoir ?</h2><div class="assistant"><form id="form-question"><input type="text" name="question" maxlength="300" aria-label="Votre question" placeholder="Une question sur la commune" required><button type="submit" class="bouton fort" aria-label="Demander">${icone('envoyer')}</button></form>
      <div class="exemples">${EXEMPLES.map((x) => `<button type="button" data-action="question">${html(x)}</button>`).join('')}</div>
      ${e ? `<div class="reponse" aria-live="polite"><p class="question">${html(e.question)}</p><div class="bloc"><p class="texte">${html(e.texte)}</p>${e.liste?.length ? `<ul>${e.liste.map((x) => `<li>${html(x)}</li>`).join('')}</ul>` : ''}${note || ''}</div></div>` : ''}</div>`;
  },
};

// La place que prennent les panneaux : la carte centre la commune dans ce qui reste.
let scenario = null;
function marges() {
  const petit = innerWidth <= 900;
  if (document.body.dataset.mode === 'accueil') return petit ? { left: 0, right: 0, top: 120, bottom: innerHeight * 0.5 } : { left: innerWidth * (innerWidth > 1180 ? 0.33 : 0.42), right: innerWidth * (innerWidth > 1180 ? 0.16 : 0.04), top: 180, bottom: 0 };
  if (petit) return { left: 44, right: 44, top: 84, bottom: document.querySelector('main').dataset.vue === 'mairie' ? innerHeight * 0.56 + 50 : 100 };
  return { left: $('telephone').getBoundingClientRect().width + 108, right: document.querySelector('.panneau').offsetWidth + 92, top: $('dernier').hidden ? 108 : $('dernier').offsetHeight + 124, bottom: scenario?.enCours ? 138 : 88 };
}
const carte = creerCarte($('carte'), { surChoix: voirVillage, marges });

function rendreCarte() {
  const mode = vue.onglet === 'eau' ? 'eau' : 'commune';
  const domaine = { pannes: 'pannes', etatcivil: 'etatcivil' }[vue.onglet];
  carte.montrer({
    mode,
    zoom: vue.fiche,
    recadrer: vue.recadrer,
    choisi: vue.fiche ?? vue.village,
    alerte: (id) => (mode === 'eau' ? enAlerte(etat(), id) : enAttente(etat(), id).some((x) => x.urgence === 'haute' && x.statut !== 'a_confirmer')),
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
  if (!$('onglets').childElementCount) $('onglets').innerHTML = `<i class="glisse" aria-hidden="true"></i>${Object.entries(ONGLETS).map(([k, [l, i]]) => `<button type="button" data-onglet="${k}">${icone(i)}<span>${l}</span><em hidden></em></button>`).join('')}`;
  for (const b of $('onglets').querySelectorAll('button')) {
    if (b.dataset.onglet === vue.onglet) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current');
  }
  const aLire = $('onglets').querySelector('[data-onglet="messages"] em');
  aLire.hidden = !aClasser;
  aLire.textContent = aClasser;
  placerGlisse();
  document.querySelector('.panneau').classList.toggle('large', LARGES.includes(vue.onglet) && !vue.fiche);
  // Ce que l'agent est en train de remplir est gardé.
  const cleForm = (f) => f.dataset.id ?? f.id;
  const saisies = new Map([...$('contenu').querySelectorAll('form')].map((f) => [cleForm(f), [...f.elements].map((x) => x.value)]));
  const actifAvant = $('contenu').contains(document.activeElement) && document.activeElement.form ? [cleForm(document.activeElement.form), document.activeElement.name] : null;
  const ouverts = [...$('contenu').querySelectorAll('details[open]')].map((d) => d.dataset.cle);
  const ecran = vue.fiche ?? vue.onglet, change = $('contenu').dataset.ecran !== ecran;
  const avant = $('contenu').querySelector('.compte')?.textContent;
  const dessiner = () => { $('contenu').innerHTML = vue.fiche ? ficheVillage(vue.fiche) : VUES[vue.onglet](); };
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
  $('onglets').scrollLeft = actif.offsetLeft - 20; // sur un téléphone, les onglets défilent
}

function rendreTout() {
  rendreTelephone();
  rendreDernier();
  rendreMairie();
}

function montrer(cote) {
  const scene = document.querySelector('main'), change = scene.dataset.vue !== cote;
  scene.dataset.vue = cote;
  for (const b of document.querySelectorAll('.bascule button')) b.setAttribute('aria-pressed', String(b.dataset.vue === cote));
  if (cote === 'mairie') $('pastille').hidden = true;
  if (change && innerWidth <= 900) { vue.recadrer++; rendreCarte(); placerGlisse(); }
}

// L'accueil survole la commune ; « essayer » pose le téléphone et la Mairie sur la même carte.
function ouvrir(mode) {
  if (document.body.dataset.mode === mode) return;
  document.body.dataset.mode = mode;
  for (const e of document.querySelectorAll('.village, .panneau, .outils, .fonds, .onglets, .bascule')) e.inert = mode === 'accueil';
  $('accueil').inert = mode !== 'accueil';
  if (mode === 'essai') window.scrollTo({ top: 0, behavior: 'instant' });
  else { Object.assign(vue, { appel: null, fin: null }); fermerDernier(); montrer('village'); rendreTelephone(); }
  carte.survoler(mode === 'accueil');
  placerGlisse();
}

async function demander(question) {
  try {
    vue.echange = { question, ...(await source.demander(question)) };
    rendreMairie();
  } catch (e) {
    signalerErreur(e.message);
  }
  document.querySelector('.reponse')?.scrollIntoView({ block: 'start', behavior: 'smooth' }); // la réponse, pas les questions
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
$('voir-mairie').onclick = () => montrer('mairie');
document.querySelector('.bascule').onclick = (e) => { const v = e.target.closest('button')?.dataset.vue; if (v) montrer(v); };
function ouvrirOnglet(o) {
  Object.assign(vue, { onglet: o, fiche: null });
  rendreMairie();
  $('contenu').scrollTop = 0;
}
$('dernier').onclick = (e) => {
  if (e.target.closest('#classer-dernier')) { fermerDernier(); ouvrirOnglet('messages'); montrer('mairie'); }
  if (e.target.closest('#fermer-dernier')) fermerDernier();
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
  else if (action === 'rappeler') { Object.assign(vue, { appareil: 'appel', rappel: id }); choisirVillage(village); montrer('village'); $('decrocher').focus({ preventScroll: true }); }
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

scenario = creerScenario({
  montrer,
  precharger: (id) => carte.precharger(id),
  preparer(village, { garder = false } = {}) {
    if (!garder) { ouvrir('essai'); vue.appareil = 'appel'; remettreAZero(); }
    choisirVillage(village);
  },
  dire(texte, avance) {
    $('sous-titre').hidden = !texte;
    $('sous-titre').firstElementChild.textContent = texte ?? '';
    $('sous-titre').style.setProperty('--avance', avance ?? 0);
    document.body.classList.toggle('en-demo', Boolean(texte));
  },
});
$('jouer').onclick = $('rejouer').onclick = () => scenario.lancer();
$('essayer').onclick = () => ouvrir('essai');
$('logo').onclick = () => { scenario.arreter(); ouvrir('accueil'); window.scrollTo({ top: 0 }); };
$('jouer').disabled = $('essayer').disabled = false; // avant la fin du chargement, un clic serait perdu
// Si le visiteur touche à quelque chose, il prend la main : la démonstration s'arrête. Ses propres clics ne sont pas « isTrusted ».
for (const geste of ['click', 'input']) {
  document.querySelector('main').addEventListener(geste, (e) => { if (e.isTrusted && scenario.enCours && !e.target.closest('#jouer, #rejouer')) scenario.arreter(); }, true);
}

const presse = (b, oui) => b.setAttribute('aria-pressed', String(oui));
function montrerBatiments(oui) { presse(document.querySelector('[data-batiments]'), oui); carte.batiments(oui); }
$('outils').onclick = (e) => {
  const b = e.target.closest('button');
  if (b?.dataset.outil === 'plus') carte.zoomer(1);
  else if (b?.dataset.outil === 'moins') carte.zoomer(-1);
  else if (b?.dataset.outil === 'cadrer') carte.cadrer();
  else if (b?.dataset.outil === 'incliner') carte.incliner();
};
$('fonds').onclick = (e) => {
  const b = e.target.closest('button');
  if (!b) return;
  if (!b.dataset.fond) { montrerBatiments(b.getAttribute('aria-pressed') !== 'true'); return; }
  carte.fond(b.dataset.fond);
  for (const x of $('fonds').querySelectorAll('[data-fond]')) presse(x, x === b);
};
$('voir-batiments').onclick = () => { ouvrir('essai'); montrer('mairie'); montrerBatiments(true); };
addEventListener('resize', placerGlisse);
for (const b of document.querySelectorAll('[data-icone]')) b.insertAdjacentHTML('afterbegin', icone(b.dataset.icone));
$('arreter').onclick = () => scenario.arreter();

if (source.serveur) {
  $('mode').textContent = source.ia ? 'Connecté au serveur, tri par IA. ' : 'Connecté au serveur, tri par règles. ';
  $('mode').textContent += 'Le téléphone à gauche est simulé, mais ses réponses sont enregistrées.';
  $('pied-mode').textContent = 'Si la passerelle SMS ou WhatsApp est branchée, les messages s’affichent ici automatiquement.';
  $('recommencer').hidden = true;
  $('rejouer').hidden = true;
  $('logo').disabled = true;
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
document.body.dataset.mode = '';
ouvrir(source.serveur ? 'essai' : 'accueil');
document.body.classList.add('pret');

if (!source.serveur) {
  import('./batiments-vue.js').then((m) => quandVisible($('batiments'), () => m.dessinerBatiments($('batiments')), 0.2), () => {});
  quandVisible(document.querySelector('.mois'), () => document.querySelector('.mois').classList.add('pousse'));
  const gares = ['appel', 'message', 'envoyer', 'coche'].map((n, i) => `<g class="gare" transform="translate(${150 + i * 300} 120)"><circle r="38"/><svg x="-17" y="-17" width="34" height="34">${icone(n)}</svg></g>`).join('');
  $('boucle').innerHTML = `<svg viewBox="0 0 1200 170" aria-hidden="true"><path class="rail" d="M150 120H1050"/><path class="rail retour" d="M1050 82C1040 6 900 14 600 14S160 6 150 82"/><text x="600" y="48">Non, ça continue</text>${gares}<circle class="jeton" r="10"/></svg>`;
}
