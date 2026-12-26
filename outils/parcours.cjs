// Le parcours réel dans Chromium, avec un faux micro et des données inventées :
// serveur coupé, vocal gardé, page fermée, retour du réseau, réparation, confirmation, téléphone partagé.
// Il faut Playwright sur l'ordinateur. Lancer : node outils/parcours.cjs [dossier des captures]
const { chromium } = require('playwright');
const { spawn } = require('node:child_process');
const { mkdtempSync, rmSync } = require('node:fs');
const { tmpdir } = require('node:os');
const { join } = require('node:path');
const assert = require('node:assert/strict');

const PORT = 8790, U = `http://127.0.0.1:${PORT}/`;
const captures = process.argv[2];
const dossier = mkdtempSync(join(tmpdir(), 'woote-parcours-'));
const attendre = (ms) => new Promise((r) => setTimeout(r, ms));
let serveur, navigateur;

async function lancer() {
  serveur = spawn(process.execPath, ['serveur/serveur.js'], { cwd: join(__dirname, '..'), env: { ...process.env, PORT, DOSSIER: dossier, HOTE: '127.0.0.1', MOT_DE_PASSE: '' } });
  for (let i = 0; i < 50; i++, await attendre(100)) if (await fetch(U + 'api/services').catch(() => null)) return;
  throw new Error('Le serveur ne démarre pas');
}
const etat = async () => (await (await fetch(U + 'api/etat')).json()).etat;
const agir = async (a) => assert.equal((await fetch(U + 'api/action', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(a) })).status, 200);
async function jusqua(condition, quoi) {
  for (let i = 0; i < 100; i++, await attendre(100)) if (await condition()) { console.log('  bon :', quoi); return; }
  throw new Error('Jamais vu : ' + quoi);
}

