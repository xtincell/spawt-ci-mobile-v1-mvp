# SPAWT Android — écarts entre la maquette et le build 54

29 novembre 2026. Vérifié de deux façons : en parcourant le build 54 (1.1.8) dans l'émulateur avec le compte examinateur, et en cherchant chaque élément dans le code exact de la 54 (`codex/spawt-open-beta-54-no-guet`, commit `9779b89`). Captures : `captures_54\connecte\`.

## Correction du diagnostic du 28

Les 20 commits de retard sur `codex/recette-accueil-fiches-49` ne changent aucun écran : ce sont des tests. Côté design, la 54 et cette branche sont identiques. Ce qui manque n'a donc jamais été codé, nulle part.

## Ce qui fonctionne

- Le compte examinateur ouvre l'app (profil « SPAWT Play Review », écran Palais « v1.1.8 — build 54 »).
- L'accueil à cinq modes (Idées, Rapide, Sélections, En duo, Les spots), la carte, La Bande, le Palais, la fiche à cinq onglets, le coup de cœur, « En ce moment », la distinction du mois.

## Défauts visibles

| # | Écran | Défaut | Capture |
|---|---|---|---|
| 1 | Accueil, mode Idées | Une photo s'affiche en très grand, sans limite de hauteur, et pousse le reste hors de l'écran | 02 |
| 2 | Accueil, liste | Les lieux sans photo montrent tous la même vignette « Illustration » ; presque tous sont « Pas encore noté » | 12 |
| 3 | Fiche | Pas de photo d'en-tête : à la place, le nom coupé en trois lignes dans un carré (« 492 GA / RDEN L / OUNGE ») | 07 |
| 4 | Fiche | La barre du bas n'est plus la barre de navigation : seulement « Spawt le ! ». On ne peut revenir que par la flèche du haut | 07, 08 |
| 5 | Fiche | « Paroles de spawters » affiche une carte vide ; « Le menu arrive bientôt » sans visuel | 08 |
| 6 | Palais | « Réinitialiser le compte (mode démo) » est visible ; la suppression de compte n'apparaît pas sur cet écran (elle doit être dans Réglages, non vérifié) | 11 |
| 7 | Entrée | Accroche « Plus jamais goumin de restaurant » ; « version juriste arrive bientôt » ; « Ou continue avec » sans bouton ; écran « Reprendre avec un code » non habillé | dossier parent |

## Éléments de la maquette absents du code

| Élément | Dans la 54 |
|---|---|
| Fil de l'accueil : « Selon ton Palais » | non |
| Fil de l'accueil : « Les mieux notés » | non |
| Publicité SPAWT « Fais grandir la Bande » avec partage du lien | non |
| Emplacement sponsorisé, offres | non |
| Carte de lieu : bouton « Sur la carte » | non |
| Fiche : bandeau « L'essentiel » | non |
| Fiche : recherche dans la fiche | non |
| Vocabulaire « la Bande » | 3 fichiers, contre 12 qui disent encore « la Meute » |
| Textes « Le Guet » | encore présents dans 7 fichiers |

Présents : « À explorer », « En ce moment », rendez-vous, distinction du mois, trajet « à pied », repère de prix, « Paroles de spawters », carrousel de photos, coup de cœur, Moka.

## Ce que cela implique

Corriger ces points demande de modifier le code de l'app, donc un build 55 : compilation signée, import dans Play, nouvelle recette. La 54, elle, peut être envoyée telle quelle : le compte examinateur fonctionne et aucun de ces défauts n'est un motif de refus, mais ils seront visibles par les premiers testeurs.
