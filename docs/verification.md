# Vérification de la version jury

> Relevés faits pour le jury, le 18 décembre 2026 et avant. Depuis, le nombre de tests, le poids de la carte et des textes ont changé : `npm test` et `node outils/parcours.cjs` donnent l'état du jour. Les mesures de la nuit du 26 décembre sont dans [RAPPORT.md](../RAPPORT.md).

Les manipulations ont été faites dans Chromium piloté par Playwright, avec des données fictives sur un registre isolé. Les tailles de fenêtre simulent des écrans. Aucun téléphone physique n’a été utilisé.

| Contrôle | Résultat observé |
| --- | --- |
| Tests Node | 144 tests réussis, dont six exemples classés, l’école qui prend l’eau, les annotations de bruit, les pages et les plages de lecture du film |
| Affichage | Pas de débordement horizontal du document sur accueil, village, mairie et présentation aux douze dimensions ci-dessous |
| Accessibilité | Aucune violation remontée par les règles axe-core WCAG 2 A, AA et 2.1 AA sur les états initiaux de l’accueil, du village, du bureau, des crédits et du diaporama en vue ordinateur. Ce contrôle partiel ne constitue pas une certification. |
| Récit | La lecture continue lors du passage de la piste à l’école, avec changement de la forme d’onde et de l’alerte |
| Carte | Pause, passage au village suivant et chargement de la vue satellite détaillée avec WebGL. Image embarquée et navigation manuelle sans WebGL |
| Français | Un enregistrement de synthèse envoyé au microphone du navigateur produit une coupure d’eau de trois jours, priorité haute. Une correction contextuelle a été testée sur « monsieur le maire » et « une coupure d’eau ». Transmission en mairie, demande de confirmation et résolution côté village vérifiées |
| Wolof | Un extrait court tronqué donne une sortie de bruit. Avec une marge de silence avant et après l’extrait, des mots en wolof sont reconnus. L’extrait sans demande précise reste à vérifier par un agent |
| Pulaar et sérère | Les deux modes déposent le vocal sans texte ni catégorie. Le message est accessible dans « À classer » pour écoute par un agent. Essai de transport uniquement. |
| Photo | Un signalement écrit joint une image réencodée au registre de test |
| Projection | Huit diapositives. Le film H.264 et AAC de 80,5 secondes en diapositive 5 contient une piste de sous-titres séparée de 21 séquences. La lecture se suspend au passage à la 6. Vérifié aussi avec le fichier autonome sur disque |

Dimensions en pixels CSS testées sur les quatre parcours principaux, en portrait et en paysage.

320 × 568, 360 × 640, 390 × 844, 412 × 915, 430 × 932, 568 × 320, 667 × 375, 844 × 390, 768 × 1024, 1024 × 768, 1440 × 900 et 1920 × 1080.

## Refaire les vérifications

1. Exécuter `npm test` puis lancer un serveur de test isolé avec `PORT=8844 DOSSIER="$(mktemp -d)" node serveur/serveur.js`.
2. Ouvrir le bureau et le formulaire sur le même serveur. Suivre le [guide du jury](jury.md) avec des données fictives.
3. Tester aussi le parcours sur un téléphone avec le QR de la mairie du jury, en particulier le consentement au microphone et la compréhension des langues locales.
4. Après toute modification des diapositives ou du film, relancer `python3 outils/presentation.py`. Le fichier autonome est écrit dans `sortie/Woote.html` et son archive publique dans `medias/Woote-jury.zip`.

## Parcours complet en une commande

`node outils/parcours.cjs` lance son propre serveur avec un registre temporaire, puis joue dans Chromium la coupure de réseau, l’envoi automatique, le suivi, la confirmation de la réparation et le retrait d’une demande sur un téléphone partagé. Il demande Playwright. Le retour du réseau est simulé : aucun téléphone réel n’a servi.

## Contrôle du bureau et de la carte après adaptation aux petits écrans

- Lors d’un chargement volontairement bloqué avant le script principal, seul l’écran d’ouverture est visible. Le simulateur téléphonique reste accessible avec son lien dédié.
- Avec le chargement de MapLibre suspendu sur un écran de 390 × 844 px, les 9 demandes et les 11 messages du jeu de test restent consultables. À la reprise, les 24 repères se chargent sans changer d’onglet.
- Contrôle de 40 dimensions, avec des fenêtres hautes, très larges et des téléphones en paysage. Vérification des zones réellement cliquables, du micro, du lien de signalement, des commandes de carte, de la navigation et du défilement de la liste.
- Vérification de la vue satellite détaillée, du plan, du passage de la commune à un village et du changement de taille en WebGL. En mode de secours, contrôle du regroupement, du zoom par pincement simulé, du recentrage et de l’affichage plein écran.
- Les groupes de villages à l’écran respectent la priorité des alertes. Le décompte représente des villages, plusieurs demandes pouvant concerner un même lieu. L’échelle représente une distance approximative au sol.

