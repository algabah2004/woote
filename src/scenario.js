// La démonstration guidée : elle joue un parcours complet en appuyant sur les vrais boutons.
import { petitEcran } from './mouvement.js';

const $ = (s) => document.querySelector(s);

/** @param {{montrer:Function, preparer:Function, precharger:Function, dire:(texte:string|null)=>void}} o */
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
    if (b.closest('.panneau')) b.scrollIntoView({ block: petitEcran() ? 'center' : 'nearest' });
    // Une main glisse jusqu'au bouton : on voit qui appuie, et où.
    const main = $('#curseur'), r = b.getBoundingClientRect();
    main.hidden = false;
    main.style.translate = `${r.x + r.width / 2}px ${r.y + r.height / 2}px`;
    await attendre(Math.max(pause, 650));
    main.classList.remove('appuie');
    void main.offsetWidth;
    main.classList.add('appuie');
    await attendre(160);
    b.dispatchEvent(new MouseEvent('click', { bubbles: true }));
  }

  let pas = 0;
  const dire = (texte) => o.dire(texte, ++pas / 20);

  async function etape(texte, ms) {
    dire(texte);
    await attendre(ms);
  }

  async function jouer() {
    pas = 0;
    o.preparer('lohene');
    o.montrer('village');
    await etape('À Lohène, l’appel automatique de la semaine sonne. Un téléphone simple, sans internet.', 4400);
    await appuyer('#decrocher');
    await etape('Une voix lui demande des nouvelles : l’eau, les pistes, l’école, la santé, les naissances.', 4200);
    await appuyer('[data-touche="1"]');
    await etape('Y a-t-il de l’eau ? Il appuie sur 2 : non.', 1500);
    await appuyer('[data-touche="2"]');
    await etape('Depuis quatre jours. Pas besoin de savoir lire.', 1500);
    await appuyer('[data-touche="4"]');
    o.montrer('mairie');
    await etape('Aussitôt, la Mairie voit Lohène sur la carte, et un ticket s’ouvre.', 5600);

    const ticket = '.tickets li[data-village="lohene"] .pied button';
    dire('L’agent transmet le problème à l’opérateur de l’eau.');
    await appuyer(ticket, 1800);
    await etape('L’opérateur annonce que c’est réparé.', 1200);
    await appuyer(ticket, 1200);
    await etape('Mais la Mairie ne peut pas fermer le ticket. Un appel automatique part au village.', 2400);
    await appuyer(ticket, 1000);
    o.montrer('village');
    await attendre(700);
    await appuyer('#decrocher');
    await etape('Le problème est-il réglé ? Seul le village peut répondre.', 2600);
    await appuyer('[data-touche="1"]');
    await etape('Oui. Le ticket est fermé.', 2400);

    o.preparer('ndondiaye-peul', { garder: true });
    await appuyer('[data-appareil="whatsapp"]', 900);
    await etape('À Ndondiaye Peul, on a WhatsApp. Un vocal en pulaar suffit.', 2200);
    await appuyer('#vocal');
    await attendre(2400);
    o.montrer('mairie');
    await etape('Woote transcrit, comprend que la piste est abîmée, et montre les mots qui l’ont guidé.', 5600);

    o.montrer('village');
    o.preparer('mboudaye-serer', { garder: true });
    await etape('À Mboudaye Sérèr, le vocal est en sérère. Chacun parle sa langue.', 2400);
    await appuyer('#vocal');
    await attendre(2400);
    o.montrer('mairie');
    await etape('Pas d’eau depuis trois jours. Les maisons du village s’allument sur la carte.', 5200);

    o.montrer('village');
    $('[data-appareil="appel"]').click();
    o.preparer('ndaisse-babou', { garder: true });
    dire('À Ndaissé Babou, une fille est née.');
    o.precharger('mboudaye-serer');
    await appuyer('#decrocher', 1300);
    await appuyer('[data-touche="3"]', 900);
    await appuyer('[data-touche="1"]', 900);
    o.montrer('mairie');
    await etape('La Mairie sait qu’il y a un acte à établir, et pour quelle date.', 4600);

    await appuyer('.repere[data-id="mboudaye-serer"] .signe', 900);
    await etape('D’un clic, l’agent descend sur un village : ses maisons vues du ciel, son eau, ses demandes.', 6500);

    await appuyer('#onglets [data-onglet="commune"]');
    await appuyer('.filtres [data-onglet="eau"]');
    dire('L’eau se lit aussi dans le temps, semaine après semaine.');
    await appuyer('[data-action="jouer-semaines"]', 900);
    await attendre(7200);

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
        $('#curseur').hidden = true;
        $('#texte').value = '';
        o.dire(null);
      }
    },
  };
}
