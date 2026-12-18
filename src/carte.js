// La carte : de vraies photos satellite qu'on déplace, zoome et incline, sans rien de collé dessus.
// Quand un village attend une réponse, ce sont ses vraies maisons qui s'allument.
// Moteur : MapLibre (dossier maplibre/). Photos : Esri World Imagery. Plan : OpenFreeMap et OpenStreetMap.
// Sans internet, il reste l'image Sentinel-2 du dossier medias/ : la carte marche, avec moins de détail.
// Limite : © contributeurs OpenStreetMap (ODbL). Elle est à valider avec la Mairie.
import { groupesVisibles } from './groupes.js';
import { VILLAGES, parId } from './villages.js';

const COMMUNE = [[-16.1815,13.8757],[-16.1858,13.914],[-16.1937,13.9603],[-16.1776,13.9613],[-16.1699,13.9648],[-16.1678,13.9688],[-16.1699,13.9767],[-16.1687,13.9802],[-16.1562,13.9878],[-16.1515,13.9893],[-16.1361,13.9889],[-16.1304,13.9847],[-16.1166,13.97],[-16.1094,13.9709],[-16.1086,13.9782],[-16.1123,13.9896],[-16.1103,13.9909],[-16.1041,13.9908],[-16.0964,13.9799],[-16.0964,13.9714],[-16.0921,13.9604],[-16.0863,13.955],[-16.0791,13.9428],[-16.0788,13.9366],[-16.0943,13.9325],[-16.1002,13.9293],[-16.1014,13.9265],[-16.1002,13.9224],[-16.0912,13.9171],[-16.0891,13.9093],[-16.0903,13.9],[-16.0837,13.8952],[-16.0823,13.8916],[-16.0872,13.8853],[-16.1026,13.8848],[-16.1158,13.8702],[-16.1261,13.8643],[-16.1342,13.8705],[-16.144,13.8716],[-16.1501,13.8695],[-16.1588,13.8634],[-16.1666,13.8659],[-16.1777,13.8745],[-16.1815,13.8757]];

const BORDS = [0, 1].map((f) => [0, 1].map((i) => Math[f ? 'max' : 'min'](...COMMUNE.map((p) => p[i]))));
const calme = matchMedia('(prefers-reduced-motion: reduce)').matches;
const objet = (type, coordinates, properties = {}) => ({ type: 'Feature', properties, geometry: { type, coordinates } });
const groupe = (features) => ({ type: 'FeatureCollection', features });
const coins = (o, n, e, s) => [[o, n], [e, n], [e, s], [o, s]];
const VIDE = groupe([]);
const OR = '#fff3a0', EAU = '#8fe3ff', PALE = '#f3ead8';
const RESPIRE = (force) => ['interpolate', ['linear'], ['zoom'], 13, force, 15, 0]; // la lueur s'efface quand on s'approche
const MONDE = [[-40, -10], [10, -10], [10, 40], [-40, 40], [-40, -10]];
// De loin, les photos sont ternes : on les éclaircit. De près, on les laisse telles quelles.
const selon = (loin, pres) => ['interpolate', ['linear'], ['zoom'], 12.5, loin, 15, pres];
const photo = { 'raster-saturation': selon(0.14, 0.06), 'raster-contrast': selon(0.14, 0.05), 'raster-brightness-min': selon(0.085, 0.02), 'raster-fade-duration': 350 };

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
  },
  layers: [
    { id: 'sol', type: 'background', paint: { 'background-color': '#183e35' } },
    { id: 'photos-fond', type: 'raster', source: 'photos-fond', paint: { 'raster-saturation': -0.25, 'raster-brightness-min': 0.14, 'raster-fade-duration': 0 } },
    // L'image Sentinel du dossier : on la voit tout de suite, en attendant les photos, et elle reste si internet manque.
    { id: 'secours-large', type: 'raster', source: 'secours-large', paint: { 'raster-brightness-min': 0.24, 'raster-contrast': -0.12, 'raster-saturation': 0.15, 'raster-fade-duration': 0 } },
    { id: 'secours', type: 'raster', source: 'secours', paint: { 'raster-brightness-min': 0.24, 'raster-contrast': -0.12, 'raster-saturation': 0.15, 'raster-fade-duration': 0 } },
    { id: 'photos-loin', type: 'raster', source: 'photos-loin', paint: { ...photo, 'raster-fade-duration': 0 } },
    { id: 'photos', type: 'raster', source: 'photos', paint: photo },
    { id: 'dehors', type: 'fill', source: 'dehors', paint: { 'fill-color': '#0c1b34', 'fill-opacity': ['interpolate', ['linear'], ['zoom'], 9, 0, 11.5, 0.2, 15, 0.04] } },
    { id: 'limite-halo', type: 'line', source: 'commune', layout: { 'line-join': 'round' }, paint: { 'line-color': '#0c1b34', 'line-width': 9, 'line-blur': 8, 'line-opacity': 0.5 } },
    { id: 'limite', type: 'line', source: 'commune', layout: { 'line-join': 'round', 'line-cap': 'round' }, paint: { 'line-width': 1.7, 'line-gradient': ['step', ['line-progress'], '#ffffff', 1, '#ffffff'] } },
    // La lueur au sol sous un village qui attend, puis ses maisons une par une. De près, elles s'effacent pour laisser voir la photo.
    { id: 'lueur', type: 'heatmap', source: 'batiments', maxzoom: 15.5, filter: ['in', ['get', 'v'], ['literal', []]], paint: {
      'heatmap-color': ['interpolate', ['linear'], ['heatmap-density'], 0, 'rgba(255,200,69,0)', 0.3, 'rgba(255,200,69,.10)', 1, 'rgba(255,214,110,.5)'],
      'heatmap-weight': 0.5, 'heatmap-intensity': ['interpolate', ['linear'], ['zoom'], 10, 0.16, 12, 0.3, 14, 0.75], 'heatmap-radius': ['interpolate', ['exponential', 1.8], ['zoom'], 10, 8, 12, 20, 14, 44, 15.5, 80],
      'heatmap-opacity': RESPIRE(0.9) } },
    { id: 'batiments', type: 'circle', source: 'batiments', paint: { 'circle-color': PALE, 'circle-color-transition': { duration: 500, delay: 0 }, 'circle-opacity': ['interpolate', ['linear'], ['zoom'], 14.2, 0.9, 15.8, 0], 'circle-radius': ['interpolate', ['exponential', 1.6], ['zoom'], 10, 0.6, 12, 1.4, 14, 2.8, 17, 8], 'circle-pitch-alignment': 'map' } },
  ],
};

