# Recevoir de vrais SMS

Un téléphone Android avec une carte SIM reçoit les SMS des chefs de village. L'application libre « SMS Gateway for Android » les transmet à Woote. Les chefs n'ont besoin ni d'Internet, ni d'un smartphone.

Documentation de l'application : https://docs.sms-gate.app

## Ce qui est testé, et ce qui ne l'est pas

- Testé automatiquement, avec des demandes simulées : signature, SMS reçu deux fois, SMS trop ancien, numéro inconnu, création du ticket, confirmation d'une réparation. Commande : `node --test tests/serveur.test.js tests/sms.test.js`.
- **Pas encore testé avec un vrai téléphone** : l'application Android, la carte SIM, le câble, l'envoi réel des réponses.

## Il faut

- un téléphone Android avec une carte SIM, et l'application installée depuis son site officiel ;
- un ordinateur avec Node 22 et `adb` (Android Platform Tools) ;
- un câble USB, et le « débogage USB » activé sur le téléphone.

## Étapes pour un essai

1. **Ouvrir l'application.** Sur l'écran d'accueil, activer « Local Server », puis appuyer sur « Start Service ». L'application affiche l'adresse IP du téléphone, un identifiant et un mot de passe. Le téléphone et l'ordinateur doivent être sur le même Wi-Fi.

2. **Copier la clé de signature.** Elle est dans Settings > Webhooks > Signing Key. Copier `.env.exemple` sous le nom `.env`, puis écrire :

   ```
   CLE_SMS=la-cle-copiee
   ```

3. **Écrire les numéros des chefs** dans `donnees/contacts.json`. À gauche le numéro, à droite l'identifiant du village (voir `src/villages.js`) :

   ```json
   { "+221770000001": "lohene" }
   ```

4. **Lancer Woote** : `npm start`. Le message doit dire « SMS : activés, 1 numéro(s) connu(s) ». Après un changement dans `.env` ou `contacts.json`, il faut relancer.

5. **Relier le téléphone à l'ordinateur.** L'application demande une adresse HTTPS, sauf pour `http://127.0.0.1`. Pour un essai, on utilise donc le câble USB :

   ```
   adb reverse tcp:9876 tcp:8080
   ```

   Sur le téléphone, `127.0.0.1:9876` mène maintenant au port 8080 de l'ordinateur. Il faut refaire cette commande si le câble est débranché.

6. **Dire à l'application où envoyer les SMS.** Remplacer l'adresse IP, l'identifiant et le mot de passe. Dans Git Bash, sous Linux ou sur Mac :

   ```
   curl -X POST -u IDENTIFIANT:MOT_DE_PASSE -H "Content-Type: application/json" -d '{"id":"woote","url":"http://127.0.0.1:9876/api/sms","event":"sms:received"}' http://192.168.1.50:8080/webhooks
   ```

7. **Envoyer un SMS** depuis un numéro de `contacts.json` : `ndox amul 4 fan`. Un ticket doit apparaître pour le village.

## Répondre aux chefs par SMS (facultatif)

Ajouter dans `.env` l'adresse et les identifiants affichés par « Local Server » :

```
PASSERELLE_URL=http://192.168.1.50:8080
PASSERELLE_ID=identifiant
PASSERELLE_MDP=mot-de-passe
```

Chaque réponse est un SMS payé par la carte SIM du téléphone. Woote ne répond pas aux numéros inconnus.

## Confirmer une réparation par SMS

Quand l'agent annonce une réparation, tous les numéros du village dans `contacts.json` reçoivent une question courte. Exemple : « Mairie : réparation annoncée à Lohène. Pas d'eau (E-0002). Est-ce réglé ? Répondez OUI E-0002 ou NON E-0002 ».

| Le village répond | Ce qui se passe |
|---|---|
| `OUI`, `waaw jërëjëf` ou `1` | La demande se ferme. La réponse nomme le problème |
| `NON`, `déedéet`, `déet` ou `2` | La demande se rouvre |
| `OUI E-0002` ou `OUI 2` | La demande numéro 2 se ferme, même si d'autres attendent |
| `OUI` alors que plusieurs questions ont été posées ou réglées depuis 14 jours | Woote redemande, avec les numéros. Rien n'est fermé, même si une seule attend encore |
| `OUI` après le `OUI` d'un autre contact | Woote dit que la demande est déjà fermée. Un `NON` va chez un agent |
| `oui l'eau est revenue` | Woote repose la question, avec le numéro |
| `oui mais l'eau est sale` | Un agent lit le message. Rien n'est fermé |

Limite : si une demande est rouverte puis annoncée réparée une seconde fois, un `OUI` arrivé très en retard, écrit pour la première annonce, ferme la seconde.

Le suivi de la demande dit si la question est partie, ou si le village est à appeler. Les messages sont écrits sans les caractères qui doublent le prix d'un SMS. Il faut compter un SMS par numéro et par réparation annoncée.

## Si rien n'arrive

| Ce qu'on voit | Cause probable |
|---|---|
| 503 | `CLE_SMS` est absente de `.env` |
| 401 « Signature invalide » | la clé n'est pas la même dans l'application |
| 401 « Message trop ancien » | l'heure du téléphone ou de l'ordinateur est fausse, plus de 5 minutes d'écart |
| Aucune demande reçue | refaire `adb reverse`, vérifier que le service est démarré |
| « Numéro inconnu, à vérifier » | le numéro manque dans `contacts.json` |

## Règles de sécurité

- Le registre ne garde pas le numéro de l'expéditeur. Les numéros des chefs sont seulement dans `contacts.json`, qui n'est pas mis dans Git.
- Un numéro inconnu n'ouvre jamais un ticket seul : un agent vérifie.
- Limite : un numéro d'expéditeur peut être imité par quelqu'un de malveillant. Un agent peut rappeler le chef en cas de doute.
- Pour un vrai usage, il faudra remplacer le câble par un serveur avec une adresse HTTPS.
