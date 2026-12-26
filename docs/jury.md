# Présenter Woote en deux minutes

Utilisez des exemples fictifs. Demandez l’accord de la personne avant d’enregistrer sa voix.

## Diaporama

Pour projeter et recevoir les essais en direct, ouvrez [la présentation du jury sur le poste préparé](http://localhost:8090/pitch.html). Les flèches ou un balayage changent de diapositive. La touche **F** passe en plein écran.

1. Lancez le film sur la cinquième diapositive. À partir de 23 secondes, on entend le sérère, le pulaar et le wolof, puis un signalement de démonstration en français. Les traductions du film ont été préparées pour le jury. Les trois premiers extraits viennent du corpus Kallaama. La sixième permet de simuler la réponse du village.
2. Appuyez sur **Q** ou sur **QR jury** à tout moment. La vidéo se met en pause. Le QR est aussi visible sur la huitième diapositive.
3. Attendez la mention **En direct**. Demandez au jury de scanner puis de signaler un problème fictif. Le compteur suit les nouveaux dépôts de la séance depuis la première ouverture du QR. Seuls le village et la catégorie du dernier message sont projetés.
4. Cliquez sur **Voir la mairie** pour consulter les demandes dans un autre onglet. Revenez au diaporama puis appuyez sur **Q** ou **Échap** pour reprendre la présentation. Relancez la vidéo si nécessaire.

La [version publique](https://algabah2004.github.io/woote/pitch.html) et la version autonome présentent un QR stable. Le bouton **Faire un signalement** de l’accueil public rejoint la même séance que le QR. Le téléphone vérifie la disponibilité du serveur à l’ouverture. Si le serveur ne répond pas, réessayez une fois la connexion rétablie. Le compteur est réservé à la présentation connectée au serveur du jury. Après envoi, le téléphone affiche le reçu et suit le traitement par la mairie.

Le [téléchargement hors ligne](https://algabah2004.github.io/woote/medias/Woote-jury.zip) contient **Woote.html**. Décompressez puis ouvrez ce fichier dans le navigateur. La vidéo est intégrée. Les liens vers l’application demandent une connexion.

## Démonstration à plusieurs appareils sous Linux ou WSL

Sur le poste préparé, ouvrez [le bureau du jury](http://localhost:8090/?mairie=1). **Inviter · QR** affiche le formulaire HTTPS à scanner. Ce poste présente toutes les demandes du jury. Évitez de projeter les messages personnels. Le compteur de la présentation affiche uniquement le village et le motif.

Les participants ouvrent [Espace mairie](https://algabah2004.github.io/woote/jury.html?mairie=1) sans identifiant. Tous les téléphones voient les mêmes messages, vocaux et photos de la séance. Utilisez uniquement des exemples fictifs. Les anciens dépôts restent sur le poste local. Le téléphone qui a envoyé le vocal affiche le reçu et peut confirmer la réparation.

Gardez le poste allumé et connecté. Après un redémarrage ou un changement d’adresse, exécutez `./outils/jury.sh` depuis la racine du projet. Il faut Node 22, systemd utilisateur, les dépendances installées et cloudflared dans `~/.local/bin/`. Le tunnel temporaire Cloudflare n’offre aucune garantie de disponibilité. Pour le relais de secours WorksLocal, lancez `./outils/jury.sh workslocal`. Le portail vérifie la signature du serveur avant d’ouvrir le formulaire ou la mairie. L’adresse peut changer. Pour arrêter la session, utilisez `systemctl --user stop woote-tunnel woote-direct woote-jury`. Le registre et les médias de démonstration restent dans `donnees/jury/`.

- Ouvrez **Bilan**, puis **Le point du jour** pour entendre la synthèse avec **Écouter**. La disponibilité des voix dépend du navigateur. DeepSeek peut interpréter une question libre avec accord explicite facturé au compte API. Les chiffres proviennent toujours du registre.
- Une coupure d’eau peut être précisée pour tout le village ou une partie. Une photo est facultative au dépôt et à la confirmation. Quand le réseau manque après la première ouverture, le message est gardé sur le téléphone et part au retour du réseau. Sur Android avec Chrome, il peut partir même si la page est fermée. Ailleurs, il part à la réouverture de la page. **Mes demandes** garde les reçus et permet de les retirer d’un téléphone partagé.
- Pour une répétition privée sur [GitHub Pages](https://algabah2004.github.io/woote/), ouvrez [la mairie avec des exemples](https://algabah2004.github.io/woote/bureau.html?mairie=1), puis **Accès village**. Vous pouvez alors simuler les deux rôles dans deux onglets du même navigateur. Le registre et les photos y restent. Avec **Transcrire et envoyer**, seul le son compressé est confié au poste de démonstration via HTTPS pour la transcription en français ou en wolof. Le service de transcription ne stocke pas le son. Gardez l’onglet ouvert jusqu’au résultat. Le classement manuel reste possible si le serveur est éteint ou si vous choisissez de garder le vocal dans la démo sans le transcrire.

Si le tunnel change, `./outils/jury.sh` actualise `voix.json` avec le nouvel hôte et la clé publique de vérification. Publiez ce fichier sur GitHub Pages pour rétablir la transcription de la démo. Le téléphone vérifie la signature d’un défi avant de proposer la transcription. La clé privée reste dans `donnees/jury/`. Les messages saisis via le QR sont conservés dans le registre du jury, indépendamment de la démo GitHub Pages.

## Répétition sur un ordinateur

Lancez `npm start` après installation. Ouvrez [l’accueil](http://localhost:8080/), montrez le survol satellite puis choisissez **Espace mairie**. Le bouton **Accès village** ouvre le formulaire dans un deuxième onglet. Placez les fenêtres côte à côte.

1. Touchez le nom du village pour le rechercher ou le choisir dans la liste. Choisissez la langue. Les deux choix sont mémorisés sur cet appareil. Touchez le micro et attendez le signal rouge. Parlez pendant moins de 30 secondes, puis touchez de nouveau pour arrêter. La réécoute est facultative.
2. Appuyez sur **Envoyer à la mairie**. Aucune catégorie à sélectionner. En pulaar et en sérère, la mairie retrouve le vocal dans **Messages** pour le classer. En français et en wolof, Woote lance la transcription si le moteur est disponible. Essayez en français « Nous avons une coupure d’eau depuis trois jours dans notre village ». Pour un vocal seul, le reçu apparaît dès le dépôt. Woote transcrit la voix en arrière-plan, classe la demande puis affiche le motif et la priorité. Si le message reste ambigu, un agent le vérifie.
3. Dans les trois secondes suivant le traitement, la carte de la mairie doit se recentrer sur le village. Dans **Messages**, écoutez le vocal. Si nécessaire, classez-le à la main.
4. Dans **Demandes**, choisissez **Transmettre**, puis **Réparé**, et validez la question. Revenez sur le formulaire du village et répondez **Non** pour montrer la réouverture. Reprenez le même parcours et répondez **Oui** pour clôturer.

En cas de problème de micro, utilisez **Écrire un message** avec « Le forage est en panne depuis trois jours ». Vous pouvez joindre ce texte à un vocal. Le suivi reste dans l’onglet du participant. Une nouvelle demande remplace le suivi précédent.

## Téléphone et QR code

Le téléphone doit ouvrir le serveur Woote derrière une adresse HTTPS accessible, avec un proxy qui conserve l’en-tête Host. Configurez un mot de passe de mairie dans `.env` avant toute exposition. Ouvrez la mairie avec le même nom de domaine. Saisissez un nom d’utilisateur et le mot de passe configuré. **Inviter par QR code** partage uniquement le chemin public `/village.html`. Sur localhost, utilisez les deux fenêtres. L’accueil public oriente les participants vers la séance connectée.

Le formulaire public ne vérifie pas l’identité du chef. Toute personne avec le lien peut déposer un message. Le suivi repose sur un jeton par dépôt. Les enregistrements restent dans `DOSSIER/vocaux` et les messages dans `DOSSIER/registre.json`, sans purge automatique. Réservez un dossier aux essais et fermez l’accès après la séance.

## Reconnaissance vocale

- Wolof expérimental. `node outils/installer-wolof.mjs` installe [Whisper Base Wolof quantifié](https://huggingface.co/Yvkwa/wolof-asr-base-onnx), dérivé de cifope/whisper-base-wolof, sous licence Apache 2.0. Le calcul est effectué sur le serveur Woote. Les demandes simultanées sont traitées dans leur ordre d’arrivée. Pour le français, installez aussi Whisper Base avec `node outils/installer-wolof.mjs --fr` puis relancez le serveur.
- Le téléphone utilise le format audio du navigateur avec une préférence pour Opus à 24 kbit/s en mono. Woote décode WebM, Ogg Opus et MP4 sur le serveur. Aucun modèle de transcription ne passe sur le téléphone.
- Gemini. `WOOTE_GEMINI=0` désactive les appels. Si activé avec une clé, Gemini sert pour les autres langues et en l’absence du modèle local. Vérifiez quota et coûts au préalable.
- DeepSeek. Seul `WOOTE_DEEPSEEK=1` avec une clé active le résumé payant du texte. Le vocal ne lui est jamais transmis.
- Testez la compréhension avec les locuteurs avant la présentation, notamment les négations et les durées. Les vocaux WhatsApp du simulateur et les appels téléphoniques demeurent simulés.

## Héberger la démonstration sans le poste local

Le Dockerfile lance une seule instance Node avec un registre partagé entre les appareils du jury. Le registre, les photos, les vocaux et la clé privée restent sur un volume persistant. Réservez cette instance aux exemples fictifs. Toute personne possédant le lien peut écouter les messages et modifier les demandes.

Sur Railway, rattachez un volume neuf à `/data` avant le premier démarrage. Le serveur utilise `RAILWAY_VOLUME_MOUNT_PATH` et le port fourni par Railway. Sur un autre hébergeur Docker, montez le volume à `/data` et définissez `DOSSIER=/data`. Sans chemin de stockage le serveur refuse de démarrer. Gardez une seule réplique pour éviter les écritures concurrentes dans le registre. Surveillez l’espace disponible et le quota du compte.

La configuration légère conserve le son et permet le classement manuel. Pour un serveur disposant de suffisamment de mémoire, passez l’argument de construction `WOOTE_TRANSCRIPTION=1` pour installer les deux modèles. Prévoyez une marge au-delà du pic mesuré de 1 Go.

Après avoir généré le domaine HTTPS Railway, lancez `node outils/relier-hebergement.mjs DOMAINE`. Le script vérifie la clé du serveur, le formulaire, le tableau de bord et le registre avant d’écrire `voix.json`. Publiez ce fichier avec le portail sur GitHub Pages. Une fois le portail relié, les scripts des tunnels locaux remplaceraient sa configuration. Gardez le volume lors des mises à jour pour préserver les reçus et la clé.