// Ce que disent les villages pendant le survol de l'accueil. Messages d'exemple.
export const PAROLES = [
  { id: 'lohene', qui: 'chef', langue: 'wolof', nature: 'eau', dit: 'ndox amul ñetti fan', compris: 'Pas d’eau depuis trois jours' },
  { id: 'ndondiaye-peul', qui: 'berger', langue: 'pulaar', nature: 'piste', dit: 'laawol ngol bonii gila hanki', compris: 'Piste abîmée depuis hier' },
  { id: 'mboudaye-serer', qui: 'vocal', langue: 'sérère', nature: 'eau', dit: 'foofi ñaka depuis trois jours', compris: 'Pas d’eau depuis trois jours' },
  { id: 'ndiobene', qui: 'mere', langue: 'français', nature: 'naissance', dit: 'naissance d’une fille ce matin', compris: 'Naissance à déclarer' },
];

function rapprocher(points, mobile) {
  const cercles = groupesVisibles(points.map(({x,y,b}) => ({
    x,y,b,
    priorite: (b.classList.contains('alerte') || b.classList.contains('prioritaire') ? 8 : 0)
      + (b.classList.contains('allume') || b.classList.contains('demande') ? 4 : 0)
      + (b.classList.contains('choisi') || b.classList.contains('selection') ? 2 : 0),
  })), mobile ? 32 : 27);
  for (const { b, membres } of cercles) {
    for (const membre of membres) {
      const el = membre.b;
      el.classList.toggle('regroupe', el !== b);
      if (el !== b) el.dataset.parent = b.dataset.id;
      else delete el.dataset.parent;
    }
    if (membres.length === 1) {
      if (b.dataset.nombre) {
        delete b.dataset.nombre;
        b.removeAttribute('title');
        b.setAttribute('aria-label', b.dataset.description);
      }
      continue;
    }
    const noms = membres.map(({b}) => parId[b.dataset.id].nom).join(', ');
    if (+b.dataset.nombre !== membres.length) b.dataset.nombre = membres.length;
    if (b.title !== 'Agrandir · ' + noms) b.title = 'Agrandir · ' + noms;
    b.setAttribute('aria-label', 'Agrandir le groupe de ' + membres.length + ' villages, ' + noms);
  }
}

// Barre d’échelle des deux moteurs, calculée à la latitude de la commune.
function mesurer(zone, metresParPixel) {
  const echelle = zone.parentElement.querySelector('.mesure');
  if (!echelle || !(metresParPixel > 0)) return;
  const maximum = metresParPixel * 95;
  const puissance = 10 ** Math.floor(Math.log10(maximum));
  const metres = [5, 2, 1].find(n => n * puissance <= maximum) * puissance;
  echelle.style.setProperty('--metres', Math.round(metres / metresParPixel) + 'px');
  echelle.textContent = metres >= 1000 ? (metres / 1000) + ' km' : metres + ' m';
}