(async () => {
  await lancer();
  navigateur = await chromium.launch({ args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'] });
  const contexte = await navigateur.newContext({ viewport: { width: 360, height: 640 }, isMobile: true, hasTouch: true, permissions: ['microphone'] });
  const erreurs = [];
  const ouvrir = async () => {
    const g = await contexte.newPage();
    g.on('pageerror', (e) => erreurs.push(e.message));
    g.on('dialog', (d) => d.accept());
    await g.goto(U + 'village.html');
    return g;
  };
  const voir = (g, nom) => captures && g.screenshot({ path: join(captures, nom + '.png') });
  const texte = (g, s) => g.textContent(s);

  let g = await ouvrir();
  await jusqua(() => g.evaluate(async () => !!(await navigator.serviceWorker.getRegistration())?.active), 'formulaire disponible hors ligne');
  serveur.kill();
  await g.click('#micro');
  await attendre(1500);
  await g.click('#micro');
  await g.click('#envoyer');
  await jusqua(() => g.isVisible('#selecteur'), 'village demandé avant le premier envoi');
  await g.click('#options button[value=lohene]');
  await jusqua(async () => (await texte(g, '#statut')) === 'Message gardé sur ce téléphone', 'vocal gardé, serveur coupé');
  await voir(g, 'garde');
  await g.close();

  await lancer();
  assert.equal((await etat()).messages.length, 0);
  g = await ouvrir();
  await jusqua(async () => (await etat()).messages[0]?.audio, 'vocal arrivé à la réouverture');
  const m = (await etat()).messages[0];
  assert.equal(m.fiche.village, 'lohene');
  await agir({ type: 'corriger', id: m.id, village: m.fiche.village, nature: 'panne_eau' });
  const { id } = (await etat()).tickets[0];
  await g.close();

  // L'agent, sur ordinateur. Un double appui ne doit pas annoncer une réparation.
  const poste = await navigateur.newPage({ viewport: { width: 1366, height: 768 } });
  poste.on('pageerror', (e) => erreurs.push(e.message));
  let accepter = false, questions = 0;
  poste.on('dialog', (d) => { questions++; return accepter ? d.accept() : d.dismiss(); });
  await poste.goto(U + 'bureau.html?mairie=1');
  await poste.click(`[data-id="${id}"][data-statut=transmis]`);
  await poste.click(`[data-id="${id}"][data-statut=a_confirmer]`);
  await attendre(400);
  assert.equal((await etat()).tickets[0].statut, 'transmis');
  assert.equal(questions, 1);
  accepter = true;
  await poste.click(`[data-id="${id}"][data-statut=a_confirmer]`);
  await jusqua(async () => (await etat()).tickets[0].statut === 'a_confirmer', 'réparation annoncée seulement après confirmation');
  await poste.click(`[data-id="${id}"][data-action=noter]`);
  await voir(poste, 'appel');
  await poste.click('[data-action=reponse]:not([data-oui])');
  await jusqua(async () => (await etat()).tickets[0].statut === 'ouvert', 'non du village noté après un appel');
  await jusqua(async () => /le village dit non/i.test(await poste.textContent('#contenu')), 'refus visible en mairie');
  await voir(poste, 'refus');
  await poste.close();
  for (const statut of ['transmis', 'a_confirmer']) await agir({ type: 'statut', id, statut });
  g = await ouvrir();
  await jusqua(async () => (await texte(g, '#mes-demandes span')) === 'La mairie attend votre réponse', 'réponse demandée à l’ouverture');
  await voir(g, 'reponse');
  await g.click('#mes-demandes');
  await g.click('#historique li button');
  // Réseau muet : on ne demande jamais « Est-ce réparé ? » sans montrer de quoi il s'agit.
  await g.click('#nouveau');
  await contexte.route('**/api/village/*', (r) => r.abort());
  const rouvrir = async () => { await g.click('#mes-demandes'); await g.click('#historique li button'); await attendre(300); };
  await rouvrir();
  assert.ok(await g.isVisible('#oui') && await g.isVisible('#dessin .eau') && (await texte(g, '#resume')).length > 3);
  await g.click('#nouveau');
  await g.evaluate(async () => { const [x] = await window.wooteBoite.lister(); await window.wooteBoite.changer(x.jeton, { libelle: undefined }); });
  await rouvrir();
  assert.ok(!(await g.isVisible('#oui')));
  await contexte.unroute('**/api/village/*');
  await g.click('#nouveau');
  await rouvrir();
  await jusqua(() => g.isVisible('#oui'), 'problème montré avant la question, même sur un réseau muet');
  // La réponse échoue pendant que le réseau revient : l'habitant doit le savoir.
  await contexte.route('**/api/village/*', async (r) => {
    if (r.request().method() !== 'POST') return r.continue();
    await attendre(500);
    return r.fulfill({ status: 503, contentType: 'application/json', body: '{}' });
  });
  await g.click('#oui');
  await g.evaluate(() => window.dispatchEvent(new Event('online')));
  await jusqua(async () => (await texte(g, '#connexion')) === 'Réponse non confirmée. Réessayez.', 'échec du « Oui » annoncé');
  await contexte.unroute('**/api/village/*');
  await g.click('#oui');
  await jusqua(async () => (await etat()).tickets[0].statut === 'clos', 'réparation confirmée par le village');

  await g.click('#nouveau');
  await contexte.setOffline(true);
  await g.click('#ecrire');
  await g.fill('#texte', 'ndox amul ñetti fan');
  await g.click('#envoyer');
  await jusqua(async () => (await texte(g, '#statut')) === 'Message gardé sur ce téléphone', 'texte gardé, téléphone hors réseau');
  await g.reload();
  await jusqua(async () => (await texte(g, '#statut')) === 'Message gardé sur ce téléphone', 'page rouverte sans réseau');
  await g.close();
  serveur.kill('SIGSTOP'); // le réseau est là, mais rien ne répond
  await contexte.setOffline(false);
  g = await ouvrir();
  await jusqua(async () => (await g.isVisible('#mes-demandes')) && (await texte(g, '#mes-demandes span')) === '1 message attend le réseau', 'demandes visibles sur un réseau muet');
  await g.click('#mes-demandes');
  assert.equal(await g.locator('#historique li').count(), 2);
  await g.click('#historique .fermer');
  serveur.kill('SIGCONT');
  await jusqua(async () => (await etat()).messages.length === 2, 'texte parti au retour du réseau');
  await attendre(800);
  assert.equal((await etat()).messages.length, 2, 'un seul exemplaire');

  await g.click('#mes-demandes');
  await g.click('#historique li button:last-child');
  await jusqua(async () => (await g.locator('#historique li').count()) === 1, 'demande retirée d’un téléphone partagé');
  assert.deepEqual(erreurs, []);
  console.log('Parcours complet.');
})().catch((e) => { console.error(e); process.exitCode = 1; }).finally(async () => {
  await navigateur?.close();
  serveur?.kill('SIGKILL'); // même figé
  rmSync(dossier, { recursive: true, force: true });
});
