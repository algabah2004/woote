# Présenter Woote en deux minutes

Utilisez des exemples fictifs. Demandez l’accord de la personne avant d’enregistrer sa voix.

## Répétition sur un ordinateur

Lancez `npm start` après installation. Ouvrez [l’accueil](http://localhost:8080/), montrez le survol satellite puis choisissez **Espace mairie**. Le bouton **Accès village** ouvre le formulaire dans un deuxième onglet. Placez les fenêtres côte à côte.

1. Choisissez le village et la langue. Enregistrez un message de moins de 30 secondes. Réécoutez-le.
2. Pour le wolof, cochez la transcription locale si elle est disponible. Elle se lance à l’envoi. Pour le français, les navigateurs compatibles proposent une dictée facultative avant l’enregistrement. Vérifiez la transcription et modifiez-la si besoin.
3. Envoyez le signalement. Dans les trois secondes suivant le traitement, la carte de la mairie doit se recentrer sur le village. Dans **Messages**, écoutez le vocal. Si nécessaire, classez-le à la main.
4. Dans **Demandes**, choisissez **Transmettre**, puis **Réparé**. Revenez sur le formulaire du village et refusez la résolution pour montrer la réouverture. Reprenez le même parcours et confirmez pour clôturer.

En cas de problème de micro, utilisez **Écrire un message** avec « Le forage est en panne depuis trois jours ». Vous pouvez joindre ce texte à un vocal. Le suivi reste dans l’onglet du participant. Une nouvelle demande remplace le suivi précédent.

## Téléphone et QR code

Le téléphone doit ouvrir le serveur Woote derrière une adresse HTTPS accessible, avec un proxy qui conserve l’en-tête Host. Configurez un mot de passe de mairie dans `.env` avant toute exposition. Ouvrez la mairie avec le même nom de domaine. Saisissez un nom d’utilisateur et le mot de passe configuré. **Inviter par QR code** partage uniquement le chemin public `/village.html`. Sur localhost, utilisez les deux fenêtres. GitHub Pages héberge uniquement le simulateur.

Le formulaire public ne vérifie pas l’identité du chef. Toute personne avec le lien peut déposer un message. Le suivi repose sur un jeton par dépôt. Les enregistrements restent dans `DOSSIER/vocaux` et les messages dans `DOSSIER/registre.json`, sans purge automatique. Réservez un dossier aux essais et fermez l’accès après la séance.

## Reconnaissance vocale

- Wolof expérimental. `node outils/installer-wolof.mjs` installe [Whisper Base Wolof quantifié](https://huggingface.co/Yvkwa/wolof-asr-base-onnx), dérivé de cifope/whisper-base-wolof, sous licence Apache 2.0. Le calcul est effectué sur le serveur Woote. Une seule transcription locale à la fois. Un second dépôt simultané peut nécessiter un classement manuel.
- Français. La dictée du navigateur peut utiliser un service externe. Le vocal peut être envoyé même sans dictée.
- Gemini. `WOOTE_GEMINI=0` désactive les appels. Si activé avec une clé, Gemini sert pour les autres langues et en l’absence du modèle local. Vérifiez quota et coûts au préalable.
- DeepSeek. Seul `WOOTE_DEEPSEEK=1` avec une clé active le résumé payant du texte. Le vocal ne lui est jamais transmis.
- Testez la compréhension avec les locuteurs avant la présentation, notamment les négations et les durées. Les vocaux WhatsApp du simulateur et les appels téléphoniques demeurent simulés.
