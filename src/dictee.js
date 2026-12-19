// La démo sur GitHub Pages ne transmet que le son, sur action explicite de l'habitant.
// Pas de transfert de nom de village, de photo ou de texte au poste de transcription.
import { attendreServeur } from './reveil.js';
const options = { cache:'no-store', credentials:'omit', redirect:'error', referrerPolicy:'no-referrer' };
const octets = chaine => Uint8Array.from(atob(chaine), c => c.charCodeAt(0));

export async function joindreDictee(signaler) {
  if (location.origin !== 'https://algabah2004.github.io' || !navigator.onLine) return;
  const signal = AbortSignal.timeout(30000);
  const config = await fetch('./voix.json', { ...options, signal });
  if (!config.ok) return;
  const {hote, cle} = await config.json();
  if (!/^[a-z0-9-]+\.(?:trycloudflare\.com|workslocal\.exposed|up\.railway\.app)$/.test(hote)) return;
  const url = 'https://' + hote + '/api/dictee';
  const nonce = crypto.randomUUID().replaceAll('-','');
  const r = await attendreServeur(url + '?nonce=' + nonce, signaler);
  if (!r.ok) return;
  const {signature,francais,wolof} = await r.json();
  const key = await crypto.subtle.importKey('spki', octets(cle), {name:'ECDSA',namedCurve:'P-256'}, false, ['verify']);
  if (!await crypto.subtle.verify({name:'ECDSA',hash:'SHA-256'}, key, octets(signature), new TextEncoder().encode(nonce))) return;
  const fin = Date.now()+120000;
  return {
    francais, wolof, formulaire:'https://' + hote + '/village.html',
    async transcrire(audio, langue) {
      if (Date.now() > fin) return (await joindreDictee())?.transcrire(audio,langue);
      const body = await (await fetch(audio)).blob();
      if (!['audio/webm','audio/mp4','audio/ogg'].includes(body.type) || !['fr','wo'].includes(langue)) return '';
      const r = await fetch(url + '/' + langue, { ...options, method:'POST', body, signal:AbortSignal.timeout(30000), keepalive:body.size < 60000 });
      return r.ok ? (await r.json()).texte : '';
    },
  };
}
