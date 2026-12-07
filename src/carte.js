// La carte : de vraies photos satellite qu'on déplace, zoome et incline, avec un repère par village.
// Moteur : MapLibre (dossier maplibre/). Photos : Esri World Imagery. Plan : OpenFreeMap et OpenStreetMap.
// Sans internet, il reste l'image Sentinel-2 du dossier medias/ : la carte marche, avec moins de détail.
// Limite : © contributeurs OpenStreetMap (ODbL). Elle est à valider avec la Mairie.
import { AttributionControl, Map as Carte, Marker, Popup } from '../maplibre/maplibre-gl.mjs';
import { SANS_NOM, VILLAGES, parId } from './villages.js';
import { jauge } from './eau.js';
import { besoin, icone } from './pictos.js';

const COMMUNE = [[-16.1815,13.8757],[-16.1858,13.914],[-16.1937,13.9603],[-16.1776,13.9613],[-16.1699,13.9648],[-16.1678,13.9688],[-16.1699,13.9767],[-16.1687,13.9802],[-16.1562,13.9878],[-16.1515,13.9893],[-16.1361,13.9889],[-16.1304,13.9847],[-16.1166,13.97],[-16.1094,13.9709],[-16.1086,13.9782],[-16.1123,13.9896],[-16.1103,13.9909],[-16.1041,13.9908],[-16.0964,13.9799],[-16.0964,13.9714],[-16.0921,13.9604],[-16.0863,13.955],[-16.0791,13.9428],[-16.0788,13.9366],[-16.0943,13.9325],[-16.1002,13.9293],[-16.1014,13.9265],[-16.1002,13.9224],[-16.0912,13.9171],[-16.0891,13.9093],[-16.0903,13.9],[-16.0837,13.8952],[-16.0823,13.8916],[-16.0872,13.8853],[-16.1026,13.8848],[-16.1158,13.8702],[-16.1261,13.8643],[-16.1342,13.8705],[-16.144,13.8716],[-16.1501,13.8695],[-16.1588,13.8634],[-16.1666,13.8659],[-16.1777,13.8745],[-16.1815,13.8757]];

const BORDS = [0, 1].map((f) => [0, 1].map((i) => Math[f ? 'max' : 'min'](...COMMUNE.map((p) => p[i]))));
const calme = matchMedia('(prefers-reduced-motion: reduce)').matches;
const objet = (type, coordinates, properties = {}) => ({ type: 'Feature', properties, geometry: { type, coordinates } });
const groupe = (features) => ({ type: 'FeatureCollection', features });
const coins = (o, n, e, s) => [[o, n], [e, n], [e, s], [o, s]];
const VIDE = groupe([]);
const MONDE = [[-40, -10], [10, -10], [10, 40], [-40, 40], [-40, -10]];
// De loin, les photos sont ternes : on les éclaircit. De près, on les laisse telles quelles.
const selon = (loin, pres) => ['interpolate', ['linear'], ['zoom'], 12.5, loin, 15, pres];
const photo = { 'raster-saturation': selon(0.3, 0.1), 'raster-contrast': selon(0.2, 0.03), 'raster-brightness-min': selon(0.16, 0.04), 'raster-fade-duration': 350 };

const TUILES = ['https://services.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}'];

