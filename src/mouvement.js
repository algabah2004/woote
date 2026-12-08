// Les mouvements de l'interface. Chacun montre quelque chose : d'où vient une demande, où elle va, ce qui a changé.
const calme = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const doux = 'cubic-bezier(.22,.9,.25,1)';

/** Une lumière part du téléphone et vole jusqu'au village, même si la carte bouge pendant le trajet. */
export function signal(depart, cible, arrivee) {
  const r = depart.getBoundingClientRect();
  if (calme() || !r.width || document.hidden) { arrivee(); return; }
  const toile = document.createElement('canvas');
  toile.className = 'signal';
  const d = Math.min(devicePixelRatio, 2);
  toile.width = innerWidth * d;
  toile.height = innerHeight * d;
  document.body.append(toile);
  const c = toile.getContext('2d');
  c.scale(d, d);
  const x1 = r.right - 30, y1 = r.top + r.height / 2, debut = performance.now(), duree = 1500;
  let arrive = false;
  (function image(t) {
    const p = (t - debut) / duree;
    const [x2, y2] = cible();
    const haut = Math.min(y1, y2) - 150;
    const point = (u) => [(1 - u) ** 2 * x1 + 2 * u * (1 - u) * (x1 + x2) / 2 + u * u * x2, (1 - u) ** 2 * y1 + 2 * u * (1 - u) * haut + u * u * y2];
    c.clearRect(0, 0, innerWidth, innerHeight);
    const tete = p < 0.5 ? 4 * p ** 3 : 1 - (2 - 2 * p) ** 3 / 2;
    for (let i = 0; i < 70; i++) {
      const u = tete - i * 0.006;
      if (u < 0 || u > 1) continue;
      const [x, y] = point(u), force = 1 - i / 70;
      c.beginPath();
      c.arc(x, y, 1 + 5 * force * force, 0, 7);
      c.fillStyle = `rgba(${i < 4 ? '255,255,255' : '255,208,80'},${force * force})`;
      c.shadowColor = '#ffb52e';
      c.shadowBlur = i < 12 ? 18 : 0;
      c.fill();
    }
    if (p >= 0.93 && !arrive) { arrive = true; arrivee(); }
    if (p < 1.25) requestAnimationFrame(image); else toile.remove();
  }(debut));
}

/** Retient la place des demandes avant de redessiner la liste, puis les fait glisser jusqu'à la nouvelle. */
export function glisser(zone, redessiner) {
  const avant = new Map([...zone.querySelectorAll('[data-fiche]')].map((e) => [e.dataset.fiche, [e.getBoundingClientRect().top, e.dataset.pas]]));
  redessiner();
  if (calme() || !avant.size) return;
  for (const e of zone.querySelectorAll('[data-fiche]')) {
    const ancien = avant.get(e.dataset.fiche);
    if (!ancien) { e.animate([{ opacity: 0, transform: 'translateY(24px) scale(.96)' }, { opacity: 1, transform: 'none' }], { duration: 480, easing: doux }); continue; }
    const ecart = ancien[0] - e.getBoundingClientRect().top;
    if (ecart) e.animate([{ transform: `translateY(${ecart}px)` }, { transform: 'none' }], { duration: 550, easing: doux });
    if (ancien[1] !== e.dataset.pas) e.querySelectorAll('.pas i')[e.dataset.pas - 1]?.animate([{ clipPath: 'inset(0 100% 0 0)' }, { clipPath: 'inset(0 0 0 0)' }], { duration: 800, delay: 150, fill: 'backwards', easing: 'ease-out' });
  }
}

/** Prévient une fois quand un élément entre dans l'écran. */
export function quandVisible(e, faire, seuil = 0.35) {
  const o = new IntersectionObserver(([x]) => { if (x.isIntersecting) { o.disconnect(); faire(); } }, { threshold: seuil });
  o.observe(e);
}

/** Téléphone debout ou couché : une vue à la fois. Les mêmes seuils que dans style.css. */
export const petitEcran = () => innerWidth <= 900 || innerHeight <= 480;