// Sans WebGL, la photo Sentinel et les marqueurs partagent la même projection locale.
// La largeur des points et des noms reste constante même quand la photo s'agrandit.
function carteLegere(zone, { surChoix, surParole, marges, surDeplacement, indiceInitial }) {
  zone.replaceChildren();
  zone.className = 'carte prete legere';
  document.body.classList.add('sans-relief');
  const plan = document.createElement('div');
  plan.className = 'plan-local';
  zone.append(plan);
  const x = lon => (lon + 16.215) / .158;
  const y = lat => (14.007 - lat) / .161;
  const commune = COMMUNE.map(([lon,lat]) => [x(lon)*1000,y(lat)*1000].join(',')).join(' ');
  plan.innerHTML = `<img alt="" class="detail-local" src="medias/satellite.jpg" draggable="false">
    <svg aria-hidden="true" viewBox="0 0 1000 1000" preserveAspectRatio="none">
      <polygon points="${commune}" fill="none" stroke="#10244755" stroke-width="4" vector-effect="non-scaling-stroke"/>
      <polygon points="${commune}" fill="none" stroke="#fff9e7" stroke-width="1.7" vector-effect="non-scaling-stroke"/>
    </svg>`;
  const points = new Map();
  for (const village of VILLAGES) {
    const b = document.createElement('button');
    b.type = 'button';
    b.dataset.id = village.id;
    b.textContent = village.nom;
    b.style.left = x(village.lon)*100 + '%';
    b.style.top = y(village.lat)*100 + '%';
    b.onclick = () => {
      if (b.dataset.nombre) zoomer(1.3, gauche + x(village.lon)*largeur, haut + y(village.lat)*largeur*ratio);
      else surChoix(village.id);
    };
    plan.append(b);
    points.set(village.id,b);
  }
  let indice = indiceInitial, vue, precedent;
  function changer(decalage) {
    indice = (indice + decalage + PAROLES.length) % PAROLES.length;
    surParole(PAROLES[indice], indice, PAROLES.length);
  }
  if (surParole) {
    document.getElementById('precedent').onclick = () => changer(-1);
    document.getElementById('suivant').onclick = () => changer(1);
    document.getElementById('pause-vol').hidden = true;
  }

  const borner = (n,a,b) => Math.max(a, Math.min(b,n));
  let largeur, gauche, haut, minimum;
  const ratio = (.161*110600) / (.158*108046);
  function grouper() {
    if (!surParole && largeur) rapprocher(VILLAGES.map(v => ({
      b:points.get(v.id),x:x(v.lon)*largeur,y:y(v.lat)*largeur*ratio,
    })),zone.clientWidth<680);
  }
  function placer(taille, a, b) {
    const h = taille * ratio;
    largeur = taille;
    gauche = borner(a, zone.clientWidth*.5 - taille, zone.clientWidth*.5);
    haut = borner(b, zone.clientHeight*.5 - h, zone.clientHeight*.5);
    Object.assign(plan.style, { left:gauche+'px',top:haut+'px',width:largeur+'px',height:h+'px' });
    mesurer(zone, .158*108046 / largeur);
    grouper();
    zone.dispatchEvent(new Event('vue-locale'));
  }
  function cadrer(id = vue?.zoom) {
    if (!vue || zone.classList.contains('en-accueil') || !zone.clientWidth) return;
    const {left,right,top,bottom} = marges();
    const w = Math.max(80,zone.clientWidth - left - right);
    const h = Math.max(80,zone.clientHeight - top - bottom);
    const [[ouest,sud],[est,nord]] = BORDS;
    const v = parId[id];
    minimum = Math.min(w/(x(est)-x(ouest)),h/(ratio*(y(sud)-y(nord))));
    const taille = v ? Math.max(minimum, Math.min(minimum*3, 2300)) : minimum;
    placer(taille, left+w/2-taille*x(v?.lon ?? (ouest+est)/2), top+h/2-taille*ratio*y(v?.lat ?? (sud+nord)/2));
    surDeplacement(!!v);
  }
  function zoomer(n, cx=zone.clientWidth/2, cy=zone.clientHeight/2) {
    const taille = borner(largeur * 2**n,minimum,Math.max(3200,minimum*1.5));
    placer(taille,cx-(cx-gauche)*taille/largeur,cy-(cy-haut)*taille/largeur);
    surDeplacement(true);
  }
  const contacts = new Map();
  let mouvement = false;
  function centreContacts() {
    const [a,b=a] = [...contacts.values()];
    return [(a[0]+b[0])/2,(a[1]+b[1])/2,Math.hypot(a[0]-b[0],a[1]-b[1])];
  }
  const position = e => {
    const r = zone.getBoundingClientRect();
    return [e.clientX-r.left,e.clientY-r.top];
  };
  zone.onpointerdown = e => {
    if (e.button !== 0 || !vue) return;
    if (!contacts.size) mouvement = false;
    contacts.set(e.pointerId,position(e));
    e.target.setPointerCapture(e.pointerId);
  };
  zone.onpointermove = e => {
    if (!contacts.has(e.pointerId)) return;
    const [ax,ay,avant] = centreContacts();
    const p = position(e);
    if (!mouvement && contacts.size===1 && Math.hypot(p[0]-ax,p[1]-ay)<4) return;
    mouvement = true;
    contacts.set(e.pointerId,p);
    const [bx,by,apres] = centreContacts();
    if (avant > 4 && apres > 4) zoomer(Math.log2(apres/avant),ax,ay);
    placer(largeur, gauche+bx-ax, haut+by-ay);
    surDeplacement(true);
  };
  zone.onpointerup = zone.onpointercancel = e => contacts.delete(e.pointerId);
  zone.addEventListener('click',e => {
    if (mouvement && e.detail) { e.stopPropagation(); mouvement=false; return; }
    if (!e.target.closest('button')) surChoix(null);
  },true);
  zone.addEventListener('wheel', e => {
    if (!vue || e.ctrlKey) return;
    e.preventDefault();
    zoomer(borner(-e.deltaY/380,-.7,.7), ...position(e));
  }, {passive:false});
  if (!surParole) {
    zone.tabIndex = 0;
    zone.setAttribute('role','region');
    zone.setAttribute('aria-label','Carte satellite, flèches pour déplacer, plus et moins pour zoomer');
    zone.onkeydown = e => {
      const delta = {ArrowRight:[-48,0],ArrowLeft:[48,0],ArrowUp:[0,48],ArrowDown:[0,-48]}[e.key];
      if (delta) { e.preventDefault(); placer(largeur,gauche+delta[0],haut+delta[1]); }
      if (e.key==='+' || e.key==='-') zoomer(e.key==='+' ? .5 : -.5);
      if (e.key==='Home') cadrer(null);
    };
    new ResizeObserver(()=>cadrer()).observe(zone);
  }
  function onde(id) {
    const b = points.get(id);
    b?.classList.add('situe');
    setTimeout(()=>b?.classList.remove('situe'),2400);
  }
  return {
    survoler(oui) {
      zone.classList.toggle('en-accueil', oui);
      zone.inert = oui;
      if (oui) changer(0); else cadrer();
    },
    montrer(v) {
      vue = v;
      for (const [id,b] of points) {
        b.classList.toggle('selection', v.choisi === id);
        b.classList.toggle('demande', v.mode === 'eau' ? v.jours(id) !== null && v.jours(id)<3 : !!v.attente(id).length);
        b.classList.toggle('prioritaire', v.alerte(id));
        b.dataset.description = parId[id].nom + (v.alerte(id) ? ', urgence' : v.attente(id).length ? ', demande en cours' : '');
        b.setAttribute('aria-label', b.dataset.description);
      }
      grouper();
      const cadre = v.zoom + ':' + v.recadrer;
      if (precedent !== cadre) cadrer();
      precedent = cadre;
    },
    position(id) {
      const r = points.get(id).getBoundingClientRect();
      return [r.x + r.width / 2, r.y + r.height / 2];
    },
    montrerVillage: id => cadrer(id), cadrer: () => cadrer(null), onde, zoomer,
    precharger() {}, montrerLieu() {},
  };
}

