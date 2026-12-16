# SPAWT Bêta · Plan de validation et d’expérimentation

Révisé le 16 décembre 2026. Références relues : note Bêta 1, revue locale du 9 décembre (22 écrans), branche Bêta 2, maquette onboarding du 13 décembre et configurations de compilation. [Note Bêta 1](../../documentation/BETA_1_NOTE_DE_MISE_A_JOUR.md) · [Bêta 2](https://github.com/xtincell/spawt-ci-mobile-v1-mvp/tree/beta/2) · [Configuration Android](../../app/app.config.js).

## Versions et canaux

| Canal | Usage | Preuve disponible |
|---|---|---|
| Production, paquet `com.upgraders.spawt` | Mise à jour du public | 1.2.0 build 64. Google et onboarding V2 sont intégrés à la version. |
| Test fermé Play, même paquet | Recette Google, liens Android et notifications avec configuration compatible | Le 102 est un AAB de Bêta 2 à soumettre manuellement. Le 103 de Bêta 3 a été compilé en APK d’essai signé avec la clé d’importation. Un résultat de compilation ne prouve pas une diffusion Play. |
| APK indépendant, paquet `com.upgraders.spawt.beta` | Installation à côté de la production pour tester les écrans et les flags | Le profil retire Firebase et les liens du site. Utiliser une candidate du paquet principal pour les scénarios Google, notifications et liens. |

Épingler le commit, le canal, le paquet, le numéro, le certificat et le jeu de flags dans chaque résultat de recette. Un testeur qui a installé un build 102/103 du paquet principal ne reçoit pas automatiquement un build public de numéro inférieur. Vérifier les numéros et prévoir la sortie du canal puis une réinstallation si nécessaire. Le test de mise à jour du build public part d’une installation du 64.

## Fonctionnalités à qualifier

- **Bêta 1** — Palais, origine des axes, jauge de netteté, ADN, Matching V2, filtres d’ambiance et d’ouverture, fiche fraîche, avis structurés. Comparer Matching V2 au calcul de production. Garder la note de la Bande en premier, le pourcentage privé et visible au seuil de netteté existant. Tester les horaires inconnus, le manque de données, le trajet, puis la saisie et la reprise d’un avis hors ligne.
- **Bêta 2** — Bande, progression, duels et remontée de bugs. Vérifier le suivi jusqu’à la réponse Admin. Toute interaction sur la base publique a un effet réel. Réserver les tests d’écriture à des comptes et fiches dédiés dans l’environnement de recette.
- **Fêtes** — Reprendre la même révision de code que la candidate publique. Activer uniquement le périmètre Fêtes en recette, puis vérifier le paquet public en plus de la variante bêta. Couvrir Grâce, Dominic, Vanessa et Brice, le Tecno en 3G avec Stéphanie et le retour au compte existant après reconnexion.
- **Design** — Garder la carte verticale retenue, la grande photo, la note en tête, les billets du budget et la raison du Chat quand le Palais est net. Tester à 320 et 393 px, texte agrandi, et sans photo. Le cœur des plats, les vibrations et le passage de captions/overlines à 12 px restent des arbitrages de la revue graphique. Conserver le comportement actuel tant qu’ils restent ouverts.

## Passage en production

Remonter chaque résultat avec écran, scénario et build. Les deux fonctions déjà promues sont Google et onboarding V2. Qualifier les autres flags séparément et garder les expérimentations bêta hors du périmètre public du lot express. Les dates et critères de décision communs sont dans le [plan directeur](plan-directeur.md).
