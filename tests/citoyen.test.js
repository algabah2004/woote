import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { creerServeur } from '../serveur/application.js';

const vocal = { village: 'lohene', langue: 'wo', audio: 'data:audio/webm;codecs=opus;base64,YWJj', consentementIA: true };
const authorization = 'Basic ' + Buffer.from('mairie:test').toString('base64');

async function lancer(t, options = {}) {
  const dossier = options.dossier ?? mkdtempSync(join(tmpdir(), 'woote-citoyen-'));
  const serveur = creerServeur({ dossier, motDePasse: 'test', ...options });
  await new Promise((resolve) => serveur.listen(0, '127.0.0.1', resolve));
  t.after(() => {
    serveur.close();
    serveur.closeAllConnections();
    if (!options.dossier) rmSync(dossier, { recursive: true, force: true });
  });
  const url = 'http://127.0.0.1:' + serveur.address().port + '/';
  const get = (chemin, headers = {}) => fetch(url + chemin, { headers });
  const post = (chemin, corps, headers = {}) => fetch(url + chemin, {
    method: 'POST', headers: { 'content-type': 'application/json', ...headers }, body: JSON.stringify(corps),
  });
  return {
    dossier, get, post,
    etat: async () => (await (await get('api/etat', { authorization })).json()).etat,
    action: async (corps) => assert.equal((await post('api/action', corps, { authorization })).status, 200),
  };
}

test('vocal, lecture protégée, suivi persistant et confirmation du village', async (t) => {
  const s = await lancer(t, { analyserVocal: async (demande) => {
    assert.equal(demande.audio, vocal.audio);
    return { transcription: 'Ndox amul', resume: 'Manque d’eau', texte: 'Pas d’eau' };
  } });
  const r = await (await s.post('api/village', vocal)).json();
  assert.equal(r.statut, 'ouvert');
  assert.equal(r.transcription, 'Ndox amul');
  assert.equal(r.resume, 'Manque d’eau');
  const suivi = 'api/village/' + r.jeton;
  const b = await lancer(t, { dossier: s.dossier });
  assert.deepEqual(await (await b.get(suivi)).json(), r);
  const etat = await b.etat();
  assert.ok(!JSON.stringify(etat).includes(r.jeton));
  const m = etat.messages[0];
  assert.equal(m.suite, r.reference);
  assert.equal((await b.get(m.audio)).status, 401);
  assert.equal(await (await b.get(m.audio, { authorization })).text(), 'abc');
  const extrait = await b.get(m.audio, { authorization, range: 'bytes=1-2' });
  assert.equal(extrait.status, 206);
  assert.equal(await extrait.text(), 'bc');
  assert.equal((await b.post(suivi, { confirme: true })).status, 409);
  for (const confirme of [false, true]) {
    for (const statut of ['transmis', 'a_confirmer']) {
      await b.action({ type: 'statut', id: r.reference, statut });
      assert.equal((await (await b.get(suivi)).json()).statut, statut);
    }
    assert.equal((await b.post(suivi, { confirme: 'true' })).status, 400);
    assert.equal((await (await b.post(suivi, { confirme })).json()).statut, confirme ? 'clos' : 'ouvert');
  }
});

test('sans consentement ou IA indisponible, tri local et classement manuel du vocal', async (t) => {
  let appels = 0;
  const s = await lancer(t, { analyserVocal: async () => { appels++; throw new Error('Hors ligne'); } });
  const texte = await (await s.post('api/village', { village: 'lohene', texte: 'Piste coupée' })).json();
  assert.equal(texte.statut, 'ouvert');
  assert.equal(appels, 0);
  const recu = await (await s.post('api/village', vocal)).json();
  assert.equal(appels, 1);
  assert.equal(recu.statut, 'a_verifier');
  assert.equal(recu.transcription, '');
  await s.action({ type: 'corriger', id: recu.reference, village: 'lohene', nature: 'piste' });
  const corrige = await (await s.get('api/village/' + recu.jeton)).json();
  assert.equal(corrige.reference, texte.reference);
  assert.equal((await s.etat()).tickets[0].signalements, 2);
});