/**
 * @param {HTMLElement} zone
 * @param {{surChoix:(id:string|null)=>void, marges:()=>object, surParole:Function, surDeplacement:Function}} o  « marges » dit la place prise par les panneaux posés sur la carte.
 */
export async function creerCarte(zone, { surChoix, marges, surParole, surDeplacement, indiceInitial = 0 }) {
  // Le registre est utilisable même si la bibliothèque graphique ne peut pas charger.
  const moteur = await import('../maplibre/maplibre-gl.mjs').catch(() => null);
  if (!moteur) return carteLegere(zone, { surChoix, surParole, marges, surDeplacement, indiceInitial });
  const { AttributionControl, Map: Carte, Marker, Popup } = moteur;
  let vue = null, cadre = '', accueil = null, fond = 'satellite', lieu = null;
  const centre = (id) => [parId[id].lon, parId[id].lat];
  let carte;
  try {
    carte = new Carte({
    container: zone, style: STYLE, center: centre(surParole ? PAROLES[indiceInitial].id : 'ndiedieng'),
    zoom: surParole ? 15.3 : 11, pitch: surParole ? 47 : 0, bearing: surParole ? -24 : 0,
    minZoom: 7, maxZoom: 17, maxPitch: 62, collectResourceTiming: false, attributionControl: false, locale: { 'Map.Title': 'Carte satellite de la commune' },
    });
  } catch {
    return carteLegere(zone, { surChoix, surParole, marges, surDeplacement, indiceInitial });
  }
  carte.addControl(new AttributionControl({ compact: true }), 'bottom-left');
  // MapLibre déplie les crédits au départ : on les replie une fois. Ils s'ouvrent avec le bouton « i », et sont aussi en bas de page.
  const atlas = zone.closest('.atlas');
  const boutonPlan = atlas?.querySelector('[data-fond="plan"]');
  const boutonIncliner = atlas?.querySelector('[data-outil="incliner"]');
  const nord = atlas?.querySelector('.nord');
  if (nord) {
    nord.onclick = () => carte.resetNorth({duration:calme ? 0 : 350});
    function orientation() {
      const angle = carte.getBearing(), incline = carte.getPitch() > 5;
      nord.hidden = Math.abs(angle)<.1;
      nord.firstElementChild.style.transform = 'rotate(' + (-angle) + 'deg)';
      boutonIncliner.setAttribute('aria-pressed',String(incline));
      boutonIncliner.title = incline ? 'Vue de dessus' : 'Incliner la carte';
      boutonIncliner.setAttribute('aria-label',boutonIncliner.title);
    }
    carte.on('rotate',orientation);
    carte.on('pitch',orientation);
    const echelle = () => {
      // Distance au sol à proximité de la barre, également en vue inclinée.
      const y = Math.max(0,zone.clientHeight-42);
      mesurer(zone,carte.unproject([14,y]).distanceTo(carte.unproject([114,y])) / 100);
    };
    carte.on('move',echelle);
    carte.on('resize',echelle);
    echelle();
  }
  const credits = zone.querySelector('.maplibregl-ctrl-attrib');
  new MutationObserver((_, o) => { if (credits.classList.contains('maplibregl-compact-show')) { o.disconnect(); credits.classList.remove('maplibregl-compact-show'); credits.removeAttribute('open'); } }).observe(credits, { attributes: true });
  if (credits.classList.contains('maplibregl-compact-show')) credits.classList.add('maplibregl-compact');
  // Garder la vue locale nette tant que les tuiles satellite détaillées ne sont pas arrivées.
  carte.on('sourcedata', e => {
    if (e.sourceId === 'photos' && e.tile?.state === 'loaded' && e.coord?.canonical.z >= 15) zone.classList.add('detaillee');
  });
  carte.on('error', () => {}); // Une photo qui ne vient pas n'est pas une panne : l'image du dossier est dessous.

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
    b.innerHTML = `<span class="signe"></span><span class="nom"><b>${v.nom}</b><span></span></span>`;
    b.addEventListener('click', e => {
      e.stopPropagation();
      if (b.dataset.nombre) {
        surDeplacement(true);
        carte.easeTo({ center:[v.lon,v.lat], zoom:Math.min(17,carte.getZoom()+1.45), duration:calme ? 0 : 300 });
      } else surChoix(v.id);
    });
    b.addEventListener('focus', () => {
      const p = carte.project([v.lon,v.lat]);
      if (!b.matches(':focus-visible') || (p.x>16 && p.y>16 && p.x<zone.clientWidth-16 && p.y<zone.clientHeight-16)) return;
      carte.jumpTo({center:[v.lon,v.lat]});
      surDeplacement(true);
    });
    new Marker({ element: b }).setLngLat([v.lon, v.lat]).addTo(carte);
    return [v.id, { v, b, signe: b.firstElementChild, nom: b.lastElementChild, place: 0, largeur: 0, poids: 0 }];
  }));
  carte.on('click', (e) => {
    if (!e.defaultPrevented) surChoix(null);
  });

  // Le nom du village, et dessous, en mots, ce qu'il attend.
  function ecrireNom(r) {
    const { v, b, nom } = r, eau = vue.mode === 'eau';
    const jours = vue.jours(v.id), attente = vue.attente(v.id), alerte = vue.alerte(v.id), choisi = vue.choisi === v.id;
    const x = attente[0], n = (j, mot) => `${j} ${mot}${j > 1 ? 's' : ''}`;
    const quoi = eau ? (jours === null ? '' : `${n(jours, 'jour')} d’eau`) : x ? `${x.libelle}${x.jours ? `, ${n(x.jours, 'jour')}` : ''}${attente.length > 1 ? `, et ${attente.length - 1} autre${attente.length > 2 ? 's' : ''}` : ''}` : '';
    if (nom.lastElementChild.textContent !== quoi) { nom.lastElementChild.textContent = quoi; r.largeur = 0; }
    const allume = eau ? jours !== null && jours < 3 : Boolean(x);
    b.className = `${[...b.classList].filter((c) => /^maplibre|^onde|^regle$/.test(c)).join(' ')} repere${alerte ? ' alerte' : ''}${choisi ? ' choisi' : ''}${allume ? ' allume' : ''}${eau ? ' eau' : ''}`;
    b.setAttribute('aria-label', `${v.nom} : ${attente.length ? `${attente.length} demande${attente.length > 1 ? 's' : ''} en cours` : 'rien en attente'}, ${jours === null ? 'pas encore de réponse sur l’eau' : `${n(jours, 'jour')} d’eau cette semaine`}`);
    b.dataset.description = b.getAttribute('aria-label');
    if (r.choisi !== choisi || r.attente !== allume) { r.largeur = 0; r.choisi = choisi; r.attente = allume; }
    r.poids = (choisi ? 8 : 0) + (v.id === 'ndiedieng' ? 4 : 0) + (alerte ? 3 : 0) + (allume ? 2 : 0);
    r.couleur = allume ? OR : eau && jours !== null ? EAU : PALE;
  }

  // Allume les maisons : en braise pour un village qui attend, bleu pour un village qui a de l'eau.
  function allumer() {
    if (!carte.getLayer('lueur')) return;
    const par = (c) => VILLAGES.filter((v) => reperes.get(v.id).couleur === c).map((v) => v.id);
    const plan = fond === 'plan', cas = [[OR, plan ? '#d6552e' : OR], [EAU, plan ? '#2260c7' : EAU]].flatMap(([c, teinte]) => (par(c).length ? [par(c), teinte] : []));
    const reste = plan ? '#8397b1' : PALE;
    carte.setPaintProperty('batiments', 'circle-color', cas.length ? ['match', ['get', 'v'], ...cas, reste] : reste);
    carte.setFilter('lueur', ['in', ['get', 'v'], ['literal', accueil ? [] : par(OR)]]);
  }
  // La lueur respire doucement.
  if (!calme) setInterval(() => { if (!document.hidden && vue && !accueil && [...reperes.values()].some(r => r.couleur === OR) && !carte.isMoving() && carte.getLayer('lueur')) carte.setPaintProperty('lueur', 'heatmap-opacity', RESPIRE(0.78 + 0.2 * Math.sin(performance.now() / 520)), { validate: false }); }, 90);

  // Place chaque nom à côté de son repère, sans jamais en couvrir un autre. Les plus importants d'abord.
  function placerNoms() {
    if (!vue || accueil) return;
    distance();
    if (atlas) rapprocher([...reperes.values()].map(r => {
      const p = carte.project([r.v.lon,r.v.lat]);
      return {x:p.x,y:p.y,b:r.b};
    }),zone.clientWidth<680);
    const lisible = r => !r.b.dataset.nombre && !r.b.classList.contains('regroupe') && (!loin || atlas || r.couleur === OR || vue.choisi === r.v.id || zone.clientWidth > 500 &&
      ['ndiedieng','lohene','ndawene','arwal','darou-mbiteyene','keur-madike','mboudaye-serer'].includes(r.v.id));
    for (const r of reperes.values()) if (!lisible(r)) r.nom.classList.add('efface');
    const tous = [...reperes.values()].filter(lisible).map((r) => ({ r, p: carte.project([r.v.lon, r.v.lat]) }));
    const pris = [...reperes.values()].map(r => {
      const p = carte.project([r.v.lon,r.v.lat]);
      const libre = r.b.dataset.nombre ? 17 : r.couleur === OR ? 10 : 6;
      return [p.x-libre,p.y-libre,p.x+libre,p.y+libre];
    });
    if (atlas) {
      const origine = atlas.getBoundingClientRect();
      for (const el of atlas.querySelectorAll('.outils,.fonds,.legende-mairie,.mesure,.sources-carte,.nord')) {
        const r = el.getBoundingClientRect();
        if (r.width) pris.push([r.left-origine.left-3,r.top-origine.top-3,r.right-origine.left+3,r.bottom-origine.top+3]);
      }
    }
    const m = marges(), gauche = Math.max(4, m.left - 62), droite = zone.clientWidth - Math.max(4, m.right - 30); // jamais un nom coupé par un panneau
    const basVisible = zone.clientHeight - (atlas ? 17 : m.bottom);
    const libre = (a) => a[1] > 0 && a[3] < basVisible && a[0] > gauche && a[2] < droite && pris.every((q) => a[2] < q[0] || a[0] > q[2] || a[3] < q[1] || a[1] > q[3]);
    for (const { r, p } of tous.sort((a, b) => b.r.poids - a.r.poids)) {
      if (!r.largeur) { r.largeur = r.nom.offsetWidth; r.hauteur = r.nom.offsetHeight; }
      const l = r.largeur + 8, h = r.hauteur + 4, bas = h / 2 + 11, cote = l / 2 + 11;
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
  // De loin, on ne lit que les villages qui attendent. Les autres noms viennent quand on s'approche.
  let loin = null;
  const distance = () => {
    const l = carte.getZoom() < 13;
    if (l === loin) return;
    loin = l;
    zone.classList.toggle('loin', l);
    for (const r of reperes.values()) r.largeur = 0;
  };
  carte.on('zoom', distance);
  carte.on('movestart', (e) => { if (e.originalEvent && !accueil) surDeplacement(true); });
  carte.on('resize', () => {
    if (accueil || !vue) return;
    for (const r of reperes.values()) r.largeur = 0;
    if (!document.body.classList.contains('deplacee')) cadrer(true);
    bientot();
  });
  // Élargir le registre ou passer en plein écran change le conteneur sans redimensionner la fenêtre.
  if (atlas) new ResizeObserver(() => {
    if (zone.clientWidth && zone.clientHeight) carte.resize();
  }).observe(zone);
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
    surDeplacement(false);
    lieu?.remove();
    lieu = null;
    const padding = marges(), duration = saut || calme ? 0 : 850;
    if (vue.zoom) { carte.flyTo({ center: centre(vue.zoom), zoom: 15.85, pitch: 42, bearing: -12, padding, duration, curve: 1.22 }); return; }
    carte.setPadding({ top: 0, bottom: 0, left: 0, right: 0 });
    const c = carte.cameraForBounds(BORDS, { padding, bearing: 0 });
    if (c) carte.flyTo({ ...c, pitch: 0, bearing: 0, duration, curve: 1.2 });
  }

  // Une seule minuterie active. Changer de village interrompt aussi le vol en cours.
  function survoler() {
    let indice = indiceInitial, pause = calme, minuteur, visible = true;
    const cible = () => ({
      center: centre(PAROLES[indice].id), zoom: 15.25, pitch: 47,
      bearing: -24 + indice * 28, padding: marges(),
    });
    function afficher(delta = 0) {
      clearTimeout(minuteur);
      carte.stop();
      indice = (indice + delta + PAROLES.length) % PAROLES.length;
      const but = cible();
      surParole(PAROLES[indice], indice, PAROLES.length);
      if (delta && !calme) carte.flyTo({ ...but, duration: 2400, curve: 1.15 });
      else carte.jumpTo(but);
      reprendre(delta && !calme ? 2450 : 0);
    }
    function reprendre(delai) {
      if (pause || !visible || document.hidden) return;
      minuteur = setTimeout(() => {
        carte.easeTo({ bearing: carte.getBearing() + 9, duration: 9000, easing: t => t });
        minuteur = setTimeout(() => afficher(1), 9000);
      }, delai);
    }
    function actualiser() {
      clearTimeout(minuteur);
      carte.stop();
      const bouton = document.getElementById('pause-vol');
      bouton.setAttribute('aria-label', pause ? 'Reprendre le survol' : 'Suspendre le survol');
      bouton.querySelector('path').setAttribute('d', pause ? 'M8 5 19 12 8 19Z' : 'M9 6v12m6-12v12');
      zone.parentElement.classList.toggle('immobile', pause || !visible);
      reprendre(0);
    }
    const observation = new IntersectionObserver(([e]) => {
      if (visible !== e.isIntersecting) { visible = e.isIntersecting; actualiser(); }
    });
    observation.observe(zone);
    const ajuster = () => carte.jumpTo({padding: marges(), center: centre(PAROLES[indice].id)});
    carte.on('resize', ajuster);
    document.addEventListener('visibilitychange', actualiser);
    document.getElementById('pause-vol').onclick = () => { pause = !pause; actualiser(); };
    document.getElementById('precedent').onclick = () => afficher(-1);
    document.getElementById('suivant').onclick = () => afficher(1);
    afficher();
    actualiser();
    return () => {
      clearTimeout(minuteur);
      observation.disconnect();
      document.removeEventListener('visibilitychange', actualiser);
      carte.off('resize', ajuster);
      carte.stop();
    };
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
    const reponse = await fetch('https://tiles.openfreemap.org/styles/liberty', {signal:AbortSignal.timeout(12000)});
    if (!reponse.ok) throw new Error('Plan indisponible');
    const s = await reponse.json();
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
    carte.addLayer({ id: 'photo-pistes', type: 'line', source: 'openmaptiles', 'source-layer': 'transportation', filter: ['!=', ['get', 'class'], 'path'], layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': '#fff6e4', 'line-opacity': ['interpolate', ['linear'], ['zoom'], 11, 0, 12.5, 0.16, 14, 0.3, 16, 0.2], 'line-width': ['interpolate', ['linear'], ['zoom'], 10, 1, 16, 5] } }, 'dehors');
    carte.addLayer({ id: 'photo-noms', type: 'symbol', source: 'openmaptiles', 'source-layer': 'place', minzoom: 8, filter: ['all', ['in', ['get', 'class'], ['step', ['zoom'], ['literal', ['city', 'town']], 13, ['literal', ['city', 'town', 'village']]]], ailleurs], layout: { 'text-field': ['get', 'name'], 'text-font': ['Noto Sans Regular'], 'text-size': ['match', ['get', 'class'], 'village', 12, 15] }, paint: { 'text-color': '#ffffff', 'text-opacity': 0.8, 'text-halo-color': 'rgba(42,35,96,.7)', 'text-halo-width': 1.2 } });
    couches.satellite.push('photo-pistes', 'photo-noms');
    choisirFond(fond);
    if (boutonPlan) boutonPlan.disabled = false;
  }
  function choisirFond(f) {
    fond = f;
    zone.dataset.fond = f;
    if (vue) allumer();
    if (!couches.plan.length) return; // le plan n'est pas encore là : il prendra ce choix en arrivant
    for (const [k, ids] of Object.entries(couches)) for (const id of ids) carte.setLayoutProperty(id, 'visibility', k === f ? 'visible' : 'none');
    for (const id of ['secours-large', 'secours']) carte.setLayoutProperty(id, 'visibility', f === 'satellite' ? 'visible' : 'none');
    carte.setPaintProperty('dehors', 'fill-color', f === 'plan' ? '#94a7c7' : '#0c1b34');
  }
  carte.on('load', () => {
    if (surParole) return; // Le survol n’utilise ni les données de bâtiments ni le plan.
    if (vue) allumer();
    chargerPlan().catch(() => {
      if (boutonPlan) {
        boutonPlan.title = 'Plan des routes indisponible';
        boutonPlan.closest('.fonds').hidden = true;
      }
    });
    import('./batiments.js').then(({ BATIMENTS: b }) => {
      const points = [];
      // Chaque maison appartient au village le plus proche, à moins d'un kilomètre.
      const lieux = VILLAGES.map((v) => [v.id, (v.lon + 16.215) * 108046, (14.007 - v.lat) * 110600]);
      for (let i = 0; i < b.length; i += 3) {
        let v = '', d = 1000;
        for (const [id, x, y] of lieux) { const e = Math.hypot(b[i] - x, b[i + 1] - y); if (e < d) { d = e; v = id; } }
        points.push(objet('Point', [-16.215 + b[i] / 108046, 14.007 - b[i + 1] / 110600], { v }));
      }
      carte.getSource('batiments').setData(groupe(points));
    }, () => {});
  });

  return {
    /** @param {{mode:string, zoom:string|null, choisi:string, recadrer:number, alerte:Function, jours:Function, attente:Function}} v */
    montrer(v) {
      if (lieu && vue?.mode !== v.mode) cadre = '-'; // « Eau » se lit sur toute la commune
      vue = v;
      for (const r of reperes.values()) ecrireNom(r);
      allumer();
      // On ne bouge la caméra que si l'histoire change de lieu : sinon, elle reste où le visiteur l'a mise.
      const voulu = `${v.zoom} ${v.recadrer}`;
      if (!accueil && voulu !== cadre) cadrer(!cadre);
      if (!accueil) cadre = voulu;
      bientot();
    },
    survoler(oui) {
      if (oui === Boolean(accueil)) { if (vue && !oui) { prete(); cadrer(true); } return; } // avec le serveur, on arrive sans passer par l'accueil
      zone.classList.toggle('en-accueil', oui);
      zone.inert = oui;
      if (oui) { accueil = survoler(); if (vue) allumer(); return; }
      accueil();
      accueil = null;
      if (!vue) return;
      allumer();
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
    zoomer(n) {
      surDeplacement(true);
      carte.easeTo({zoom:carte.getZoom()+n,duration:calme ? 0 : 235});
    },
    incliner() {
      surDeplacement(true);
      const plat = carte.getPitch() <= 5;
      carte.easeTo({pitch:plat ? 50 : 0, bearing:plat ? -16 : 0, duration:calme ? 0 : 480});
    },
    /** Passe au-dessus d'un village sans ouvrir sa fiche. */
    montrerVillage(id) { surDeplacement(true); carte.flyTo({ center: centre(id), zoom: 14.6, pitch: 40, bearing: -12, padding: marges(), duration: calme ? 0 : 950, curve: 1.3 }); },
    cadrer() { cadrer(); },
    fond: choisirFond,
    precharger(id) { demander(centre(id), [[15, 1, 1], [16, 2, 1], [17, 3, 2]]); },
    /** Descend sur un lieu sans nom et dit ce qu'on en sait. */
    montrerLieu([lon, lat, n]) {
      surDeplacement(true);
      carte.flyTo({ center: [lon, lat], zoom: 16, pitch: 45, bearing: -14, padding: marges(), duration: calme ? 0 : 2400 });
      lieu?.remove();
      lieu = new Popup({ closeButton: false, offset: 10 }).setLngLat([lon, lat]).setHTML(`<b>Lieu sans nom</b>Environ ${n} bâtiments`).addTo(carte);
    },
  };
}
