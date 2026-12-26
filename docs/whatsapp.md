# Brancher WhatsApp

Un chef de village écrit à Woote sur WhatsApp. Le robot propose les mêmes questions que l'appel, ou lit un message écrit librement. Tout arrive dans le même registre que les appels et les SMS.

**WhatsApp a besoin d'Internet et d'un téléphone compatible.** Il complète les appels et les SMS, il ne les remplace pas.

Woote utilise l'API officielle de Meta, « WhatsApp Cloud API ». WhatsApp est éteint tant qu'il n'est pas configuré.

## Ce qui est testé, et ce qui ne l'est pas

- Testé automatiquement, avec des demandes simulées et un faux envoi : vérification de l'adresse, signature, doublons, menu jusqu'au ticket, texte en wolof, confirmation, numéro inconnu, message vocal. Commande : `node --test tests/whatsapp.test.js`.
- **Pas encore testé avec un vrai compte WhatsApp** : l'inscription chez Meta, la réception et l'envoi réels, l'affichage du menu sur un téléphone.
- Les formats ont été vérifiés dans la documentation de Meta en décembre 2026.

La démo en ligne montre le but : un vocal en wolof, en pulaar ou en sérère, transcrit puis trié. Cette transcription est simulée. Sur le serveur, un vocal est confié à un agent.

## Étapes

Les noms des menus de Meta peuvent changer. En cas de doute, suivre leur guide : https://developers.facebook.com/documentation/business-messaging/whatsapp/get-started

1. **Créer une application Meta.** Sur https://developers.facebook.com, créer une application avec le cas d'usage WhatsApp, puis cliquer sur « Start using the API ». Meta propose un numéro de test.