test('la page citoyenne ne donne pas accès au registre, les saisies invalides sont refusées', async (t) => {
  const s = await lancer(t);
  for (const page of ['village.html', 'village.css', 'src/village.js', 'src/villages.js', 'polices/text.woff2']) assert.equal((await s.get(page)).status, 200);
  for (const page of ['', 'api/etat', 'src/app.js']) assert.equal((await s.get(page)).status, 401);
  assert.equal((await s.get('api/village/' + 'a'.repeat(64))).status, 404);
  for (const erreur of [{ audio: '' }, { village: 'inconnu' }, { audio: 'data:text/html;base64,YWJj' }, { langue: [] }]) {
    assert.equal((await s.post('api/village', { ...vocal, ...erreur })).status, 400);
  }
  assert.equal((await s.post('api/village', vocal, { origin: 'https://ailleurs.example' })).status, 403);
  assert.equal((await s.etat()).messages.length, 0);
});

test('la limite par adresse protège le quota et expire après une minute', async (t) => {
  let maintenant = Date.now();
  let appels = 0;
  const s = await lancer(t, { horloge: () => maintenant, analyserVocal: async () => { appels++; return null; } });
  const envoyer = () => s.post('api/village', { village: 'hafe', texte: 'pas d’eau', consentementIA: true });
  for (let i = 0; i < 12; i++) assert.equal((await envoyer()).status, 200);
  assert.equal((await envoyer()).status, 429);
  assert.equal(appels, 12);
  maintenant += 60_000;
  assert.equal((await envoyer()).status, 200);
});

test('le QR de participation est réservé à la mairie et ne contient aucune clé', async t => {
  const s = await lancer(t);
  assert.equal((await s.get('api/qr')).status, 401);
  const qr = await (await s.get('api/qr', { authorization })).json();
  assert.match(qr.image, /^data:image\/png;base64,/);
  const services = await (await s.get('api/services')).json();
  assert.deepEqual(Object.keys(services).sort(), ['deepseek', 'francais', 'gemini', 'wolof']);
  assert.ok(Object.values(services).every(v => typeof v === 'boolean'));
});

test('Les photos avant et après sont réservées à la mairie', async t => {
  const s = await lancer(t);
  const photo = 'data:image/jpeg;base64,' + Buffer.from([255,216,255,217]).toString('base64');
  const corps = {village:'lohene', texte:'Pas d’eau depuis trois jours', photo};
  assert.equal((await s.post('api/village',{...corps,photo:'bad'})).status,400);
  const d = await (await s.post('api/village',corps)).json();
  assert.equal(d.statut,'ouvert');
  for (const statut of ['transmis','a_confirmer']) await s.action({type:'statut',id:d.reference,statut});
  const reponse = await s.post('api/village/'+d.jeton,{confirme:true,photo});
  assert.equal((await reponse.json()).statut,'clos');
  const m = (await s.etat()).messages[0];
  for (const url of [m.photo,m.apres]) {
    assert.equal((await s.get(url)).status,401);
    const image = await s.get(url,{authorization});
    assert.equal(image.headers.get('content-type'),'image/jpeg');
    assert.equal(image.headers.get('cache-control'),'no-store');
  }
});

test('Aperçu wolof sans dépôt et accord explicite', async t => {
  const s = await lancer(t);
  const audio = 'data:audio/wav;base64,QUJD';
  assert.equal((await s.post('api/village/transcription',{audio})).status,400);
  const r = await s.post('api/village/transcription',{audio,consentementIA:true});
  assert.deepEqual(await r.json(),{texte:''});
  assert.equal((await s.etat()).messages.length,0);
});

test('Le QR de la mairie locale ouvre le formulaire HTTPS partagé', async t => {
  const s = await lancer(t,{invitation:'jury.example.org'});
  const qr = await (await s.get('api/qr',{authorization})).json();
  assert.equal(qr.lien,'https://jury.example.org/village.html');
  for (const page of ['hors-ligne.js','theme.css','src/theme.js','src/terrain.js','src/tri.js']) assert.equal((await s.get(page)).status,200);
});

