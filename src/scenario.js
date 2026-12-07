// La démonstration guidée : elle joue un parcours complet en appuyant sur les vrais boutons.
const $ = (s) => document.querySelector(s);

/** @param {{montrer:Function, preparer:Function, dire:(texte:string|null)=>void}} o */
export function creerScenario(o) {
  let arret = null;

  const attendre = (ms) => new Promise((ok, non) => {
    const { signal } = arret;
    if (signal.aborted) { non(signal.reason); return; }
    const minuteur = setTimeout(ok, ms);
    signal.addEventListener('abort', () => { clearTimeout(minuteur); non(signal.reason); }, { once: true });
  });

  async function appuyer(selecteur, pause = 700) {
    const b = $(selecteur);
    if (!b) throw new Error(`Bouton introuvable : ${selecteur}`);
    b.scrollIntoView({ block: 'nearest' });
    b.classList.add('montre');
    await attendre(pause);
    b.classList.remove('montre');
    b.dispatchEvent(new MouseEvent('click', { bubbles: true }));
  }

  async function etape(texte, ms) {
    o.dire(texte);
    await attendre(ms);
  }

  async function jouer() {
    o.preparer('lohene');
    o.montrer('village');
    await etape('À Lohène, le téléphone du chef de village sonne. Un téléphone simple, sans internet.', 3600);
    await appuyer('#decrocher');
    await etape('Une voix lui demande des nouvelles : l’eau, les pistes, l’école, la santé, les naissances.', 4200);
    await appuyer('[data-touche="1"]');
    await etape('Y a-t-il de l’eau ? Il appuie sur 2 : non.', 1500);
    await appuyer('[data-touche="2"]');
    await etape('Depuis quatre jours. Pas besoin de savoir lire.', 1500);
    await appuyer('[data-touche="4"]');
    o.montrer('mairie');
    await etape('Aussitôt, la Mairie voit Lohène sur la carte, et un ticket s’ouvre.', 5000);

    const ticket = '.tickets li[data-village="lohene"] .pied button';
    o.dire('L’agent transmet le problème à l’opérateur de l’eau.');
    await appuyer(ticket, 1800);
    await etape('L’opérateur annonce que c’est réparé.', 1200);
    await appuyer(ticket, 1200);
    await etape('Mais la Mairie ne peut pas fermer le ticket. Elle rappelle le village.', 2400);
    await appuyer(ticket, 1000);
    o.montrer('village');
    await attendre(700);
    await appuyer('#decrocher');
    await etape('Le problème est-il réglé ? Seul le village peut répondre.', 2600);
    await appuyer('[data-touche="1"]');
    await etape('Oui. Le ticket est fermé.', 2400);

    o.preparer('arwal', { garder: true });
    $('[data-appareil="message"]').click();
    o.dire('À Arwal, la piste est abîmée. Le chef l’écrit en wolof, comme il parle.');
    const texte = 'yoon bi yàqu na depuis hier';
    for (let i = 1; i <= texte.length; i++) {
      $('#texte').value = texte.slice(0, i);
      await attendre(65);
    }
    await appuyer('#envoyer');
    o.montrer('mairie');
    await etape('Woote comprend, et montre les mots qui l’ont guidé.', 5000);

    o.montrer('village');
    $('[data-appareil="appel"]').click();
    o.preparer('ndaisse-babou', { garder: true });
    o.dire('À Ndaissé Babou, une fille est née.');
    await appuyer('#decrocher', 1300);
    await appuyer('[data-touche="3"]', 900);
    await appuyer('[data-touche="1"]', 900);
    o.montrer('mairie');
    await etape('La Mairie sait qu’il y a un acte à établir, et pour quelle date.', 4600);

    await appuyer('.repere[data-id="mboudaye-serer"] .signe', 900);
    await etape('D’un clic, l’agent ouvre un village : ses bâtiments vus du ciel, son eau, ses demandes.', 5200);

    await appuyer('[data-onglet="assistant"]');
    await appuyer('button[data-action="question"]', 1300);
    await etape('Le lundi, le bilan du Maire est prêt : eau, pistes, école, santé, état civil.', 5600);
    await appuyer('#onglets [data-onglet="commune"]', 400);
    o.montrer('village');
    await etape('À vous : choisissez un village et décrochez.', 3500);
  }

  return {
    get enCours() { return Boolean(arret); },
    arreter() { arret?.abort(new DOMException('Arrêté', 'AbortError')); },
    async lancer() {
      if (arret) return;
      arret = new AbortController();
      try {
        await jouer();
      } catch (e) {
        if (e.name !== 'AbortError') console.error(e);
      } finally {
        arret = null;
        $('.montre')?.classList.remove('montre');
        $('#texte').value = '';
        o.dire(null);
      }
    },
  };
}
