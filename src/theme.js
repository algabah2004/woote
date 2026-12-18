(() => {
  const cle = 'woote-theme';
  const systeme = matchMedia('(prefers-color-scheme: dark)');
  function afficher() {
    let theme;
    try { theme = localStorage.getItem(cle); } catch {}
    choisir(theme || (systeme.matches ? 'sombre' : 'clair'));
  }
  function choisir(theme) {
    document.documentElement.dataset.theme = theme;
    const sombre = theme === 'sombre';
    for (const b of document.querySelectorAll('[data-theme-toggle]')) {
      b.title = 'Passer au thème ' + (sombre ? 'clair' : 'sombre');
      b.setAttribute('aria-label', b.title);
      b.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true">' + (sombre ?
        '<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5"/>' :
        '<path d="M21 13a9 9 0 1 1-10-10 7.5 7.5 0 0 0 10 10Z"/>') + '</svg>';
      b.onclick = () => {
        const prochain = sombre ? 'clair' : 'sombre';
        try { localStorage.setItem(cle, prochain); } catch {}
        choisir(prochain);
      };
    }
  }
  afficher();
  document.addEventListener('DOMContentLoaded', afficher);
  systeme.addEventListener('change', afficher);
  addEventListener('pageshow', afficher);
  addEventListener('storage', e => { if (e.key === cle) afficher(); });
})();
