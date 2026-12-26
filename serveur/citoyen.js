import { completerVocal } from '../src/registre.js';
import { createHash, randomBytes } from 'node:crypto';
import { existsSync, mkdirSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { estVillage } from '../src/villages.js';
import { transcrire } from './wolof.js';
import { trier, decrireAlerte } from '../src/tri.js';
import { ecrire } from './disque.js';
import { servirFlux } from './fichiers.js';

export class Refus extends Error {
  constructor(code, message) { super(message); this.code = code; }
}

const MAX_AUDIO = 4 * 1024 * 1024;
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
  let enCours = 0;

  // Les jetons ne figurent jamais dans l'état envoyé au tableau de bord.
  function consulter(jeton) {
    const { etat, suivis } = registre();
    const id = suivis?.[empreinte(jeton)];
    const message = etat.messages.find((m) => m.id === id);
    if (!message) throw new Refus(404, 'Signalement introuvable.');
    const suite = etat.tickets.find((t) => t.id === message.suite) ?? etat.etatcivil.find((a) => a.id === message.suite);
    return {
      jeton, reference: suite?.id ?? message.id,
      statut: suite?.statut ?? (message.aVerifier ? 'a_verifier' : 'recu'),
      enAnalyse: !!message.analyseDepuis, transcription: message.transcription, resume: message.resume,
      alerte: decrireAlerte(message),
    };
  }

  function photo(data) {
    if (!data) return;
    if (typeof data !== 'string' || data.length > 500000 || !/^data:image\/jpeg;base64,[\w+/]+=*$/.test(data)) throw new Refus(400,'Photo invalide.');
    const jpeg = Buffer.from(data.slice(23),'base64');
    if (jpeg.length < 4 || jpeg.readUInt16BE(0) !== 0xffd8 || jpeg.readUInt16BE(jpeg.length-2) !== 0xffd9) throw new Refus(400,'JPEG invalide.');
    const id = randomBytes(20).toString('hex');
    mkdirSync(repertoire,{recursive:true,mode:0o700});
    ecrire(join(repertoire,id),jpeg);
    return 'api/photo/' + id;
  }

  // Le téléphone tire lui-même le jeton de suivi avant d'envoyer. S'il n'a pas reçu l'accusé,
  // il renvoie le même : on lui rend le même reçu, sans créer un second signalement.
  async function deposerUneFois(corps, groupe) {
    if (corps.jeton === undefined) return deposer(corps, groupe, randomBytes(32).toString('hex'));
    if (typeof corps.jeton !== 'string' || !/^[a-f0-9]{64}$/.test(corps.jeton)) throw new Refus(400, 'Jeton invalide.');
    const { jeton } = corps;
    if (registre().suivis?.[empreinte(jeton)]) return consulter(jeton);
    if (!envoisEnCours.has(jeton)) {
      envoisEnCours.set(jeton, deposer(corps, groupe, jeton).finally(() => envoisEnCours.delete(jeton)));
    }
    return envoisEnCours.get(jeton);
  }

  async function deposer(corps, groupe, jeton) {
    const { village, langue = 'fr', audio, consentementIA } = corps;
    const texte = nettoyer(corps.texte);
    if (!estVillage(village) || typeof langue !== 'string' || !/^(wo|ff|sr|se|fr|pulaar|wolof|sérère|sereer|français)$/i.test(langue)) {
      throw new Refus(400, 'Village ou langue invalide.');
    }
    if (audio != null && typeof audio !== 'string') throw new Refus(400, 'Audio invalide.');
    const son = decoder(audio);
    if (!son && !texte) throw new Refus(400, 'Ajoutez un message ou un enregistrement.');

    let analyse;
    const differe = !!son && !texte && consentementIA === true && !!analyserVocal &&
      corps.differe === true && corps.analyseLocale === true && ['fr','wo'].includes(langue);
    if (!differe && consentementIA === true && analyserVocal) {
      try {
        analyse = await analyserVocal({ audio, langue, texte, village, analyseLocale: corps.analyseLocale === true });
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
      image = photo(corps.photo);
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
          const r = await analyserVocal({ audio, langue, village, texte, analyseLocale:true });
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
      const { confirme, photo: image } = lireJson(await lireCorps(req, 501024));
      const { reference, statut } = consulter(jeton);
      if (typeof confirme !== 'boolean') throw new Refus(400, 'Réponse invalide.');
      if (statut !== 'a_confirmer') throw new Refus(409, 'Aucune réparation à confirmer.');
      modifier({ type: 'confirmer', id: reference, oui: confirme }, null, copie => {
        const m = copie.etat.messages.find(x=>x.id === copie.suivis[empreinte(jeton)]);
        if (image) m.apres = photo(image);
      });
      return consulter(jeton);
    }

    // L'en-tête d'adresse du navigateur n'est jamais cru, sauf configuration explicite de l'hébergeur.
    const ip = adresseDe(req);
    const maintenant = horloge();
    for (const [cle, compteur] of depots) if (compteur.fin <= maintenant) depots.delete(cle);
    const compteur = depots.get(ip) ?? { fin: maintenant + 60_000, nombre: 0 };
    if (enCours >= 4 || compteur.nombre >= 12) throw new Refus(429, 'Trop de demandes. Réessayez dans un instant.');
    compteur.nombre++;
    depots.set(ip, compteur);
    enCours++;
    try {
      const corps = lireJson(await lireCorps(req, Math.ceil(MAX_AUDIO / 3) * 4 + 516_384));
      if (apercu) {
        if (corps.consentementIA !== true || typeof corps.audio !== 'string' || decoder(corps.audio)?.type !== 'audio/wav') {
          throw new Refus(400, 'Accord et vocal WAV requis.');
        }
        return { texte: await transcrire(corps.audio) };
      }
      return await deposerUneFois(corps, groupe);
    } finally {
      enCours--;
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

  return { traiter, ecouter };
}
