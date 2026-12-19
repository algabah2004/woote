// À relancer quand l'adresse temporaire change. Seule la clé publique est publiée.
import { createPublicKey, generateKeyPairSync } from 'node:crypto';
import { existsSync, mkdirSync, writeFileSync, readFileSync } from 'node:fs';
const hote = process.argv[2] || new URL((await (await fetch('http://localhost:8090/api/qr')).json()).lien).hostname;
if (!/^[a-z0-9-]+\.(?:trycloudflare\.com|free\.pinggy\.net)$/.test(hote)) throw new Error('Hôte de démonstration invalide');
mkdirSync('donnees/jury',{recursive:true,mode:0o700});
const fichier = 'donnees/jury/dictee.pem';
if (!existsSync(fichier)) {
  const {privateKey} = generateKeyPairSync('ec',{namedCurve:'prime256v1'});
  writeFileSync(fichier,privateKey.export({type:'pkcs8',format:'pem'}),{flag:'wx',mode:0o600});
}
const cle = createPublicKey(readFileSync(fichier)).export({type:'spki',format:'der'}).toString('base64');
const chemin = 'voix.json';
const expiration = hote.endsWith('.free.pinggy.net') ? Date.parse(process.argv[3]) : undefined;
if (expiration !== undefined && !(expiration > Date.now() && expiration < Date.now()+3600000)) {
  throw new Error('Indiquer la fin de la séance Pinggy en UTC (moins d’une heure).');
}
const config = JSON.stringify({hote,cle,expiration},null,2)+'\n';
if (!existsSync(chemin) || readFileSync(chemin,'utf8') !== config) {
  writeFileSync(chemin,config);
  console.log('Pour activer la transcription sur GitHub Pages, publier la nouvelle version de voix.json.');
}
