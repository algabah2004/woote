// Les fichiers que le navigateur peut demander : la page, le code de src/, la carte, les polices et les médias.
// On ne construit jamais un chemin libre : un fichier est servi seulement si son nom figure dans le dossier.
import { createHash } from 'node:crypto';
import { brotliCompressSync, constants, gzipSync } from 'node:zlib';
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

/** Compresse un texte si le navigateur le demande : trois à cinq fois moins de data. */
export function compresser(texte, accepte = '', qualite = 5) {
  if (texte.length < 600) return { contenu: texte };
  if (/\bbr\b(?!;q=0(?:\.0*)?(?:,|$))/.test(accepte)) {
    return { contenu: brotliCompressSync(texte, { params: { [constants.BROTLI_PARAM_QUALITY]: qualite } }), encodage: 'br' };
  }
  if (/\bgzip\b(?!;q=0(?:\.0*)?(?:,|$))/.test(accepte)) return { contenu: gzipSync(texte), encodage: 'gzip' };
  return { contenu: texte };
}

// Même si un texte piégé arrivait dans une page, le navigateur n'exécuterait que le code de Woote.
// Les tuiles de la carte viennent d'autres sites, d'où « https: » pour les images et les données.
function politique(page) {
  const empreintes = [...page.matchAll(/<script(?: type="module")?>([\s\S]*?)<\/script>/g)]
    .map(([, code]) => `'sha256-${createHash('sha256').update(code).digest('base64')}'`);
  return ["default-src 'self'", ["script-src 'self'", ...empreintes].join(' '), "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob: https:", "connect-src 'self' data: blob: https:", "media-src 'self' data: blob:", "worker-src 'self' blob:",
    "object-src 'none'", "base-uri 'none'", "form-action 'self'", "frame-ancestors 'none'"].join('; ');
}

const connue = (demandee, etiquette) => String(demandee ?? '').split(',').some((e) => e.trim().replace(/^W\//, '') === etiquette);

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

  const compresses = new Map(); // une entrée par page et par encodage

  return function servir(chemin, plageDemandee, { accepte, etiquette, prefixe = '' } = {}) {
    if (pages.has(chemin)) {
      const [nom, type] = pages.get(chemin);
      let contenu = readFileSync(join(racine, nom), 'utf8');
      // Cette balise dit à la page qu'un vrai serveur lui répond.
      if (chemin === '/' || chemin === '/index.html' || chemin === '/bureau.html' || chemin === '/pitch.html' || chemin === '/village.html') contenu = contenu.replace('<meta charset="utf-8">', '<meta charset="utf-8">\n<meta name="woote-serveur" content="1">');
      if (type === 'text/html') contenu = contenu.replace('<head>', '<head>' + prefixe);
      const version = `"${createHash('sha256').update(contenu).digest('base64url').slice(0, 20)}"`;
      // Trente secondes sans rien redemander : hors-ligne.js reprend ce que la page vient de charger, sans le repayer.
      // Ensuite, le navigateur demande seulement si le fichier a changé.
      const entetes = { 'content-type': `${type}; charset=utf-8`, 'cache-control': 'private, max-age=30, must-revalidate', etag: version, vary: 'accept-encoding' };
      if (type === 'text/html') entetes['content-security-policy'] = politique(contenu);
      if (connue(etiquette, version)) return { code: 304, entetes };
      const cle = `${chemin} ${/\bbr\b/.test(accepte)} ${/\bgzip\b/.test(accepte)}`;
      if (compresses.get(cle)?.version !== version) compresses.set(cle, { version, ...compresser(contenu, accepte, 10) });
      const pret = compresses.get(cle);
      if (pret.encodage) entetes['content-encoding'] = pret.encodage;
      return { code: 200, entetes, contenu: pret.contenu };
    }

    const [, dossier, nomCode] = /^\/(maplibre|polices|medias)\/([^/]+)$/.exec(chemin) ?? [];
    if (!dossier) return null;
    let nom;
    try { nom = decodeURIComponent(nomCode); } catch { return null; }
    const type = DOSSIERS[dossier][extname(nom)];
    if (!type || !nomsDans(join(racine, dossier)).includes(nom)) return null;

    const fichier = join(racine, dossier, nom);
    return servirFlux(fichier, type, plageDemandee, etiquette);
  };
}

export function servirFlux(fichier, type, plageDemandee, etiquette) {
  const { size: taille, mtimeMs } = statSync(fichier);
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
  if (/^(font|image|text)\//.test(type)) {
    entetes.etag = `"${taille.toString(36)}-${Math.round(mtimeMs).toString(36)}"`;
    if (type.startsWith('font/')) entetes['cache-control'] = 'private, max-age=2592000';
    if (connue(etiquette, entetes.etag)) return { code: 304, entetes };
  }
  entetes['content-length'] = taille;
  return { code: 200, entetes, flux: createReadStream(fichier) };
}
