# Les bûches de Noël de Stéphanie — sélection gratuite

> Statut au 16 décembre 2026 : **cadrée, pas encore en base.**

- Auteur : Stéphanie Bidje, signée « Le choix de Stéphanie ». Gratuite pour tous.
- Pilier servi : média critique (un choix assumé et signé). Candidate pour la Une de saison des 22 et 23 décembre (décision 13).

| Rang | Pâtisserie | Où (selon le guide Numeric Products, relevé de novembre 2026) | Fiche SPAWT |
|---|---|---|---|
| 1 | Maison Kayser | Absente du guide | À vérifier ou créer |
| 2 | Des Gâteaux et du Pain (DGDP) | Absente du guide ; boutiques Glovo à Abidjan Nord, Zone 4 et Plateau | À vérifier ou créer |
| 3 | Pistache et Chocolat | Zone 4 | À vérifier ou créer |
| 4 | Pikado | Zone 4 | À vérifier ou créer |
| 5 | Nael Taan | Riviera Golf (le guide écrit « Nael Tan ») | À vérifier ou créer |

## Ce que Glovo a donné (16 décembre)

Stéphanie conseille Glovo pour les infos produit. Maison Kayser (Abidjan Nord) et Des Gâteaux et du Pain (Abidjan Nord, Zone 4, Plateau) y ont une boutique ; Pikado y apparaît comme partenaire (Abidjan Nord et Sud). Pistache et Chocolat et Nael Taan n'y ont pas été trouvés. Chez Des Gâteaux et du Pain (Abidjan Nord), la recherche « bûche » ne donnait rien ; la catégorie « Produits Festifs » ne s'affichait pas sans adresse de livraison. Glovo a ensuite refusé l'accès automatisé (403) : le relevé est à faire depuis l'app Glovo, avec une adresse, ou sur place.

## Ce qu'il manque (Stéphanie)

- Le nom et le prix de chaque bûche (et la taille : 4, 6 ou 8 parts), avec la date du relevé.
- L'orthographe exacte de « Nael Taan » (le guide écrit « Nael Tan »).
- Une photo par bûche, si possible la sienne.
- Une phrase par bûche (280 caractères au plus), dans la voix du Chat.

## Ce qu'il faut pour publier

Chaque fiche publiée doit avoir un GPS, une gamme de prix, une adresse, un quartier, une ville et une catégorie (contrainte `places_published_required_fields`, migration 0076). Ensuite : jouer `../sql/brouillon_selection_buches_stephanie.sql`, qui refuse de s'exécuter si l'une des cinq fiches manque.
