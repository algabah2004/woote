// Démonstration temporaire isolée du registre municipal et des passerelles SMS.
import { createServer } from 'node:http';
import { creerDictee } from './dictee.js';
import { createPrivateKey, randomBytes, verify } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync } from 'node:fs';
import { creerServeur } from './application.js';
import { analyserVocal } from './voix.js';

const invitation = process.env.WOOTE_INVITATION;
if (!/^[a-z0-9-]+\.(?:trycloudflare\.com|workslocal\.exposed)$/.test(invitation)) throw new Error('Adresse de démonstration absente');
if (existsSync('.env')) process.loadEnvFile('.env');
Object.assign(process.env, { WOOTE_DEEPSEEK:'0', WOOTE_GEMINI:'0', WOOTE_MAIRE_IA:'1' });
const dossier = 'donnees/jury';
mkdirSync(dossier, {recursive:true, mode:0o700});
// Vérifier le passage par Internet avant de projeter l'adresse temporaire.
const fichierDictee = dossier + '/dictee.pem';
const cle = existsSync(fichierDictee) && createPrivateKey(readFileSync(fichierDictee));
const dictee = cle && creerDictee(cle);
async function verifierInvitation() {
  const nonce = randomBytes(16).toString('hex');
  try {
    const r = await fetch('https://' + invitation + '/api/dictee?nonce=' + nonce, {
      redirect:'error',signal:AbortSignal.timeout(10000),headers:{origin:'https://algabah2004.github.io',accept:'application/json'},
    });
    if (!r.ok) return false;
    return verify('sha256', Buffer.from(nonce), {key:cle,dsaEncoding:'ieee-p1363'}, Buffer.from((await r.json()).signature,'base64'));
  } catch { return false; }
}
// Une séance commune à tous les téléphones, séparée des anciens dépôts.
const posteJury = new WeakSet();
const mairie = creerServeur({ dossier, analyserVocal, posteJury, seanceJury:'jury:' + invitation, invitation, verifierInvitation });
createServer((req,res) => {
  if (dictee && req.url.startsWith('/api/dictee')) return dictee(req,res);
  // WorksLocal remplace Host par localhost. Garder le contrôle de l’origine
  // sur le nom public configuré et ignorer les en-têtes de transfert du client.
  if (invitation.endsWith('.workslocal.exposed')) req.headers.host = invitation;
  mairie.emit('request',req,res);
}).listen(8092, '127.0.0.1');
createServer((req, res) => {
  if (!/^(localhost|127\.0\.0\.1):8090$/.test(req.headers.host) ||
      (req.headers.origin && req.headers.origin !== 'http://' + req.headers.host) ||
      req.headers['sec-fetch-site'] === 'cross-site' && req.headers['sec-fetch-mode'] !== 'navigate') {
    res.writeHead(403).end();
    return;
  }
  posteJury.add(req);
  mairie.emit('request', req, res);
}).listen(8090,'127.0.0.1');
