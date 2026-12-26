import { auteurDe, completerVocal } from '../src/registre.js';
import { createHash, randomBytes } from 'node:crypto';
import { existsSync, mkdirSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { dessinDe } from '../src/dessins.js';
import { estVillage } from '../src/villages.js';
import { transcrire } from './wolof.js';
import { trier, decrireAlerte } from '../src/tri.js';
import { ecrire } from './disque.js';
import { servirFlux } from './fichiers.js';

export class Refus extends Error {
  constructor(code, message) { super(message); this.code = code; }
}

const MAX_AUDIO = 4 * 1024 * 1024;
const MEDIAS_PAR_JOUR = 100 * 1024 * 1024; // par adresse : quelques centaines de vocaux avec photo
const JOUR = 86_400_000;
const empreinte = (jeton) => createHash('sha256').update(jeton).digest('hex');
const nettoyer = (texte) => typeof texte === 'string' ? texte.trim().slice(0, 1000) : '';

function decoder(audio) {
  if (!audio) return null;
  const entete = /^data:(audio\/(?:webm|mp4|ogg|wav|mpeg|aac))(?:;codecs=[\w.," -]{1,80})?;base64,/i.exec(audio);
  if (!entete) throw new Refus(400, 'Format audio non pris en charge.');
  const contenu = audio.slice(entete[0].length);
  const octets = Buffer.from(contenu, 'base64');
  if (!octets.length || octets.toString('base64') !== contenu) throw new Refus(400, 'Audio illisible.');
  if (octets.length > MAX_AUDIO) throw new Refus(413, 'Enregistrement trop long.');
  return { type: entete[1].toLowerCase(), octets };
}

export function creerCitoyen({ adresseDe, dossier, analyserVocal, modifier, lireCorps, lireJson, horloge, registre }) {
  const repertoire = join(dossier, 'vocaux');
  const depots = new Map();
  const envoisEnCours = new Map();
  const medias = new Map();
  const lectures = new Map(); // envois en train d'arriver, par adresse
  let receptions = 0, analyses = 0;
  const file = [];

  // Quatre transcriptions à la fois, pas plus. Les autres attendent : refuser ferait repayer tout l'envoi.
  async function chacunSonTour(travail) {
    if (analyses >= 4) await new Promise((r) => { file.push(r); });
    else analyses++;
    try { return await travail(); }
    finally { if (file.length) file.shift()(); else analyses--; }
  }

  // Un envoi peut durer trois minutes en 2G. Une seule adresse ne doit pas prendre toutes les places.
  async function lireEnvoi(req, ip, limite) {
    const nombre = lectures.get(ip) ?? 0;
    if (nombre >= 12) throw new Refus(429, 'Trop de demandes. Réessayez dans un instant.');
    lectures.set(ip, nombre + 1);
    try { return lireJson(await lireCorps(req, limite)); }
    finally {
      const reste = lectures.get(ip) - 1;
      if (reste) lectures.set(ip, reste); else lectures.delete(ip);
    }
  }

  // Une seule adresse ne doit pas pouvoir remplir le disque de la mairie.
  // Les octets viennent des fichiers déjà vérifiés, jamais d'une taille annoncée par le visiteur.
  function compterMedias(ip, ...fichiers) {
    const octets = fichiers.reduce((n, x) => n + (x?.length ?? 0), 0);
    if (!octets) return () => {};
    const maintenant = horloge();
    for (const [cle, x] of medias) if (x.fin <= maintenant) medias.delete(cle);
    const x = medias.get(ip) ?? { fin: maintenant + JOUR, octets: 0 };
    if (x.octets + octets > MEDIAS_PAR_JOUR) throw new Refus(413, 'Trop de vocaux et de photos aujourd’hui. Écrivez votre message.') /* refus définitif : renvoyer le vocal coûterait de la data pour rien */;
    x.octets += octets;
    medias.set(ip, x);
    return () => { x.octets -= octets; }; // rien n'a été gardé : la limite n'est pas entamée
  }

  // Les jetons ne figurent jamais dans l'état envoyé au tableau de bord.
  function consulter(jeton) {
    const { etat, suivis } = registre();
    const id = suivis?.[empreinte(jeton)];
    const message = etat.messages.find((m) => m.id === id);
    if (!message) throw new Refus(404, 'Signalement introuvable.');
    const suite = etat.tickets.find((t) => t.id === message.suite) ?? etat.etatcivil.find((a) => a.id === message.suite);
    return {
      jeton, reference: suite?.id ?? message.id,
      ...(suite?.statut === 'ouvert' && suite.refusLe && { refus: true }),
      statut: suite?.statut ?? (message.aVerifier ? 'a_verifier' : { Lu: 'lu', 'Effacé': 'efface' }[message.suite] ?? 'recu'),
      libelle: suite?.libelle, dessin: dessinDe(suite),
      enAnalyse: !!message.analyseDepuis, transcription: message.transcription, resume: message.resume,
      alerte: decrireAlerte(message),
      ...(suite?.statut === 'a_confirmer' && message.avis === suite.annonceLe && { avis: true }),
    };
  }

  function lirePhoto(data) {
    if (!data) return null;
    if (typeof data !== 'string' || data.length > 500000 || !/^data:image\/jpeg;base64,[\w+/]+=*$/.test(data)) throw new Refus(400,'Photo invalide.');
    const jpeg = Buffer.from(data.slice(23),'base64');
    if (jpeg.length < 4 || jpeg.readUInt16BE(0) !== 0xffd8 || jpeg.readUInt16BE(jpeg.length-2) !== 0xffd9) throw new Refus(400,'JPEG invalide.');
    return jpeg;
  }
  function rangerPhoto(jpeg) {
    if (!jpeg) return;
    const id = randomBytes(20).toString('hex');
    mkdirSync(repertoire,{recursive:true,mode:0o700});
    ecrire(join(repertoire,id),jpeg);
    return 'api/photo/' + id;
  }

  // Le téléphone tire lui-même le jeton de suivi avant d'envoyer. S'il n'a pas reçu l'accusé,
  // il renvoie le même : on lui rend le même reçu, sans créer un second signalement.
  async function deposerUneFois(corps, groupe, ip) {
    if (corps.jeton === undefined) return deposer(corps, groupe, ip, randomBytes(32).toString('hex'));
    if (typeof corps.jeton !== 'string' || !/^[a-f0-9]{64}$/.test(corps.jeton)) throw new Refus(400, 'Jeton invalide.');
    const { jeton } = corps;
    if (registre().suivis?.[empreinte(jeton)]) return consulter(jeton);
    if (!envoisEnCours.has(jeton)) {
      envoisEnCours.set(jeton, deposer(corps, groupe, ip, jeton).finally(() => envoisEnCours.delete(jeton)));
    }
    return envoisEnCours.get(jeton);
  }

  async function deposer(corps, groupe, ip, jeton) {
    const { village, langue = 'fr', audio, consentementIA } = corps;
    const texte = nettoyer(corps.texte);
    if (!estVillage(village) || typeof langue !== 'string' || !/^(wo|ff|sr|se|fr|pulaar|wolof|sérère|sereer|français)$/i.test(langue)) {
      throw new Refus(400, 'Village ou langue invalide.');
    }
    if (audio != null && typeof audio !== 'string') throw new Refus(400, 'Audio invalide.');
    const son = decoder(audio);
    if (!son && !texte) throw new Refus(400, 'Ajoutez un message ou un enregistrement.');
    const jpeg = lirePhoto(corps.photo);
    const rendre = compterMedias(ip, son?.octets, jpeg);

    let analyse;
    const differe = !!son && !texte && consentementIA === true && !!analyserVocal &&
      corps.differe === true && corps.analyseLocale === true && ['fr','wo'].includes(langue);
    if (!differe && consentementIA === true && analyserVocal) {
      try {
        analyse = await chacunSonTour(() => analyserVocal({ audio, langue, texte, village, analyseLocale: corps.analyseLocale === true }));
      } catch {
        // Le dépôt reste possible en cas de panne du service de transcription.
      }
    }
    const transcription = nettoyer(analyse?.transcription);
    const resume = nettoyer(analyse?.resume);
    const contenu = [texte, nettoyer(analyse?.texte) || transcription || resume].filter(Boolean).join(' · ');
    const fiche = trier(contenu, village);
    fiche.village = village;
    fiche.texte = texte || transcription || resume || 'Message vocal à écouter';
    const idAudio = randomBytes(20).toString('hex');
    const fichier = join(repertoire, idAudio);
    let image;
    try {
      if (son) {
        mkdirSync(repertoire, { recursive: true, mode: 0o700 });
        ecrire(fichier, son.octets);
      }
      image = rangerPhoto(jpeg);
      modifier({ type: 'fiche', canal: son ? 'message vocal' : 'message', fiche, groupe }, null, (copie, { message }) => {
        copie.suivis ??= {};
        copie.suivis[empreinte(jeton)] = message.id;
        Object.assign(message, { transcription, resume, langue, photo: image });
        if (differe) message.analyseDepuis = horloge();
        // Un message resté sur le téléphone faute de réseau peut décrire une situation ancienne.
        const { attente } = corps;
        if (Number.isInteger(attente) && attente >= 600) message.enregistreLe = horloge() - Math.min(attente, 30 * 86_400) * 1000;
        if (son) {
          message.audio = 'api/audio/' + idAudio;
          message.typeAudio = son.type;
        }
      });
    } catch (e) {
      rendre();
      rmSync(fichier, { force: true });
      if (image) rmSync(join(dossier, 'vocaux', image.split('/').pop()), { force: true });
      throw e;
    }
    const recu = consulter(jeton);
    if (differe) {
      const id = registre().suivis[empreinte(jeton)];
      // Le fichier et le suivi sont durables dès l'accusé de réception.
      setImmediate(async () => {
        let transcription;
        try {
          const r = await chacunSonTour(() => analyserVocal({ audio, langue, village, texte, analyseLocale:true }));
          transcription = r?.transcription;
        } catch { /* Le vocal reste disponible pour l’agent. */ }
        try { modifier(etat => completerVocal(etat,id,transcription)); }
        catch { console.error('Échec de la sauvegarde de la transcription.'); }
      });
    }
    return recu;
  }

  async function traiter(req, chemin, groupe) {
    const jeton = /^\/api\/village\/([a-f0-9]{64})$/.exec(chemin)?.[1];
    const apercu = chemin === '/api/village/transcription';
    if (!jeton && !apercu && chemin !== '/api/village') throw new Refus(404, 'Signalement introuvable.');
    if (req.method === 'GET' && jeton) return consulter(jeton);
    if (req.method !== 'POST') throw new Refus(405, 'Méthode invalide.');
    if (!/^application\/json\b/.test(req.headers['content-type'] ?? '') ||
        (req.headers.origin && URL.parse(req.headers.origin)?.host !== req.headers.host)) {
      throw new Refus(403, 'Demande refusée.');
    }
    if (jeton) {
      const ip = adresseDe(req);
      const { confirme, photo } = await lireEnvoi(req, ip, 501024);
      const { reference, statut } = consulter(jeton);
      if (typeof confirme !== 'boolean') throw new Refus(400, 'Réponse invalide.');
      if (statut !== 'a_confirmer') throw new Refus(409, 'Une autre personne du village a déjà répondu.');
      const { etat, suivis } = registre();
      const ticket = etat.tickets.find((t) => t.id === reference);
      const tiers = auteurDe(etat, ticket) !== suivis[empreinte(jeton)];
      const jpeg = lirePhoto(photo);
      compterMedias(ip, jpeg);
      modifier({ type: 'confirmer', id: reference, oui: confirme, tiers }, null, copie => {
        const m = copie.etat.messages.find(x=>x.id === copie.suivis[empreinte(jeton)]);
        if (tiers && confirme) m.avis = ticket.annonceLe;
        if (jpeg) m.apres = rangerPhoto(jpeg);
      });
      return consulter(jeton);
    }

    // L'en-tête d'adresse du navigateur n'est jamais cru, sauf configuration explicite de l'hébergeur.
    const ip = adresseDe(req);
    const maintenant = horloge();
    for (const [cle, compteur] of depots) if (compteur.fin <= maintenant) depots.delete(cle);
    const compteur = depots.get(ip) ?? { fin: maintenant + 60_000, nombre: 0 };
    // Sur un réseau 2G, recevoir un vocal prend une minute : cela ne doit pas empêcher les autres d'écrire.
    if (receptions >= 30 || compteur.nombre >= 12) throw new Refus(429, 'Trop de demandes. Réessayez dans un instant.');
    compteur.nombre++;
    depots.set(ip, compteur);
    receptions++;
    try {
      const corps = await lireEnvoi(req, ip, Math.ceil(MAX_AUDIO / 3) * 4 + 516_384);
      if (apercu) {
        if (corps.consentementIA !== true || typeof corps.audio !== 'string' || decoder(corps.audio)?.type !== 'audio/wav') {
          throw new Refus(400, 'Accord et vocal WAV requis.');
        }
        return { texte: await chacunSonTour(() => transcrire(corps.audio)) };
      }
      return await deposerUneFois(corps, groupe, ip);
    } finally {
      receptions--;
    }
  }

  function ecouter(chemin, plage, groupe) {
    const visible = m => !groupe || m.groupe === groupe;
    const image = /^\/api\/photo\/([a-f0-9]{40})$/.exec(chemin)?.[1];
    if (image && registre().etat.messages.some(m=>visible(m) && [m.photo,m.apres].includes(chemin.slice(1))) && existsSync(join(repertoire,image))) {
      const r = servirFlux(join(repertoire,image),'image/jpeg');
      r.entetes['cache-control'] = 'no-store';
      return r;
    }
    const id = /^\/api\/audio\/([a-f0-9]{40})$/.exec(chemin)?.[1];
    const message = registre().etat.messages.find((m) => visible(m) && m.audio === chemin.slice(1));
    if (!id || !message || !existsSync(join(repertoire, id))) throw new Refus(404, 'Vocal introuvable.');
    return servirFlux(join(repertoire, id), message.typeAudio, plage);
  }

  // « api/audio/… » : le nom vient du registre, jamais d'une demande.
  function supprimer(adresses) {
    for (const a of adresses) rmSync(join(repertoire, a.split('/').pop()), { force: true });
  }

  return { traiter, ecouter, supprimer };
}
