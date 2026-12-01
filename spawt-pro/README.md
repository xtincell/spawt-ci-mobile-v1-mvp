# SPAWT Pro

Espace web privé de démonstration du restaurateur, développé à partir des écrans de référence validés dans le pitch SPAWT. React, Vite, CSS et icônes Lucide. En production, la connexion utilise Supabase Auth et les données de démonstration sont conservées dans le Postgres SPAWT, sous contrôle d’accès par propriétaire.

## Démarrer

```sh
cd spawt-pro
npm ci
npm run dev
```

Ouvrir http://127.0.0.1:5180. Le serveur écoute uniquement sur la machine locale.

```sh
npm test
npm run build
npm run preview
```

`npm run test:ui` teste les parcours en ligne dans Chrome via Playwright. Une entrée masquée demande un objet JSON avec les champs `email` et `password`; ces identifiants ne sont pas conservés. Chrome doit être installé. `SPAWT_PRO_URL`, `SPAWT_PRO_QA_DIR` et `SPAWT_PRO_BROWSER` permettent de choisir l’URL, le dossier des preuves et le canal de navigateur.

`npm run test:dashboard` vérifie l’accueil, les périodes, le survol du graphique, les liens vers les éditeurs, les profils et la synthèse, puis le rendu mobile. Par défaut, il utilise le serveur local ; définir `SPAWT_PRO_URL=https://pro.spawt.online` pour une recette authentifiée en lecture seule, avec la même saisie masquée.

## Les cinq rubriques

- **Dashboard** : accueil par défaut, spawts et personnes distinctes, proportion de visiteurs de retour, graphique quotidien sur 7/30 jours, expérience cuisine/cadre/service, goûts des auteurs, amélioration prioritaire et prochain programme. Chaque bloc ouvre la rubrique ou l’éditeur correspondant. La fiche reste accessible dans le menu et depuis la préparation de sortie.

- **Ma fiche** : coordonnées, goûts du lieu, photo locale, horaires, création / modification / retrait de plats et aperçu côté foodie.
- **Programmes & promos** : création, modification, duplication, brouillon, publication de démonstration, pause, archive et calendrier filtrable.
- **Retour des spawters** : synthèse calculée sur les notes de la période, recherche, filtres d’affinité et de retours détaillés, tri, export CSV, Palais et commentaires détaillés, réponse enregistrée dans l’espace privé.
- **Améliorer l’expérience** : actions reliées à leur retour d’origine, échéance, catégorie et suivi À faire / En cours / Terminé.

## En ligne et données

Version en ligne : https://pro.spawt.online. Authentification email / mot de passe par le compte SPAWT existant. Le mot de passe n’est ni présent dans le code ni conservé par l’application. Seule une clé anonyme publique est intégrée au build ; aucune clé de service n’est envoyée au navigateur.

Le Jardin, les personnes, leurs visites, réputations, badges, tarifs et programmes sont fictifs. La date de démonstration est le **4 novembre 2026**. Sept images du lieu, du service et des plats ont été générées avec image_gen ; leurs prompts sont conservés dans [docs/jardin-images.json](docs/jardin-images.json). `public/brand/thumb/` en garde des copies de 480 px (20 à 40 Ko au lieu de 200 à 500 Ko), lues par la console de l’équipe pour ses vignettes.

- Premier onglet : synthèse cuisine/cadre/service, thèmes et commentaires en contexte.
- Second onglet, également accessible depuis le bouton de la synthèse : profils pertinents, statuts Djidji / Guide, spécialités et badges. Les profils sont disposés sans classement, par ordre alphabétique ; le survol et le focus donnent un résumé.
- Les fiches, plats, programmes, réponses et actions se sauvegardent sur le serveur, avec contrôle de version pour éviter d’écraser une autre fenêtre.
- Les espaces privés utilisent une table dédiée `pro_workspaces`, distincte des tables contenant les vrais spawters et établissements. L’accès est limité au propriétaire par RLS ; aucune écriture directe n’est autorisée, les sauvegardes passent par une RPC qui revalide le compte et la version.
- Les publications du Jardin restent dans cet espace fictif et ne sont pas diffusées à l’application foodie.
- Sans configuration Supabase en développement, le mode local reste disponible avec stockage sur cet appareil.

Le contexte d’authentification est propre à SPAWT Pro. Une déconnexion locale à cette session évite de déconnecter le compte des autres applications SPAWT.

Le dashboard s’appuie sur des événements de spawt fictifs conservés dans `data.activity`, et sur les retours, actions et programmes de cet espace. Le script `node scripts/seed-dashboard.mjs <version-lue>` produit l’ajout SQL initial, uniquement pour le Jardin fictif existant et uniquement si cette version n’a pas changé et que l’activité est encore absente. Les décisions de conception et définitions des indicateurs sont dans [docs/dashboard.md](docs/dashboard.md).

## Déploiement

`deploy/schema.sql` crée les objets dédiés de démonstration, sans modifier les permissions des données existantes. `deploy/security.test.sql` teste l’isolation entre comptes, les écritures directes interdites, le format des données et les conflits de version, dans une transaction annulée.

`deploy/staff-read.sql` (**non appliqué en production**) ajoute deux fonctions en lecture seule pour la console de l’équipe : `staff_pro_workspaces()` (liste des espaces, sans leur contenu) et `staff_pro_workspace(id)` (un espace, tel que son propriétaire le voit). Chacune exige un membre actif de l’équipe via `current_staff()` (migration 0062 de l’app) et refuse tout autre compte. La table, ses droits et sa politique « propriétaire seul » ne changent pas ; aucune écriture n’est ouverte. À appliquer après `schema.sql` ; `deploy/staff-read.test.sql` teste refus, lecture et absence d’écriture dans une transaction annulée ; `deploy/staff-read.down.sql` retire les deux fonctions sans toucher aux données.

Après un build de production, `deploy/Dockerfile` sert uniquement `dist/` avec nginx non privilégié. Le conteneur en lecture seule rejoint le réseau de routage existant ; HTTPS est géré par Traefik. Le fichier `deploy/compose.yaml` utilise une image versionnée et un maximum de 128 Mo. Le routeur ne cible que `pro.spawt.online`. Les fichiers `.env*.local`, mots de passe et sessions de recette doivent rester exclus de Git, des archives et de l’image Docker.

Pour revenir à une version précédente de l’interface, relancer le compose avec le tag d’image précédent ; cela conserve les données. Les déploiements courants sont consignés dans les preuves de livraison.

## Écrans d’accès

L’ouverture, la connexion et le chargement de l’espace suivent le gabarit de la console de l’équipe (`src/Access.jsx`) : panneau crème avec le logo officiel et Moka, contenu aligné à gauche, bandeau au-dessus du contenu sous 900 px. Moka change de pose selon l’état (accueil, erreur, chargement). La logique de connexion reste dans `src/ConnectedApp.jsx`, inchangée. Pro n’a ni mot de passe oublié ni réinitialisation.

## Références

Les [références de conception](docs/design.md) réunissent les écrans SPAWT validés et les exemples Mobbin consultés. La connexion suit la [documentation Supabase Auth](https://supabase.com/docs/reference/javascript/auth-signinwithpassword) ; l’isolation suit les [politiques RLS](https://supabase.com/docs/guides/database/postgres/row-level-security).