test('un vocal seul devient une alerte sans classement manuel', async t => {
  const s = await lancer(t, { analyserVocal: async ({analyseLocale}) => {
    if (analyseLocale) return { transcription:'Ndox amul ñetti fan' };
  }});
  const d = await (await s.post('api/village',{...vocal,langue:'wo',analyseLocale:true})).json();
  assert.equal(d.statut,'ouvert');
  assert.equal(d.alerte,'Pas d’eau · depuis 3 jours · priorité haute');
  const {tickets, messages} = await s.etat();
  assert.equal(tickets[0].village,'lohene');
  assert.equal(tickets[0].urgence,'haute');
  assert.equal(tickets[0].jours,3);
  assert.equal(messages[0].aVerifier,false);
  assert.equal(tickets[0].id,d.reference);
});

test('le reçu précède la transcription et une seule alerte est créée à la fin', {timeout:6000}, async t => {
  const {promise, resolve} = Promise.withResolvers();
  const s = await lancer(t, {analyserVocal:()=>promise});
  const recu = await (await s.post('api/village',{...vocal,analyseLocale:true,differe:true})).json();
  assert.equal(recu.enAnalyse,true);
  assert.equal(recu.statut,'a_verifier');
  assert.equal((await s.etat()).messages.length,1);
  resolve({transcription:'Ndox amul ñetti fan'});
  const suivi = await (await s.get('api/village/'+recu.jeton)).json();
  assert.equal(suivi.enAnalyse,false);
  assert.equal(suivi.statut,'ouvert');
  assert.equal(suivi.alerte,'Pas d’eau · depuis 3 jours · priorité haute');
  const {tickets,messages} = await s.etat();
  assert.equal(tickets.length,1);
  assert.equal(messages.length,1);
  assert.equal(messages[0].suite,tickets[0].id);
  assert.equal(messages[0].id,recu.reference);
  assert.ok(messages[0].audio);
});

test('une transcription tardive respecte le classement de la mairie', {timeout:6000}, async t => {
  const {promise, resolve} = Promise.withResolvers();
  const s = await lancer(t,{analyserVocal:()=>promise});
  const recu = await (await s.post('api/village',{...vocal,analyseLocale:true,differe:true})).json();
  await s.action({type:'corriger',id:recu.reference,nature:'ecole',village:'lohene'});
  resolve({transcription:'Ndox amul ñetti fan'});
  const {tickets,messages} = await s.etat();
  assert.equal(tickets.length,1);
  assert.equal(messages[0].fiche.type,'ecole');
  assert.equal(messages[0].transcription,'Ndox amul ñetti fan');
});

test('le vocal reste consultable si la transcription en arrière-plan échoue', async t => {
  const s = await lancer(t,{analyserVocal:async()=>{throw Error('indisponible')}});
  const recu = await (await s.post('api/village',{...vocal,analyseLocale:true,differe:true})).json();
  const suivi = await (await s.get('api/village/'+recu.jeton)).json();
  assert.equal(suivi.enAnalyse,false);
  assert.equal(suivi.statut,'a_verifier');
  assert.ok((await s.etat()).messages[0].audio);
});

test('la projection du jury suit les nouveaux signalements sans projeter le texte ni les médias', async t => {
  let instant = 1700000000000;
  const s = await lancer(t, {invitation:'jury.example.org',horloge:()=>instant});
  const projection = 'api/projection';
  assert.equal((await s.get(projection)).status,401);
  await s.post('api/village',{village:'lohene',texte:'Route coupée'});
  instant+=5000;
  const debut = await (await s.get(projection,{authorization})).json();
  assert.equal(debut.nombre,0);
  instant+=3000;
  const recu = await s.post('api/village',{village:'lohene',texte:'Mon exemple privé. Pas d’eau depuis trois jours.'});
  assert.equal(recu.status,200);
  const r = await (await s.get(projection+'?depuis='+debut.maintenant,{authorization})).json();
  assert.deepEqual(r,{maintenant:instant,nombre:1,dernier:{village:'Lohène',motif:'Pas d’eau'}});
});

test('une adresse révoquée ne fournit pas de QR au présentateur',async t=>{
  const s=await lancer(t,{invitation:'jury.example.org',verifierInvitation:async()=>false});
  assert.equal((await s.get('api/qr?projection=1',{authorization})).status,503);
});

