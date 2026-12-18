import { createHash, randomBytes } from 'node:crypto';
import { existsSync, mkdirSync, unlinkSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { estVillage } from '../src/villages.js';
import { trier } from '../src/tri.js';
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

export function creerCitoyen({ dossier, analyserVocal, modifier, lireCorps, lireJson, horloge, registre }) {
  const repertoire = join(dossier, 'vocaux');
  const depots = new Map();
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
      transcription: message.transcription, resume: message.resume,
    };
  }

  async function deposer(corps) {
    const { village, langue = 'fr', audio, consentementIA } = corps;
    const texte = nettoyer(corps.texte);
    if (!estVillage(village) || typeof langue !== 'string' || !/^(wo|ff|sr|se|fr|pulaar|wolof|sérère|sereer|français)$/i.test(langue)) {
      throw new Refus(400, 'Village ou langue invalide.');
    }
    if (audio != null && typeof audio !== 'string') throw new Refus(400, 'Audio invalide.');
    const son = decoder(audio);
    if (!son && !texte) throw new Refus(400, 'Ajoutez un message ou un enregistrement.');

    let analyse;
    if (consentementIA === true && analyserVocal) {
      try {
        analyse = await analyserVocal({ audio, langue, texte, village });
      } catch {
        // Le dépôt reste possible en cas de panne du service de transcription.
      }
    }
    const transcription = nettoyer(analyse?.transcription);
    const resume = nettoyer(analyse?.resume);
    const fiche = trier(nettoyer(analyse?.texte) || texte || transcription || resume, village);
    fiche.village = village;
    fiche.texte = texte || transcription || resume || 'Message vocal à écouter';
    const jeton = randomBytes(32).toString('hex');
    const idAudio = randomBytes(20).toString('hex');
    const fichier = join(repertoire, idAudio);
    if (son) {
      mkdirSync(repertoire, { recursive: true, mode: 0o700 });
      writeFileSync(fichier, son.octets, { flag: 'wx', mode: 0o600 });
    }
    try {
      modifier({ type: 'fiche', canal: son ? 'message vocal' : 'message', fiche }, null, (copie, { message }) => {
        copie.suivis ??= {};
        copie.suivis[empreinte(jeton)] = message.id;
        Object.assign(message, { transcription, resume, langue });
        if (son) {
          message.audio = 'api/audio/' + idAudio;
          message.typeAudio = son.type;
        }
      });
    } catch (e) {
      if (son) unlinkSync(fichier);
      throw e;
    }
    return consulter(jeton);
  }

  async function traiter(req, chemin) {
    const jeton = /^\/api\/village\/([a-f0-9]{64})$/.exec(chemin)?.[1];
    if (!jeton && chemin !== '/api/village') throw new Refus(404, 'Signalement introuvable.');
    if (req.method === 'GET' && jeton) return consulter(jeton);
    if (req.method !== 'POST') throw new Refus(405, 'Méthode invalide.');
    if (!/^application\/json\b/.test(req.headers['content-type'] ?? '') ||
        (req.headers.origin && URL.parse(req.headers.origin)?.host !== req.headers.host)) {
      throw new Refus(403, 'Demande refusée.');
    }
    if (jeton) {
      const { confirme } = lireJson(await lireCorps(req, 1024));
      const { reference, statut } = consulter(jeton);
      if (typeof confirme !== 'boolean') throw new Refus(400, 'Réponse invalide.');
      if (statut !== 'a_confirmer') throw new Refus(409, 'Aucune réparation à confirmer.');
      modifier({ type: 'confirmer', id: reference, oui: confirme });
      return consulter(jeton);
    }

    // On ne fait pas confiance à un en-tête d'adresse transmis par le navigateur.
    const ip = req.socket.remoteAddress;
    const maintenant = horloge();
    for (const [cle, compteur] of depots) if (compteur.fin <= maintenant) depots.delete(cle);
    const compteur = depots.get(ip) ?? { fin: maintenant + 60_000, nombre: 0 };
    if (enCours >= 4 || compteur.nombre >= 12) throw new Refus(429, 'Trop de demandes. Réessayez dans un instant.');
    compteur.nombre++;
    depots.set(ip, compteur);
    enCours++;
    try {
      return await deposer(lireJson(await lireCorps(req, Math.ceil(MAX_AUDIO / 3) * 4 + 16_384)));
    } finally {
      enCours--;
    }
  }

  function ecouter(chemin, plage) {
    const id = /^\/api\/audio\/([a-f0-9]{40})$/.exec(chemin)?.[1];
    const message = registre().etat.messages.find((m) => m.audio === chemin.slice(1));
    if (!id || !message || !existsSync(join(repertoire, id))) throw new Refus(404, 'Vocal introuvable.');
    return servirFlux(join(repertoire, id), message.typeAudio, plage);
  }

  return { traiter, ecouter };
}