## Poids du premier signalement

- Chromium, largeur de 390 px, microphone simulé avec un enregistrement français de synthèse, cache du navigateur vidé. Pour un vocal de huit secondes, le dépôt dans un registre de test a produit 26 440 octets de JSON audio inclus. Le reçu local est apparu en 91 ms et le classement en moins de cinq secondes. Le débit varie selon le navigateur et la connexion.
- Contrôle des mêmes mots en WebM, Ogg Opus et MP4. L’extrait wolof a produit la même transcription après compression WebM que depuis le WAV d’origine. Cet extrait ne suffisait pas à classer une demande.
- La démo Web envoie le son brut compressé uniquement après le choix de la transcription. Aucune requête de modèle dans le navigateur. Le cache hors ligne conserve le formulaire et sa carte de 56 684 octets. Le passage de la version précédente du cache à la nouvelle a été testé en réouvrant puis en supprimant un brouillon hors connexion.

## Projection et participation du jury

- Les sept passages entre diapositives ont été parcourus au clavier, avec contrôle de la navigation rapide et de la préférence de réduction des mouvements. Le PDF contient huit pages.
- Les 16 captures du QR de la dernière diapositive et du QR agrandi ont été décodées avec ZXing à huit tailles de fenêtre de 320 à 1 440 px de large. La cible est le formulaire HTTPS. Le lecteur a aussi décodé le QR embarqué dans le fichier autonome.
- Deux contextes Chromium ont servi à tester la projection et le dépôt dans un registre isolé. Le QR ouvert par Q a mis le film en pause. L’arrivée d’un message fictif a affiché le village de Lohène et la catégorie de la demande. La fermeture a conservé la position dans le film. Le test n’utilise pas de caméra physique.

## Parcours public depuis un téléphone simulé

- L’accueil public et le QR rejoignent la même séance. Le navigateur du participant et celui du poste de mairie ont des stockages distincts.
- Dans Chromium, un vocal synthétique en français de 7,4 secondes a produit un envoi de 22 845 octets, JSON compris. Le reçu a été affiché après 0,9 seconde lors de cet essai. La vérification de la fiche classée a eu lieu 28 secondes après l’envoi, temps de contrôle du navigateur inclus.
- Le tableau de bord déjà ouvert a affiché une coupure d’eau à Lohène, depuis trois jours, en priorité haute. L’agent a pu écouter le vocal et transmettre le dossier. La confirmation finale est venue du navigateur du village. Le registre de séance était vide avant et après cet essai.
- Sur 40 dimensions de fenêtre, contrôle des débordements et de la position du micro et des deux sélecteurs. Dans les quatre modes de langue, dépôt de vocaux courts sans texte ni catégorie. Ce contrôle de transmission ne mesure pas la qualité de transcription des langues locales.
- Sur une largeur de 390 pixels, les contrôles axe-core WCAG 2 A, AA et 2.1 AA n’ont identifié aucune violation sur le formulaire ni dans les deux sélecteurs. Cela reste un contrôle automatisé.

## Mairie du jury sans compte

- Un essai vocal dans Chromium sur un serveur de test isolé a permis de constater la réception chez le juré et sur le poste de présentation, la transcription en français, la lecture du vocal, la transmission, la réparation puis la confirmation côté village.
- Les tests du serveur vérifient le cas de deux jurés qui signalent le même problème au même endroit. Chacun retrouve ses propres fiches. Les demandes de lecture de médias ou de changement de statut d’un autre juré sont refusées.
- Contrôle du reçu et de la mairie sans données aux dimensions 320 × 568, 390 × 844, 768 × 1 024 et 1 366 × 810. Les boutons de passage entre les deux rôles sont visibles.

## Espace mairie sur téléphone

- Dans Chromium, les vues du premier essai, des demandes, des messages et du bilan ont été contrôlées sur 40 dimensions de fenêtre, en portrait et paysage. Aucun débordement horizontal de la liste ou de la navigation n’a été observé.
- Sur téléphone simulé, MapLibre se charge à l’ouverture de la carte. Le retour vers les demandes a été testé avec WebGL et avec la carte de secours. La recherche de village utilise les miniatures du fond Sentinel déjà présent sur la page.
- Les contrôles axe-core WCAG 2 A, AA et 2.1 AA n’ont relevé aucune violation sur la première visite, la liste, les messages, le bilan et le choix du village, ni sur la liste en thème sombre. Le contrôle est automatisé et partiel.
- Le diaporama se parcourt avec les flèches, les touches 1 à 8 ou la barre de progression. La touche Q interrompt la vidéo et affiche le QR. La version hors ligne se télécharge depuis le pied de page du site.
