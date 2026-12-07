// La carte : l'image satellite de la commune, les bâtiments, et un repère par village.
// Image : Copernicus Sentinel-2, 15 octobre au 6 décembre 2026, préparée avec Google Earth Engine.
// Limite et pistes : © contributeurs OpenStreetMap (ODbL). La limite est à valider avec la Mairie.
// Aucun service extérieur : tout est dans le dossier, la carte marche hors connexion.
import { SANS_NOM, VILLAGES } from './villages.js';
import { dessinBidon } from './bidon.js';
import { pictogramme } from './pictos.js';

const COMMUNE = [[-16.1815,13.8757],[-16.1858,13.914],[-16.1937,13.9603],[-16.1776,13.9613],[-16.1699,13.9648],[-16.1678,13.9688],[-16.1699,13.9767],[-16.1687,13.9802],[-16.1562,13.9878],[-16.1515,13.9893],[-16.1361,13.9889],[-16.1304,13.9847],[-16.1166,13.97],[-16.1094,13.9709],[-16.1086,13.9782],[-16.1123,13.9896],[-16.1103,13.9909],[-16.1041,13.9908],[-16.0964,13.9799],[-16.0964,13.9714],[-16.0921,13.9604],[-16.0863,13.955],[-16.0791,13.9428],[-16.0788,13.9366],[-16.0943,13.9325],[-16.1002,13.9293],[-16.1014,13.9265],[-16.1002,13.9224],[-16.0912,13.9171],[-16.0891,13.9093],[-16.0903,13.9],[-16.0837,13.8952],[-16.0823,13.8916],[-16.0872,13.8853],[-16.1026,13.8848],[-16.1158,13.8702],[-16.1261,13.8643],[-16.1342,13.8705],[-16.144,13.8716],[-16.1501,13.8695],[-16.1588,13.8634],[-16.1666,13.8659],[-16.1777,13.8745],[-16.1815,13.8757]];
const PISTES = [
  [[-16.207,13.975],[-16.2032,13.9754],[-16.1996,13.9733],[-16.1865,13.9736],[-16.1805,13.9724],[-16.1767,13.9704],[-16.1569,13.9526],[-16.1521,13.9512]],
  [[-16.1657,13.9223],[-16.1635,13.9222],[-16.1629,13.9256],[-16.157,13.9367],[-16.1528,13.949],[-16.1449,13.9484],[-16.1261,13.9427],[-16.1218,13.9428],[-16.1154,13.9455],[-16.1022,13.9423],[-16.0917,13.9419],[-16.0801,13.9453],[-16.0732,13.9497],[-16.0689,13.9512]],
  [[-16.0509,14.0103],[-16.0517,14.0017],[-16.0647,13.9785],[-16.07,13.9559],[-16.0662,13.935],[-16.0704,13.9027],[-16.0614,13.8855],[-16.058,13.8704],[-16.0579,13.8513]],
];

// Le plan est en décamètres (1 unité = 10 m), depuis le coin nord-ouest de l'image nette.
const OUEST = -16.215, NORD = 14.007;
const X = (lon) => (lon - OUEST) * 10804.6, Y = (lat) => (NORD - lat) * 11060;
const cadre = (o, n, e, s) => `left:${X(o)}px;top:${Y(n)}px;width:${X(e) - X(o)}px;height:${Y(s) - Y(n)}px`;
const trace = (points) => 'M' + points.map(([lon, lat]) => `${X(lon).toFixed(1)} ${Y(lat).toFixed(1)}`).join('L');
const bords = (f, i) => [Math.min(...COMMUNE.map((p) => f(p[i]))), Math.max(...COMMUNE.map((p) => f(p[i])))];
const [GAUCHE, DROITE] = bords(X, 0), [HAUT, BAS] = bords(Y, 1);
const GRAND = 'M-3000-3000H5000V5000H-3000Z';

