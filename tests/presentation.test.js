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
  assert.match(page,/id="progression"/);
  assert.match(page,/id="grand"/);
  assert.doesNotMatch(page,/sommaire|id="chapitres"|id="menu"/i);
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

test('La dictée française reconnaît une coupure sans changer les négations ni le wolof', () => {
  const message = 'Bonjour Monsieur le Mère. Nous avons une coupeur d’eau depuis trois jours.';
  const texte = transcriptionUtile(message, 'fr');
  assert.equal(texte, 'Bonjour Monsieur le maire. Nous avons une coupure d’eau depuis trois jours.');
  const fiche = trier(texte, 'lohene');
  assert.equal(fiche.type, 'sans_eau');
  assert.equal(fiche.jours, 3);
  assert.equal(fiche.urgence, 'haute');
  assert.equal(transcriptionUtile(message, 'wo'), message);
  assert.equal(transcriptionUtile('Un coupeur de bois', 'fr'), 'Un coupeur de bois');
  for (const t of ['Aucune coupeur d’eau', 'Ce n’est pas une coupure d’eau', 'Pas de coupure d’eau']) {
    assert.equal(trier(transcriptionUtile(t, 'fr')).domaine, 'averifier');
  }
});

test('Les alertes de forage et d’éclairage résistent aux confusions de la dictée', () => {
  const eau = transcriptionUtile('La pompe du forage est en panne. Nous sommes sansos depuis trois jours.', 'fr');
  assert.equal(trier(eau).type, 'sans_eau');
  assert.equal(trier(transcriptionUtile('Les lampadeurs du village sont en panne.', 'fr')).type, 'lumiere');
  assert.equal(transcriptionUtile('Nous sommes sansos depuis hier.', 'fr'), 'Nous sommes sansos depuis hier.');
});

test('L’accueil public rejoint la même séance que le QR et identifie les images datées', () => {
  const page = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  assert.equal(page.match(/<a [^>]*href="jury\.html"/g)?.length, 2);
  assert.match(page, /<a class="bureau" href="jury\.html\?mairie=1"/);
  assert.match(page, /Sentinel.2.+Google Earth Engine/);
  assert.match(page, /15 oct\. au 6 déc\. 2026/);
  assert.doesNotMatch(page, /satellite.{0,24}temps réel/i);
  for (const e of exemples) assert.ok(existsSync(new URL('../medias/' + e.image + '.webp', import.meta.url)));
});

test('Les deux films sont sous-titrés en français et le nom reste écrit Woote', () => {
  for (const nom of ['woote','presentation']) {
    const vtt = readFileSync(new URL('../medias/' + nom + '.vtt', import.meta.url), 'utf8');
    assert.match(vtt, /^WEBVTT/);
    assert.match(vtt, /Woote/);
    assert.doesNotMatch(vtt, /Wouté|Woté|Wôté/);
    const cues = [...vtt.matchAll(/^(\d\d:\d\d:\d\d\.\d{3}) --> (\d\d:\d\d:\d\d\.\d{3})$/gm)];
    assert.ok(cues.length > 10);
    for (const [i,[,debut,fin]] of cues.entries()) {
      assert.ok(debut < fin);
      if (i) assert.ok(cues[i-1][2] <= debut);
    }
  }
});

test('Le film présente les trois voix locales puis le suivi du signalement en français', () => {
  const lire = nom => readFileSync(new URL('../' + nom, import.meta.url),'utf8');
  const sousTitres = lire('medias/presentation.vtt');
  assert.deepEqual([...sousTitres.matchAll(/^\[([^\]]+)\]/gm)].map(m => m[1]), ['Sérère', 'Pulaar', 'Wolof', 'Français']);
  assert.match(sousTitres, /sérère et en pulaar, un agent écoute/);
  assert.match(lire('credits.html'), /openslr\.org\/151\//);
  const media = lire('pitch.html').match(/<source src="(medias\/presentation\.mp4[^"]*)"/)[1];
  assert.ok(lire('index.html').includes('href="' + media + '"'));
});

test('accès mairie du jury sans compte depuis le site, le reçu et le diaporama', () => {
  const lire = nom => readFileSync(new URL('../'+nom,import.meta.url),'utf8');
  const portail = lire('jury.html');
  assert.match(portail,/location\.replace\(mairie \? new URL\('bureau\.html\?mairie=1',seance\.formulaire\)/);
  assert.match(portail,/if \(mairie\) return location\.replace\('bureau\.html\?mairie=1'\)/);
  assert.doesNotMatch(portail + lire('src/pitch.js'),/compte agent|réservé aux agents|mot de passe/i);
  assert.match(lire('src/village.js'),/Voir ma demande côté mairie/);
  assert.match(lire('village.html'),/id="voir-demo" href="bureau\.html\?mairie=1"/);
});
