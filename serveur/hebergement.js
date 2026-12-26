// Démonstration publique. Les visiteurs ne peuvent consulter que le registre du jury.
import { createServer } from 'node:http';
import { createPrivateKey, createPublicKey, generateKeyPairSync } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { creerServeur } from './application.js';
import { creerDictee } from './dictee.js';
import { analyserVocal } from './voix.js';

export function heberger(dossier) {
  if (!dossier) throw new Error('Montez un volume persistant pour les données du jury.');
  mkdirSync(dossier, { recursive:true, mode:0o700 });
  const fichier = join(dossier,'dictee.pem');
  if (!existsSync(fichier)) {
    const {privateKey} = generateKeyPairSync('ec',{namedCurve:'prime256v1'});
    writeFileSync(fichier,privateKey.export({type:'pkcs8',format:'pem'}),{flag:'wx',mode:0o600});
  }
  const cle = createPrivateKey(readFileSync(fichier));
  const publique = createPublicKey(cle).export({type:'spki',format:'der'}).toString('base64');
  const dictee = creerDictee(cle);
  const mairie = creerServeur({dossier, enteteAdresse:process.env.ENTETE_ADRESSE?.toLowerCase(), analyserVocal, posteJury:new WeakSet(), seanceJury:'jury-public'});
  return createServer((req,res) => {
    if (req.url === '/api/sante' && req.method === 'GET') {
      res.writeHead(200,{'content-type':'application/json','cache-control':'no-store'});
      return res.end(JSON.stringify({cle:publique}));
    }
    if (req.url.startsWith('/api/dictee')) return dictee(req,res);
    mairie.emit('request',req,res);
  });
}
