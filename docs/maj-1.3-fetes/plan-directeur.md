# Plan directeur SPAWT 1.3

Révision du 16 décembre 2026. La promesse publique reste « Sors sans mauvaise surprise ». Grâce trouve une idée, vérifie qu’elle lui convient, la propose et peut raconter sa sortie. Le mode Pro gratuit sert celles et ceux qui organisent. La rédaction signe ses choix. Le Palais, la note de la Bande et la régie publicitaire fonctionnent indépendamment.

## Cinq plans de référence

| Plan | Responsable du résultat |
|---|---|
| [Production et intégration Fêtes](plan-integration.md) | Équipe mobile pour l’expérience publique. Alexandre pour les arbitrages. |
| [Bêta](plan-beta.md) | Équipe mobile pour les candidates et les flags. Stéphanie pour la recette terrain. |
| [Admin](plan-admin.md) | Équipe Admin pour les outils. Rédaction et qualité pour la vérification et la programmation. |
| [Backend](plan-backend.md) | Exploitation et propriétaire de la base pour l’intégrité, les migrations et les droits. Kidam pour les mesures. |
| [SPAWT.online](plan-site.md) | Équipe site pour le partage public, le téléchargement et leurs preuves. |

## Calendrier et dépendances

| Échéance | Résultat attendu | Dépendance immédiate |
|---|---|---|
| **16–17 décembre · Données et console** | Base de recette prête, formulaire Admin, revue des événements existants et premiers choix éditoriaux | Registre et droits confirmés. Prioriser les 20–25 décembre et le réveillon. |
| **18 décembre · Recette commune** | Candidate Fêtes sur téléphone avec données de recette, puis contrôle du paquet public | App, console, backend et lien partagé compatibles. Vérifier flags éteints et activés. |
| **19–20 décembre · Express** | APK direct le 19 et ouverture le 20 si la recette est acquise. Play suit son propre circuit. | Contenu admissible, cache, gestes essentiels, partage sans compte et retour arrière prouvés. |
| **22–30 décembre · Programme** | Programme, Crew, Composer, premiers outils Pro et partage enrichi. Préparation du boost direct. | Occurrence datée et statuts raccordés. Reconfirmer les dix sorties les plus ajoutées 48 h avant le 24 et le 31. |
| **31 décembre–10 janvier · Clôture** | Retour après la sortie, traces, arrêt des rappels et archive. Wrapped reprend le 6 janvier si éligible. | Recette Guet et retour manuel vérifiés. Veteran et changement de bouton restent soumis à décision. |
| **Avant le 14 février · Agenda permanent** | Saison réutilisable, agenda, Pro complet, trafic Gold et visibilité contextuelle | Réception des lots précédents. Google Ad Manager reste conditionnel. |

Les dates sont exprimées à Abidjan. La fenêtre saisonnière est du 15 décembre au 5 janvier inclus. L’ouverture du 20 donne une fenêtre éditoriale de 17 jours. Une édition existe pour un choix de la rédaction qualifié et signé. En cas de désactivation, la saison rend la place aux contenus existants. Sans choix vérifié, la Une de saison est absente. Sans lot natif qualifié, garder le build 64 sur le site et utiliser la page de repli avec les seuls contenus revus.

## Ce que les cinq chantiers partagent

- **Donnée et édition.** Une source événement dans `place_events`, avec statuts et critères de mise en avant côté serveur. App, Admin et site la réutilisent. La date choisie suit l’événement jusqu’à Envies, Programme, Crew et partage. [Contrats](plan-backend.md).
- **Produit et design.** Un socle de code mobile issu de `release/1.2.0` pour Production et Bêta. Les expériences bêta ont des flags propres. Réutiliser Envies, le paquet Rapide pour Composer, les listes publiques, le Crew existant et le Guet. Les interfaces partagent la grammaire SPAWT et s’adaptent à leurs usages.
- **Publication.** Un relevé de recette par version avec commit, artefact, numéro, canal, masque de flags et résultats. Stéphanie couvre le Tecno en 3G. Les quatre parcours sont Grâce (trouver et garder), Dominic (prix et filtres), Vanessa (partage), Brice (preuve, lieu et itinéraire). Contrôler les cibles tactiles, le texte agrandi, le changement de compte, le cache et une réponse visuelle aux gestes sous 400 ms.
- **Mesure.** Kidam relie les événements de saison au flux existant d’intentions, au premier spawt et aux visites explicites. Les preuves de visite et les chiffres des lieux s’agrègent sans données de compte exposées. L’attribution à une campagne se démontre séparément.
- **Monétisation.** Les fonctions SPAWT, Pro et Wrapped sont gratuites pour les Spawters. Gold lieu reste à 60 000 F CFA TTC par mois. Les boosts vérifiés et signalés financent la visibilité et respectent l’indépendance éditoriale. Le chantier des sélections payantes partenaires avance séparément, avec aperçu gratuit, accord, tarif, accès protégé et paiement qualifié. Toutes ses données et scripts sont privés.

## Registre des décisions

| Statut | Décisions |
|---|---|
| Confirmées par le plan et par Alexandre | 1 express natif et APK direct, 2 Pro gratuit, 3 Wrapped gratuit, 4 retrait de la rangée hebdomadaire pendant la saison, 5 publicité native signalée, 12 libellé « X % pour toi » sans changement de calcul, 13 Une signée, 14 option des carnets partenaires payants avec faits et aperçu gratuits, 15 signature de chaque carnet et exclusion des carnets partenaires de la Une |
| À arbitrer | 6 vote invité, 7 Veteran, 8 changement du bouton de fiche après la sortie, 9 programmatique, 10 notifications payantes, 11 périmètre final des zones sans publicité |
| Comportement tant que l’arbitrage reste ouvert | Maintenir le vote connecté, le rituel et le bouton existants. Laisser la programmatique et les notifications payantes désactivées. Limiter les tests de boost aux emplacements déjà décrits et préserver la Une, les traces, les notes, les verdicts et le classement. |

[État réel et prochaines actions](README.md) · [Détail produit et critères](plan-integration.md).
