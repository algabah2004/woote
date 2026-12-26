// Écrire sans rien perdre quand le courant est coupé, et garder une copie du registre par jour.
import { closeSync, copyFileSync, fsyncSync, mkdirSync, openSync, readFileSync, readdirSync, renameSync, rmSync, unlinkSync, writeFileSync } from 'node:fs';
import { basename, dirname, join } from 'node:path';

const JOURS_GARDES = 7;
const COPIE = /^registre-\d{4}-\d{2}-\d{2}\.json$/;

// « Écrit » ne veut pas dire « sur le disque » : le système garde les données en mémoire quelques secondes.
function forcer(chemin) {
  let f;
  try {
    f = openSync(chemin, 'r');
    fsyncSync(f);
  } catch (e) {
    if (!['EISDIR', 'EPERM', 'EINVAL', 'EACCES'].includes(e.code)) throw e; // Windows ne sait pas le faire sur un dossier
  } finally {
    if (f !== undefined) closeSync(f);
  }
}

/** Écrit un fichier neuf ou remplace l'ancien d'un seul coup : après une coupure, on lit l'un ou l'autre, jamais un mélange. */
export function ecrire(fichier, contenu, mode = 0o600) {
  const provisoire = `${fichier}.tmp`;
  const f = openSync(provisoire, 'w', mode);
  try {
    writeFileSync(f, contenu);
    fsyncSync(f);
  } catch (e) {
    rmSync(provisoire, { force: true }); // disque plein : ne pas garder un reste qui prend la place
    throw e;
  } finally {
    closeSync(f);
  }
  renameSync(provisoire, fichier);
  forcer(dirname(fichier));
}

export function listerCopies(dossier) {
  try {
    return readdirSync(join(dossier, 'copies')).filter((n) => COPIE.test(n)).sort().reverse();
  } catch (e) {
    if (['ENOENT', 'ENOTDIR'].includes(e.code)) return [];
    throw e;
  }
}

/** Avant la première modification du jour, garde le registre tel qu'il était. Les copies de plus de sept jours d'usage partent. */
export function copierDuJour(fichier, maintenant) {
  const dossier = dirname(fichier);
  const nom = `registre-${new Date(maintenant).toISOString().slice(0, 10)}.json`;
  const copies = listerCopies(dossier);
  if (copies.includes(nom)) return;
  mkdirSync(join(dossier, 'copies'), { recursive: true, mode: 0o700 });
  const provisoire = join(dossier, 'copies', `${nom}.tmp`);
  try {
    copyFileSync(fichier, provisoire);
  } catch (e) {
    if (e.code === 'ENOENT') return; // premier jour : rien à copier
    throw e;
  }
  forcer(provisoire);
  renameSync(provisoire, join(dossier, 'copies', nom));
  forcer(join(dossier, 'copies'));
  // Une copie datée du futur vient d'une horloge fausse : elle ne prend pas la place d'une vraie.
  for (const vieille of [nom, ...copies.filter((n) => n < nom)].sort().reverse().slice(JOURS_GARDES)) unlinkSync(join(dossier, 'copies', vieille));
}

/** La copie la plus avancée qui se lit vraiment. On compare les révisions : la date dépend d'une horloge qui peut être fausse. */
export function copieLisible(fichier) {
  const dossier = dirname(fichier);
  let meilleure;
  for (const nom of listerCopies(dossier)) {
    const chemin = join(dossier, 'copies', nom);
    try {
      const { etat, revision = 0 } = JSON.parse(readFileSync(chemin, 'utf8'));
      if (etat && !(revision <= meilleure?.revision)) meilleure = { chemin, revision };
    } catch { /* copie abîmée : on passe à la suivante */ }
  }
  return meilleure?.chemin;
}

export function messageAbime(fichier) {
  const copie = copieLisible(fichier);
  return `Registre illisible : ${fichier}. Rien n’a été effacé. ${copie
    ? `Pour reprendre au ${basename(copie).slice(9, 19)}, renommez ${basename(fichier)}, puis copiez ${copie} sous le nom ${fichier}.`
    : 'Aucune copie de secours n’a été trouvée.'}`;
}

/** Un registre absent est normal au premier jour. S'il reste des copies, il a été déplacé ou perdu. */
export function messageAbsent(fichier) {
  const copie = copieLisible(fichier);
  return copie && `Registre absent : ${fichier}, mais des copies de secours existent. Rien n’a été effacé. Pour reprendre au ${basename(copie).slice(9, 19)}, copiez ${copie} sous le nom ${fichier}. Pour repartir de zéro, rangez d’abord le dossier copies ailleurs.`;
}
