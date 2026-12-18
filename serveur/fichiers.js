// Les fichiers que le navigateur peut demander : la page, le code de src/, la carte, les polices et les médias.
// On ne construit jamais un chemin libre : un fichier est servi seulement si son nom figure dans le dossier.
import { createReadStream, readFileSync, readdirSync, statSync } from 'node:fs';
import { dirname, extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const RACINE = join(dirname(fileURLToPath(import.meta.url)), '..');
const DOSSIERS = {
  maplibre: { '.mjs': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8' },
  polices: { '.woff2': 'font/woff2' },
  medias: { '.zip': 'application/zip', '.mp3': 'audio/mpeg', '.vtt': 'text/vtt; charset=utf-8', '.mp4': 'video/mp4', '.gif': 'image/gif', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml' },
};

function nomsDans(dossier) {
  try {
    return readdirSync(dossier, { withFileTypes: true }).filter((f) => f.isFile()).map((f) => f.name);
  } catch (e) {
    if (e.code === 'ENOENT') return []; // le dossier n'existe pas encore
    throw e;
  }
}

/** Lit « bytes=100-199 », « bytes=100- » ou « bytes=-50 ». Renvoie null si toute la vidéo est demandée. */
function lirePlage(entete, taille) {
  const m = /^bytes=(\d*)-(\d*)$/.exec(entete ?? '');
  if (!m || (!m[1] && !m[2])) return null;
  const debut = m[1] ? Number(m[1]) : Math.max(0, taille - Number(m[2]));
  const fin = m[1] && m[2] ? Math.min(Number(m[2]), taille - 1) : taille - 1;
  return { debut, fin, valide: debut <= fin };
}

/** Renvoie une fonction (chemin, en-tête Range) qui donne { code, entetes, contenu ou flux }, ou null. */
export function creerFichiers(racine = RACINE) {
  // La liste de src/ est lue une fois au démarrage : après l'ajout d'un fichier, on relance le serveur.
  const pages = new Map([['/', ['index.html', 'text/html']], ['/style.css', ['style.css', 'text/css']]]);
  for (const [nom, type] of [['index.html','text/html'], ['bureau.html','text/html'], ['pitch.html','text/html'], ['credits.html','text/html'], ['pitch.css','text/css'], ['accueil.css','text/css'], ['hors-ligne.js','text/javascript'], ['theme.css','text/css'], ['mairie.css','text/css'], ['oral.css','text/css'], ['village.html', 'text/html'], ['village.css', 'text/css']]) {
    if (nomsDans(racine).includes(nom)) pages.set('/' + nom, [nom, type]);
  }
  for (const nom of nomsDans(join(racine, 'src'))) {
    if (extname(nom) === '.js') pages.set(`/src/${nom}`, [`src/${nom}`, 'text/javascript']);
  }

  return function servir(chemin, plageDemandee) {
    if (pages.has(chemin)) {
      const [nom, type] = pages.get(chemin);
      let contenu = readFileSync(join(racine, nom), 'utf8');
      // Cette balise dit à la page qu'un vrai serveur lui répond.
      if (chemin === '/' || chemin === '/index.html' || chemin === '/bureau.html' || chemin === '/pitch.html' || chemin === '/village.html') contenu = contenu.replace('<meta charset="utf-8">', '<meta charset="utf-8">\n<meta name="woote-serveur" content="1">');
      return { code: 200, entetes: { 'content-type': `${type}; charset=utf-8` }, contenu };
    }

    const [, dossier, nomCode] = /^\/(maplibre|polices|medias)\/([^/]+)$/.exec(chemin) ?? [];
    if (!dossier) return null;
    let nom;
    try { nom = decodeURIComponent(nomCode); } catch { return null; }
    const type = DOSSIERS[dossier][extname(nom)];
    if (!type || !nomsDans(join(racine, dossier)).includes(nom)) return null;

    const fichier = join(racine, dossier, nom);
    return servirFlux(fichier, type, plageDemandee);
  };
}

export function servirFlux(fichier, type, plageDemandee) {
  const taille = statSync(fichier).size;
  const entetes = { 'content-type': type, 'cache-control': type.startsWith('audio/') ? 'no-store' : 'private, max-age=300' };
  if (type === 'video/mp4' || type.startsWith('audio/')) {
    // Le navigateur demande une vidéo par morceaux pour pouvoir avancer dedans.
    entetes['accept-ranges'] = 'bytes';
    const plage = lirePlage(plageDemandee, taille);
    if (plage && !plage.valide) return { code: 416, entetes: { 'content-range': `bytes */${taille}` }, contenu: '' };
    if (plage) {
      const { debut, fin } = plage;
      Object.assign(entetes, { 'content-range': `bytes ${debut}-${fin}/${taille}`, 'content-length': fin - debut + 1 });
      return { code: 206, entetes, flux: createReadStream(fichier, { start: debut, end: fin }) };
    }
  }
  entetes['content-length'] = taille;
  return { code: 200, entetes, flux: createReadStream(fichier) };
}
