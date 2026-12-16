# Les bûches de Noël de Stéphanie — sélection gratuite

> Statut au 16 décembre 2026 : **cadrée, pas encore en base.**

- Auteur : Stéphanie Bidje, signée « Le choix de Stéphanie ». Gratuite pour tous.
- Pilier servi : média critique (un choix assumé et signé). Candidate pour la Une de saison des 22 et 23 décembre (décision 13).

| Rang | Pâtisserie | Où (selon le guide Numeric Products, relevé de novembre 2026) | Fiche SPAWT |
|---|---|---|---|
| 1 | Maison Kayser | Absente du guide | À vérifier ou créer |
| 2 | DGDP | Absente du guide ; nom complet à confirmer | À vérifier ou créer |
| 3 | Pistache et Chocolat | Zone 4 | À vérifier ou créer |
| 4 | Pikado | Zone 4 | À vérifier ou créer |
| 5 | Nael Taan | Riviera Golf (le guide écrit « Nael Tan ») | À vérifier ou créer |

## Ce qu'il manque (Stéphanie)

- Le nom et le prix de chaque bûche (et la taille : 4, 6 ou 8 parts), avec la date du relevé.
- Le nom complet de « DGDP » et l'orthographe exacte de « Nael Taan ».
- Une photo par bûche, si possible la sienne.
- Une phrase par bûche (280 caractères au plus), dans la voix du Chat.

## Ce qu'il faut pour publier

Chaque fiche publiée doit avoir un GPS, une gamme de prix, une adresse, un quartier, une ville et une catégorie (contrainte `places_published_required_fields`, migration 0076). Ensuite : jouer `../sql/brouillon_selection_buches_stephanie.sql`, qui refuse de s'exécuter si l'une des cinq fiches manque.
