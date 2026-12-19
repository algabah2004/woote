// Vérifier l'instance, ses deux pages et sa clé avant de modifier le portail.
import { writeFile } from 'node:fs/promises';
import { randomBytes, verify } from 'node:crypto';
const hote = process.argv[2]?.replace(/^https:\/\//,'').replace(/\/$/,'');
if (!/^[a-z0-9-]+\.up\.railway\.app$/.test(hote)) throw Error('Indiquez le domaine public Railway de Woote.');
async function lire(chemin) {
  const r = await fetch('https://' + hote + '/' + chemin, {
    redirect:'error',signal:AbortSignal.timeout(45000),headers:{origin:'https://algabah2004.github.io'},
  });
  if (!r.ok) throw Error(chemin + ' HTTP ' + r.status);
  return r;
}
const {cle} = await (await lire('api/sante')).json();
const nonce = randomBytes(16).toString('hex');
const {signature} = await (await lire('api/dictee?nonce=' + nonce)).json();
const key = Buffer.from(cle,'base64');
if (!verify('sha256',Buffer.from(nonce),{key,format:'der',type:'spki',dsaEncoding:'ieee-p1363'},Buffer.from(signature,'base64'))) {
  throw Error('Signature invalide.');
}
for (const page of ['bureau.html?mairie=1','village.html']) {
  if (!(await (await lire(page)).text()).includes('name="woote-jury"')) throw Error('Page jury indisponible.');
}
if (!(await (await lire('api/etat')).json()).etat?.messages) throw Error('Registre indisponible.');
await writeFile(new URL('../voix.json',import.meta.url),JSON.stringify({hote,cle},null,2)+'\n');
console.log('Portail prêt pour publication sur GitHub Pages.');