2. **Noter trois valeurs** :
   - le « Phone number ID » du numéro (ce n'est pas le numéro de téléphone) ;
   - un jeton d'accès (« access token »). Le jeton temporaire expire vite : il suffit pour un premier essai. Pour durer, créer un « system user » dans Business Settings, avec les droits demandés par le guide de Meta ;
   - l'« App secret », dans les réglages de base de l'application.

3. **Remplir `.env`** (copier `.env.exemple` la première fois). `WHATSAPP_VERIFICATION` est un mot que vous inventez :

   ```
   MOT_DE_PASSE=un-mot-de-passe-solide
   WHATSAPP_JETON=le-jeton
   WHATSAPP_NUMERO_ID=le-phone-number-id
   WHATSAPP_SECRET=l-app-secret
   WHATSAPP_VERIFICATION=un-mot-invente
   ```

   Ces valeurs sont secrètes : ne pas les montrer pendant une démonstration, ne pas les mettre dans Git.

4. **Écrire les numéros des chefs** dans `donnees/contacts.json`, comme pour les SMS :

   ```json
   { "+221770000001": "lohene" }
   ```

5. **Lancer Woote** : `npm start`. Le message doit dire « WhatsApp : activé ».

6. **Donner une adresse HTTPS à Woote.** Meta doit pouvoir joindre le serveur par Internet, avec un vrai certificat. Il faut un hébergement, ou un tunnel HTTPS vers le port 8080 pour un essai. La page de la Mairie devient joignable aussi : c'est pour cela que `MOT_DE_PASSE` est obligatoire.

7. **Donner cette adresse à Meta.** Dans la page de l'application : WhatsApp > Configuration (ou Use cases > Customize > Configuration).
   - Callback URL : `https://votre-adresse/api/whatsapp`
   - Verify token : le mot de `WHATSAPP_VERIFICATION`

   Après la vérification, s'abonner au champ `messages`.

8. **Essayer.** Depuis un numéro de `contacts.json`, écrire « bonjour » au numéro WhatsApp. Le menu doit arriver. Avec un numéro de test, il faut d'abord ajouter ce destinataire dans la page de Meta.

## Ce que fait le robot

| Le chef envoie | Woote fait |
|---|---|
| « bonjour », « salam », « menu » | affiche le menu : L'eau ; Piste, école, santé ; Naissance ou décès |
| un appui dans le menu | pose la question suivante, par exemple le nombre de jours, puis enregistre |
| « ndox amul 4 fan » | trie le texte comme un SMS et ouvre un ticket |
| un message, alors qu'une réparation est annoncée | demande si le problème est réglé. Seule la réponse du village ferme le ticket |
| un message vocal, une photo | dit qu'il ne sait pas encore les lire, et prévient un agent qui rappellera |
| un message depuis un numéro inconnu | prévient un agent, sans ouvrir de ticket |

## Comment ça marche dans le code

1. `serveur/application.js` reçoit la demande sur `/api/whatsapp` et vérifie la signature `X-Hub-Signature-256`. Elle prouve que le message vient de Meta.
2. Il répond 200 tout de suite. Sinon Meta renverrait le message.
3. `serveur/whatsapp.js` traite les messages un par un. Il retient ceux déjà reçus pour ne pas les compter deux fois.
4. Les questions viennent de `src/appel.js`, le même fichier que l'appel. Une question reste ouverte 30 minutes, en mémoire.

## Vie privée

- Le registre ne garde pas le numéro de l'expéditeur. L'identifiant de message de Meta contient ce numéro sous forme encodée : Woote n'en garde qu'une empreinte.
- Un message reçu est d'abord écrit tel quel, avec le numéro, dans `donnees/whatsapp-attente/`. Il en est effacé dès qu'il est traité. Il n'y reste qu'après une coupure ou une panne, et il est repris au démarrage, au message suivant ou dans la minute. Un fichier abîmé est renommé en `.abime` et noté dans le journal du serveur.
- Les questions en cours sont rangées sous une empreinte du numéro, pas sous le numéro.
- Les vocaux et les photos ne sont pas téléchargés.
- Les messages passent par Meta. Il faut le dire aux chefs de village.

## Limites connues

- WhatsApp permet de cacher son numéro avec un nom d'utilisateur. Meta envoie alors parfois un identifiant à la place du numéro : Woote répond, mais traite la personne comme inconnue.
- Woote ne garde pas le numéro d'un inconnu : l'agent lit le message mais ne peut pas rappeler depuis Woote.
- Si le serveur s'arrête juste après avoir répondu 200 à Meta, le message en cours peut être perdu. Si le serveur est déjà arrêté, Meta réessaie pendant 7 jours au maximum.
- Woote répond seulement quand un chef écrit. Pour écrire en premier, ou plus de 24 heures après son dernier message, Meta demande des modèles de message approuvés : ce n'est pas fait.
- Les prix et les conditions de Meta sont à vérifier avant un vrai usage.

## Si ça ne marche pas

| Ce qu'on voit | Cause probable |
|---|---|
| Woote refuse de démarrer | une des quatre valeurs WhatsApp manque, ou `MOT_DE_PASSE` |
| Meta refuse l'adresse | mauvais « Verify token », ou adresse sans HTTPS valide |
| 401 « Signature invalide » | `WHATSAPP_SECRET` n'est pas l'« App secret » de cette application |
| « WhatsApp répond 401 » dans le terminal | le jeton a expiré |
| Aucun message reçu | vérifier l'abonnement au champ `messages` et `WHATSAPP_NUMERO_ID` |

## Sources

- Webhooks : https://developers.facebook.com/documentation/business-messaging/whatsapp/webhooks/create-webhook-endpoint
- Listes : https://developers.facebook.com/documentation/business-messaging/whatsapp/messages/interactive-list-messages
- Boutons : https://developers.facebook.com/documentation/business-messaging/whatsapp/messages/interactive-reply-buttons-messages
- Identifiants sans numéro : https://developers.facebook.com/documentation/business-messaging/whatsapp/business-scoped-user-ids
- Versions de l'API : https://developers.facebook.com/docs/graph-api/changelog
