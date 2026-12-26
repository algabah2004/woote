# Comprendre le code en dix minutes

## L'idée

Tout passe par une seule fonction : `appliquer(etat, action)`, dans [registre.js](../src/registre.js). Un appel, un SMS ou un clic de l'agent devient une **action**. La fonction la vérifie, change l'**état** de la commune et renvoie la réponse à donner au village.

Cette fonction tourne dans le navigateur pour la démo en ligne, et sur le serveur pour une vraie commune. C'est le même fichier.

## Suivre un message

Le chef d'Arwal écrit « yoon bi yàqu na depuis hier ».

1. **[tri.js](../src/tri.js)** met le texte en minuscules, sans accents. Il reconnaît `yoon` (la piste), `yaqu` (abîmé) et `hier` (1 jour). Il rend une fiche : piste abîmée, 1 jour, urgence moyenne, et les trois mots qui l'ont guidé.
2. **[registre.js](../src/registre.js)** reçoit la fiche. Le village a-t-il déjà un ticket pour sa piste ? Si oui, il le complète. Sinon, il en ouvre un.
3. **[app.js](../src/app.js)** redessine la liste, et **[carte.js](../src/carte.js)** allume les maisons d'Arwal.

Avec les touches, il n'y a rien à trier. [appel.js](../src/appel.js) est un arbre de questions : chaque touche mène à la question suivante, ou à une action.

## Les fichiers

| Fichier | Rôle |
|---|---|
| `src/registre.js` | Les règles : tickets, étapes, alertes, priorités |
| `src/tri.js` | Comprendre un message écrit |
| `src/appel.js` | Les questions posées au téléphone |
| `src/assistant.js` | Répondre aux questions du Maire et préparer le bilan |
| `src/villages.js` | Les villages suivis, et la langue proposée pour chacun |
| `src/carte.js`, `eau.js` | La carte, et les jours d'eau |
| `src/gens.js`, `pictos.js` | Les personnages et les objets dessinés, et les icônes des boutons |
| `src/mouvement.js` | Le trait de lumière entre le téléphone et le village, et les listes qui glissent |
| `maplibre/` | La bibliothèque de carte MapLibre GL, copiée telle quelle |
| `src/batiments.js` | Les 10 163 bâtiments |
| `src/photos.js` | L'adresse de la photo satellite d'un village ou d'un lieu |
| `src/app.js` | L'écran et les clics |
| `src/scenario.js` | La démonstration qui se joue seule |
| `src/source.js` | Choisir entre le navigateur et le serveur |
| `src/village.js` | Le formulaire vocal de l'habitant |
| `src/boite.js`, `suivis.js` | Les messages gardés sur le téléphone jusqu'à leur arrivée, et « Mes demandes » |
| `hors-ligne.js` | Ouvre le formulaire sans réseau et envoie les messages quand il revient |
| `src/tableau.js` | Le registre en tableau, pour Excel |
| `serveur/disque.js` | Écrire sans perte en cas de coupure de courant, et garder une copie par jour |
| `serveur/sms.js` | Comprendre un OUI ou un NON, et écrire court |
| `serveur/` | Le serveur, les SMS, WhatsApp et l'IA |
| `tests/` | Les vérifications automatiques |

## Questions fréquentes

**Pourquoi un appel, et pas une application ?**
Un appel marche sur tous les téléphones, sans internet, et sans savoir lire. L'appel sera automatique et partira du système de la Mairie : le chef de village ne dépense rien.

**Quelles langues ?**
Wolof, pulaar, sérère et français. Les trois premières sont les plus parlées de la région, selon l'ANSD. La langue proposée pour un village est devinée d'après son nom (« Peul », « Sérèr ») : c'est un point de départ, et un bouton permet d'en changer. Nos phrases doivent encore être relues par des gens qui parlent ces langues.

**Les vocaux WhatsApp marchent-ils vraiment ?**
Pas encore. Dans la démo, le vocal est un exemple et son texte est déjà connu. Le tri de ce texte, lui, est réel. Sur le serveur, un vrai vocal est confié à un agent, qui rappelle.

**Où est l'IA ?**
Sur le serveur, en option. Elle lit les messages trop libres pour des règles et répond aux questions du Maire. La démo en ligne marche sans elle, avec des règles. Nous avons écrit et testé ce code avec un faux client ; il reste à l'essayer avec une vraie clé.

**Et si l'IA se trompe ?**
Elle choisit dans une liste fermée, et peut répondre « incompris » : un agent lit alors le message. L'urgence est calculée par nos règles. Seul un danger signalé dans le message peut la relever.

**Pourquoi des règles, en 2026 ?**
Elles coûtent zéro, marchent hors connexion, et un agent peut vérifier chaque décision. Leur défaut : elles ne connaissent que notre vocabulaire. Il faut le compléter avec de vrais messages.

**Comment empêcher la Mairie de fermer un ticket ?**
L'action `statut` ne permet que deux passages : de « à traiter » à « transmis », puis à « réparé, à confirmer ». La fermeture demande l'action `confirmer`, qui porte la réponse du village. Un agent peut la noter après un appel, et le suivi écrit alors « noté par la Mairie après un appel ». Woote n'empêche donc pas un agent de mentir : il laisse une trace que le village peut contester en répondant non ou en signalant de nouveau. Les tests vérifient ces règles. Le chef peut aussi répondre OUI ou NON par SMS ([guide](sms.md)). Dans cette version, l'appel est simulé sur le même écran ; avec un opérateur téléphonique, la réponse viendra du numéro du chef.

**Et si internet coupe à la Mairie ?**
Les photos de la carte viennent d'internet. Sans lui, une image satellite moins fine, gardée dans le dossier, prend leur place. Les villages et les demandes restent affichés.

**Qui passe en premier ?**
Les urgences hautes, puis les villages qui ont eu le moins d'eau dans la semaine, puis les demandes les plus anciennes. C'est la fonction `parPriorite`.

**Et les données personnelles ?**
Le registre garde le village, pas le numéro. Les numéros des chefs sont dans un fichier à part, sur le serveur de la commune, jamais publié.

**Que faut-il pour une autre commune ?**
Sa liste de villages avec leur position, sa limite, les numéros des chefs, et une voix locale pour enregistrer les questions.

**Qu'est-ce qui n'est pas prêt ?**
Les vrais appels, la transcription des vocaux, l'essai des SMS et de WhatsApp avec de vrais téléphones, les enregistrements en langues locales, et les 58 villages.

## Essayer soi-même

Dans `src/tri.js`, ajoutez un mot à `MOTS`. Dans `tests/tri.test.js`, ajoutez une ligne avec un message et le résultat attendu. Lancez `npm test`.
