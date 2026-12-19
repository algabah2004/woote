import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { once } from 'node:events';
import { heberger } from '../serveur/hebergement.js';

test('la démo hébergée conserve le vocal, le suivi et la clé après un redémarrage', async t => {
  assert.throws(() => heberger(), /volume persistant/);
  const dossier = mkdtempSync(join(tmpdir(), 'woote-heberge-'));
  let serveur;
  t.after(() => {
    serveur.close();
    rmSync(dossier,{recursive:true,force:true});
  });
  async function lancer() {
    serveur = heberger(dossier).listen(0,'127.0.0.1');
    await once(serveur,'listening');
    return 'http://127.0.0.1:' + serveur.address().port + '/';
  }
  const url = await lancer();
  const cle = (await (await fetch(url+'api/sante')).json()).cle;
  assert.ok(cle);
  const recu = await (await fetch(url+'api/village',{
    method:'POST',headers:{'content-type':'application/json'},
    body:JSON.stringify({village:'lohene',langue:'ff',audio:'data:audio/webm;base64,YWJj',texte:'Piste coupée'}),
  })).json();
  await new Promise(resolve => serveur.close(resolve));
  const reprise = await lancer();
  assert.equal((await (await fetch(reprise+'api/sante')).json()).cle,cle);
  assert.equal((await fetch(reprise+'bureau.html?mairie=1')).status,200);
  const {etat} = await (await fetch(reprise+'api/etat')).json();
  assert.equal(etat.messages[0].suite,recu.reference);
  assert.equal(await (await fetch(reprise+etat.messages[0].audio)).text(),'abc');
  assert.equal((await (await fetch(reprise+'api/village/'+recu.jeton)).json()).reference,recu.reference);
  for (const fichier of ['dictee.pem','registre.json','.env','api/qr','api/projection']) {
    assert.ok([403,404].includes((await fetch(reprise+fichier)).status));
  }
});
