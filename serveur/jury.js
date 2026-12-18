// Démonstration temporaire isolée du registre municipal et des passerelles SMS.
import { createServer } from 'node:http';
import { creerDictee } from './dictee.js';
import { createPrivateKey, randomBytes } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { creerServeur } from './application.js';
import { analyserVocal } from './voix.js';

const invitation = process.env.WOOTE_INVITATION;
if (!/^[a-z0-9-]+\.trycloudflare\.com$/.test(invitation)) throw new Error('Adresse de démonstration absente');
if (existsSync('.env')) process.loadEnvFile('.env');
Object.assign(process.env, { WOOTE_DEEPSEEK:'0', WOOTE_GEMINI:'0', WOOTE_MAIRE_IA:'1' });
const dossier = 'donnees/jury';
mkdirSync(dossier, {recursive:true, mode:0o700});
const chemin = dossier + '/acces.txt';
if (!existsSync(chemin)) writeFileSync(chemin, randomBytes(20).toString('base64url') + '\n', {flag:'wx',mode:0o600});
const motDePasse = readFileSync(chemin,'utf8').trim();
if (motDePasse.length < 20) throw new Error('Accès jury invalide');
const mairie = creerServeur({ dossier, analyserVocal, motDePasse, invitation });
// Le tunnel ne donne accès qu’au port protégé, jamais au raccourci local.
const fichierDictee = dossier + '/dictee.pem';
const dictee = existsSync(fichierDictee) && creerDictee(createPrivateKey(readFileSync(fichierDictee)));
createServer((req,res) => {
  if (dictee && req.url.startsWith('/api/dictee')) return dictee(req,res);
  mairie.emit('request',req,res);
}).listen(8092, '127.0.0.1');
createServer((req, res) => {
  if (!/^(localhost|127\.0\.0\.1):8090$/.test(req.headers.host) ||
      (req.headers.origin && req.headers.origin !== 'http://' + req.headers.host) ||
      req.headers['sec-fetch-site'] === 'cross-site' && req.headers['sec-fetch-mode'] !== 'navigate') {
    res.writeHead(403).end();
    return;
  }
  req.headers.authorization = 'Basic ' + Buffer.from('mairie:' + motDePasse).toString('base64');
  mairie.emit('request', req, res);
}).listen(8090,'127.0.0.1');
