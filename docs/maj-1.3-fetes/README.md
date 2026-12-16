# SPAWT 1.3 · Passation Fêtes, agenda et carnets

État réconcilié au 16 décembre 2026. Le [plan directeur](plan-directeur.md) relie cinq plans corrigés, leurs dates, dépendances et arbitrages. Le [document Claude historique](https://claude.ai/artifact/1WnqEfw9TU6TSLWb7pkZck) porte la conception d’origine. Les corrections opérationnelles sont versionnées dans ce dossier.

## Pour reprendre

1. Lire `AGENTS.md` et [CLAUDE.md](../../CLAUDE.md). Partir de `release/1.2.0` pour le code. La passation GitHub est issue de cette branche.
2. Ouvrir le plan du chantier concerné. [Production et Fêtes](plan-integration.md) · [Bêta](plan-beta.md) · [Admin](plan-admin.md) · [Backend](plan-backend.md) · [Site](plan-site.md).
3. Consulter le [registre des décisions](plan-directeur.md#registre-des-décisions). Les décisions 1, 2, 3, 4, 5, 12, 13, 14 et 15 sont validées. Les six restantes ne bloquent pas l’express.
4. Le dépôt est public. Les sources, rapprochements détaillés, conditions commerciales, scripts d’import et de retrait des partenaires restent dans le Drive privé. Les brouillons SQL dans `sql/` sont historiques. Le SQL de création des carnets ne doit pas être appliqué en l’état sur le schéma déjà présent.

## État vérifié

| Sujet | État au moment de la révision |
|---|---|
| Mobile public | Base 1.2.0, build 64, avec Google et onboarding V2. Le site distribue le 64. |
| Travaux Fêtes | `b6b76de` et `d927283` sur la branche de code locale `codex/spawt-1.3-fetes`. Tuile, agenda, fiche, Envies, console, première Une et signature des carnets gratuits existent localement. Tests automatisés et export Metro Android reçus sur cette branche. APK signé, réception physique, partage web daté et mise en production en attente. |
| Base | Le propriétaire de la base a confirmé `0108_admin_mobile` et `0109_numero_a_verifier`. Le numéro 0090 reste absent. 0110 est le prochain lot préparé. Les carnets utilisent des objets déjà présents hors registre. |
| Contenu saisonnier | 64 candidats dans le fichier de travail privé. 37 sans horaire renseigné, 12 sur plusieurs jours. Aucun ne remplit encore l’ensemble des critères de mise en avant dans ce fichier. |
| Carnets | Références privées importées, rapprochement partiel, création du partenaire et des carnets à reprendre. Les droits requis, la vérification des données et le paiement restent des dépendances. Le relevé de la sélection gratuite de Stéphanie reste à compléter. |

## Prochaines actions

1. Rapprocher le schéma et les droits de la base cible avec [le plan backend](plan-backend.md). Préparer 0110 sur une copie et maintenir le flag public éteint.
2. Avec la console web, vérifier les premiers événements et réserver les Unes. Prioriser les 20–25 décembre et le réveillon. Garder les autres candidats en attente de revue.
3. Finaliser la mise en avant vérifiée, les statuts et le partage de listes datées. Qualifier la candidate Android et le parcours de contenu avant la décision de mise en ligne. [Express et critères](plan-integration.md#lots-de-livraison).
4. Déposer l’APK public et actualiser le lien du site si la recette est reçue. Utiliser le repli web avec contenu revu si la candidate native doit attendre. [Circuit du site](plan-site.md).
5. En parallèle, poursuivre la revue privée et la [sélection gratuite de Stéphanie](partenaires/buches-stephanie.md). Préparer les carnets payants en brouillon et refermer la chaîne d’accès et de paiement avant toute ouverture. [Procédure carnets](partenaires/numeric-products.md).

La maquette avant/après est versionnée dans `maquette/`. Pour la consulter en local, lancer `python3 -m http.server 8765 --directory docs/maj-1.3-fetes/maquette`. Elle sert de référence de conception. Les exemples et candidats affichés ne valent pas validation éditoriale.
