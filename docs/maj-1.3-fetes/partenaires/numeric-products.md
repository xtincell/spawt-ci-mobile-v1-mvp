# Numeric Products · « On sort où ? » — analyse et intégration

> Statut au 16 décembre 2026 : **import fait en production** (181 fiches publiques, 181 sélections, 248 adresses dans `research_records`, toutes en attente de relecture). **Rien n'est publié.** Restent : le compte Numeric Products, leurs carnets payants. Suite : session « Lancer l'import Numeric Products dans la base SPAWT ».
> Ce dépôt est **public** : aucune donnée de Numeric Products n'y est versée. Le tableur, le JSON normalisé et l'import SQL sont dans le dossier Drive privé « SPAWT 1.3 — Partenaires (privé) » (https://drive.google.com/drive/folders/19mw211-LQfwdhyWQo3qgqKYZRraXai5z).

## Le tableur source (reçu le 16 décembre)

Numeric Products a fourni `Sorties_Cote_Ivoire.xlsx` : c'est le maximum qu'ils peuvent donner. Leur guide se vend aujourd'hui sur Chariow, avec une expérience faible ; leur audience est chez SPAWT. Six feuilles : **Fiches** (181 lignes, 19 colonnes, dont « Page PDF »), **Répertoire** (248 adresses par zone), **Index** (398 lieux de A à Z), **Parcours** (45 sélections par budget et moment), **Calendrier** (9 périodes), **Texte du guide** (texte par page). Les liens « Itinéraire » sont des recherches Google Maps, sans coordonnées : les fiches entrent en brouillon sans GPS (migration 0076).

Traitement : `../outils/numeric_products_import.py <xlsx> <dossier>` (sans dépendance). Résultat au 16 décembre : 181 fiches, dont 141 dans le périmètre et 38 coups de cœur ; 248 adresses de répertoire ; 45 parcours ; 610 lignes pour `research_records`, de trois types : `np_fiche_publique` (faits), `np_selection` (rubrique, coup de cœur, textes de Numeric Products), `np_repertoire`. Import idempotent (`ON CONFLICT … DO UPDATE`) ; retrait : `np_research_records.down.sql`.

Répartition des fiches par chapitre : Manger 29, Shopping et vie pratique 25 (hors périmètre), En amoureux 23, Entre amis 20, En famille 17, Les soirées 15, Beauté 15 (hors périmètre), Plages et nature 14, Culture et découverte 13, Détente 10.

## Le document PDF

- « Pack de +300 sorties en Côte d'Ivoire en fonction de ton envie et de ton budget », première édition, 2026, format A5 numérique, 375 pages.
- Informations relevées en **novembre 2026** à partir des sites officiels des lieux, de la liste du ministère du Tourisme, de guides et des réseaux sociaux des établissements (avertissement page 4 du guide).
- La copie PDF reçue d'abord était un achat Chariow filigrané : le tableur source la remplace pour l'import.
- Le guide précise qu'aucun lieu n'a payé pour y figurer.

## Ce qu'il contient

- **181 fiches détaillées** (repère « Le lieu en bref ») et **38 « coups de cœur »**. Le reste des « +300 » vient de listes courtes (tableaux par commune, sorties clés en main, renvois).
- 96 entrées de sommaire, en 11 chapitres : En amoureux · En famille · Entre amis · Les soirées · Manger · Plages et nature · Culture et découverte · Détente · Beauté, style et forme · Shopping et vie pratique · Sortir par commune · La Côte d'Ivoire ville par ville · Sorties clés en main · Infos utiles.

### Structure d'une fiche détaillée

| Champ du guide | Couche | Cible SPAWT |
|---|---|---|
| Nom, type (« Restaurant de cuisine africaine »…) | Publique | `places.name`, `places.cuisine` / type |
| Adresse, repère, « Comment y aller » | Publique | `places.descriptive_address`, `neighborhood`, `city` ; GPS à relever (le guide donne un lien « Itinéraire », pas de coordonnées dans le texte) |
| Contacts (téléphone, site, réseaux) | Publique | champs contact de la fiche |
| Horaires | Publique | `places.hours` (format de 0065) |
| Budget (F, FF, FFF) et prix cités | Publique | `price_tier` et prix relevés, avec source « Numeric Products » et date « 2026-11 » |
| Rubrique (« Premier rendez-vous », « Maquis et grillades »…) | Sélection | un carnet Numeric Products par rubrique |
| ♥ Coup de cœur | Sélection | ordre et mise en avant dans leurs carnets |
| Texte de présentation, « Pourquoi on aime », « À goûter / à faire », « L'ambiance », « Bon à savoir » | Sélection | `explore_items.editorial_text` (280 caractères max) et une page de carnet, derrière l'accès payant |
| Occasion (Couple, Amis, Affaires, Déjeuner…) | Sélection | étiquettes de leurs carnets |
| Sorties clés en main (48 h à Abidjan, week-end en amoureux…) | Sélection | carnets-itinéraires payants |

## Périmètre proposé

| Dans SPAWT | Hors SPAWT pour l'instant |
|---|---|
| En amoureux, En famille (restaurants, parcs, culture), Entre amis, Les soirées, Manger, Plages et nature (Abidjan, Grand-Bassam, Assinie), Culture et découverte, Détente | Beauté, style et forme ; Shopping et vie pratique (téléphonie, laveries, change, santé, voiture, cultes, impression, logement) ; Côte d'Ivoire ville par ville |

## Modèle de données à construire

Brouillon : `../sql/brouillon_carnets_partenaires.sql` (non numéroté, non appliqué).

- `content_partners` : le partenaire (nom affiché, contact, date et référence de l'accord, part des revenus, compte de connexion). Un carnet payant n'est publiable que si l'accord est daté.
- `explore_collections` gagne : `author_kind` (rédaction, équipe, partenaire), `author_label` (« La sélection Numeric Products »), `partner_id`, `access` (gratuit ou payant), `price_xof`, `preview_items` (adresses visibles gratuitement, 1 par défaut).
- `collection_unlocks` : un déblocage par spawter et par carnet, rattaché à une demande de paiement.
- `payment_requests.plan` : ajouter `carnet`. Le déblocage passe par l'approbation staff, comme les autres paiements manuels, tant que CinetPay n'est pas branché.
- Lecture : les `preview_items` premières entrées d'un carnet payant sont publiques ; les suivantes seulement pour un spawter qui l'a débloqué, ou pour l'équipe.
- Compte partenaire : à raccorder à l'espace « SPAWT Pro » s'il porte les comptes partenaires (branche `claude/pro-connexion`, fusionnée dans `main` par la PR #31) ; sinon un spawter lié à `content_partners.owner_spawter_id`.

## Import de la couche publique

1. Le tableur source est reçu ; le PDF n'est plus nécessaire (`../outils/extraire_texte_pdf.js` reste pour mémoire).
2. Générer l'import avec `../outils/numeric_products_import.py`, ou reprendre `np_research_records.sql` sur le Drive privé.
3. Charger en `research_records` (0075) avec la source « Numeric Products, On sort où ?, 1re éd. » et la date du relevé, puis rapprocher des 155 fiches existantes avant de créer des brouillons (0076 autorise GPS et prix inconnus en brouillon).
4. Publier une fiche seulement après vérification SPAWT (règle de la cohorte : date et source obligatoires).

## Ce qui reste

1. **Compte et carnets** : numéroter et appliquer `../sql/brouillon_carnets_partenaires.sql` après lecture de `schema_migrations`, puis créer le partenaire et ses carnets à partir des références `np_selection`.
2. **Paiement** : décision 14 validée le 16 décembre ; le déblocage par consultation est en construction. Les carnets payants restent en brouillon d'ici là.
3. **Décision 15** (carnets signés) à arbitrer.
4. Garder une trace écrite du partage des revenus avec Numeric Products.

## Questions à poser à Numeric Products

- Quel prix par carnet, ou un forfait pour tout le guide ? Quelle part pour eux ?
- Quelles rubriques veulent-ils vendre en premier pendant les fêtes ?
- Acceptent-ils que les faits publics (adresse, horaires, prix) restent gratuits dans SPAWT avec la mention de leur source ?
- Qui met à jour, et à quelle fréquence (le guide annonce des mises à jour) ?
