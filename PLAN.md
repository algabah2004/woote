# Plan de travail

Objectif : qu'un habitant de Ndiédieng qui signale une panne soit **sûr que son message est arrivé**, **sache où en est la réparation** et **puisse dire si elle est faite**, même avec un vieux téléphone et peu de réseau.

## Pour qui, quel problème

| Personne | Problème | Ce qui manquait au départ |
|---|---|---|
| L'habitant avec un petit Android | Le réseau coupe pendant l'envoi | Le vocal restait à renvoyer à la main ; un accusé perdu créait un doublon ; fermer l'onglet faisait perdre le suivi |
| L'habitant qui paie sa data au Mo | Chaque Mo coûte | Aucune compression, aucun cache validé, une demande toutes les 3 secondes tant que la page est ouverte |
| Le chef avec un téléphone à touches | Il ne reçoit que des SMS | Il pouvait signaler, mais pas confirmer la réparation : le ticket ne se fermait jamais sans rappel d'un agent |
| L'agent de la mairie | Coupures de courant, comptes à rendre | Un registre écrit sans garantie sur le disque, aucune copie de secours, aucun export, pas de repère sur les demandes qui traînent |

## Faits et hypothèses

Faits lus dans des résumés de recherche, sans ouvrir le rapport d'origine : **à confirmer avant de les citer**.

- 3 % des ménages ruraux du Sénégal ont un abonnement Internet à domicile, et 65,6 % des ménages citent le coût comme frein (enquête ENTICS 2024, ANSD et ARTP) : [ANSD](https://www.ansd.sn/actualite/restitution-des-resultats-de-lenquete-entics-2024-des-avancees-notables-et-des-defis), [Osiris](https://osiris.sn/enquete-tic-2025-un-senegal-de-plus-en-plus-connecte-malgre-des-disparites.html).
- 57,6 % des personnes de 10 ans et plus sont alphabétisées en milieu rural (recensement 2023) : [ANSD, via vie-publique.sn](https://www.vie-publique.sn/documents/10516/alphabetisation-scolarisation-et-formation-professionnelle-senegal-rgph-5-2023-ansd).
- Langues, villages et population : voir [docs/donnees.md](docs/donnees.md).

Hypothèses, jamais vérifiées sur le terrain :

- Un même téléphone sert à plusieurs personnes : le suivi gardé doit pouvoir s'effacer.
- Le chef de village lit ou se fait lire un SMS court en français.
- La mairie a un ordinateur exposé aux coupures de courant.
- Le mobile money n'aide pas ici : signaler une panne ne doit rien coûter, donc Woote ne demande aucun paiement.

## Tâches

Classées par impact, puis par effort. Une case cochée est terminée, jugée et commitée.

- [x] **0. Outils** (effort faible) : agent juge, lint, plan. *Réussi si* `npm test` et `npm run lint` passent.
- [x] **1. Aucun signalement perdu ni doublé** (impact fort, effort moyen). *Réussi si* : le même envoi répété deux fois ne crée qu'un message ; un envoi fait hors réseau part seul au retour du réseau, même après fermeture de la page ; le reçu se retrouve après fermeture du navigateur et peut être retiré du téléphone.
- [x] **2. Confirmer une réparation par SMS** (impact fort, effort moyen). *Réussi si* : quand la mairie annonce une réparation, les chefs du village reçoivent un SMS ; OUI ferme le ticket, NON le rouvre ; un numéro inconnu ne ferme rien ; plusieurs réparations en attente ne sont jamais confondues.
- [x] **3. Registre qui résiste aux coupures de courant** (impact fort, effort faible). *Réussi si* : l'écriture est forcée sur le disque, une copie par jour est gardée 7 jours, et un registre abîmé donne au démarrage le nom de la copie à reprendre.
- [x] **4. Moins de data** (impact fort, effort moyen). *Réussi si* : première visite du formulaire sous 140 Ko (303 Ko au départ, objectif initial de 120 Ko non atteint), visite suivante sous 10 Ko (92 Ko au départ), suivi ouvert 10 minutes sous 40 demandes, rien quand la page est cachée ; la mairie ne retélécharge pas un registre inchangé.
- [x] **5. Accès à la mairie mieux protégé** (impact moyen, effort faible). *Réussi si* : les essais de mot de passe répétés sont bloqués sans bloquer les habitants, et les pages du serveur ont des en-têtes de sécurité.
- [x] **6. Demandes oubliées et export** (impact moyen, effort faible). *Réussi si* : l'agent voit ce qui attend depuis plus de 7 jours et obtient un fichier qui s'ouvre dans un tableur, sans formule exécutable.
- [ ] **7. Jugement d'ensemble et RAPPORT.md**.

## Écarté

- **Choix du sujet par images** pour les langues sans transcription : utile, mais l'équipe a retiré exprès le choix de catégorie et un test le garde. À décider avec elle.
- **Interface en wolof, pulaar ou sérère** : aucune phrase n'a été relue par un locuteur. En écrire plus sans relecture tromperait les habitants.
- **Mobile money** : aucun paiement n'est utile au parcours.
