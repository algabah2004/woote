// La boîte d'envoi du village : chaque signalement est rangé sur le téléphone avant de partir.
// Script classique, partagé par la page et par hors-ligne.js : la page peut être fermée quand le réseau revient.
// Une ligne : { jeton, etat: 'attente' | 'envoye' | 'refuse', quand, village, corps, reference, statut, erreur }.
(() => {
  const NOM = 'woote-village', TABLE = 'demandes', MAXIMUM = 20;
  const FINIS = ['clos', 'declare', 'lu', 'efface'];
  let ouverture;

  function ouvrir() {
    ouverture ??= new Promise((resolve, reject) => {
      const demande = indexedDB.open(NOM, 1);
      demande.onupgradeneeded = () => demande.result.createObjectStore(TABLE, { keyPath: 'jeton' });
      demande.onsuccess = () => {
        demande.result.onversionchange = () => { demande.result.close(); ouverture = undefined; };
        demande.result.onclose = () => { ouverture = undefined; };
        resolve(demande.result);
      };
      demande.onerror = demande.onblocked = () => reject(demande.error ?? new Error('Stockage indisponible'));
    }).catch((e) => { ouverture = undefined; throw e; });
    return ouverture;
  }

  // Le résultat n'est rendu qu'une fois la transaction terminée : avant, rien n'est garanti sur le disque.
  async function executer(mode, travail) {
    const base = await ouvrir();
    return new Promise((resolve, reject) => {
      const transaction = base.transaction(TABLE, mode);
      const sortie = {};
      transaction.oncomplete = () => resolve(sortie.valeur);
      transaction.onabort = transaction.onerror = () => reject(transaction.error ?? new Error('Stockage indisponible'));
      travail(transaction.objectStore(TABLE), sortie);
    });
  }

  const lire = (jeton) => executer('readonly', (table, sortie) => {
    table.get(jeton).onsuccess = (e) => { sortie.valeur = e.target.result; };
  });
  const lister = () => executer('readonly', (table, sortie) => {
    table.getAll().onsuccess = (e) => { sortie.valeur = e.target.result.sort((a, b) => b.quand - a.quand); };
  });
  const retirer = (jeton) => executer('readwrite', (table) => { table.delete(jeton); });

  // Une ligne retirée pendant un envoi ne doit pas revenir.
  const changer = (jeton, valeurs) => executer('readwrite', (table, sortie) => {
    table.get(jeton).onsuccess = (e) => {
      if (!e.target.result) return;
      sortie.valeur = { ...e.target.result, ...valeurs };
      table.put(sortie.valeur);
    };
  });

  // Android enverra le message même si la page est fermée. Demandé dès le rangement : la page peut
  // disparaître pendant un envoi qui traîne. Le verrou de vider() évite d'envoyer deux fois.
  function reveiller() {
    self.navigator?.serviceWorker?.ready.then((r) => r.sync?.register('woote-envois')).catch(() => {});
  }

  async function ranger(jeton, corps, quand = Date.now()) {
    await executer('readwrite', (table) => { table.put({ jeton, etat: 'attente', quand, village: corps.village, corps }); });
    reveiller();
    // Seuls les reçus déjà arrivés à la mairie laissent la place, les plus vieux et les terminés d'abord.
    const envoyes = (await lister()).filter((x) => x.etat === 'envoye');
    const trop = envoyes.sort((a, b) => FINIS.includes(a.statut) - FINIS.includes(b.statut) || b.quand - a.quand).slice(MAXIMUM);
    for (const x of trop) await retirer(x.jeton);
  }

  /** Envoie une ligne : 'fait', 'plus-tard' si le serveur ne peut pas la prendre, 'sans-reseau' s'il ne répond pas. */
  async function envoyer(ligne) {
    let r;
    try {
      r = await fetch('api/village', {
        method: 'POST', cache: 'no-store', headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ ...ligne.corps, jeton: ligne.jeton, attente: Math.max(0, Math.round((Date.now() - ligne.quand) / 1000)) }),
        // Un vocal de 30 secondes demande plus d'une minute sur un réseau 2G.
        signal: AbortSignal.timeout?.(180_000),
      });
    } catch (e) {
      // Trop lourd pour ce réseau : les messages plus légers doivent quand même passer.
      return e.name === 'TimeoutError' ? 'plus-tard' : 'sans-reseau';
    }
    const d = await r.json().catch(() => null);
    if (r.ok && d?.statut) {
      await changer(ligne.jeton, { etat: 'envoye', corps: undefined, erreur: undefined, reference: d.reference, statut: d.statut, libelle: d.libelle, dessin: d.dessin });
      return 'fait';
    }
    // Trop de demandes, serveur en panne ou page de connexion d'un Wi-Fi : le message n'est pas en cause.
    if (![400, 413].includes(r.status) || !d?.erreur) return 'plus-tard';
    await changer(ligne.jeton, { etat: 'refuse', erreur: d.erreur });
    return 'fait';
  }

  // La page et hors-ligne.js se réveillent ensemble au retour du réseau : un verrou évite de payer deux fois l'envoi.
  let tour = Promise.resolve();
  const seul = (travail) => (navigator.locks ? navigator.locks.request('woote-envois', travail) : travail());
  /** Envoie tout ce qui attend, du plus ancien au plus récent. Renvoie le nombre de messages encore en attente. */
  function vider() {
    const suivant = tour.then(() => seul(async () => {
      // Les moins essayés d'abord, puis les plus anciens.
      const attente = (await lister()).filter((x) => x.etat === 'attente')
        .sort((a, b) => (a.essais ?? 0) - (b.essais ?? 0) || a.quand - b.quand);
      let restants = attente.length;
      for (const { jeton } of attente) {
        // Relire et noter l'essai juste avant : la personne a pu supprimer ce message pendant l'envoi du précédent.
        const connue = await lire(jeton);
        const ligne = connue?.etat === 'attente' && await changer(jeton, { essais: (connue.essais ?? 0) + 1 });
        if (!ligne) { restants--; continue; }
        const resultat = await envoyer(ligne);
        if (resultat === 'fait') restants--;
        if (resultat === 'sans-reseau') break; // inutile d'essayer les suivants
      }
      return restants;
    }));
    tour = suivant.catch(() => {});
    return suivant;
  }

  function nouveauJeton() {
    return Array.from(crypto.getRandomValues(new Uint8Array(32)), (o) => o.toString(16).padStart(2, '0')).join('');
  }

  self.wooteBoite = { FINIS, lire, lister, retirer, changer, ranger, reveiller, vider, nouveauJeton };
})();