const STYLE = {
  version: 8,
  transition: { duration: 600, delay: 0 },
  sources: {
    'secours-large': { type: 'image', url: 'medias/satellite-large.jpg', coordinates: coins(-16.376, 14.126, -15.896, 13.726) },
    secours: { type: 'image', url: 'medias/satellite.jpg', coordinates: coins(-16.215, 14.007, -16.057, 13.846) },
    // Peu de tuiles, vite arrivées : l'horizon n'est jamais vide pendant que le détail charge.
    'photos-fond': { type: 'raster', tiles: TUILES, tileSize: 256, maxzoom: 10 },
    'photos-loin': { type: 'raster', tiles: TUILES, tileSize: 256, maxzoom: 13 },
    // Au-delà du niveau 17, Esri n'a pas encore de photo ici : la carte agrandit la dernière.
    photos: { type: 'raster', tiles: TUILES, tileSize: 256, maxzoom: 17, attribution: 'Photos © Esri, Maxar, Earthstar Geographics' },
    commune: { type: 'geojson', data: objet('LineString', COMMUNE), lineMetrics: true, attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>' },
    dehors: { type: 'geojson', data: objet('Polygon', [MONDE, COMMUNE]) },
    batiments: { type: 'geojson', data: VIDE, attribution: 'Bâtiments : Google Open Buildings' },
    'sans-nom': { type: 'geojson', data: groupe(SANS_NOM.map(([lon, lat, n]) => objet('Point', [lon, lat], { n }))) },
  },
  layers: [
    { id: 'sol', type: 'background', paint: { 'background-color': '#a38d68' } },
    { id: 'secours-large', type: 'raster', source: 'secours-large', layout: { visibility: 'none' }, paint: { 'raster-saturation': -0.35 } },
    { id: 'secours', type: 'raster', source: 'secours', layout: { visibility: 'none' }, paint: { 'raster-saturation': -0.35 } },
    { id: 'photos-fond', type: 'raster', source: 'photos-fond', paint: { 'raster-saturation': -0.25, 'raster-brightness-min': 0.14, 'raster-fade-duration': 0 } },
    { id: 'photos-loin', type: 'raster', source: 'photos-loin', paint: { ...photo, 'raster-fade-duration': 0 } },
    { id: 'photos', type: 'raster', source: 'photos', paint: photo },
    { id: 'dehors', type: 'fill', source: 'dehors', paint: { 'fill-color': '#12302d', 'fill-opacity': ['interpolate', ['linear'], ['zoom'], 9, 0, 11.5, 0.4, 15, 0.1] } },
    { id: 'limite-halo', type: 'line', source: 'commune', layout: { 'line-join': 'round' }, paint: { 'line-color': '#d9fff4', 'line-width': 12, 'line-blur': 12, 'line-opacity': 0.45 } },
    { id: 'limite', type: 'line', source: 'commune', layout: { 'line-join': 'round', 'line-cap': 'round' }, paint: { 'line-width': 2.5, 'line-gradient': ['step', ['line-progress'], '#ffffff', 1, '#ffffff'] } },
    { id: 'batiments', type: 'circle', source: 'batiments', paint: { 'circle-color': '#c9fff0', 'circle-opacity': 0, 'circle-radius': ['interpolate', ['exponential', 1.6], ['zoom'], 11, 0.9, 14, 2, 17, 7, 19, 20], 'circle-blur': 0.2, 'circle-pitch-alignment': 'map' } },
    { id: 'sans-nom', type: 'circle', source: 'sans-nom', layout: { visibility: 'none' }, paint: { 'circle-color': '#ffd98f', 'circle-opacity': 0.22, 'circle-stroke-color': '#ffd98f', 'circle-stroke-width': 2, 'circle-radius': ['interpolate', ['linear'], ['zoom'], 11, 11, 16, 60] } },
  ],
};

// Ce que disent les villages pendant le survol de l'accueil. Messages d'exemple.
const PAROLES = [
  ['ngiagne', 'ecole', 'le toit de l’école est tombé', 'École à réparer'],
  ['lohene', 'eau', 'ndox amul ñetti fan', 'Pas d’eau depuis trois jours'],
  ['mboudaye-serer', 'sante', 'probleme au poste de santé', 'Poste de santé à réparer'],
  ['taiba-nianghene', 'piste', 'la piste est coupé, les charette ne passe plus', 'Piste coupée'],
  ['ndiobene', 'naissance', 'naissance d’une fille ce matin', 'Naissance à déclarer'],
];

/**
 * @param {HTMLElement} zone
 * @param {{surChoix:(id:string|null)=>void, marges:()=>object}} o  « marges » dit la place prise par les panneaux posés sur la carte.
 */
export function creerCarte(zone, { surChoix, marges }) {
  let vue = null, cadre = '', accueil = null, parole = null, fond = 'satellite', batimentsVus = false;
  const centre = (id) => [parId[id].lon, parId[id].lat];
  const carte = new Carte({
    container: zone, style: STYLE, center: centre(PAROLES[0][0]), zoom: 15.6, pitch: 54, bearing: -24,
    minZoom: 6, maxZoom: 19, maxPitch: 68, cancelPendingTileRequestsWhileZooming: false, attributionControl: false, locale: { 'Map.Title': 'Carte satellite de la commune' },
  });
  carte.addControl(new AttributionControl({ compact: false }), 'bottom-left');
  // Pas d'internet : l'image du dossier remplace les photos.
  let photosVues = false, secours = false;
  carte.on('data', (e) => { if (e.sourceId === 'photos' && e.tile?.state === 'loaded') photosVues = true; });
  carte.on('error', (e) => {
    if (e.sourceId !== 'photos' || photosVues || secours) return;
    secours = true;
    for (const id of ['secours-large', 'secours']) carte.setLayoutProperty(id, 'visibility', fond === 'satellite' ? 'visible' : 'none');
  });

  // En attendant les premières photos, la page montre une image fixe du même endroit.
  const prete = () => zone.classList.add('prete');
  const attente = setInterval(() => { if (carte.isStyleLoaded() && carte.areTilesLoaded()) { clearInterval(attente); prete(); } }, 150);
  setTimeout(prete, 9000);

  /* ---------- Les repères des villages ---------- */

  const reperes = new Map(VILLAGES.map((v, i) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.dataset.id = v.id;
    b.className = 'repere';
    b.style.setProperty('--rang', i);
    b.innerHTML = `<span class="signe"></span><span class="nom">${v.nom}</span>`;
    b.addEventListener('click', (e) => { e.stopPropagation(); surChoix(v.id); });
    new Marker({ element: b }).setLngLat([v.lon, v.lat]).addTo(carte);
    return [v.id, { v, b, signe: b.firstElementChild, nom: b.lastElementChild, place: 0, largeur: 0, taille: 10, poids: 0 }];
  }));
  carte.on('click', (e) => {
    const g = batimentsVus && carte.queryRenderedFeatures(e.point, { layers: ['sans-nom'] })[0];
    if (g) new Popup({ offset: 14, closeButton: false }).setLngLat(g.geometry.coordinates).setHTML(`<b>Lieu sans nom</b>Environ ${g.properties.n} bâtiments. Comment s’appelle-t-il ?`).addTo(carte);
    else surChoix(null);
  });

  function dessinerSigne(r) {
    const { v, b, signe } = r;
    const jours = vue.jours(v.id), attente = vue.attente(v.id), alerte = vue.alerte(v.id), choisi = vue.choisi === v.id;
    const besoins = [...new Map(attente.map((x) => [besoin(x), x])).entries()];
    const eau = vue.mode === 'eau';
    const dessin = eau ? jauge(jours) : besoins.map(([n, x]) => `<i class="pastille t-${n}${x.urgence === 'haute' && x.statut !== 'a_confirmer' ? ' pleine' : ''}">${icone(n)}</i>`).join('');
    if (signe.dataset.dessin !== dessin) {
      signe.innerHTML = dessin;
      if (signe.dataset.dessin !== undefined && dessin) signe.animate([{ transform: 'scale(.3)' }, { transform: 'scale(1.18)', offset: 0.6 }, { transform: 'none' }], { duration: calme ? 0 : 520, easing: 'cubic-bezier(.3,.7,.3,1)' });
      signe.dataset.dessin = dessin;
    }
    b.className = `${[...b.classList].filter((c) => /^maplibre|^onde|^regle$/.test(c)).join(' ')} repere${alerte ? ' alerte' : ''}${choisi ? ' choisi' : ''}${dessin ? ' plein' : ''}${eau ? ' eau' : ''}`;
    b.setAttribute('aria-label', `${v.nom} : ${attente.length ? `${attente.length} demande${attente.length > 1 ? 's' : ''} en cours` : 'rien en attente'}, ${jours === null ? 'pas encore de réponse sur l’eau' : `${jours} jour${jours > 1 ? 's' : ''} d’eau cette semaine`}`);
    r.taille = eau ? 38 : dessin ? 40 : 12;
    r.cote = eau ? 38 : dessin ? 40 + (besoins.length - 1) * 26 : 12;
    r.poids = (choisi ? 8 : 0) + (v.id === 'ndiedieng' ? 4 : 0) + (alerte ? 2 : 0) + (dessin && !eau ? 1 : 0);
  }

  // Place chaque nom à côté de son repère, sans jamais en couvrir un autre. Les plus importants d'abord.
  function placerNoms() {
    if (!vue || accueil) return;
    const tous = [...reperes.values()].map((r) => ({ r, p: carte.project([r.v.lon, r.v.lat]) }));
    const pris = tous.map(({ r, p }) => [p.x - r.cote / 2, p.y - r.taille / 2, p.x + r.cote / 2, p.y + r.taille / 2]);
    const m = marges(), gauche = Math.max(4, m.left - 60), droite = zone.clientWidth - Math.max(4, m.right - 60); // jamais un nom coupé par un panneau
    const libre = (a) => a[0] > gauche && a[2] < droite && pris.every((q) => a[2] < q[0] || a[0] > q[2] || a[3] < q[1] || a[1] > q[3]);
    for (const { r, p } of tous.sort((a, b) => b.r.poids - a.r.poids)) {
      r.largeur ||= r.nom.offsetWidth;
      const l = r.largeur + 4, h = 19, bas = r.taille / 2 + h / 2 + 4, cote = r.cote / 2 + l / 2 + 4;
      const essais = [[0, bas], [cote, 0], [-cote, 0], [0, -bas]];
      const ordre = [r.place, 0, 1, 2, 3]; // la place déjà prise d'abord, pour que les noms ne sautent pas
      const boite = ([dx, dy]) => [p.x + dx - l / 2, p.y + dy - h / 2, p.x + dx + l / 2, p.y + dy + h / 2];
      const i = ordre.find((n) => libre(boite(essais[n])));
      r.nom.classList.toggle('efface', i === undefined);
      if (i === undefined) continue;
      r.place = i;
      r.nom.style.translate = `calc(-50% + ${essais[i][0]}px) calc(-50% + ${essais[i][1]}px)`;
      pris.push(boite(essais[i]));
    }
  }
  let prevu = 0;
  const bientot = () => { prevu ||= requestAnimationFrame(() => { prevu = 0; placerNoms(); }); };
  carte.on('move', bientot);
  carte.on('resize', () => { if (!accueil && vue) { cadrer(true); bientot(); } });
  document.fonts?.ready.then(() => { for (const r of reperes.values()) r.largeur = 0; bientot(); });

  /* ---------- La caméra ---------- */

  // Demande d'avance les photos autour d'un point : en arrivant dessus, l'image est déjà là.
  // Ce que le visiteur regarde passe avant : sur une connexion lente, on attend que l'image affichée soit complète.
  async function demander([lon, lat], niveaux) {
    for (let i = 0; !carte.areTilesLoaded(); i++) { if (i > 40) return; await new Promise((ok) => setTimeout(ok, 400)); }
    for (const [z, l, h] of niveaux) {
      const x0 = Math.floor((lon + 180) / 360 * 2 ** z), y0 = Math.floor((1 - Math.asinh(Math.tan(lat * Math.PI / 180)) / Math.PI) / 2 * 2 ** z);
      for (let x = x0 - l; x <= x0 + l; x++) for (let y = y0 - h; y <= y0 + h; y++) fetch(TUILES[0].replace('{z}', z).replace('{y}', y).replace('{x}', x), { priority: 'low' }).catch(() => {});
    }
  }

  function cadrer(saut = false) {
    const padding = marges(), duration = saut || calme ? 0 : 1900;
    if (vue.zoom) { carte.flyTo({ center: centre(vue.zoom), zoom: 16.2, pitch: 52, bearing: -18, padding, duration, curve: 1.3 }); return; }
    carte.setPadding({ top: 0, bottom: 0, left: 0, right: 0 });
    const c = carte.cameraForBounds(BORDS, { padding, bearing: 0 });
    if (c) carte.flyTo({ ...c, pitch: 0, bearing: 0, duration, curve: 1.2 });
  }

  // Accueil : la caméra survole la commune, et les villages parlent l'un après l'autre.
  function survoler() {
    const fin = new AbortController();
    const pause = (ms) => new Promise((ok, non) => { const t = setTimeout(ok, ms); fin.signal.addEventListener('abort', () => { clearTimeout(t); non(fin.signal.reason); }, { once: true }); });
    const tourner = async () => {
      for (let i = 0; ; i = (i + 1) % PAROLES.length) {
        const [id, nature, dit, compris] = PAROLES[i];
        const but = { center: centre(id), zoom: 15.7, pitch: 54, bearing: -24 + i * 31, padding: marges() };
        if (i || parole) { parole?.remove(); carte.flyTo({ ...but, duration: 5200, curve: 1.15 }); await pause(4700); } else carte.jumpTo(but);
        while (!zone.classList.contains('prete')) await pause(150); // la première photo d'abord, le vol ensuite
        await pause(700);
        const e = document.createElement('div');
        e.className = `parole t-${nature}`;
        e.innerHTML = `<div><span>${parId[id].nom}</span><p>${[...dit].map((c, n) => `<i style="--n:${n}">${c}</i>`).join('')}</p><b style="--n:${dit.length}">${icone(nature)}${compris}</b></div>`;
        parole = new Marker({ element: e, anchor: 'bottom' }).setLngLat(centre(id)).addTo(carte);
        if (calme) return;
        carte.easeTo({ bearing: but.bearing + 16, duration: 8000, easing: (t) => t });
        demander(centre(PAROLES[(i + 1) % PAROLES.length][0]), [[14, 1, 1], [15, 2, 1], [16, 2, 2], [17, 2, 2]]); // le prochain arrêt
        await pause(7000);
        e.classList.add('part');
        await pause(350);
      }
    };
    tourner().catch(() => {});
    return () => { fin.abort(new Error('fin')); parole?.remove(); parole = null; carte.stop(); };
  }

  // La limite de la commune se dessine, puis les repères se posent.
  function reveler() {
    prete();
    zone.classList.remove('arrive');
    void zone.offsetWidth;
    zone.classList.add('arrive');
    setTimeout(() => zone.classList.remove('arrive'), 4000);
    const debut = performance.now();
    const pas = (t) => {
      const p = calme ? 1 : Math.min(1, Math.max(0, (t - debut - 700) / 1900));
      if (carte.getLayer('limite')) carte.setPaintProperty('limite', 'line-gradient', ['step', ['line-progress'], '#ffffff', Math.max(0.0001, p * (2 - p)), p === 1 ? '#ffffff' : 'rgba(255,255,255,0)'], { validate: false });
      if (p < 1) requestAnimationFrame(pas);
    };
    requestAnimationFrame(pas);
  }

  /* ---------- Plan des rues et bâtiments : chargés après les photos ---------- */

  const couches = { plan: [], satellite: ['photos-fond', 'photos-loin', 'photos'] };
  const ailleurs = ['!', ['within', { type: 'Polygon', coordinates: [COMMUNE] }]]; // nos repères nomment déjà les villages
  async function chargerPlan() {
    const s = await (await fetch('https://tiles.openfreemap.org/styles/liberty')).json();
    carte.setGlyphs(s.glyphs);
    carte.setSprite(s.sprite);
    carte.addSource('openmaptiles', s.sources.openmaptiles);
    for (const l of s.layers) {
      if (l.source && l.source !== 'openmaptiles') continue;
      if (l.id === 'building-3d') continue;
      carte.addLayer({ ...l, id: `plan-${l.id}`, ...(l['source-layer'] === 'place' ? { filter: ['all', l.filter ?? true, ailleurs] } : {}), layout: { ...l.layout, visibility: 'none' } }, 'dehors');
      couches.plan.push(`plan-${l.id}`);
    }
    // Sur les photos : les pistes en fin trait blanc, et le nom des lieux autour de la commune.
    carte.addLayer({ id: 'photo-pistes', type: 'line', source: 'openmaptiles', 'source-layer': 'transportation', filter: ['!=', ['get', 'class'], 'path'], layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': '#fff6e4', 'line-opacity': ['interpolate', ['linear'], ['zoom'], 11, 0.5, 15, 0.22], 'line-width': ['interpolate', ['linear'], ['zoom'], 10, 1, 16, 5] } }, 'dehors');
    carte.addLayer({ id: 'photo-noms', type: 'symbol', source: 'openmaptiles', 'source-layer': 'place', minzoom: 8, filter: ['all', ['in', ['get', 'class'], ['step', ['zoom'], ['literal', ['city', 'town']], 13, ['literal', ['city', 'town', 'village']]]], ailleurs], layout: { 'text-field': ['get', 'name'], 'text-font': ['Noto Sans Regular'], 'text-size': ['match', ['get', 'class'], 'village', 12, 15] }, paint: { 'text-color': '#ffffff', 'text-opacity': 0.8, 'text-halo-color': 'rgba(18,48,45,.7)', 'text-halo-width': 1.2 } });
    couches.satellite.push('photo-pistes', 'photo-noms');
    choisirFond(fond);
  }
  function choisirFond(f) {
    fond = f;
    zone.dataset.fond = f;
    if (!couches.plan.length) return; // le plan n'est pas encore là : il prendra ce choix en arrivant
    for (const [k, ids] of Object.entries(couches)) for (const id of ids) carte.setLayoutProperty(id, 'visibility', k === f ? 'visible' : 'none');
    if (secours) for (const id of ['secours-large', 'secours']) carte.setLayoutProperty(id, 'visibility', f === 'satellite' ? 'visible' : 'none');
    carte.setPaintProperty('dehors', 'fill-color', f === 'plan' ? '#9fc4ba' : '#12302d');
    carte.setPaintProperty('limite-halo', 'line-color', f === 'plan' ? '#0e7c73' : '#d9fff4');
    carte.setPaintProperty('batiments', 'circle-color', f === 'plan' ? '#0e7c73' : '#c9fff0');
  }
  carte.on('load', () => {
    demander(centre('ndiedieng'), [[12, 2, 2], [13, 4, 3]]); // la vue d'ensemble, qui suit l'accueil
    chargerPlan().catch(() => {});
    import('./batiments.js').then(({ BATIMENTS: b }) => {
      const points = [];
      for (let i = 0; i < b.length; i += 3) points.push(objet('Point', [-16.215 + b[i] / 108046, 14.007 - b[i + 1] / 110600]));
      carte.getSource('batiments').setData(groupe(points));
    }, () => {});
  });

  return {
    /** @param {{mode:string, zoom:string|null, choisi:string, recadrer:number, alerte:Function, jours:Function, attente:Function}} v */
    montrer(v) {
      vue = v;
      for (const r of reperes.values()) dessinerSigne(r);
      // On ne bouge la caméra que si l'histoire change de lieu : sinon, elle reste où le visiteur l'a mise.
      const voulu = `${v.zoom} ${v.recadrer}`;
      if (!accueil && voulu !== cadre) cadrer(!cadre);
      if (!accueil) cadre = voulu;
      bientot();
    },
    survoler(oui) {
      if (oui === Boolean(accueil)) { if (vue && !oui) { prete(); cadrer(true); } return; } // avec le serveur, on arrive sans passer par l'accueil
      zone.classList.toggle('en-accueil', oui);
      if (oui) { accueil = survoler(); return; }
      accueil();
      accueil = null;
      if (!vue) return;
      cadre = `${vue.zoom} ${vue.recadrer}`;
      cadrer();
      reveler();
    },
    /** Position d'un village dans la fenêtre, à cet instant. */
    position(id) {
      const p = carte.project(centre(id)), r = zone.getBoundingClientRect();
      return [r.x + p.x, r.y + p.y];
    },
    /** Une onde part du village : une demande arrive, ou un ticket se ferme. */
    onde(id, regle = false) {
      const { b } = reperes.get(id);
      b.classList.remove('onde', 'regle');
      void b.offsetWidth;
      b.classList.add('onde');
      b.classList.toggle('regle', regle);
      setTimeout(() => b.classList.remove('onde', 'regle'), 2600);
    },
    zoomer(n) { carte.easeTo({ zoom: carte.getZoom() + n, duration: calme ? 0 : 350 }); },
    incliner() { const plat = carte.getPitch() < 20; carte.easeTo({ pitch: plat ? 58 : 0, bearing: plat ? -20 : 0, duration: calme ? 0 : 900 }); return plat; },
    cadrer() { cadrer(); },
    fond: choisirFond,
    batiments(oui) {
      batimentsVus = oui;
      carte.setPaintProperty('batiments', 'circle-opacity', oui ? 0.85 : 0);
      carte.setLayoutProperty('sans-nom', 'visibility', oui ? 'visible' : 'none');
    },
    precharger(id) { demander(centre(id), [[15, 1, 1], [16, 2, 1], [17, 3, 2]]); },
    redimensionner() { carte.resize(); },
  };
}
