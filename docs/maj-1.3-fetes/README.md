# SPAWT 1.3 · Fêtes, mini calendrier, agenda et partenaires — passation

> État au **16 décembre 2026, après l'import Numeric Products**. Ce fichier sert à reprendre le travail sans réinspecter ce qui a déjà été vu.
> Source de vérité du plan : le document Claude Docs « SPAWT 1.3 · Plan d'intégration fêtes, calendrier et agenda »
> (https://claude.ai/artifact/1WnqEfw9TU6TSLWb7pkZck, accès réservé à Alexandre). `plan-integration.md` en est une copie datée (rev 137) : c'est elle qu'un agent lit.

## Pour l'agent qui reprend (Codex, Claude ou autre)

1. Lire `CLAUDE.md` à la racine du dépôt : vocabulaire interdit (`lint:vocab`), couleurs et polices seulement via `app/src/theme/tokens.ts`, migrations numérotées avec leur `.down.sql` et des tests, « triple gate » vert avant tout commit.
2. **Partir de `release/1.2.0`** pour tout code : c'est SPAWT 1.2.0 (build 64), en production. `main` a 225 commits de retard. Cette branche-ci est posée sur `release/1.2.0` et n'ajoute que de la documentation.
3. **Migrations** : `release/1.2.0` va jusqu'à 0109 et n'a pas de 0108 ; `main` s'arrête à 0089. Le numéro 0108 est pris par un brouillon non appliqué (notifications de l'équipe, retiré de `main` le 14 décembre) : ne pas le réutiliser. Le prochain numéro est probablement 0110. Le faire confirmer en production avant de numéroter :
   `psql -U supabase_admin -d postgres -At -c "SELECT version FROM public.schema_migrations WHERE version >= '0085' ORDER BY version;"`
   (les versions sont stockées sous le nom du fichier sans `.sql`, par exemple `0109_numero_a_verifier`).
4. **Données partenaires** : jamais dans ce dépôt, qui est public. Elles sont en base (`research_records`, `source_id = 'numeric_products_on_sort_ou_2026'`) et dans le dossier Drive privé.
5. **Ce qu'un agent ne fait pas seul** : écrire en production (accès à demander à Alexandre), arbitrer les décisions « À valider » du plan, relever les bûches.
6. L'audit du triple positionnement a été fait sur `main`, puis vérifié sur `release/1.2.0` : les poids du score (`app/src/lib/matching.ts`, Palais à 15 %) et le calcul de la Une (`app/src/lib/home-editorial.ts`) y sont identiques.

## Ce qu'il y a dans ce dossier

| Chemin | Contenu |
|---|---|
| `plan-integration.md` | Le plan complet : boucle, personas, encouragement, règles UX, écrans, flow, trous d'UX, modèle économique, publicité, triple positionnement, partenaires, lots, mesure, 15 décisions |
| `maquette/` | Planche v3.1 « Redesign challenge : les fêtes de Grâce, avant et après » (5 écrans cliquables, avant annoté, lois appliquées, tests, spec) |
| `maquette/avant/` | La v2 (`v2.html`) et ses captures, utilisées comme « avant » |
| `partenaires/numeric-products.md` | Analyse du guide Numeric Products, modèle de données, blocages |
| `partenaires/buches-stephanie.md` | La sélection gratuite des bûches de Noël de Stéphanie |
| `sql/` | Brouillons SQL **non numérotés, non appliqués** (carnets signés et payants, sélection bûches) |
| `outils/numeric_products_import.py` | Normalise le tableur de Numeric Products et génère l'import `research_records` (sans dépendance) |
| `outils/extraire_texte_pdf.js` | Extraction du texte d'un PDF avec PDFKit (macOS, sans dépendance) |

**Ce dépôt est public.** Les données des partenaires n'y vont jamais : elles sont dans le dossier Drive privé « SPAWT 1.3 — Partenaires (privé) » (https://drive.google.com/drive/folders/19mw211-LQfwdhyWQo3qgqKYZRraXai5z) : tableur source, `np_normalise.json`, `np_research_records.sql` et son `.down.sql`.

