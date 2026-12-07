// Les 10 163 bâtiments de la commune, dessinés un par un. En jaune : les groupes sans nom sur la carte.
import { BATIMENTS } from './batiments.js';
import { SANS_NOM, VILLAGES } from './villages.js';

const LARGEUR = 12900, HAUTEUR = 13100, GAUCHE = 2100, HAUT = 1800; // la partie utile, en mètres
const metres = (lon, lat) => [(lon + 16.215) * 108046, (14.007 - lat) * 110600];

export function dessinerBatiments(toile) {
  const c = toile.getContext('2d');
  const dessiner = () => {
    const L = toile.clientWidth, H = toile.clientHeight, d = Math.min(devicePixelRatio, 2);
    if (!L) return;
    toile.width = L * d;
    toile.height = H * d;
    c.scale(d, d);
    const k = Math.min(L / LARGEUR, H / HAUTEUR);
    const lieu = (x, y) => [(x - GAUCHE) * k, (y - HAUT) * k];
    const groupes = SANS_NOM.map(([lon, lat, n]) => [...metres(lon, lat), 130 + Math.sqrt(n) * 16]);

    const inconnus = [];
    c.fillStyle = '#f6ecd2';
    for (let i = 0; i < BATIMENTS.length; i += 3) {
      const [x, y] = lieu(BATIMENTS[i], BATIMENTS[i + 1]);
      if (groupes.some(([gx, gy, r]) => Math.hypot(BATIMENTS[i] - gx, BATIMENTS[i + 1] - gy) < r)) { inconnus.push([x, y]); continue; }
      c.globalAlpha = 0.75;
      c.fillRect(x - 0.9, y - 0.9, 1.8, 1.8);
    }
    c.globalAlpha = 1;
    c.fillStyle = c.strokeStyle = '#ffc91f';
    for (const [x, y] of inconnus) c.fillRect(x - 1.1, y - 1.1, 2.2, 2.2);
    c.lineWidth = 2;
    for (const [gx, gy, r] of groupes) {
      c.beginPath();
      c.arc(...lieu(gx, gy), r * k + 5, 0, 7);
      c.stroke();
    }
    c.fillStyle = '#b9c2ec';
    c.font = '600 13px Archivo, sans-serif';
    c.textAlign = 'center';
    for (const id of L < 500 ? ['ndiedieng', 'ngiagne'] : ['ndiedieng', 'ngiagne', 'mboudaye-serer', 'taiba-nianghene', 'darou-mbiteyene']) {
      const v = VILLAGES.find((x) => x.id === id);
      const [x, y] = lieu(...metres(v.lon, v.lat));
      c.fillText(v.nom, x, y + 20 + Math.sqrt(v.batiments) * 0.65);
    }
  };
  new ResizeObserver(dessiner).observe(toile);
  document.fonts.ready.then(dessiner);
}
