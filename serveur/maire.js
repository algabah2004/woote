// DeepSeek choisit parmi des requêtes connues. Le registre reste la source des chiffres.
import { BRIEFING, EXEMPLES, repondre } from '../src/assistant.js';
import { chiffres } from '../src/registre.js';

const requetes = {
  situation: BRIEFING, urgences: 'Que faut-il traiter en premier ?',
  attente: 'Quelles réparations sont à confirmer ?', delai: 'Quel délai moyen ?',
  routes: 'Quelles pistes sont coupées ?', rappels: 'Quels villages rappeler ?',
  eau: 'Quels villages ont eu moins de 3 jours d’eau ?', naissances: 'Quelles naissances ?',
  deces: 'Quels décès ?', etatCivil: 'Quels actes d’état civil ?', rapport: 'Bilan de la semaine',
};

export async function repondreMaire(question, etat, maintenant = Date.now(), accord = false, env = process.env, envoyer = fetch) {
  const local = repondre(question, etat, maintenant);
  if (accord !== true || local.liste !== EXEMPLES || env.WOOTE_MAIRE_IA !== '1' || !env.DEEPSEEK_API_KEY) return local;
  // Aucun message, identifiant individuel ou extrait du registre n'est transmis.
  const q = question.slice(0,300).replace(/\S+@\S+|(?:\+?\d[ .-]*){7,}/g, '[masqué]');
  try {
    const r = await envoyer('https://api.deepseek.com/chat/completions', {
      method: 'POST', signal: AbortSignal.timeout(5500),
      headers: { authorization: 'Bearer ' + env.DEEPSEEK_API_KEY, 'content-type':'application/json' },
      body: JSON.stringify({
        model: env.DEEPSEEK_MODEL || 'deepseek-flash', thinking: {type:'disabled'},
        response_format: { type:'json_object' }, temperature:0, max_tokens:80,
        messages: [
          {role:'system', content:'Associe la question municipale à la requête correcte. Réponds en JSON {"requete":"clé"} ou {"requete":null} si hors sujet ou sans correspondance précise. Choix possibles ' + JSON.stringify(requetes)},
          {role:'user', content:JSON.stringify({question:q, indicateurs:chiffres(etat)})},
        ],
      }),
    });
    if (!r.ok) return local;
    const donnees = await r.json();
    const cle = JSON.parse(donnees.choices[0].message.content)?.requete;
    if (typeof cle !== 'string' || !Object.hasOwn(requetes,cle)) return local;
    const resultat = repondre(requetes[cle], etat, maintenant);
    return { ...resultat, texte:'Question interprétée par DeepSeek. ' + resultat.texte };
  } catch {
    return local;
  }
}
