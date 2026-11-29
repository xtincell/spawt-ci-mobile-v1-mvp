# SPAWT Android — dossier Google Play, build 54 (1.1.8)

28 novembre 2026. Tout ce qui suit est tiré de la passation, du dépôt `xtincell/spawt-ci-mobile-v1-mvp` (branche `codex/spawt-open-beta-54-no-guet`, commit `9779b89`) et des copies de travail locales. Je n'ai pas ouvert la Play Console.

## 1. Ce qui s'est passé

- Le build 54 part de la base « pilote » du 26 novembre au soir (`codex/pilote-abidjan-20261204`), plus le sélecteur de photos et 12 commits de conformité Play.
- Il est **en retard de 20 commits** sur `codex/recette-accueil-fiches-49` (accueil et fiches du 27 novembre).
- Deux branches de design n'existent **qu'en local**, jamais poussées : `codex/accueil-mobile-validation` (84 fichiers non enregistrés) et `codex/fiche-lieux-entete-compact` (9 fichiers).
- La maquette « Fiche v2 » (accueil et fiche redessinés, vocabulaire « la Bande ») n'est dans aucune branche de l'app : la 54 dit encore « la Meute » (13 fichiers) et contient encore des textes « Le Guet » (9 fichiers).
- La journée du 28 a servi à lever des blocages Play (Guet, identifiant publicitaire, statut professionnel), puis s'est perdue sur la recherche d'un appareil de test et sur un mauvais seuil d'âge. Rien n'a été envoyé à Google.

## 2. Pour envoyer aujourd'hui : le chemin le plus court

On envoie la **54 telle quelle** (elle est déjà importée et acceptée par Play). Intégrer le nouveau design demande un nouveau build, donc une nouvelle recette : ce sera la 55.

| # | Quoi | Qui | État |
|---|---|---|---|
| 1 | Tester sur un téléphone Android la connexion du compte examinateur dans la 54 (lien de test interne) | Alexandre | à faire, 5 min |
| 2 | Coller les instructions d'accès (§ 6) dans Play Console → Accès à l'application | Alexandre | texte prêt |
| 3 | Remplir Sécurité des données (§ 4) | Alexandre | réponses prêtes |
| 4 | Remplir Public cible : 13 ans et plus (§ 5) | Alexandre | réponses prêtes |
| 5 | Aligner CGU et politique de confidentialité du site sur 13 ans (2 lignes, § 5) | moi, avec ton accord pour pousser | repéré, non modifié |
| 6 | Suppression de compte : vérifier sur le serveur en service que la demande aboutit | à décider | **non vérifié, voir § 7** |
| 7 | Dans le lot à envoyer, laisser de côté la ligne « Production : ajouter Côte d'Ivoire » | Alexandre | à contrôler à l'écran |
| 8 | Envoyer **uniquement le Test ouvert** pour examen | Alexandre | — |

Ce qu'on ne maîtrise pas : le délai d'examen de Google (de quelques heures à plusieurs jours) et l'approbation de l'expéditeur de SMS chez Termii (« Pending Approval » au dernier contrôle). Tant que Termii n'a pas validé, une personne ordinaire en Côte d'Ivoire ne recevra pas son code : le lien public existerait, mais l'inscription échouerait.

## 3. Fiche du Store — textes à coller

**Description courte (77 caractères)**

```
Trouve le spot qui te ressemble à Abidjan. Ton Palais guide, la Meute valide.
```

**Description longue** — celle du dépôt, sans le Guet (retiré de la 54). À relire : les chiffres « 3 suggestions du jour » et « score de 50 à 99 % » viennent d'un document de juillet, je ne les ai pas revérifiés dans la 54.

```
Tu connais le moment. 20 h, le gbonhi demande « on mange où ? », et 45 minutes plus tard vous êtes encore en train de scroller. SPAWT tue ce moment-là.

SPAWT, c'est la carte du bon goût d'Abidjan. Pas un annuaire, pas un top 10 copié-collé : un Chat (félin, pas chatbot) qui apprend à te connaître et te souffle les spots faits pour TOI. Du maquis de quartier à la table qui se mérite, de Yopougon à Cocody.

TON PALAIS, TA BOUSSOLE
À l'inscription, 5 questions calibrent ton Palais : ton profil gustatif sur 5 axes. Chaque suggestion est matchée à TON Palais. Plus tu spawtes, plus il s'affine. L'app apprend ce que ta bouche aime — pas ce qu'un classement veut te vendre.

DÉCOUVRE TON ARCHÉTYPE
Pisteur, Bouche d'Or, Gardien du Maquis, Vent d'Ailleurs, Omnivore : ton Palais révèle qui tu es à table. Et il bouge avec toi.

UN SPAWT, C'EST UNE VISITE
Ici, pas d'avis fantômes écrits depuis un canapé à 10 000 km. Tu spawtes un lieu quand tu y es passé, et ta position, si tu l'actives, confirme la visite. Ton avis pèse selon ton stade — de Touriste à Djidji, jusqu'à Guide.

LA MEUTE A TOUJOURS UNE ADRESSE
La data vient de la communauté : la Meute. Des vraies bouches, des vrais spots, des photos prises sur place.

CE QUE TU TROUVES DANS L'APP
• Des suggestions choisies pour ton Palais
• Des fiches complètes : photos, menu, avis de la Meute, prix en F CFA, horaires, carte
• Tes modes de sortie : Manger, Découvrir, En groupe, En duo
• Tes favoris et ta collection de spawts
• Ta carte de spawter : stade, archétype, territoire

FAIT À ABIDJAN, POUR ABIDJAN
Prix en F CFA, communes d'Abidjan, vocabulaire de chez nous. Ta position ne sert qu'à valider tes spawts et à te proposer des lieux proches — seulement quand l'app est ouverte, seulement si tu le décides, jamais vendue, jamais donnée à des annonceurs. Suppression de compte depuis l'app.

Télécharge SPAWT. Arrête de chercher. Commence à trouver.
```