test('Un vocal sans catégorie ni texte arrive à la mairie, même sans transcription', async t => {
  const s = await lancer(t);
  for (const langue of ['ff','sr','wo','fr']) {
    const depot = await s.post('api/village', { village:'lohene', audio:vocal.audio, langue });
    const suivi = await depot.json();
    assert.equal(suivi.statut, 'a_verifier');
    const etat = await s.etat();
    const m = etat.messages.find(m => m.id === suivi.reference);
    assert.equal(m.langue, langue);
    assert.equal(m.aVerifier, true);
    assert.equal(m.fiche.village, 'lohene');
    assert.equal((await s.get(m.audio, { authorization })).status, 200);
    assert.equal(etat.tickets.length, 0);
  }
});

test('le jury entre sans compte et traite ses alertes sans accès aux autres essais', async t => {
  const posteJury = new WeakSet();
  const invitation = 'jury.example.org';
  const s = await lancer(t, {posteJury, invitation, motDePasse:undefined});
  async function visiter(chemin) {
    const r = await s.get(chemin);
    assert.equal(r.status, 200);
    assert.equal(r.headers.has('www-authenticate'), false);
    assert.match(await r.text(), /name="woote-jury"/);
    const cookie = r.headers.get('set-cookie');
    assert.match(cookie,/^__Host-woote=[a-f0-9]{64}; Path=\/; Secure; HttpOnly; SameSite=Lax/);
    return {cookie:cookie.split(';')[0]};
  }
  const a = await visiter('village.html');
  const b = await visiter('bureau.html?mairie=1');
  assert.notEqual(a.cookie,b.cookie);
  const etat = async headers => (await (await s.get('api/etat',headers)).json()).etat;
  const action = (headers, corps) => s.post('api/action', corps, headers);
  const photo = 'data:image/jpeg;base64,/9j/2Q==';
  const recu = await (await s.post('api/village',{...vocal, photo, texte:'Pas d’eau depuis cinq jours.'},a)).json();
  const m = (await etat(a)).messages[0];
  assert.equal(m.suite,recu.reference);
  assert.equal((await etat(a)).villages.lohene.semaines[5],2);
  for (const intrus of [b, {}, {authorization}, {cookie:'__Host-woote=mairie'}]) {
    const vue = await etat(intrus);
    assert.equal(vue.messages.length,0);
    assert.equal(vue.tickets.length,0);
    assert.equal(vue.villages.lohene.semaines[5],null);
    for (const chemin of [m.photo,m.audio]) assert.equal((await s.get(chemin,intrus)).status,404);
    for (const chemin of ['api/qr','api/projection']) assert.equal((await s.get(chemin,intrus)).status,403);
    assert.equal((await action(intrus,{type:'statut',id:m.suite,statut:'transmis'})).status,403);
  }
  for (const chemin of [m.photo,m.audio]) assert.equal((await s.get(chemin,a)).status,200);
  const autre = await (await s.post('api/village',{...vocal,texte:'Pas d’eau, deuxième essai'},b)).json();
  assert.notEqual(autre.reference,m.suite);
  const encore = await (await s.post('api/village',{...vocal,texte:'Pas d’eau'},a)).json();
  assert.equal(encore.reference,m.suite);
  assert.equal((await etat(a)).tickets[0].signalements,2);
  for (const statut of ['transmis','a_confirmer']) {
    const r = await action(a,{type:'statut',id:m.suite,statut});
    assert.equal(r.status,200);
    const reponse = await r.json();
    assert.equal(reponse.etat.tickets.length,1);
    assert.equal(reponse.resultat.ticket.statut,statut);
    assert.doesNotMatch(JSON.stringify(reponse), /deuxième essai|groupe|__Host-woote/);
    assert.equal((await (await s.get('api/village/'+recu.jeton,a)).json()).statut,statut);
  }
  assert.equal((await etat(b)).tickets[0].statut,'ouvert');
  assert.equal((await action(a,{type:'confirmer',id:m.suite,oui:true})).status,403);
  assert.equal((await s.post('api/village/'+recu.jeton,{confirme:true},a)).status,200);
  assert.equal((await etat(a)).tickets[0].statut,'clos');
  assert.equal((await action(a,{type:'message',texte:'piste coupée',village:'lohene'})).status,403);
  // Le présentateur peut suivre les deux essais, même après une relance du serveur.
  const bureau = await lancer(t,{dossier:s.dossier,invitation,posteJury:{has:()=>true},motDePasse:undefined});
  assert.equal((await bureau.etat()).messages.length,3);
  assert.equal((await bureau.etat()).tickets.length,2);
  assert.equal((await bureau.get('api/qr')).status,200);
  assert.equal((await bureau.get('api/projection')).status,200);
  assert.doesNotMatch(await (await bureau.get('bureau.html')).text(),/name="woote-jury"/);
});