/** @param {HTMLElement} zone  @param {{surChoix:(id:string|null)=>void}} o */
export function creerCarte(zone, { surChoix }) {
  const limite = `${trace(COMMUNE)}Z`;
  zone.innerHTML = `<div class="fond">
      <img src="medias/satellite-large.jpg" alt="" style="${cadre(-16.376, 14.126, -15.896, 13.726)}">
      <img src="medias/satellite.jpg" alt="" style="${cadre(-16.215, 14.007, -16.057, 13.846)}">
      <svg aria-hidden="true"><path class="c-dehors" fill-rule="evenodd" d="${GRAND}${limite}"/>
      ${PISTES.map((p) => `<path class="c-piste" d="${trace(p)}"/>`).join('')}<path class="c-batiments"/><path class="c-limite" d="${limite}"/></svg>
    </div>
    <div class="reperes"></div>
    <div class="echelle" aria-hidden="true"><span></span><i></i></div>`;
  const [fond, reperes, echelle] = zone.children;
  reperes.innerHTML = SANS_NOM.map(([lon, lat, n]) => `<i class="sans-nom" data-x="${X(lon)}" data-y="${Y(lat)}" title="Groupe d’environ ${n} bâtiments, sans nom dans OpenStreetMap"></i>`).join('')
    + VILLAGES.map((v) => `<button type="button" class="repere" data-id="${v.id}"><span class="signe"></span><span class="nom">${v.nom}</span></button>`).join('');
  const boutons = new Map(VILLAGES.map((v) => [v.id, reperes.querySelector(`[data-id="${v.id}"]`)]));
  const mesure = document.createElement('canvas').getContext('2d');
  const niveaux = new Map(); // dernier niveau d'eau affiché, pour animer le changement
  let vue = null, arrivee = new Map(); // où chaque repère sera après le mouvement

  reperes.onclick = (e) => surChoix(e.target.closest('.repere')?.dataset.id ?? null);
  // Les 10 163 bâtiments ne sont chargés qu'une fois la page affichée.
  import('./batiments.js').then(({ BATIMENTS: b }) => {
    let d = '';
    for (let i = 0; i < b.length; i += 3) {
      const c = b[i + 2] / 10;
      d += `M${(b[i] / 10 - c / 2).toFixed(1)} ${(b[i + 1] / 10 - c / 2).toFixed(1)}h${c}v${c}h-${c}z`;
    }
    zone.querySelector('.c-batiments').setAttribute('d', d);
  }, () => {}); // sans les bâtiments, la carte reste utilisable

  function signe(v) {
    const { jours, attente } = vue;
    const j = jours(v.id);
    const bidon = `<svg class="bidon-carte" viewBox="-1 -1 42 50" aria-hidden="true">${dessinBidon(j)}</svg>`;
    if (vue.mode === 'eau') return vue.alerte(v.id) ? [bidon, 36, 42] : [bidon, 24, 29];
    const natures = [...new Map(attente(v.id).map((x) => [x.domaine === 'eau' ? 'eau' : x.type, x])).entries()];
    if (!natures.length) return ['', 9, 9];
    return [natures.map(([n, x]) => (n === 'eau' ? bidon : `<span class="${x.urgence === 'haute' ? 'haute' : ''}">${pictogramme(n)}</span>`)).join(''), natures.length * 27 + 9, 36];
  }

  // Place chaque nom à côté de son repère, sans jamais en couvrir un autre. Les plus importants d'abord.
  function placerNoms(poses, L, H) {
    const pris = poses.map((p) => [p.x - p.l / 2 - 1, p.y - p.h / 2 - 1, p.x + p.l / 2 + 1, p.y + p.h / 2 + 1]);
    const libre = (r) => r[0] > 4 && r[1] > 4 && r[2] < L - 4 && r[3] < H - 4 && pris.every((q) => r[2] < q[0] || r[0] > q[2] || r[3] < q[1] || r[1] > q[3]);
    for (const p of [...poses].sort((a, b) => b.poids - a.poids)) {
      mesure.font = `700 ${p.poids ? 14 : 12.5}px Archivo, sans-serif`;
      const l = mesure.measureText(p.v.nom).width + 8, h = p.poids ? 18 : 16;
      const bas = p.h / 2 + h / 2 + 2, cote = p.l / 2 + l / 2 + 2;
      const essais = [[0, bas], [cote, 0], [-cote, 0], [0, -bas], [cote * 0.6, bas], [-cote * 0.6, bas], [cote * 0.6, -bas], [-cote * 0.6, -bas]];
      const trouve = essais.find(([dx, dy]) => libre([p.x + dx - l / 2, p.y + dy - h / 2, p.x + dx + l / 2, p.y + dy + h / 2]));
      const nom = p.b.lastElementChild;
      nom.classList.toggle('efface', !trouve);
      if (!trouve) continue;
      nom.style.transform = `translate(-50%, -50%) translate(${trouve[0].toFixed(1)}px, ${trouve[1].toFixed(1)}px)`;
      pris.push([p.x + trouve[0] - l / 2, p.y + trouve[1] - h / 2, p.x + trouve[0] + l / 2, p.y + trouve[1] + h / 2]);
    }
  }

  function dessiner(sansMouvement = false) {
    const L = zone.clientWidth, H = zone.clientHeight;
    if (!L || !H || !vue) return;
    zone.classList.toggle('immobile', sansMouvement === true);
    const cible = VILLAGES.find((v) => v.id === vue.zoom);
    const haut = vue.reserve ?? 0;
    const ensemble = Math.min((L - 36) / (DROITE - GAUCHE), (H - haut - 36) / (BAS - HAUT));
    const k = cible ? Math.max(ensemble * 5, 2.4) : ensemble;
    const cx = cible ? X(cible.lon) : (GAUCHE + DROITE) / 2, cy = cible ? Y(cible.lat) : (HAUT + BAS) / 2;
    const tx = L / 2 - cx * k, ty = (H + haut) / 2 - cy * k;
    const lieu = (x, y) => [tx + x * k, ty + y * k];
    fond.style.transform = `translate(${tx}px, ${ty}px) scale(${k})`;
    fond.style.setProperty('--trait', 1 / k);
    zone.classList.toggle('de-pres', Boolean(cible));
    for (const i of reperes.querySelectorAll('.sans-nom')) {
      const [x, y] = lieu(+i.dataset.x, +i.dataset.y);
      i.style.transform = `translate(${x}px, ${y}px)`;
    }

    const poses = VILLAGES.map((v) => {
      const b = boutons.get(v.id);
      const alerte = vue.alerte(v.id), choisi = vue.choisi === v.id, attend = vue.attente(v.id).length;
      const [dessin, l, h] = signe(v);
      const [x, y] = lieu(X(v.lon), Y(v.lat));
      const s = b.firstElementChild;
      if (s.dataset.dessin !== dessin) { s.innerHTML = dessin; s.dataset.dessin = dessin; }
      s.className = `signe ${vue.mode === 'eau' ? 'seul' : dessin ? 'etiquette' : 'point'}`;
      b.className = `repere${alerte ? ' alerte' : ''}${choisi ? ' choisi' : ''}${dessin ? ' plein' : ''}`;
      b.style.transform = `translate(${x}px, ${y}px)`;
      const j = vue.jours(v.id);
      b.setAttribute('aria-label', `${v.nom} : ${attend ? `${attend} demande${attend > 1 ? 's' : ''} en cours` : 'rien en attente'}, ${j === null ? 'pas encore de réponse sur l’eau' : `${j} jour${j > 1 ? 's' : ''} d’eau cette semaine`}`);
      animerNiveau(v.id, b, j);
      return { v, b, x, y, l, h, poids: (choisi ? 4 : 0) + (alerte ? 2 : 0) + (attend && vue.mode !== 'eau' ? 1 : 0) + (v.id === 'ndiedieng' ? 3 : 0) };
    });
    arrivee = new Map(poses.map((p) => [p.v.id, [p.x, p.y]]));
    placerNoms(poses, L, H);

    const km = [5, 2, 1, 0.5, 0.2].find((n) => n * 100 * k < 130) ?? 0.2;
    echelle.firstElementChild.textContent = km < 1 ? `${km * 1000} m` : `${km} km`;
    echelle.lastElementChild.style.width = `${km * 100 * k}px`;
  }

  // Un village qui n'avait pas répondu part d'un bidon plein, puis descend à son vrai niveau.
  function animerNiveau(id, b, apres) {
    const avant = niveaux.get(id);
    niveaux.set(id, apres);
    const eau = b.querySelector('.b-eau');
    if (!eau || !apres || avant === undefined || avant === apres || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    eau.animate([{ transform: `scaleY(${(avant ?? 7) / apres})` }, { transform: 'none' }], { duration: 1100, delay: 600, fill: 'backwards', easing: 'cubic-bezier(.3,0,.2,1)' });
  }

  new ResizeObserver(() => dessiner(true)).observe(zone);
  document.fonts?.ready.then(() => dessiner(true));
  return {
    /** @param {{mode:string, zoom:string|null, choisi:string, reserve:number, alerte:Function, jours:Function, attente:Function}} v */
    montrer(v) { const premiere = !vue; vue = v; dessiner(premiere); },
    /** Position d'un village dans la fenêtre, ou null si la carte n'est pas affichée. */
    position(id) {
      const p = arrivee.get(id), r = zone.getBoundingClientRect();
      return p && r.width ? [r.x + p[0], r.y + p[1]] : null;
    },
  };
}
