// Script classique pour que le diaporama fonctionne aussi depuis un dossier local.
(() => {
  'use strict';
  const el = id => document.getElementById(id);
  const pages = [...document.querySelectorAll('#projection > section')];
  const menu = el('menu');
  const film = document.querySelector('video');
  const numero = n => String(n + 1).padStart(2, '0');
  const mouvement = matchMedia('(prefers-reduced-motion: no-preference)');
  let page = -1;

  // Projection sur le fond Sentinel embarqué. Positions dérivées de src/villages.js.
  const positions = [[237,213],[98,198],[423,400],[288,86],[147,373],[223,104],[271,152],[155,449],[139,400],[119,202],[218,485],[266,328],[240,419],[132,281],[213,332],[193,309],[347,241],[364,221],[358,472],[313,367],[401,303],[474,250],[267,463],[139,201]];
  const xmlns = 'http://www.w3.org/2000/svg';
  function dessiner(nom, attributs, contenu) {
    const dessin = document.createElementNS(xmlns,nom);
    for (const [k,v] of Object.entries(attributs)) dessin.setAttribute(k,v);
    if (contenu) dessin.textContent = contenu;
    el('villages').append(dessin);
  }
  for (const [cx,cy] of positions) {
    dessiner('circle',{cx,cy,r:6,fill:'white',stroke:'#101d39','stroke-width':3});
  }
  for (const [i,nom,w] of [[0,'Ndiédieng',123],[10,'Lohène',96]]) {
    const [cx,cy] = positions[i];
    dessiner('circle',{cx,cy,r:23,fill:'none',stroke:'#ffc452','stroke-width':2});
    dessiner('circle',{cx,cy,r:10,fill:'#ffc452',stroke:'#101d39','stroke-width':2});
    dessiner('rect',{x:cx+31,y:cy-16,width:w,height:34,rx:5,fill:'#ffc452'});
    dessiner('text',{x:cx+31+w/2,y:cy+8,'text-anchor':'middle'},nom);
  }
  for (const onde of document.querySelectorAll('.signal')) {
    const petite = onde.parentElement.classList.contains('onde');
    const barres = petite ? [18,44,32,65,42,90,29,58,100,73,40,61,27,34,14] :
      [13,34,50,23,40,60,85,66,35,14,27,42,51,34,61,85,100,64,74,32,61,32,18,24,13,25,50,26,44,83,55,67,39,23,40,33,60,75,43,52,18,27,11];
    barres.forEach((h,i) => {
      const b = document.createElement('span');
      b.style.height = h + '%';
      b.style.setProperty('--ordre', i);
      onde.append(b);
    });
  }
  // On garde la scène sortante sous la suivante pendant le passage. Une pression
  // supplémentaire termine ce passage tout de suite, sans empiler les animations.
  let sortie;
  const pistes = new Set();
  const entree = getComputedStyle(document.documentElement).getPropertyValue('--ease-out').trim();
  const passage = 'cubic-bezier(.77,0,.175,1)';
  function jouer(element, images, duree, attente=0, courbe=entree) {
    if (!element?.animate || !mouvement.matches) return;
    const piste = element.animate(images, {duration:duree,delay:attente,easing:courbe,fill:'backwards'});
    pistes.add(piste);
    piste.onfinish = piste.oncancel = () => pistes.delete(piste);
    return piste;
  }
  function retirerSortie() {
    if (!sortie) return;
    sortie.hidden = true;
    sortie.classList.remove('sortante');
    sortie.inert = false;
    sortie = null;
  }
  function terminer() {
    for (const piste of pistes) piste.cancel();
    pistes.clear();
    retirerSortie();
  }
  mouvement.addEventListener('change',terminer);
  function choregraphier(scene, sens) {
    if (!mouvement.matches || !scene.animate) { retirerSortie(); return; }
    const liste = (selecteur,depart,intervalle=50) => {
      scene.querySelectorAll(selecteur).forEach((elem,i) => jouer(elem,[
        {opacity:0, transform:'translateY(8px)'},{opacity:1,transform:'none'}
      ],300,depart+i*intervalle));
    };
    // Les visuels s'ouvrent dans le sens de la narration. Le QR reste immobile.
    if (sortie) {
      const ancienne = sortie;
      jouer(ancienne,[{opacity:1},{opacity:.35,transform:'translateX('+(-sens*3)+'%)'}],400,0,passage);
      const transition = jouer(scene,[
        {clipPath:sens>0 ? 'inset(0 0 0 100%)' : 'inset(0 100% 0 0)'},
        {clipPath:'inset(0 0 0 0)'}
      ],400,0,passage);
      transition.addEventListener('finish',()=>{ if(sortie===ancienne) retirerSortie(); });
    }
    const t = sortie ? 150 : 0;
    liste('.corps > h1,.corps > h2,.corps > p:not(.impression),.corps > .choix,.corps > .liens',t);
    if (scene.classList.contains('usages')) {
      liste('.scenes figure',t+100,100);
      scene.querySelectorAll('figcaption').forEach((caption,i)=>jouer(caption,[{opacity:0},{opacity:1}],300,t+300+i*100));
    }
    if (scene.classList.contains('clair')) {
      jouer(scene.querySelector('figure img'),[{transform:'scale(1.07)'},{transform:'none'}],1000);
    }
    if (scene.classList.contains('analyse')) {
      scene.querySelectorAll('.signal span').forEach((barre,i)=>jouer(barre,[
        {opacity:.2,transform:'scaleY(.25)'},{opacity:1,transform:'scaleY(1)'}
      ],300,t+i*10));
      liste('blockquote,.vocal p',t+150);
      liste('dl',t+300);
      liste('dl div',t+450,100);
    }
    if (scene.contains(film)) jouer(film,[{opacity:.35,transform:'scale(.97)'},{opacity:1,transform:'none'}],500,t);
    if (scene.classList.contains('territoire')) {
      scene.querySelectorAll('#villages circle').forEach((point,i)=>jouer(point,[
        {transform:'scale(.9)',opacity:0},{transform:'none',opacity:1}
      ],300,t+Math.min(i,24)*20));
      liste('#villages rect,#villages text',t+600);
    }
  }
  const participation = el('participer');
  const local = !!document.querySelector('meta[name="woote-serveur"]');
  const sitePublic = location.origin === 'https://algabah2004.github.io';
  const inviteJury = document.querySelector('meta[name="woote-jury"]');
  const accesDirect = local && !inviteJury && (location.port === '8090' || location.protocol === 'https:');
  const portail = 'https://algabah2004.github.io/woote/jury.html';
  const imagePortail = el('projection-qr').querySelector('img').src;
  let depuis, suivi, controle, verification, lecture, enLigne=false, dernierNombre=0;
  const invite = () => participation.open || page === pages.length-1;
  function etat(texte, valide=false) {
    for (const zone of document.querySelectorAll('.etat-direct')) {
      zone.classList.toggle('disponible',valide);
      if (zone.textContent !== texte) zone.textContent = texte;
    }
  }
  function lier(lien, image) {
    for (const code of document.querySelectorAll('.qr img')) if (code.src !== image) code.src = image;
    for (const a of document.querySelectorAll('[data-formulaire]')) a.href = lien;
  }
  async function reception() {
    if (lecture || !invite() || !accesDirect || document.hidden) return;
    lecture = true;
    try {
      const r = await fetch('api/projection' + (depuis ? '?depuis='+depuis : ''),{cache:'no-store',signal:AbortSignal.timeout(4500)});
      if (!r.ok) throw Error();
      const {maintenant,nombre,dernier} = await r.json();
      depuis ??= maintenant;
      if (!invite()) return;
      if (enLigne) etat(nombre ? (nombre === 1 ? '1 signalement reçu' : nombre+' signalements reçus') : 'En direct · Prêt à recevoir',true);
      const arrivee = el('arrivee');
      arrivee.hidden = !dernier;
      if (dernier) {
        const texte = dernier.village + ' · ' + dernier.motif;
        if (arrivee.textContent !== texte) arrivee.textContent = texte;
        if (nombre > dernierNombre) jouer(arrivee,[{opacity:0,transform:'translateY(8px)'},{opacity:1,transform:'none'}],300);
      }
      dernierNombre = nombre;
    } catch { if (enLigne) etat('Suivi interrompu · Nouvelle tentative…'); }
    finally { lecture = false; }
  }
  async function connecter() {
    if (verification || document.hidden || (!sitePublic && !accesDirect)) return;
    verification = true;
    if (!enLigne) etat('Connexion à la séance…');
    try {
      if (accesDirect) {
        const r = await fetch('api/qr?projection=1',{cache:'no-store',signal:AbortSignal.timeout(7000)});
        if (!r.ok) throw Error();
        const {lien,image} = await r.json();
        if (!lien.startsWith('https://') || !image.startsWith('data:image/png;base64,')) throw Error();
        lier(lien,image);
      } else {
        const {joindreDictee} = await import('./dictee.js?v=20261218live');
        const service = await joindreDictee();
        if (!service?.formulaire) throw Error();
        lier(portail,imagePortail);
        for (const a of document.querySelectorAll('[data-bureau]')) {
          a.href = new URL('bureau.html?mairie=1',service.formulaire);
          a.title = 'Voir vos signalements dans la mairie du jury';
        }
      }
      if (!enLigne) etat('Séance ouverte · Prêt à recevoir',true);
      enLigne = true;
      reception();
    } catch {
      enLigne = false;
      lier(portail,imagePortail);
      etat('Séance indisponible · Essai sur téléphone uniquement');
      if (sitePublic) for (const a of document.querySelectorAll('[data-bureau]')) {
        a.href = 'bureau.html?mairie=1';
        a.title = 'Explorer les exemples sur cet appareil';
      }
    } finally { verification = false; }
  }
  function actualiserSeance() {
    clearInterval(suivi);
    clearInterval(controle);
    if (!invite() || document.hidden) return;
    if (accesDirect) {
      reception();
      suivi = setInterval(reception,2500);
    }
    if (accesDirect || sitePublic) {
      connecter();
      controle = setInterval(connecter,30000);
    }
  }
  if (sitePublic || location.protocol === 'file:') {
    for (const a of document.querySelectorAll('[data-bureau]')) a.href = portail + '?mairie=1';
  } else if (local && !accesDirect && !inviteJury) {
    for (const a of document.querySelectorAll('[data-bureau]')) {
      a.href = 'http://localhost:8090/bureau.html?mairie=1';
      a.textContent = 'Mairie locale ↗';
    }
  }
  function inviter() {
    if (participation.open) return participation.close();
    film.pause();
    participation.showModal();
    actualiserSeance();
  }
  for (const id of ['inviter','projection-qr','agrandir-qr']) el(id).onclick = inviter;
  participation.addEventListener('close',actualiserSeance);
  addEventListener('online',actualiserSeance);
  document.addEventListener('visibilitychange',actualiserSeance);
  function ouvrir(n, animer = true) {
    if (!Number.isInteger(n) || n < 0 || n >= pages.length || n === page) return;
    const sens = n > page ? 1 : -1;
    if (sortie) animer = false;
    terminer();
    if (page >= 0) {
      if (pages[page].contains(film)) film.pause();
      if (animer && mouvement.matches) {
        sortie = pages[page];
        sortie.inert = true;
        sortie.classList.add('sortante');
      } else pages[page].hidden = true;
    }
    page = n;
    const diapo = pages[n];
    diapo.hidden = false;
    diapo.scrollTop = 0;
    el('numero').textContent = numero(n);
    el('info').textContent = 'Diapositive ' + (n + 1) + ' sur ' + pages.length + '. ' + diapo.dataset.nom;
    el('precedente').disabled = !n;
    el('suivante').disabled = n === pages.length - 1;
    for (const bouton of document.querySelectorAll('[data-diapo]')) {
      if (+bouton.dataset.diapo === n) bouton.setAttribute('aria-current','step');
      else bouton.removeAttribute('aria-current');
    }
    if (location.hash !== '#' + (n + 1)) {
      try { history.replaceState(null,'','#' + (n + 1)); }
      catch { location.hash = n + 1; }
    }
    if (animer) choregraphier(diapo,sens);
    actualiserSeance();
  }
  pages.forEach((diapo,i) => {
    diapo.hidden = true;
    diapo.setAttribute('aria-roledescription','diapositive');
    for (const cible of ['progression','chapitres']) {
      const b = document.createElement('button');
      b.type = 'button';
      b.dataset.diapo = i;
      b.title = numero(i) + ' · ' + diapo.dataset.nom;
      b.setAttribute('aria-label', b.title);
      if (cible === 'chapitres') {
        const rang = document.createElement('span');
        rang.textContent = numero(i);
        b.append(rang,diapo.dataset.nom);
      }
      b.onclick = () => {
        if (menu.open) menu.close();
        ouvrir(i);
      };
      el(cible).append(b);
    }
  });
  function cible() {
    const n = Number(location.hash.slice(1)) - 1;
    return Number.isInteger(n) && n >= 0 && n < pages.length ? n : 0;
  }
  ouvrir(cible());
  addEventListener('hashchange',()=>ouvrir(cible()));
  el('precedente').onclick = () => ouvrir(page-1);
  el('suivante').onclick = () => ouvrir(page+1);
  el('sommaire').onclick = () => { film.pause(); menu.showModal(); };
  menu.addEventListener('click', e => {
    if (e.target !== menu) return;
    const {left,top,right,bottom} = menu.getBoundingClientRect();
    if (e.clientX < left || e.clientX > right || e.clientY < top || e.clientY > bottom) menu.close();
  });
  el('imprimer').onclick = () => { menu.close(); window.print(); };
  el('grand').hidden = !document.fullscreenEnabled;
  el('grand').onclick = async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await document.documentElement.requestFullscreen();
    } catch { el('info').textContent = 'Le navigateur a bloqué le plein écran.'; }
  };
  document.addEventListener('fullscreenchange', () => {
    const plein = Boolean(document.fullscreenElement);
    el('grand').setAttribute('aria-pressed',String(plein));
    el('grand').setAttribute('aria-label',plein ? 'Quitter le plein écran' : 'Plein écran');
  });
  const repli = document.querySelector('.secours');
  function indisponible() { repli.hidden = false; }
  film.addEventListener('error', indisponible);
  film.querySelector('source').addEventListener('error', indisponible);
  if (film.error || film.networkState === HTMLMediaElement.NETWORK_NO_SOURCE) indisponible();
  film.onloadedmetadata = () => { repli.hidden = true; };
  el('recharger').onclick = () => { repli.hidden = true; film.load(); film.play().catch(()=>{}); };
  document.addEventListener('visibilitychange',()=>{ if (document.hidden) film.pause(); });
  const options = [...document.querySelectorAll('[data-solution]')];
  for (const b of options) b.onclick = () => {
    for (const option of options) option.setAttribute('aria-pressed',String(option === b));
    const resultat = document.querySelector('.resultat');
    jouer(resultat,[{transform:'translateY(8px)',opacity:0},{transform:'none',opacity:1}],300);
    resultat.textContent = b.dataset.solution === 'oui'
      ? 'Le village confirme. La demande est clôturée.'
      : 'La demande se rouvre. La mairie doit relancer le technicien.';
  };
  document.addEventListener('keydown', e => {
    if (e.altKey || e.ctrlKey || e.metaKey || menu.open || e.defaultPrevented || document.fullscreenElement === film) return;
    if (e.key.toLowerCase() === 'q' && !e.repeat) { e.preventDefault(); inviter(); return; }
    if (participation.open) {
      if (e.key.toLowerCase() === 'f') el('grand').click();
      return;
    }
    if (e.target === film && !film.paused && !film.ended && !e.key.startsWith('Page')) return;
    if (e.key === ' ' && e.target.closest('button,a,video')) return;
    const touches = {ArrowLeft:page-1, ArrowRight:page+1, PageUp:page-1, PageDown:page+1, Home:0, End:pages.length-1,' ':page+1};
    if (Object.hasOwn(touches,e.key)) { e.preventDefault(); ouvrir(touches[e.key],!e.repeat); }
    else if (/^[1-8]$/.test(e.key)) ouvrir(Number(e.key)-1,false);
    else if (e.key.toLowerCase() === 'f') el('grand').click();
  });
  let debut;
  const zone = el('projection');
  zone.addEventListener('touchstart', e => {
    debut = e.touches.length === 1 && !e.target.closest('a,button,video') ? e.touches[0] : null;
  },{passive:true});
  zone.addEventListener('touchcancel',()=>{debut=null;},{passive:true});
  zone.addEventListener('touchend', e => {
    if (!debut || e.touches.length) return;
    const x = e.changedTouches[0].clientX - debut.clientX;
    const y = e.changedTouches[0].clientY - debut.clientY;
    debut = null;
    if (Math.abs(x) > 48 && Math.abs(x) > 2*Math.abs(y)) ouvrir(page+(x<0?1:-1));
  },{passive:true});
})();
