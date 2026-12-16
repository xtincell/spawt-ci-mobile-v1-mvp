# Numeric Products · « On sort où ? » — analyse et intégration

> Statut au 16 décembre 2026 : **analysé, rien d'importé ni de publié.** Bloqué par l'accord écrit (voir plus bas).
> Le PDF n'est pas versé dans ce dépôt : c'est une copie sous licence personnelle.

## Le document

- « Pack de +300 sorties en Côte d'Ivoire en fonction de ton envie et de ton budget », première édition, 2026, format A5 numérique, 375 pages.
- Informations relevées en **novembre 2026** à partir des sites officiels des lieux, de la liste du ministère du Tourisme, de guides et des réseaux sociaux des établissements (avertissement page 4 du guide).
- Copie reçue : achetée le 15 décembre 2026 sur Chariow au nom de Stéphanie, filigranée à son adresse sur chaque page. Licence : usage personnel ; revente, redistribution et usage commercial interdits sans autorisation écrite de Numeric Products.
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

1. Préférer le tableur source de Numeric Products (CSV ou Google Sheets) : l'extraction du PDF mélange les colonnes de la mise en page (titres, encadrés « Infos pratiques » et filigrane entrelacés).
2. À défaut : `../outils/extraire_texte_pdf.js` (PDFKit, macOS) donne le texte brut ; une extraction par blocs positionnés (PyMuPDF `page.get_text("dict")`) est nécessaire pour séparer proprement les champs. Retirer les lignes de filigrane (adresse de l'acheteur, ID de commande).
3. Charger en `research_records` (0075) avec la source « Numeric Products, On sort où ?, 1re éd. » et la date du relevé, puis rapprocher des 155 fiches existantes avant de créer des brouillons (0076 autorise GPS et prix inconnus en brouillon).
4. Publier une fiche seulement après vérification SPAWT (règle de la cohorte : date et source obligatoires).

## Blocages

1. **Accord écrit** de Numeric Products : fourniture des données, vente de leurs carnets dans SPAWT, partage des revenus, mention de la source sur les fiches. Sans lui, rien n'est importé.
2. **Décision 14** (sélections payantes) et **décision 15** (carnets signés) à arbitrer.
3. **Accès à la base de production** et état réel des migrations (voir le README).

## Questions à poser à Numeric Products

- Peuvent-ils fournir leur base (tableur) avec, pour chaque lieu, la date du relevé ?
- Quel prix par carnet, ou un forfait pour tout le guide ? Quelle part pour eux ?
- Quelles rubriques veulent-ils vendre en premier pendant les fêtes ?
- Acceptent-ils que les faits publics (adresse, horaires, prix) restent gratuits dans SPAWT avec la mention de leur source ?
- Qui met à jour, et à quelle fréquence (le guide annonce des mises à jour) ?
