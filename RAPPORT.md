# Rapport de la nuit du 26 décembre 2026

Woote est plus solide. Les deux juges ont accepté l'ensemble au troisième passage.

Tout est sur la branche `nuit-autonome`. Rien n'a été mis en ligne, `main` n'a pas changé, aucun message n'est parti vers de vraies personnes.

**À savoir avant tout : aucun habitant et aucun agent de Ndiédieng n'a essayé cette version.** Les essais ont été faits dans un navigateur, pas sur un vrai téléphone.

## Ce qui a changé et pourquoi

### Pour l'habitant

- **Son message ne se perd plus.** Sans réseau, le vocal reste sur le téléphone et part plus tard. Le même message envoyé deux fois ne crée qu'une demande.
- **Il retrouve ses demandes** dans « Mes demandes », même après avoir fermé la page. Il peut les retirer d'un téléphone partagé.
- **Il paie moins de data.** La première visite passe de 303 à 139 Ko, les suivantes de 92 à 3 Ko.
- **Il choisit son village avant le premier envoi.** Avant, Ndiédieng était choisi d'office, et la mairie pouvait se tromper de village.
- **Il répond plus facilement.** « Oui » et « Non » ont la même taille. Si le village dit non, la demande se rouvre et la mairie le voit en premier.

### Pour le chef de village

- **Il confirme une réparation par SMS**, avec OUI ou NON. Un numéro inconnu ne peut rien fermer.

### Pour la mairie

- **Le registre résiste aux coupures de courant.** Une copie par jour est gardée sept jours.
- **Un double appui n'annonce plus une fausse réparation** : Woote demande confirmation.
- **L'agent peut noter la réponse reçue par téléphone.** Le suivi dit que c'est la Mairie qui l'a notée.
- **Les demandes oubliées depuis plus de sept jours ressortent**, et la liste s'exporte vers un tableur.
- **Un message sans demande** se classe « lu », et une voix s'efface si l'habitant le demande.

### Pour les écrans (ajouté après la nuit)

- **Village** : le micro est bien plus grand, le village et la langue sont de vrais champs, et « Écouter » se voit mieux.
- **Un dessin montre le problème** (goutte, route, école…) et les étapes sont en images, pour ceux qui lisent peu.
- **Mairie** : les chiffres clés sont en haut, chaque état a sa couleur, et les photos des villages s'affichent sans Internet.

### Pour la sécurité

- **Un inconnu ne peut plus fermer la demande d'un autre.** C'était possible avant cette nuit.
- **Les essais de mot de passe répétés sont bloqués.**
- **Une seule adresse ne peut plus bloquer les envois ni remplir le disque.**
- **Un message WhatsApp est écrit sur le disque** avant que Woote dise l'avoir reçu.

## Comment le tester

Il faut Node.js 22 et le dossier du projet sur la branche `nuit-autonome`.

1. Lancez le serveur :

   ```bash
   node serveur/serveur.js
   ```

2. Ouvrez `http://127.0.0.1:8080/village.html`. Écrivez « Pas d'eau depuis 5 jours », envoyez, puis choisissez un village.
3. Ouvrez `http://127.0.0.1:8080/bureau.html?mairie=1`. Touchez **Transmettre**, puis **Réparé**, et validez la question.
4. Revenez sur la page du village et répondez **Non**. La demande revient en tête à la mairie, avec « le village dit non ».
5. Pour essayer sans réseau : arrêtez le serveur, envoyez un autre message, puis relancez le serveur. Le message part seul en quelques minutes.

Pour les contrôles automatiques, installez d'abord les outils :

```bash
npm ci
```

```bash
npm test
```

```bash
npm run lint
```

À la fin de la nuit, les 204 tests et le contrôle du code passent. Un parcours complet dans Chromium passe aussi (`node outils/parcours.cjs`, qui demande Playwright).

## Les notes du juge

Aucune note finale n'est sous 8.

| Ce qui est jugé | Utilité | Fiabilité | Sécurité | Simplicité | Terrain | Passages |
|---|---|---|---|---|---|---|
| Messages jamais perdus | 8 | 8 | 8 | 8 | 8 | 3 |
| Réponse par SMS | 9 | 8 | 8 | 8 | 8 | 3 |
| Registre solide | 9 | 9 | 8 | 8 | 9 | 2 |
| Moins de data | 9 | 8 | 9 | 8 | 9 | 2 |
| Accès à la mairie | 8 | 9 | 8 | 8 | 8 | 2 |
| Demandes oubliées, export | 8 | 9 | 9 | 9 | 8 | 1 |
| **Ensemble, usage** | 9 | 8 | 8 | 8 | 8 | 3 |
| **Ensemble, sécurité et données** | 8 | 8 | 8 | 8 | 8 | 3 |
| **Refonte des écrans** | 8 | 9 | 9 | 9 | 8 | 3 |

Les juges sont des agents IA sans droit de modifier le code. Leurs notes ne remplacent pas un essai au village. J'ai fait quelques petites retouches après leur dernier passage ; elles sont testées, mais pas rejugées.

## Ce qui ne marche pas encore

- **Pas essayé en vrai** : téléphone Android, SMS, WhatsApp, transcription du wolof, image Docker et carte détaillée.
- **L'envoi avec la page fermée** dépend du navigateur. Sinon, le message part quand l'habitant rouvre la page.
- **L'interface reste en français.** Le pulaar et le sérère n'ont pas de transcription : un agent doit écouter le vocal.
- **La première visite pèse 139 Ko.** Je visais 120 Ko au départ, puis j'ai fixé la limite à 140 Ko.
- **Les copies du registre sont sur le même disque.** Si le disque casse, tout est perdu. Un texte effacé y reste jusqu'à sept jours d'usage.
- **Un numéro de SMS peut être imité.** Quelqu'un de décidé pourrait répondre à la place d'un chef.

## Les décisions qui vous attendent

1. **Mettre cette version en ligne ?** Fusionner `nuit-autonome` dans `main` peut mettre à jour la démonstration. Je conseille d'essayer d'abord sur un vrai téléphone.
2. **Démonstration ou vraie mairie ?** L'image Docker et l'adresse Railway lancent une démonstration **ouverte à tous, sans mot de passe**. N'y mettez aucune vraie demande. [docs/exploiter.md](docs/exploiter.md) explique comment lancer une vraie mairie.
3. **L'agent peut-il fermer une demande après un appel ?** Je l'ai permis, avec une trace dans le suivi, car sinon il restait bloqué sans SMS. À confirmer avec la mairie.
4. **Combien de temps garder les voix et les photos ?** Rien ne s'efface seul. La mairie doit choisir une durée et la dire aux habitants.
5. **Où copier le registre hors de l'ordinateur ?** Une clé USB chaque semaine suffit pour commencer.
6. **Qui relit les phrases en wolof, pulaar et sérère ?** Il faut des personnes qui parlent ces langues. Je n'ai rien inventé.
7. **Ajouter des images pour choisir le sujet ?** Ce serait utile à ceux qui ne lisent pas, mais votre équipe a retiré ce choix exprès.
8. **Qui paie les SMS ?** Chaque réparation annoncée envoie un SMS à chaque contact du village.

Le détail des choix est dans [JOURNAL.md](JOURNAL.md), et les tâches dans [PLAN.md](PLAN.md).
