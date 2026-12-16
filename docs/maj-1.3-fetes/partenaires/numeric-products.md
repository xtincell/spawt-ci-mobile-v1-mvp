# Intégration des carnets partenaires

État au 16 décembre 2026. Une source privée a été importée dans `research_records` et le rapprochement avec le catalogue a commencé. Le registre détaillé, les cas ambigus, les livrables et les scripts de retrait sont dans l’espace privé. La création d’un compte partenaire et des carnets reste à faire.

## Rapprochement et publication

1. Reprendre les lignes non rapprochées depuis le registre privé. Prioriser les références dans le périmètre SPAWT et celles qui alimentent une première sélection. Écarter les rapprochements ambigus jusqu’à la revue humaine. Une occurrence du même nom ou du même numéro ne suffit pas sans corroboration.
2. Garder les faits sourcés en brouillon de fiche, puis contrôler leur date et leur provenance. Publier les informations factuelles vérifiées gratuitement dans le catalogue. Le contenu de sélection reste signé par son auteur et hors de la Une.
3. Utiliser la procédure d’insertion des données et son retour arrière conservés dans l’espace privé. Les objets `content_partners`, `collection_unlocks` et les colonnes d’auteur, de prix, d’accès et d’aperçu de `explore_collections` existent déjà. Le [brouillon de création](../sql/brouillon_carnets_partenaires.sql) est une référence historique de conception. Éviter sa réapplication.
4. Créer d’abord des brouillons privés. L’enregistrement d’une entité partenaire est distinct de l’ouverture d’un compte de connexion à ses représentants. Attribuer des droits limités à son propre contenu et à ses résultats agrégés une fois le parcours autorisé et qualifié.

## Paiement et droits

La décision 14 valide l’exclusivité facultative de la sélection et son aperçu gratuit. La décision 15 valide l’affichage de l’auteur et l’exclusion des carnets partenaires de la Une. L’accord, la tarification par carnet, le partage de revenus et la fréquence de mise à jour restent à établir dans l’espace privé. Les carnets restent en brouillon jusqu’à réception du circuit de paiement, du déblocage et des politiques de lecture. [Contrat et recette du backend](../plan-backend.md#contrat-des-carnets-payants).
