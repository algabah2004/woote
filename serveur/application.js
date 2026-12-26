import { servicesVoix } from './voix.js';
// Le serveur Woote : sert la page, garde le registre et reçoit les SMS (passerelle Android) et les messages WhatsApp.
import { createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import { createServer } from 'node:http';
import { mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { pipeline } from 'node:stream';
import { TYPES, appliquer, completer, etatEssai, etatVide, tournerSemaine } from '../src/registre.js';
import { repondreMaire } from './maire.js';
import { normaliser, trier } from '../src/tri.js';
import { estVillage, nomVillage } from '../src/villages.js';
import { creerCitoyen, Refus } from './citoyen.js';
import { creerFichiers } from './fichiers.js';
import { creerConversation, lireMessages, signer, verifierAbonnement } from './whatsapp.js';

const empreinte = (t) => createHash('sha256').update(String(t)).digest();
const identiques = (a, b) => timingSafeEqual(empreinte(a), empreinte(b));
// « 77 000 00 01 », « +221 77 000 00 01 » et « 00221... » sont le même numéro.
// Un numéro d'un autre pays reste entier : +33 7 70 00 00 01 ne doit pas passer pour un chef de village.
const numeroLocal = (n) => String(n ?? '').replace(/\D/g, '').replace(/^00/, '').replace(/^221(?=\d{9}$)/, '');

async function lireCorps(req, maximum = 64_000) {
  const morceaux = [];
  let taille = 0;
  for await (const m of req) {
    taille += m.length;
    if (taille > maximum) throw new Refus(413, 'Message trop long');
    morceaux.push(m);
  }
  return Buffer.concat(morceaux); // les octets exacts : les signatures portent dessus
}

function lireJson(texte) {
  try {
    const v = JSON.parse(String(texte));
    if (v && typeof v === 'object') return v;
  } catch { /* refusé juste après */ }
  throw new Refus(400, 'Contenu illisible');
}

// Uniquement pour la séance de démonstration. Le navigateur conserve le secret,
// le registre ne conserve que son empreinte. Aucun identifiant dans les liens.
function essaiJury(req, res, chemin) {
  let cle = /(?:^|;\s*)__Host-woote=([0-9a-f]{64})(?:;|$)/.exec(req.headers.cookie ?? '')?.[1];
  if (!cle) {
    cle = randomBytes(32).toString('hex');
    if (chemin === '/' || chemin.endsWith('.html') || chemin === '/api/village' || chemin === '/api/etat') {
      res.setHeader('Set-Cookie', '__Host-woote=' + cle + '; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age=43200');
    }
  }
  return empreinte(cle).toString('hex');
}

/**
 * @param {object} o
 * @param {string} o.dossier      où garder le registre
 * @param {object} [o.contacts]   { "+221770000001": "lohene" }
 * @param {string} [o.cleSms]     clé de signature de la passerelle ; sans elle, aucun SMS n'est accepté
 * @param {string} [o.motDePasse] protège la page et les actions de la Mairie
 * @param {WeakSet} [o.posteJury] démonstration isolée, vue commune réservée au poste local
 * @param {string} [o.seanceJury] groupe commun aux participants de cette démonstration
 * @param {object} [o.ia]         voir ia.js
 * @param {(numero:string, texte:string)=>Promise<void>} [o.envoyerSms]
 * @param {object} [o.whatsapp]   { secret, verification, numeroId, envoyer } ; sans lui, WhatsApp est éteint
 * @param {string} [o.racine]     dossier de la page, changé seulement dans les tests
 */
export function creerServeur({ analyserVocal, dossier, contacts = {}, cleSms, motDePasse, posteJury, seanceJury, ia, envoyerSms, whatsapp, racine, invitation, verifierInvitation, horloge = Date.now, journal = console.error }) {
  const fichier = join(dossier, 'registre.json');
  mkdirSync(dossier, { recursive: true });
  let memoire = { revision: 0, recus: [], etat: etatVide() };
  try {
    const lu = JSON.parse(readFileSync(fichier, 'utf8'));
    memoire = { ...memoire, ...lu, etat: completer(lu.etat) };
    // Une analyse interrompue au redémarrage reste à vérifier dans la boîte de réception.
    for (const m of memoire.etat.messages) delete m.analyseDepuis;
  } catch (e) {
    // Un fichier abîmé doit arrêter le démarrage : repartir de zéro effacerait le registre.
    if (e.code !== 'ENOENT') throw new Error(`Registre illisible : ${fichier}`, { cause: e });
  }
  const annuaire = new Map();
  for (const [n, v] of Object.entries(contacts)) {
    if (!estVillage(v)) throw new Error(`Village inconnu dans les contacts : ${v}`);
    annuaire.set(numeroLocal(n), v);
  }
  const villageDe = (numero) => annuaire.get(numeroLocal(numero)) ?? null;
  const servirFichier = creerFichiers(racine);
  const enCours = new Map();

  // On modifie une copie, on l'écrit, puis on l'adopte : une erreur ne laisse jamais un état à moitié changé.
  // Sans action, on retient seulement que ce message a été reçu (exemple : une étape du menu WhatsApp).
  function modifier(action, idRecu, enrichir) {
    const copie = structuredClone(memoire);
    let resultat = null;
    if (action) {
      tournerSemaine(copie.etat, horloge());
      resultat = typeof action === 'function' ? action(copie.etat) : appliquer(copie.etat, action, horloge());
      enrichir?.(copie, resultat);
      copie.revision += 1;
    }
    if (idRecu) copie.recus = [...copie.recus, idRecu].slice(-2000);
    writeFileSync(`${fichier}.tmp`, JSON.stringify(copie));
    renameSync(`${fichier}.tmp`, fichier);
    memoire = copie;
    return resultat;
  }

  async function comprendre(texte, village) {
    if (ia) {
      try {
        return await ia.trier(texte, village);
      } catch (e) {
        journal(`IA indisponible, tri par règles : ${e.message}`);
      }
    }
    return trier(texte, village);
  }

  async function ficheDe(texte, village) {
    const fiche = await comprendre(texte.slice(0, 1000), village);
    // Numéro inconnu : n'importe qui peut écrire, donc un agent vérifie avant d'ouvrir un ticket.
    if (!village) Object.assign(fiche, { domaine: 'averifier', type: 'incompris', libelle: 'Numéro inconnu, à vérifier', urgence: 'moyenne' });
    return fiche;
  }

  async function recevoirSms(req) {
    if (!cleSms) throw new Refus(503, 'Réception des SMS non configurée');
    const brut = await lireCorps(req);
    const heure = String(req.headers['x-timestamp'] ?? '');
    const attendu = createHmac('sha256', cleSms).update(brut).update(heure).digest('hex');
    if (!identiques(attendu, req.headers['x-signature'] ?? '')) throw new Refus(401, 'Signature invalide');
    if (!(Math.abs(horloge() / 1000 - Number(heure)) <= 300)) throw new Refus(401, 'Message trop ancien');

    const { event, id, payload } = lireJson(brut);
    if (event !== 'sms:received') return { ignore: true };
    if (typeof id !== 'string' || !id || typeof payload?.message !== 'string') throw new Refus(400, 'SMS incomplet');
    // La passerelle renvoie le même SMS si elle n'a pas eu de réponse : on ne le compte qu'une fois.
    if (memoire.recus.includes(id)) return { deja: true };
    if (!enCours.has(id)) {
      enCours.set(id, (async () => {
        const village = villageDe(payload.sender);
        const fiche = await ficheDe(payload.message, village);
        const { reponse } = modifier({ type: 'fiche', canal: 'SMS', fiche }, id);
        if (envoyerSms && village) envoyerSms(payload.sender, reponse).catch((e) => journal(`Réponse SMS non envoyée : ${e.message}`));
      })().finally(() => enCours.delete(id)));
    }
    await enCours.get(id);
    return { recu: true };
  }

  const converser = whatsapp && creerConversation({
    envoyer: whatsapp.envoyer, villageDe, ficheDe, modifier, horloge, journal,
    dejaRecu: (id) => memoire.recus.includes(id),
    ticketAConfirmer: (village) => memoire.etat.tickets.find((t) => t.village === village && t.statut === 'a_confirmer'),
  });

  async function recevoirWhatsapp(req) {
    const brut = await lireCorps(req, 3_000_000); // taille maximale annoncée par Meta
    if (!identiques(signer(brut, whatsapp.secret), req.headers['x-hub-signature-256'] ?? '')) throw new Refus(401, 'Signature invalide');
    // On répond tout de suite à Meta, puis les messages sont traités en arrière-plan.
    converser(lireMessages(lireJson(brut), whatsapp.numeroId));
    return { recu: true };
  }

  async function agir(a) {
    const village = estVillage(a.village) ? a.village : null;
    if (a.type === 'message') {
      const texte = typeof a.texte === 'string' ? a.texte.trim().slice(0, 1000) : '';
      if (!texte || !village) throw new Refus(400, 'Message ou village manquant');
      return modifier({ type: 'fiche', canal: a.canal, fiche: await comprendre(texte, village) });
    }
    if (a.type === 'fiche') {
      // Réponse avec les touches : on reconstruit la fiche, on ne croit pas celle du navigateur.
      const f = a.fiche ?? {};
      if (typeof f.type !== 'string' || !Object.hasOwn(TYPES, f.type) || !estVillage(f.village)) throw new Refus(400, 'Réponse invalide');
      const [domaine, parDefaut, urgenceParDefaut] = TYPES[f.type];
      const libelle = f.type === 'naissance' && ['Naissance d’une fille', 'Naissance d’un garçon'].includes(f.libelle) ? f.libelle : parDefaut;
      const jours = Number.isInteger(f.jours) && f.jours >= 1 && f.jours <= 9 ? f.jours : null;
      const urgence = f.type === 'sans_eau' && jours !== null && jours < 3 ? 'moyenne' : urgenceParDefaut;
      const texte = jours ? `${libelle} depuis ${jours} jour${jours > 1 ? 's' : ''}` : libelle;
      return modifier({ type: 'fiche', canal: 'appel', fiche: { texte, village: f.village, domaine, type: f.type, libelle, urgence, jours, methode: 'touches', indices: [] } });
    }
    return modifier(a);
  }

  function vueMairie(groupe) {
    if (groupe) return etatEssai(memoire.etat, groupe, horloge());
    const etat = structuredClone(memoire.etat);
    tournerSemaine(etat, horloge());
    return etat;
  }

  function agirEssai(a, groupe) {
    const liste = a.type === 'statut' ? 'tickets' : a.type === 'corriger' ? 'messages' : a.type === 'acte' ? 'etatcivil' : null;
    if (!liste || !memoire.etat[liste].some(x => x.groupe === groupe && x.id === a.id)) {
      throw new Refus(403, 'Cette action ne fait pas partie de votre essai.');
    }
    return modifier(a);
  }

  async function demander({ question, accord }, groupe) {
    if (typeof question !== 'string' || !question.trim()) throw new Refus(400, 'Question vide');
    const q = question.trim().slice(0, 300);
    const etat = vueMairie(groupe);
    if (groupe) return repondreMaire(q, etat, horloge());
    // La note officielle est toujours calculée, jamais rédigée par l'IA.
    if (ia && !/\b(note|rapport|bilan|compte rendu)\b/.test(normaliser(q))) {
      try {
        return await ia.repondre(q, etat);
      } catch (e) {
        journal(`IA indisponible, réponse par règles : ${e.message}`);
      }
    }
    return repondreMaire(q, etat, horloge(), accord === true);
  }

  function verifierAcces(req) {
    if (!motDePasse) {
      // Sans mot de passe, Woote ne répond qu'à l'ordinateur où il tourne.
      if (!/^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(req.headers.host ?? '')) throw new Refus(403, 'Demande refusée');
      return;
    }
    const [type, jeton = ''] = (req.headers.authorization ?? '').split(' ');
    const recu = Buffer.from(jeton, 'base64').toString('utf8').replace(/^[^:]*:/, '');
    if (type !== 'Basic' || !identiques(recu, motDePasse)) throw new Refus(401, 'Mot de passe requis');
  }

  const citoyen = creerCitoyen({
    dossier, analyserVocal, modifier, lireCorps, lireJson, horloge, registre: () => memoire,
  });

  async function repondreA(req, res) {
    const url = URL.parse(req.url, 'http://woote');
    if (!url) throw new Refus(400, 'Adresse invalide');
    const chemin = url.pathname;
    const groupe = posteJury && !posteJury.has(req) ? (seanceJury || essaiJury(req, res, chemin)) : undefined;
    if (req.method === 'POST' && chemin === '/api/sms') return recevoirSms(req);
    // Comme les SMS, WhatsApp n'a pas le mot de passe de la Mairie : c'est la signature qui protège.
    if (chemin === '/api/whatsapp') {
      if (!whatsapp) throw new Refus(503, 'WhatsApp non configuré');
      if (req.method === 'POST') return recevoirWhatsapp(req);
      const challenge = req.method === 'GET' ? verifierAbonnement(url.searchParams, whatsapp.verification, identiques) : null;
      if (!challenge) throw new Refus(403, 'Vérification refusée');
      return { code: 200, entetes: { 'content-type': 'text/plain; charset=utf-8' }, contenu: challenge };
    }
    if (!posteJury && req.method === 'GET' && (['/village.html','/hors-ligne.js','/src/reveil.js','/src/boite.js','/src/suivis.js','/src/terrain.js','/src/tri.js', '/theme.css', '/src/theme.js', '/medias/commune-mobile.webp','/medias/attente.jpg','/medias/satellite.jpg', '/village.css', '/src/village.js', '/src/villages.js'].includes(chemin) || chemin.startsWith('/polices/'))) {
      const fichier = servirFichier(chemin);
      if (fichier) return fichier;
      throw new Refus(404, 'Page introuvable');
    }
    if (req.method === 'GET' && chemin === '/api/services') return servicesVoix();
    if (chemin === '/api/village' || chemin.startsWith('/api/village/')) return citoyen.traiter(req, chemin, groupe);
    if (!posteJury) verifierAcces(req);
    if (groupe && ['/api/projection','/api/qr'].includes(chemin)) throw new Refus(403, 'Réservé au poste de présentation.');
    // La projection exclut le texte libre et les médias.
    if (req.method === 'GET' && chemin === '/api/projection' && invitation && (posteJury || motDePasse)) {
      const maintenant = horloge();
      const depuis = Number(url.searchParams.get('depuis')) || maintenant;
      const recus = memoire.etat.messages.filter(m => m.quand >= depuis && (m.audio || m.langue));
      const dernier = recus[0];
      const type = dernier?.fiche.type;
      return {
        maintenant, nombre:recus.length,
        dernier: dernier && {
          village:nomVillage(dernier.fiche.village),
          motif:dernier.analyseDepuis ? 'Transcription en cours…' : dernier.aVerifier ? 'À vérifier' :
            Object.hasOwn(TYPES,type) ? TYPES[type][1] : 'Message reçu',
        },
      };
    }
    if (req.method === "GET" && chemin === "/api/qr") {
      const hote = invitation || req.headers.host;
      if (!(posteJury || motDePasse) || !/^[a-z0-9.-]+(:[0-9]+)?$/i.test(hote)) throw new Refus(403, "Accès distant non configuré");
      if (verifierInvitation && url.searchParams.has('projection') && !await verifierInvitation()) {
        throw new Refus(503, 'Le formulaire distant ne répond pas.');
      }
      const lien = "https://" + hote + "/village.html";
      const { default: QRCode } = await import("qrcode");
      return { lien, image: await QRCode.toDataURL(lien, { width: 840, margin: 4, errorCorrectionLevel:'Q' }) };
    }
    if (req.method === 'GET' && (chemin.startsWith('/api/audio/') || chemin.startsWith('/api/photo/'))) return citoyen.ecouter(chemin, req.headers.range, groupe);
    if (req.method === 'GET' && chemin === '/api/etat') {
      return { etat: vueMairie(groupe), revision: memoire.revision, ia: !groupe && Boolean(ia), deepseek: !groupe && Boolean(process.env.WOOTE_MAIRE_IA === '1' && process.env.DEEPSEEK_API_KEY) };
    }
    if (req.method === 'POST' && (chemin === '/api/action' || chemin === '/api/question')) {
      // Empêche un autre site, ouvert dans le même navigateur, d'agir à la place de l'agent.
      const origine = req.headers.origin;
      if (!/^application\/json\b/.test(req.headers['content-type'] ?? '') || (origine && URL.parse(origine)?.host !== req.headers.host)) throw new Refus(403, 'Demande refusée');
      const corps = lireJson(await lireCorps(req));
      if (chemin === '/api/question') return demander(corps, groupe);
      const resultat = groupe ? agirEssai(corps, groupe) : await agir(corps);
      return { resultat, etat: vueMairie(groupe), revision: memoire.revision };
    }
    const fichier = req.method === 'GET' && servirFichier(chemin, req.headers.range);
    if (groupe && fichier && fichier.entetes['content-type'].startsWith('text/html')) {
      fichier.contenu = fichier.contenu.replace('<head>', '<head>\n<meta name="woote-jury" content="1">');
    }
    if (fichier) return fichier;
    throw new Refus(404, 'Page introuvable');
  }

  return createServer(async (req, res) => {
    let code = 200, contenu, flux;
    const entetes = { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff', 'x-frame-options': 'DENY' };
    try {
      const r = await repondreA(req, res);
      if (r.entetes) {
        ({ code, contenu, flux } = r);
        Object.assign(entetes, r.entetes);
      } else contenu = JSON.stringify(r, posteJury ? (cle, val) => cle === 'groupe' ? undefined : val : undefined);
    } catch (e) {
      code = e instanceof Refus ? e.code : e.code === 'ACTION_INVALIDE' ? 409 : 500;
      if (code === 500) journal(e);
      contenu = JSON.stringify({ erreur: code === 500 ? 'Erreur du serveur' : e.message });
    }
    if (code === 401) entetes['www-authenticate'] = 'Basic realm="Woote", charset="UTF-8"';
    res.writeHead(code, entetes);
    // Un visiteur qui ferme la page pendant une vidéo n'est pas une erreur.
    if (flux) pipeline(flux, res, (e) => { if (e && e.code !== 'ERR_STREAM_PREMATURE_CLOSE') journal(e); });
    else res.end(contenu);
  });
}
