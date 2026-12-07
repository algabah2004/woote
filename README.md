# Woote

**Le village appelle, la Mairie agit.** Eau, pistes, écoles, santé, éclairage, naissances et décès : un chef de village donne des nouvelles avec un téléphone simple, sans internet et sans savoir lire. La Mairie de Ndiédieng voit aussitôt qui attend quoi, sur la carte.

### [Essayer la démo en ligne](https://algabah2004.github.io/woote/) &nbsp;&nbsp; [Voir la vidéo avec le son (1 min 20)](https://algabah2004.github.io/woote/medias/woote.mp4)

[![Un chef de village répond au téléphone, et sa demande arrive sur la carte de la Mairie](medias/apercu.gif)](https://algabah2004.github.io/woote/)

## En une minute

1. Ouvrez la [démo](https://algabah2004.github.io/woote/) et cliquez sur **Voir la démonstration**. Elle se joue toute seule.
2. Puis essayez vous-même : choisissez un village, **décrochez**, appuyez sur les touches.
3. Passez sur **Écrire** et envoyez un message en wolof ou en français, avec des fautes.
4. Cliquez sur un village de la carte pour le voir du ciel, avec son eau et ses demandes.

Rien à installer. Vos essais restent dans votre navigateur.

## Seul le village peut fermer un ticket

La Mairie transmet une demande, puis note que la réparation est annoncée. Elle ne peut pas aller plus loin. Elle rappelle alors le chef de village : « Le problème est-il réglé ? » S'il répond non, le ticket se rouvre.

On mesure ainsi la vraie durée d'une panne, du premier appel jusqu'à la réparation confirmée par ceux qui la vivent.

## Ce que voit la Mairie

| Toute la commune | L'eau, village par village |
|---|---|
| ![Carte satellite avec un pictogramme par demande](medias/commune.jpg) | ![Chaque village est un bidon dont le niveau montre les jours d'eau](medias/eau.jpg) |
| Un pictogramme par besoin, les urgences en premier | Chaque village est un bidon : son niveau montre les jours d'eau de la semaine |

| Un village vu du ciel | Les lieux que la carte ne nomme pas |
|---|---|
| ![Le village de Mboudaye Sérèr, bâtiment par bâtiment](medias/village.jpg) | ![10 163 bâtiments, dont 14 groupes sans nom entourés en jaune](medias/batiments.jpg) |
| Ses bâtiments, son eau sur six semaines, ses demandes | 10 163 bâtiments, et 14 groupes de maisons sans nom, à identifier avec les chefs |

## Ce qui est réel, ce qui est simulé

| Réel | Simulé ou pas encore essayé en vrai |
|---|---|
| L'image satellite, les bâtiments, la pluie, la position des villages | Les appels : le téléphone est dessiné à l'écran, aucun opérateur n'est branché |
| Le tri des messages en français et en wolof, par des règles lisibles | Les demandes et les jours d'eau de la démo : ce sont des exemples inventés |
| Le parcours d'une demande, de l'appel à la confirmation | La réception des SMS, le robot WhatsApp et le tri par IA : le code existe et passe des tests simulés, mais n'a pas encore servi avec un vrai téléphone, un vrai compte ou une vraie clé |

Il reste aussi à enregistrer les questions en wolof, sérère et pulaar avec des voix de la commune, à faire corriger notre vocabulaire wolof par des habitants, et à charger les 58 villages. OpenStreetMap n'en nomme que 24 dans la limite que nous utilisons, et cette limite doit être validée par la Mairie.

## Comment ça marche

```mermaid
flowchart LR
  A[Appel avec les touches] --> M[Registre de la commune]
  B[SMS] --> T[Tri du message]
  W[WhatsApp] --> T
  T -->|compris| M
  T -->|pas compris| H[Un agent le classe]
  H --> M
  M --> C[Carte, priorités, bilan]
  M -->|réparation annoncée| R[Rappel du village]
  R -->|oui| F[Ticket fermé]
  R -->|non| M
```

**La machine ne devine pas.** Pour chaque message, Woote montre les mots qui l'ont guidé. S'il ne comprend pas, un agent classe le message lui-même.

**L'IA est une option, jamais un point de panne.** Sur le serveur, Claude peut lire des messages plus libres et répondre aux questions du Maire. S'il est absent ou en panne, les règles prennent le relais. Le numéro de téléphone ne lui est jamais envoyé, et ce n'est pas lui qui décide de l'urgence.

**Une autre commune ?** Le moteur ne change pas. Il faut sa liste de villages, sa limite et ses images : [le script de données](outils/extraire_donnees.py) les prépare avec Google Earth Engine.

## Lancer Woote chez soi

Il faut [Node.js 22](https://nodejs.org) ou plus récent.

```bash
git clone https://github.com/algabah2004/woote.git
cd woote
npm start      # puis ouvrir http://127.0.0.1:8080
npm test       # vérifie le tri, le registre, les SMS et WhatsApp
```

Le serveur marche sans rien installer d'autre. `npm install` n'est utile que pour l'option IA.

| Pour | Lire |
|---|---|
| Comprendre le code en dix minutes | [docs/comprendre.md](docs/comprendre.md) |
| Recevoir de vrais SMS avec un téléphone Android | [docs/sms.md](docs/sms.md) |
| Brancher le robot WhatsApp | [docs/whatsapp.md](docs/whatsapp.md) |
| Savoir d'où vient chaque donnée | [docs/donnees.md](docs/donnees.md) |

## L'équipe

Trois élèves ingénieurs de l'École Polytechnique de Thiès, pour le hackathon des Journées du Développement Local 2026, thème 2. « Woote » veut dire « l'appel » en wolof.

Image satellite : données Copernicus Sentinel modifiées, 2026. Bâtiments : Google Open Buildings v3, CC BY 4.0. Villages, limite et pistes : © contributeurs OpenStreetMap, ODbL. Police Archivo, licence OFL.
