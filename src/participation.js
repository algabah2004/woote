// Ne pas inviter un participant à scanner une adresse qui pointe vers son propre téléphone.
const barre = document.getElementById('participation');
if (barre) {
  const jury = !!document.querySelector('meta[name="woote-jury"]');
  const distant = !jury && document.querySelector('meta[name="woote-serveur"]') && (location.protocol === 'https:' || location.port === '8090');
  if (!distant) {
    const lien = document.createElement('a');
    lien.className = 'bouton fort';
    lien.href = 'village.html';
    lien.target = '_blank';
    lien.rel = 'noopener';
    if (jury) lien.textContent = 'Signaler';
    else lien.innerHTML = '<span>Accès </span>village';
    lien.setAttribute('aria-label', lien.textContent + ' dans un nouvel onglet');
    barre.append(lien);
  } else inviter();
}

function inviter() {
  const bouton = document.createElement('button');
  bouton.type = 'button';
  bouton.textContent = 'Inviter · QR';
  bouton.className = 'bouton fort';
  barre.append(bouton);
  const fenetre = document.createElement('dialog');
  fenetre.setAttribute('aria-labelledby', 'titre-invitation');
  fenetre.className = 'invitation';
  fenetre.innerHTML = `<h2 id="titre-invitation">Signaler depuis le village</h2>
    <p role="status"></p><img alt="QR code vers le formulaire du village" hidden>
    <a class="bouton fort" href="/village.html" target="_blank" rel="noopener">Ouvrir le formulaire</a>
    <form method="dialog"><button class="bouton clair">Fermer</button></form>`;
  document.body.append(fenetre);
  const info = fenetre.querySelector('p');
  bouton.onclick = async () => {
    fenetre.showModal();
    info.textContent = 'Préparation du QR code…';
    try {
      const reponse = await fetch('/api/qr');
      if (!reponse.ok) throw new Error();
      const img = fenetre.querySelector('img');
      const {image, lien} = await reponse.json();
      img.src = image;
      fenetre.querySelector('a').href = lien;
      img.hidden = false;
      info.textContent = 'Scannez avec votre téléphone. Utilisez un exemple sans données personnelles.';
    } catch {
      info.textContent = 'QR code indisponible. Partagez le lien du formulaire.';
    }
  };
}
