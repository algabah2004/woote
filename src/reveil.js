// Seules les lectures peuvent être répétées. Un accusé de réception perdu
// après un dépôt ne doit jamais provoquer un second envoi automatique.
export async function attendreServeur(url, signaler = () => {}) {
  const indication = setTimeout(signaler, 2500);
  try {
    for (let essai = 0; essai < 3; essai++) {
      try {
        const r = await fetch(url, {
          cache:'no-store', credentials:'omit', redirect:'error',
          referrerPolicy:'no-referrer', signal:AbortSignal.timeout(10000),
        });
        if (![502,503,504].includes(r.status) || essai === 2) return r;
      } catch (e) {
        if (essai === 2 || globalThis.navigator?.onLine === false ||
            !(e instanceof TypeError || e.name === 'TimeoutError')) throw e;
      }
      await new Promise(resolve => setTimeout(resolve, 1000 * (essai + 1)));
    }
  } finally {
    clearTimeout(indication);
  }
}
