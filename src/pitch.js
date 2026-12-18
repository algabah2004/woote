// Script classique pour que le diaporama fonctionne aussi depuis un dossier local.
(() => {
  'use strict';
  const el = id => document.getElementById(id);
  const pages = [...document.querySelectorAll('#projection > section')];
  const menu = document.querySelector('dialog');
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
  function ouvrir(n, animer = true) {
    if (!Number.isInteger(n) || n < 0 || n >= pages.length || n === page) return;
    const sens = n > page ? 1 : -1;
    if (page >= 0) {
      if (pages[page].contains(film)) film.pause();
      pages[page].hidden = true;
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
    if (animer && mouvement.matches && diapo.animate) {
      diapo.animate([{opacity:.65,transform:'translateX('+(sens*10)+'px)'},{opacity:1,transform:'none'}],
        {duration:220,easing:'cubic-bezier(.23,1,.32,1)'});
    }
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
  ouvrir(cible(),false);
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
    document.querySelector('.resultat').textContent = b.dataset.solution === 'oui'
      ? 'Le village confirme. La demande est clôturée.'
      : 'La demande se rouvre. La mairie doit relancer le technicien.';
  };
  document.addEventListener('keydown', e => {
    if (e.altKey || e.ctrlKey || e.metaKey || menu.open || e.defaultPrevented || document.fullscreenElement === film) return;
    if (e.target === film && !film.paused && !film.ended && !e.key.startsWith('Page')) return;
    if (e.key === ' ' && e.target.closest('button,a,video')) return;
    const touches = {ArrowLeft:page-1, ArrowRight:page+1, PageUp:page-1, PageDown:page+1, Home:0, End:pages.length-1,' ':page+1};
    if (Object.hasOwn(touches,e.key)) { e.preventDefault(); ouvrir(touches[e.key],false); }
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
