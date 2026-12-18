import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { transcriptionUtile } from '../src/qualite-voix.js';
import { trier } from '../src/tri.js';
import { exemples } from '../src/exemples.js';
import { creerFichiers } from '../serveur/fichiers.js';

test('Une sortie de bruit seule est confiée à un agent', () => {
  for (const t of ['[i] [i]', '[bruit]', '...', 'x x x', null]) assert.equal(transcriptionUtile(t), '');
  assert.equal(transcriptionUtile('[bruit] ndox amul ñetti fan'), 'ndox amul ñetti fan');
  assert.equal(transcriptionUtile('Ɓe njooɗii'), 'Ɓe njooɗii');
  assert.equal(transcriptionUtile('Urgence !'), 'Urgence !');
});

test('Les six messages de l’accueil ont des enregistrements et des classements distincts', () => {
  assert.deepEqual(exemples.map(e => trier(e.texte).type), ['piste','ecole','sante','sans_eau','lumiere','equipement']);
  for (const e of exemples) {
    assert.ok(e.onde.length && e.duree > 0);
    for (const ext of ['mp3','jpg']) assert.ok(existsSync(new URL('../medias/' + e.image + '.' + ext, import.meta.url)));
  }
});

test('Les huit diapositives contiennent le film en cinquième position', () => {
  const sections = readFileSync(new URL('../pitch.html', import.meta.url),'utf8').split(/<section\b/).slice(1);
  assert.equal(sections.length,8);
  assert.match(sections[4], /presentation\.mp4/);
  assert.match(sections[4], /presentation\.vtt/);
});

test('La mairie reconnaît le serveur et la vidéo accepte les lectures partielles', () => {
  const servir = creerFichiers();
  for (const page of ['/', '/index.html', '/bureau.html','/village.html']) assert.match(servir(page).contenu, /name="woote-serveur"/);
  for (const nom of ['presentation.mp4','piste.mp3']) {
    const partie = servir('/medias/' + nom, 'bytes=0-31');
    assert.equal(partie.code, 206);
    assert.equal(partie.entetes['content-length'],32);
    partie.flux.destroy();
  }
  const piste = servir('/medias/presentation.vtt');
  assert.match(piste.entetes['content-type'],/^text\/vtt/);
  piste.flux.destroy();
});

test('le QR du jury reste accessible sur la dernière diapositive, dans la barre et en grand',()=>{
  const servir = creerFichiers();
  const page = servir('/pitch.html').contenu;
  assert.match(page,/name="woote-serveur"/);
  assert.match(page,/id="inviter"/);
  const huitieme = page.split(/<section\b/)[8].split('</section>')[0];
  assert.match(huitieme,/src="medias\/jury.svg"/);
  assert.match(huitieme,/id="agrandir-qr"/);
  const plein = page.split('<dialog id="participer"')[1];
  assert.match(plein,/https:\/\/algabah2004.github.io\/woote\/jury.html/);
  assert.match(plein,/src="medias\/jury.svg"/);
  assert.doesNotMatch(plein,/localhost|127\.0\.0\.1|trycloudflare/);
  assert.ok(existsSync(new URL('../jury.html',import.meta.url)));
  assert.ok(existsSync(new URL('../medias/jury.svg',import.meta.url)));
});
