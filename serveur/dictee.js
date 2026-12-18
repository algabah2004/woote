// Seule l'interface publique de démonstration peut appeler cette route depuis le navigateur.
// Ni accès au registre, ni stockage, ni appel à une API IA externe.
import { sign } from 'node:crypto';
import { disponible, transcrire } from './wolof.js';

const origine = 'https://algabah2004.github.io';
const maximum = 800_000;
export function creerDictee(cle, reconnaitre = transcrire) {
  let limite = 0, nombre = 0, enCours = 0;
  return async function dictee(req, res) {
    const finir = (code, objet) => {
      if (!res.destroyed) res.writeHead(code).end(objet && JSON.stringify(objet));
    };
    res.setHeader('cache-control','no-store');
    res.setHeader('vary','Origin');
    if (req.headers.origin !== origine) return finir(403);
    res.setHeader('access-control-allow-origin',origine);
    res.setHeader('content-type','application/json; charset=utf-8');
    // Un défi frais prouve que l'adresse temporaire correspond toujours au poste attendu.
    const nonce = /^\/api\/dictee\?nonce=([a-f0-9]{32})$/.exec(req.url)?.[1];
    if (nonce && req.method === 'GET') {
      const signature = sign('sha256',Buffer.from(nonce),{key:cle,dsaEncoding:'ieee-p1363'});
      return finir(200,{signature:signature.toString('base64'),francais:disponible('fr'),wolof:disponible('wo')});
    }
    const langue = /^\/api\/dictee\/(fr|wo)$/.exec(req.url)?.[1];
    if (!langue) return finir(404);
    if (req.method === 'OPTIONS') {
      res.setHeader('access-control-allow-methods','POST');
      res.setHeader('access-control-allow-headers','Content-Type');
      res.setHeader('access-control-max-age','600');
      return finir(204);
    }
    if (req.method !== 'POST') return finir(405);
    const type = req.headers['content-type'];
    if (!/^audio\/(webm|mp4|ogg)$/.test(type)) return finir(415);
    if (+req.headers['content-length'] > maximum) return finir(413);
    if (Date.now() >= limite) { limite = Date.now()+60000; nombre = 0; }
    if (enCours >= 2 || nombre >= 12) return finir(429);
    nombre++;
    enCours++;
    try {
      const morceaux = [];
      let taille = 0;
      for await (const morceau of req) {
        taille += morceau.length;
        if (taille > maximum) return finir(413);
        morceaux.push(morceau);
      }
      if (taille < 32) return finir(400);
      const audio = 'data:' + type + ';base64,' + Buffer.concat(morceaux).toString('base64');
      const texte = await reconnaitre(audio,langue);
      finir(200,{texte});
    } catch { finir(503); }
    finally { enCours--; }
  };
}
