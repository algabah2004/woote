# Woote

**Le village parle. La mairie agit.** Un message vocal permet de signaler une difficulté et de suivre la réponse de la commune. Le prototype couvre notamment les pistes, les écoles, les postes de santé, l’eau, l’éclairage et les équipements.

[Essayer Woote](https://algabah2004.github.io/woote/) · [Présentation en huit diapositives](https://algabah2004.github.io/woote/pitch.html) · [Version hors ligne](https://algabah2004.github.io/woote/medias/Woote-jury.zip)

[![Démonstration de Woote, du message vocal au suivi de la mairie](medias/presentation.jpg)](https://algabah2004.github.io/woote/pitch.html#5)

## En une minute

1. Sur [l’accueil](https://algabah2004.github.io/woote/#situations), écoutez les exemples et comparez leur classement.
2. Pour la séance du jury, choisissez **Faire un signalement** ou scannez le QR. Utilisez un exemple fictif.
3. Sélectionnez votre langue et votre village. Touchez le micro, parlez et touchez de nouveau pour arrêter. Vérifiez puis envoyez. Le reçu reste affiché sur le téléphone pour suivre la réponse.
4. Depuis la mairie, dans **Demandes**, transmettez la fiche, indiquez la réparation et confirmez la résolution dans l’onglet village.

Le bouton [Espace mairie](https://algabah2004.github.io/woote/jury.html?mairie=1) ouvre le registre commun des téléphones de la séance. Le jury peut écouter et traiter tous les nouveaux signalements sans connexion. Utilisez uniquement des exemples fictifs. Le [poste du jury](http://localhost:8090/bureau.html?mairie=1) y accède directement.

Pour tester seul, ouvrez [la démo avec des exemples](https://algabah2004.github.io/woote/bureau.html?mairie=1), puis **Accès village**. Dans cette démo, les deux onglets partagent un registre conservé dans le navigateur. **Transcrire et envoyer** transmet uniquement le son compressé au serveur temporaire de Woote pour la reconnaissance du français ou du wolof. Ce service ne conserve pas le son. Vous pouvez aussi garder le vocal dans le navigateur sans le faire transcrire. Le QR de la mairie permet de passer à une démonstration entre deux appareils. Consultez le [guide de présentation](docs/jury.md).

La [simulation téléphonique](https://algabah2004.github.io/woote/?simulation=1) reste accessible séparément.

## Des appels automatiques

Chaque semaine, Woote appellera les chefs de village tout seul, sans que personne compose les numéros. Une voix enregistrée posera les questions dans leur langue. Dans la démo, ces appels sont simulés : c'est vous qui les lancez.

## Seul le village peut fermer un ticket

La Mairie transmet une demande, puis note que la réparation est annoncée. Ensuite, c'est au village de répondre : « Est-ce réparé ? » Il répond sur le téléphone qui a signalé, par SMS ou par WhatsApp. S'il répond au téléphone, l'agent note sa réponse, et le suivi dit qu'elle a été notée par la Mairie. Si le village dit non, le ticket se rouvre.

On mesure ainsi la vraie durée d'une panne, du premier appel jusqu'à la réparation confirmée par ceux qui la vivent.

## Une IA pour les langues d'ici

Dans la région de Kaolack, on parle surtout wolof (69,4 %), pulaar (16,0 %) et sérère (11,0 %), selon le [recensement de 2023](docs/donnees.md#les-langues). Le but : le villageois parle comme à la maison, l'IA écoute son vocal, le comprend et remplit la fiche pour la Mairie.

Les vocaux WhatsApp du simulateur sont des exemples. Sur le serveur, le formulaire **Faire un signalement** enregistre et transmet réellement la voix. Pour le français et le wolof, **Envoyer à la mairie** dépose le vocal, puis Woote le transcrit sur le serveur et classe la demande. Aucun modèle vocal n’est téléchargé sur le téléphone. La mairie garde accès à l’original et peut classer manuellement une demande incomprise. La transcription du pulaar et du sérère reste à valider.

## Ce que voit la Mairie

| Toute la commune | L'eau, village par village |
|---|---|
| ![Carte satellite où les maisons des villages qui attendent sont allumées](medias/commune.jpg) | ![Les jours d'eau de chaque village sur la carte, semaine après semaine](medias/eau.jpg) |
| Les maisons d'un village qui attend s'allument, et les urgences passent en premier | Les jours d'eau de chaque village, et un curseur pour remonter six semaines |

| Un village vu du ciel | Les lieux que la carte ne nomme pas |
|---|---|
| ![Le village de Mboudaye Sérèr en photo satellite](medias/village.jpg) | ![Les photos satellite de 14 lieux habités sans nom](medias/batiments.jpg) |
| Ses maisons, son eau sur six semaines, ses demandes | 14 lieux habités, trouvés parmi 10 163 bâtiments, à identifier avec les chefs |

## Ce qui est réel, ce qui est simulé

| Réel | Simulé ou pas encore essayé en vrai |
|---|---|
| Les photos satellite, les bâtiments, la pluie, la position des villages | Les appels : le téléphone est dessiné à l'écran, aucun opérateur n'est branché |
| Le tri des messages écrits en français et en wolof, avec les premiers mots de pulaar et de sérère, par des règles lisibles | Les vocaux WhatsApp : ce sont des exemples, et leur transcription est simulée. Les demandes et les jours d'eau de la démo : ce sont des exemples inventés |
| Le parcours d'une demande, de l'appel à la confirmation | La réception des SMS, le robot WhatsApp et le tri par IA : le code existe et passe des tests simulés, mais n'a pas encore servi avec un vrai téléphone, un vrai compte ou une vraie clé |

Il reste aussi à enregistrer les questions en wolof, sérère et pulaar avec des voix de la commune, à transcrire de vrais vocaux dans ces langues, à faire corriger toutes nos phrases par des habitants qui les parlent, et à charger les 58 villages. OpenStreetMap n'en nomme que 24 dans la limite que nous utilisons, et cette limite doit être validée par la Mairie.

## Comment ça marche

![Un appel avec les touches va droit au registre. Un SMS ou un message WhatsApp est trié ; s'il n'est pas compris, un agent le classe. Quand une réparation est annoncée, le village est rappelé : s'il dit oui, le ticket se ferme ; s'il dit non, il se rouvre.](medias/chemin.png)

**La machine ne devine pas.** Pour chaque message, Woote montre les mots qui l'ont guidé. S'il ne comprend pas, un agent classe le message lui-même.

**L'IA est une option, jamais un point de panne.** Sur le serveur, Claude peut lire des messages plus libres et répondre aux questions du Maire. S'il est absent ou en panne, les règles prennent le relais. Le numéro de téléphone ne lui est jamais envoyé, et ce n'est pas lui qui décide de l'urgence.

**Une autre commune ?** Le moteur ne change pas. La carte couvre déjà tout le pays. Il faut sa liste de villages, sa limite et ses bâtiments : [le script de données](outils/extraire_donnees.py) les prépare avec Google Earth Engine.

## Lancer Woote chez soi

Il faut [Node.js 22](https://nodejs.org) ou plus récent.

```bash
git clone https://github.com/algabah2004/woote.git
cd woote
npm ci
node outils/installer-wolof.mjs  # facultatif, environ 107 Mo
npm start      # puis ouvrir http://127.0.0.1:8080
npm test       # vérifie le tri, le registre, les envois, les SMS et WhatsApp
npm run lint   # vérifie le code
```

Pour la présentation, ouvrir [la mairie](http://localhost:8080/?mairie=1) puis [le village](http://localhost:8080/village.html) dans deux fenêtres. Le serveur enregistre les données dans `donnees/`. Consulter le [guide de démonstration](docs/jury.md) avant de partager un accès.

| Pour | Lire |
|---|---|
| Comprendre le code en dix minutes | [docs/comprendre.md](docs/comprendre.md) |
| Installer, sauvegarder et reprendre Woote dans une mairie | [docs/exploiter.md](docs/exploiter.md) |
| Recevoir de vrais SMS avec un téléphone Android | [docs/sms.md](docs/sms.md) |
| Brancher le robot WhatsApp | [docs/whatsapp.md](docs/whatsapp.md) |
| Savoir d'où vient chaque donnée | [docs/donnees.md](docs/donnees.md) |

## L'équipe

Quatre élèves de l'École Polytechnique de Thiès, pour le hackathon des Journées du Développement Local 2026, thème 2 : informatique et intelligence artificielle, sciences mathématiques et physiques, et génie industriel pour deux d'entre eux. « Woote » veut dire « l'appel » en wolof.

Photos satellite : Esri, Maxar, Earthstar Geographics. Image de secours : données Copernicus Sentinel modifiées, 2026. Bâtiments : Google Open Buildings v3, CC BY 4.0. Villages, limite et plan : © contributeurs OpenStreetMap, ODbL, servis par OpenFreeMap. Carte : MapLibre GL, licence BSD. Personnages et objets : dessinés pour Woote, d'après la peinture sous verre sénégalaise. Icônes des boutons : Phosphor, licence MIT. Police Wix Madefor, licence OFL.