**Nouveautés (moins de 500 caractères)**

```
SPAWT arrive sur Google Play. 🐾

• Ton Palais calibré en 5 questions, et des suggestions choisies pour toi.
• Des fiches complètes : photos, menu, avis de la Meute, prix en F CFA, horaires.
• Tes favoris et ta carte de spawter.
• Connexion par SMS, suppression de compte depuis l'app, position jamais vendue.

Bienvenue dans la Meute.
```

**Autres champs** : catégorie « Cuisine et boissons » ; politique de confidentialité `https://spawt.online/legal/confidentialite` ; suppression de compte `https://spawt.online/legal/suppression-compte` ; application gratuite, sans achat intégré ; pays : Côte d'Ivoire.

**Vidéo** : Google n'en exige plus. La seule vidéo obligatoire était celle de la localisation en arrière-plan, liée au Guet, retiré de la 54. La vidéo promotionnelle de la fiche est facultative (lien YouTube).

**Captures d'écran** : je n'ai pas vérifié celles qui sont déjà dans la fiche. Format exigé : 2 à 8 images, de 320 à 3840 px, rapport au plus 2:1 (les captures natives en 1080 × 2340 dépassent ce rapport et doivent être rognées à 1080 × 2160).

## 4. Sécurité des données — réponses pour la 54

Générales : collecte de données **oui** ; chiffrement en transit **oui** ; suppression possible **oui** (dans l'app et sur la page web) ; audit indépendant **non**.

| Type de donnée | Collectée | Partagée | Facultative | Finalité |
|---|---|---|---|---|
| Numéro de téléphone | oui | non | non (c'est l'identifiant) | Fonctionnement, gestion du compte |
| Nom (pseudo) | oui | non | non | Fonctionnement, gestion du compte |
| Autres infos (date de naissance, commune, pays d'origine) | oui | non | selon le champ | Fonctionnement, personnalisation |
| Localisation précise | oui | non | oui | Fonctionnement |
| Localisation approximative | oui | non | oui | Fonctionnement |
| Photos | oui | non | oui | Fonctionnement |
| Autre contenu généré (avis, notes) | oui | non | oui | Fonctionnement |
| Interactions dans l'app | oui | non | non | Analyses |
| Historique de recherche dans l'app | oui | non | oui | Analyses |
| Journaux de plantage, diagnostics | oui | non | oui | Analyses |
| Identifiants de l'appareil (jeton de notification) | oui | non | oui | Fonctionnement |

Différences avec le document du dépôt (rédigé en juillet) : **pas de localisation en arrière-plan**, **pas d'identifiant publicitaire**. Rien en « traitement éphémère ». Les trois points marqués « à confirmer » dans le dépôt le restent : champs obligatoires de l'inscription, événements de recherche actifs, Sentry configuré ou non.

## 5. Public cible : 13 ans et plus

L'app refuse déjà les moins de 13 ans à l'inscription (`age-range.ts`, message « rendez-vous à tes 13 ans »). Trois textes se contredisent et doivent dire 13 :

- CGU du site : `src/pages/legal/CguPage.tsx`, ligne 51, « au moins 16 ans » ;
- politique de confidentialité du site : `src/pages/legal/ConfidentialitePage.tsx`, ligne 123, « 16 ans et plus » ;
- document interne `DATA_SAFETY_PRIVACY.md` : « app déclarée 18+ côté Play ».

Dans le formulaire : tranches 13-15, 16-17 et 18 ans et plus ; l'app n'est pas conçue pour attirer spécialement les enfants ; contenu généré par les utilisateurs, modéré, avec signalement. Les obligations propres aux 13-15 ans (consentement, publicité) n'ont pas été vérifiées par un juriste.

## 6. Accès à l'application — texte pour l'examinateur

À coller dans Play Console → Contenu de l'application → Accès à l'application. Les identifiants se saisissent dans les champs prévus, pas ici.

```
SPAWT requires sign-in with a phone number and a one-time SMS code.
A dedicated review account is provided: enter the phone number given in the "Username" field on the first screen, then enter the code given in the "Password" field. No SMS is sent for this account and the code does not expire.
After sign-in, a short onboarding (5 taste questions) leads to the home feed. Location permission is optional and only used while the app is open; the app can be reviewed without granting it.
Account deletion: Profile → Settings → Delete my account.
```

À vérifier avant de coller : le chemin exact de la suppression dans les menus de la 54, et que le compte examinateur ouvre bien les écrans (non vérifié dans la passation).

## 7. Ce qui peut faire refuser l'envoi

- **Suppression de compte.** La passation dit que la demande échoue sur le schéma source (elle tente de vider des champs obligatoires) et que le correctif n'est pas déployé. Google exige une suppression qui fonctionne, dans l'app et par le web. C'est le point le plus risqué.
- **Inscription publique par SMS.** Non vérifiée de bout en bout pour un numéro +225.
- **Compte examinateur.** Répond côté serveur, jamais essayé dans l'app.

## 8. Ce qui attend le build 55

Accueil et fiches du 27 novembre (20 commits), les deux branches locales non poussées, la maquette « Fiche v2 », le vocabulaire « la Bande », et le retrait des textes « Le Guet » encore présents dans l'app.
