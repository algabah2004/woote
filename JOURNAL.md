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
