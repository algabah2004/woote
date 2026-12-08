// Les 10 163 bâtiments de la commune, dessinés un par un : ils se rassemblent en villages quand on arrive dessus.
import { BATIMENTS } from './batiments.js';
import { SANS_NOM, VILLAGES } from './villages.js';

const LARGEUR = 12900, HAUTEUR = 13100, GAUCHE = 2100, HAUT = 1800, DUREE = 2600; // la partie utile, en mètres
const metres = (lon, lat) => [(lon + 16.215) * 108046, (14.007 - lat) * 110600];
const GROUPES = SANS_NOM.map(([lon, lat, n]) => [...metres(lon, lat), 130 + Math.sqrt(n) * 16]);

export function dessinerBatiments(toile) {
  const c = toile.getContext('2d');
  // Chaque point part d'un endroit au hasard (toujours le même), avec un petit retard.
  const points = [];
  for (let i = 0; i < BATIMENTS.length; i += 3) {
    const [x, y] = [BATIMENTS[i], BATIMENTS[i + 1]], h = Math.sin(i * 12.9898) * 43758.5453, alea = h - Math.floor(h);
    const angle = alea * 44, loin = 2500 + alea * 5000;
    points.push({ x, y, x0: x + Math.cos(angle) * loin, y0: y + Math.sin(angle) * loin, retard: alea * 0.35, seul: GROUPES.some(([a, b, r]) => Math.hypot(x - a, y - b) < r) });
  }
  let debut = matchMedia('(prefers-reduced-motion: reduce)').matches ? -DUREE : performance.now();

  const image = (t) => {
    const L = toile.clientWidth, H = toile.clientHeight, d = Math.min(devicePixelRatio, 2);
    if (!L) return;
    if (toile.width !== Math.round(L * d)) { toile.width = Math.round(L * d); toile.height = Math.round(H * d); }
    c.setTransform(d, 0, 0, d, 0, 0);
    c.clearRect(0, 0, L, H);
    const k = Math.min(L / LARGEUR, H / HAUTEUR), avance = Math.min(1, (t - debut) / DUREE);
    for (const p of points) {
      const u = Math.min(1, Math.max(0, (avance - p.retard) / 0.65)), v = 1 - (1 - u) ** 4;
      const x = (p.x0 + (p.x - p.x0) * v - GAUCHE) * k, y = (p.y0 + (p.y - p.y0) * v - HAUT) * k;
      c.globalAlpha = v * 0.85;
      c.fillStyle = p.seul ? '#ffc845' : '#b9aef0';
      const t2 = p.seul ? 2.4 : 1.7;
      c.fillRect(x - t2 / 2, y - t2 / 2, t2, t2);
    }
    const fin = Math.max(0, (avance - 0.7) / 0.3);
    c.globalAlpha = fin;
    c.strokeStyle = '#ffc845';
    c.lineWidth = 1.5;
    for (const [a, b, r] of GROUPES) { c.beginPath(); c.arc((a - GAUCHE) * k, (b - HAUT) * k, (r * k + 7) * (2 - fin), 0, 7); c.stroke(); }
    c.fillStyle = '#fffdf8';
    c.font = '600 13px "Wix Madefor Text", sans-serif';
    c.textAlign = 'center';
    for (const id of L < 500 ? ['ndiedieng', 'ngiagne'] : ['ndiedieng', 'ngiagne', 'mboudaye-serer', 'taiba-nianghene', 'darou-mbiteyene']) {
      const v = VILLAGES.find((x) => x.id === id), [x, y] = metres(v.lon, v.lat);
      c.fillText(v.nom, (x - GAUCHE) * k, (y - HAUT) * k + 20 + Math.sqrt(v.batiments) * 0.65);
    }
    c.globalAlpha = 1;
    if (avance < 1) requestAnimationFrame(image);
  };
  requestAnimationFrame(image);
  new ResizeObserver(() => { if (performance.now() - debut > DUREE) image(performance.now()); }).observe(toile);
}

/** La vignette d'un village : ses maisons, à moins de 700 m du centre. */
export function dessinerVillage(toile, v) {
  const c = toile.getContext('2d'), [x0, y0] = metres(v.lon, v.lat), k = toile.width / 1400;
  c.fillStyle = getComputedStyle(toile).color;
  for (let i = 0; i < BATIMENTS.length; i += 3) {
    const x = (BATIMENTS[i] - x0) * k + toile.width / 2, y = (BATIMENTS[i + 1] - y0) * k + toile.height / 2, cote = Math.max(2.4, BATIMENTS[i + 2] * k * 1.3);
    if (x > -9 && y > -9 && x < toile.width + 9 && y < toile.height + 9) c.fillRect(x - cote / 2, y - cote / 2, cote, cote);
  }
}
