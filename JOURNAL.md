# Journal de la nuit du 26 décembre 2026

Heures en UTC, identiques à l'heure de Dakar.

## 03 h 05 · État des lieux

- 149 tests sur 149 passent. `npm audit` ne signale rien. Il n'y avait pas de lint.
- Serveur lancé en local, pages ouvertes à 360 px dans Chromium : village 180 Ko, mairie 542 Ko, accueil 312 Ko, sans erreur JavaScript.
- Problèmes trouvés en lisant le code : suivi dans `sessionStorage` (perdu à la fermeture), dépôt sans protection contre le doublon, demande toutes les 3 secondes, fichiers sans compression, registre écrit sans `fsync`, SMS incapables de confirmer une réparation.

## Décisions

- Branche `nuit-autonome`, créée depuis la branche de la session, qui est au même point que `main`.
- `.claude/` était ignoré par Git : seul `.claude/agents/` est maintenant suivi, pour garder le juge.
- ESLint est ajouté en dépendance de développement. Il n'est pas installé dans l'image de production.
- Aucun service en ligne, aucune base distante, aucun compte n'a été touché. Tous les essais sont locaux, avec des données inventées.

### Décisions prises pendant les tâches

- **Envoi automatique au retour du réseau** : il remplace le bouton pour renvoyer à la main. L'habitant voit « en attente » et peut supprimer le message avant son départ.
- **Seuil de data passé de 120 à 140 Ko** pour la première visite : la mesure donne 134,6 Ko. L'objectif de départ n'est donc pas atteint. La suite passerait par une image de carte plus petite ou retirée.
- **Image de la commune recompressée** à 680 px de large (47,7 Ko au lieu de 56,7). L'original reste dans l'historique Git.
- **SMS** : les réponses testées passent par une fausse passerelle locale. Aucun SMS réel n'est parti.
- **Tuiles de carte détaillées** : les hôtes sont bloqués par le réseau de cette session. Blocage non contourné, donc carte détaillée non vérifiée.

### Jugements

- Tâche 1, premier avis : REFUSÉ (fiabilité 6, terrain 7). Quatre défauts prouvés : réseau muet puis page fermée, message supprimé qui partait quand même, correction perdue sans IndexedDB, message lourd qui bloquait la file. Les quatre sont corrigés, chacun avec un test.
- Tâche 1, deuxième avis : REFUSÉ (fiabilité 7, terrain 7). Avec un réseau présent mais muet, « Mes demandes » restait caché plus de quatre minutes. La liste s'affiche maintenant avant la tentative d'envoi. Le cas est dans `outils/parcours.cjs`, et ce contrôle échoue bien sans la correction.
- Tâche 1, troisième avis : **ACCEPTÉ** (8, 8, 8, 8, 8).
- Tâche 2, premier avis : REFUSÉ (fiabilité 6, terrain 7). Un OUI sans numéro, d'abord jugé ambigu, fermait ensuite l'autre réparation. Des réponses courantes n'étaient pas comprises.
- Tâche 2, deuxième avis : REFUSÉ (fiabilité 7). La même confusion revenait quand les demandes attendaient depuis plus de sept jours.
- Tâche 2, troisième avis : **ACCEPTÉ** (9, 8, 8, 8, 8). Règle retenue : sans numéro, Woote ne ferme rien si une autre question a été posée ou réglée au village depuis 14 jours.
- Tâche 3, premier avis : ACCEPTÉ (9, 8, 8, 8, 8). Les quatre défauts mineurs sont corrigés quand même. Deuxième avis : **ACCEPTÉ** (9, 9, 8, 8, 9).
- Tâche 4, premier avis : REFUSÉ (fiabilité 6). Un téléphone ouvert juste avant une mise en ligne restait sur l'ancienne page. Il vérifie maintenant l'empreinte des fichiers reçus.
- Tâche 5, premier avis : REFUSÉ (sécurité 6). La page de l'agent remettait à zéro le compteur de mots de passe faux.
- Tâche 6, premier avis : **ACCEPTÉ** (8, 9, 9, 9, 8). Le filtre s'appelle maintenant « À relancer », plus juste pour les actes d'état civil.
- Tâche 4, deuxième avis : **ACCEPTÉ** (9, 8, 9, 8, 9). Tâche 5, deuxième avis : **ACCEPTÉ** (8, 9, 8, 8, 8). Corrigé ensuite : un « Oui » qui échoue pendant le retour du réseau est maintenant annoncé, et le mode hébergé ne charge plus les fichiers deux fois. Laissé tel quel : le cookie des postes est commun à tous les agents.
