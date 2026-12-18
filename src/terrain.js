import { trier } from './tri.js';
const el = id => document.getElementById(id);

// La photo est redimensionnée et réencodée pour ne pas transmettre les métadonnées du téléphone.
export function joindrePhoto(zone, libelle) {
  let photo, enCours = false;
  const boite = document.createElement('div');
  boite.className = 'joindre';
  boite.innerHTML = '<input hidden type="file" accept="image/jpeg,image/png,image/webp"><img hidden alt="Photo choisie"><button type="button" class="lien"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 6h3l2-3h6l2 3h3q2 0 2 2v10q0 2-2 2H4q-2 0-2-2V8q0-2 2-2Z"/><circle cx="12" cy="13" r="4"/></svg><span></span></button><small role="status"></small>';
  zone.before(boite);
  const [fichier, image, bouton, info] = boite.children;
  function vider() {
    photo = undefined;
    fichier.value = '';
    image.removeAttribute('src');
    image.hidden = true;
    bouton.querySelector('span').textContent = libelle;
    info.textContent = '';
  }
  vider();
  bouton.onclick = () => photo ? vider() : fichier.click();
  fichier.onchange = async () => {
    const f = fichier.files[0];
    if (!f) return;
    enCours = bouton.disabled = true;
    try {
      if (!['image/png','image/jpeg','image/webp'].includes(f.type) || f.size > 16000000) throw Error();
      const original = await createImageBitmap(f);
      const ratio = Math.min(1,900/Math.max(original.width,original.height));
      const toile = document.createElement('canvas');
      toile.width = Math.round(original.width*ratio);
      toile.height = Math.round(original.height*ratio);
      toile.getContext('2d').drawImage(original,0,0,toile.width,toile.height);
      original.close();
      const jpeg = toile.toDataURL('image/jpeg',.73);
      if (jpeg.length>500000 || !jpeg.startsWith('data:image/jpeg')) throw Error();
      photo = image.src = jpeg;
      image.hidden = false;
      bouton.querySelector('span').textContent = 'Retirer la photo';
      info.textContent = 'Évitez les visages et les données personnelles.';
    } catch { vider(); info.textContent = 'Image illisible ou trop grande. Essayez une autre photo.'; }
    finally { enCours = bouton.disabled = false; }
  };
  return {
    lire() { if (enCours) throw Error('Photo en préparation. Patientez un instant.'); return photo; },
    restaurer(data) {
      if (!/^data:image\/jpeg;base64,/.test(data)) return;
      photo = image.src = data;
      image.hidden = false;
      bouton.querySelector('span').textContent = 'Retirer la photo';
    },
    vider, afficher: oui => { boite.hidden = !oui; },
  };
}

export function precision(texte) {
  const zone = document.createElement('div');
  zone.className = 'precision';
  zone.innerHTML = '<p>La coupure touche-t-elle tout le village ?</p><button type="button">Tout le village</button><button type="button">Une partie</button>';
  texte.after(zone);
  const choix = [...zone.querySelectorAll('button')];
  choix.forEach(b => b.onclick = () => {
    const deja = b.getAttribute('aria-pressed') === 'true';
    choix.forEach(x=>x.setAttribute('aria-pressed',String(!deja && x===b)));
  });
  return {
    actualiser() {
      zone.hidden = texte.hidden || !['sans_eau','panne_eau'].includes(trier(texte.value,'ndiedieng').type);
      if (zone.hidden) choix.forEach(x=>x.removeAttribute('aria-pressed'));
    },
    lire() {
      const b = zone.querySelector('[aria-pressed=true]');
      return texte.value.trim() + (b ? ' · ' + b.textContent : '');
    },
  };
}