test('le classement manuel et les déclarations restent propres à chaque juré', async t => {
  const s = await lancer(t, {posteJury:new WeakSet()});
  const deposer = async (corps) => {
    const r = await s.post('api/village',corps);
    return {headers:{cookie:r.headers.get('set-cookie').split(';')[0]}, id:(await r.json()).reference};
  };
  const a = await deposer(vocal);
  const b = await deposer({village:'lohene',texte:'Piste coupée'});
  const correction = {type:'corriger',id:a.id,village:'lohene',nature:'piste'};
  assert.equal((await s.post('api/action',correction,b.headers)).status,403);
  const resultat = await (await s.post('api/action',correction,a.headers)).json();
  assert.notEqual(resultat.resultat.ticket.id,b.id);
  const c = await deposer({village:'lohene',texte:'Naissance ce matin'});
  const declaration = {type:'acte',id:c.id};
  assert.equal((await s.post('api/action',declaration,b.headers)).status,403);
  assert.equal((await s.post('api/action',declaration,c.headers)).status,200);
});

test('la mairie authentifiée reçoit les vocaux de deux téléphones et chaque reçu reste accessible', async t => {
  const s = await lancer(t, {invitation:'jury.example.org'});
  const a = {cookie:'__Host-woote='+'a'.repeat(64)};
  const b = {cookie:'__Host-woote='+'b'.repeat(64)};
  for (const telephone of [a,b]) {
    assert.equal((await s.get('village.html',telephone)).status,200);
    const recu = await (await s.post('api/village',vocal,telephone)).json();
    assert.equal((await s.get('api/village/'+recu.jeton,telephone)).status,200);
    assert.equal((await s.get('bureau.html?mairie=1',telephone)).status,401);
    assert.equal((await s.get('api/etat',telephone)).status,401);
  }
  const {messages} = await s.etat();
  assert.equal(messages.length,2);
  for (const m of messages) {
    assert.equal((await s.get(m.audio,b)).status,401);
    assert.equal(await (await s.get(m.audio,{authorization})).text(),'abc');
  }
});

test('la mairie publique du jury partage les vocaux entre appareils sans exposer les anciens dépôts', async t => {
  const ancien = await lancer(t);
  await ancien.post('api/village',vocal);
  const prive = (await ancien.etat()).messages[0];
  const s = await lancer(t,{dossier:ancien.dossier,posteJury:new WeakSet(),seanceJury:'jury:essai',motDePasse:undefined});
  const tel = {cookie:'__Host-woote='+'1'.repeat(64)};
  const bureau = {cookie:'__Host-woote='+'2'.repeat(64)};
  assert.equal((await s.get('bureau.html?mairie=1')).status,200);
  const recu = await (await s.post('api/village',{...vocal,texte:'Piste coupée'},tel)).json();
  const {etat} = await (await s.get('api/etat',bureau)).json();
  assert.equal(etat.messages.length,1);
  assert.equal(etat.messages[0].suite,recu.reference);
  assert.equal((await s.get(etat.messages[0].audio,bureau)).status,200);
  assert.equal((await s.get(prive.audio,bureau)).status,404);
  for (const statut of ['transmis','a_confirmer']) {
    assert.equal((await s.post('api/action',{type:'statut',id:recu.reference,statut},bureau)).status,200);
    assert.equal((await (await s.get('api/village/'+recu.jeton,tel)).json()).statut,statut);
  }
  assert.equal((await s.post('api/village/'+recu.jeton,{confirme:true},tel)).status,200);
  assert.equal((await s.etat()).tickets[0].statut,'clos');
});
