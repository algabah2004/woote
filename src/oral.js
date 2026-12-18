import { BRIEFING } from './assistant.js';
import { VILLAGES } from './villages.js';

let ouvrir;
export function lancerBriefing() { return ouvrir?.(); }

const pictos = {
  micro: '<rect x="9" y="2" width="6" height="13" rx="3"/><path d="M5 10a7 7 0 0 0 14 0m-7 7v5"/>',
  voix: '<path d="M3 9h4l5-4v14l-5-4H3zM16 8q4 4 0 8m3-11q7 7 0 14"/>',
  bilan: '<path d="M4 19h16M6 15v-4m6 4V4m6 11V8"/>',
  carte: '<path d="M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="3"/>',
};
function bouton(nom, icone) {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = 'commande-orale';
  b.innerHTML = '<svg aria-hidden="true" viewBox="0 0 24 24">' + pictos[icone] + '</svg><span></span>';
  b.lastElementChild.textContent = nom;
  return b;
}

export function installer({ demander, voirVillage, ouvrirOnglet }) {
  const zone = document.getElementById('contenu');
  const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  let micro, synthese;
  ouvrir = () => {
    ouvrirOnglet('assistant');
    return demander(BRIEFING);
  };

  function installerFormulaire(form) {
    const barre = document.createElement('div');
    barre.className = 'outils-oraux';
    const point = bouton('Le point du jour', 'bilan');
    point.onclick = () => demander(BRIEFING);
    barre.append(point);
    const info = document.createElement('small');
    info.className = 'info-orale';
    info.setAttribute('role', 'status');
    if (document.body.dataset.deepseek === 'oui') {
      const label = document.createElement('label');
      label.className = 'accord-maire';
      const accord = document.createElement('input');
      accord.type = 'checkbox';
      accord.id = 'accord-deepseek';
      accord.autocomplete = 'off';
      label.append(accord, 'Si nécessaire, envoyer cette question et les chiffres agrégés à DeepSeek. Cet appel sera débité du solde API. Évitez les données personnelles.');
      form.after(label);
      form.addEventListener('input', () => { accord.checked = false; });
    }
    if (Recognition) {
      const dicter = bouton('Dicter', 'micro');
      barre.append(dicter);
      dicter.onclick = () => {
        if (micro) { micro.stop(); return; }
        if (!confirm('Autoriser la dictée en français ? Votre navigateur peut transmettre votre voix à son service de reconnaissance. Relisez la question avant l’envoi.')) return;
        const saisie = form.elements.question;
        const reconnaissance = new Recognition();
        reconnaissance.lang = 'fr-FR';
        reconnaissance.onresult = e => {
          saisie.value = e.results[0][0].transcript.slice(0,300);
          saisie.dispatchEvent(new Event('input', {bubbles:true}));
          saisie.focus();
          info.textContent = 'Relisez la question avant l’envoi.';
        };
        reconnaissance.onerror = () => {
          info.textContent = 'Dictée indisponible. Écrivez votre question.';
        };
        reconnaissance.onend = () => {
          if (micro === reconnaissance) micro = null;
          dicter.lastElementChild.textContent = 'Dicter';
          dicter.removeAttribute('aria-pressed');
        };
        try {
          reconnaissance.start();
          micro = reconnaissance;
          dicter.lastElementChild.textContent = 'Terminer';
          dicter.setAttribute('aria-pressed','true');
        } catch { reconnaissance.onerror(); }
      };
    }
    form.before(barre);
    form.after(info);
    form.addEventListener('submit', () => { info.textContent = 'Consultation du registre…'; });
  }

  function installerReponse(reponse) {
    const texte = reponse.querySelector('.texte').textContent;
    const aiguillage = document.createElement('div');
    aiguillage.className = 'outils-oraux';
    if ('speechSynthesis' in window && 'SpeechSynthesisUtterance' in window) {
      const lire = bouton('Écouter', 'voix');
      lire.onclick = () => {
        if (synthese) {
          speechSynthesis.cancel();
          synthese = null;
          lire.lastElementChild.textContent = 'Écouter';
          return;
        }
        const phrase = new SpeechSynthesisUtterance(texte);
        phrase.lang = 'fr-FR';
        phrase.onend = phrase.onerror = e => {
          if (synthese !== phrase) return;
          synthese = null;
          lire.lastElementChild.textContent = e.type === 'error' ? 'Lecture indisponible' : 'Écouter';
        };
        synthese = phrase;
        lire.lastElementChild.textContent = 'Arrêter';
        speechSynthesis.speak(phrase);
      };
      aiguillage.append(lire);
    }
    const details = reponse.querySelector('.bloc').textContent;
    const lieux = VILLAGES.filter(v => details.includes(v.nom)).sort((a,b) => details.indexOf(a.nom) - details.indexOf(b.nom));
    for (const v of lieux.slice(0,3)) {
      const lieu = bouton(v.nom, 'carte');
      lieu.setAttribute('aria-label', 'Voir ' + v.nom + ' sur la carte');
      lieu.onclick = () => voirVillage(v.id);
      aiguillage.append(lieu);
    }
    reponse.querySelector('.texte').after(aiguillage);
  }

  function actualiser() {
    if (micro) { micro.abort(); micro = null; }
    if (synthese) { speechSynthesis.cancel(); synthese = null; }
    const form = zone.querySelector('#form-question');
    if (!form || zone.querySelector('.outils-oraux')) return;
    installerFormulaire(form);
    const reponse = zone.querySelector('.reponse');
    if (reponse) installerReponse(reponse);
  }
  new MutationObserver(actualiser).observe(zone, {childList:true});
  actualiser();
}