Lancer la maquette (les polices exigent http, pas `file://`) :

```bash
python3 -m http.server 8765 --directory docs/maj-1.3-fetes/maquette
```

La maquette est aussi publiée en artefact privé (lien réservé à Alexandre) : https://claude.ai/artifact/YWkUvUw7CdQS9kyt2Qhp57

## Ce qui est fait

1. Maquette v1 de la tuile « Fêtes à Abidjan », du mini calendrier et de l'agenda, à partir de la maquette « Mes vacances à Abidjan » (64 sorties réelles, `maquette/assets/data.js`).
2. v2 : l'image domine, type d'événement identifiable, prix d'entrée le plus bas, lien vers la fiche SPAWT.
3. v3 : « UI Redesign Challenge » avant/après, 12 lois (Hick, Fitts, Miller, Jakob, Tesler, Von Restorff, proximité, figure/fond, gradient d'objectif, Zeigarnik, pic-fin, divulgation progressive).
4. Plan d'intégration (Claude Docs), réaligné sur la documentation de la cohorte Catalyse (Drive spawt.ci, 22 octobre 2026) : Grâce cible primaire, Betsy et Ange en mode Pro, Koffi le lieu qui paie, promesse « Sors sans mauvaise surprise ».
5. Modèles publicitaires : boost d'événement « Sponsorisé », visibilité contextuelle, champs pour Google Ad Manager, zones sans publicité.
6. Audit du triple positionnement (média critique, communauté, Palais) dans le code de `main`.
7. v3.1 de la planche : Grâce au centre, budget renvoyé au mode Pro, prix « dès … » vérifié et daté, les trois piliers sur la fiche, un emplacement « Sponsorisé » par jour dans le calendrier.
8. Partenaires : tableur source de Numeric Products reçu et traité (181 fiches, 141 dans le périmètre, 610 lignes d'import prêtes sur le Drive privé) ; sélection bûches de Stéphanie cadrée, relevé Glovo partiel.
9. **Import Numeric Products fait en production** : 181 fiches publiques, 181 sélections et 248 adresses dans `research_records`, toutes en attente de relecture ; rien n'est publié. La tâche temporaire et le fichier déposé sur le serveur pour l'import sont supprimés. Compte rendu : 610 lignes ajoutées sans erreur. Restent : le compte Numeric Products, leurs carnets payants, la sélection des bûches.

## Règles à ne pas casser

- **Personas (cohorte v6.2, 21-22 octobre)** : Grâce, la Suiveuse, est la cible primaire et gratuite ; Dominic, Vanessa et Brice sont ses facettes. Betsy et Ange sont les Éclaireurs (mode Pro, gratuit aussi). Koffi est le lieu qui paie. Aucun âge, revenu ou métier inventé.
- **Philosophie** : désirer → être encouragé → aller essayer → partager. Donner envie est le socle, rassurer est la promesse.
- **Argent** : les spawters ne paient jamais SPAWT. Les lieux paient (Gold lieu 60 000 F TTC par mois, missions à la visite vérifiée, visibilité « Sponsorisé »). Exception proposée, à valider (décision 14) : la sélection payante d'un partenaire, avec aperçu gratuit et couche publique gratuite.
- **Publicité** : toujours étiquetée « Sponsorisé », un emplacement au plus par écran, jamais en tête, jamais dans la note, les traces, les verdicts, le score du Palais ni la Une. Zones sans publicité : composer, programme, vote du Crew, après la sortie, Wrapped, photo de la tuile.
- **Triple positionnement** : média critique (le regard de SPAWT, signé et daté), communauté (la bande, note pondérée par stade), Palais (« la recommandation suit ton Palais, jamais qui paie le plus »). Chaque carnet est signé par son auteur.
- **Données** : rien d'inventé. Les valeurs d'exemple de la maquette sont déclarées dans son pied de page.
- **Vocabulaire du code** (`lint:vocab`) : jamais « restaurant », « check-in », « user »… dans `app/`.

## Décisions

15 décisions dans le plan : 4 validées (2 mode Pro gratuit, 3 Wrapped ouvert à tous, 5 publicité native, 14 sélections payantes des partenaires), 11 à arbitrer par Alexandre (1, 4, 6–13, 15). Les nouvelles :
12 chip « % pour toi », 13 Une de saison signée par la rédaction, 14 sélections payantes des partenaires, 15 carnets signés hors rédaction.

## Ce qui bloque, et qui le débloque

| Blocage | Pourquoi | Qui |
|---|---|---|
| Accès en écriture à la base de production | Import fait le 16 décembre. Pour la suite : Supabase auto-hébergé sur le VPS (Coolify, `api.spawt.online`), via le terminal du conteneur `supabase-db` ou `supabase/migrator/migrate-http.mjs` ; la clé de service n'est sur aucun fichier du poste qui a produit ce dossier | Alexandre |
| Numérotation des migrations | `release/1.2.0` (production) va jusqu'à 0109, sans 0108 (brouillon non appliqué, à ne pas réutiliser) ; `main` s'arrête à 0089. Faire confirmer le dernier numéro appliqué par `supabase_admin` avant de numéroter les brouillons de `sql/` | Alexandre (accès), puis l'agent |
| Paiement côté spawter | Décision 14 validée : le déblocage par consultation est en construction pour Numeric Products. CinetPay n'est pas branché ; seules les demandes manuelles (`payment_requests`, 0063) existent | Équipe produit |
| Infos des bûches | Nom, taille et prix de chaque bûche (Glovo a bloqué le relevé automatisé), orthographe « Nael Taan » / « Nael Tan ». DGDP = Des Gâteaux et du Pain | Stéphanie |

## Prochaines actions, dans l'ordre

1. Alexandre arbitre les décisions 1, 4, 12, 13 et 15 (celles qui touchent le lot express et les partenaires).
2. Relire les 610 références Numeric Products (`research_records`, `source_id = 'numeric_products_on_sort_ou_2026'`, en attente) : rapprocher des fiches existantes, puis créer les brouillons avec la source et la date du relevé ; ne publier qu'après vérification.
4. Appliquer le brouillon `sql/brouillon_carnets_partenaires.sql` (numéroté, avec son `.down.sql` et des tests dans `supabase/tests/`), créer le partenaire et ses carnets payants.
5. Créer ou vérifier les cinq fiches pâtisseries, puis jouer `sql/brouillon_selection_buches_stephanie.sql`.
6. Lot express du 20 décembre : voir la section « Lots de livraison » du plan.

## Sources consultées

- Drive spawt.ci, dossier « Programme Catalyse — Livrables, études et preuves » : Dossier cohorte v6.2 (`1bZXGTGGjgOnyjXZ8MCy9BivJBx2YFG1hOrtuMYj7G0U`), Personas v3.2 (`1bQ4rPQH7KfwwOmy5EsOehJouW23cDlUNy6DrFFZBnuE`), Lean Canvas v5.2 (`1XkpV-F41_8P-2YmSnJMGbFcFpmcqGL7jbeM-85eM9To`), Proposition de valeur v3.1 (`1qlq4Gwr_p3_XD7pasMx-NZT-M8Q0ABzxkDRrOK3eGss`), ADVE du 22 octobre (`1GR1MWWBU71l-DhtlEju8amuTJ14h6Fw6iKNKkkPaL5Q`), revue pré-lancement du 4 décembre (`1PEs4p-G-pfzotPPSFBX0DcZDhTGHUQWgYTGa3vnX1x0`).
- La Fusée, stratégie `spawt-strategy-001` « SPAWT — La carte du bon goût » : positionnement, promesse maître, mantras.
- Code de `main` : `app/src/lib/matching.ts`, `weighted-rating.ts`, `home-editorial.ts`, `app/src/components/place/PlaceEditorial.tsx`, `app/app/place/[id]/index.tsx`, migrations 0045, 0049, 0050, 0063, 0075, 0076, 0084, 0086.
