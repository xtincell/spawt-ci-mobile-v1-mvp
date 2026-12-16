# SPAWT.online · Distribution et partage

Révisé le 16 décembre 2026. Le site public redirige `/downloads/spawt-latest.apk` vers `/downloads/spawt-1.2.0-build64.apk`. Nom et taille reçus correspondent à la configuration du site (63 162 781 octets). L’empreinte complète du fichier servi reste à vérifier. [Téléchargement public](https://spawt.online/downloads/spawt-latest.apk) · [Configuration build 64](https://github.com/xtincell/project_spawt_mobile_ci/blob/claude/site-apk-64/scripts/android-release.json).

## Distribution Android

Prendre la vitrine du dépôt `xtincell/project_spawt_mobile_ci`, à partir de la révision qui sert le build 64. Les anciens manifestes GitHub et modes d’emploi de téléchargement décrivent d’autres circuits. Le Dockerfile actuel utilise `scripts/android-release.json`, son historique et `fetch-android.mjs` pour vérifier les binaires et générer les routes nginx. [Procédure et code de la vitrine](https://github.com/xtincell/project_spawt_mobile_ci/tree/claude/site-apk-64).

1. À la cible du 19 décembre, qualifier l’APK ARM signé du paquet public et sa mise à jour depuis le 64. Reporter ensemble commit source, version, numéro, URL, taille et SHA-256 dans le manifeste, et conserver le build 64 dans l’historique. Déployer le site après réception du binaire. Traiter Play dans son propre circuit, après l’APK direct pour ce lot.
2. Vérifier en public les deux boutons, la redirection, le fichier servi et son empreinte, et tester l’installation sur un téléphone Android. Pour Play, noter séparément le canal, le numéro et le statut réellement accessible. Garder l’image précédente du site comme repli.
3. Pour l’annonce des Fêtes, préparer une page web de repli et un point d’entrée stable. Publier uniquement le contenu revu par l’équipe. Actualiser ses statuts depuis les données publiques ou indiquer la date de sa dernière vérification. Une maquette de travail peut montrer des exemples, à conserver hors de l’annonce publique.

## Partage et conversion

- **Express** — garder `/liste/:token` et `/lieu/:id`. Pour les listes saisonnières, le renderer reconnaît titre et date de l’événement, affiche son statut et conserve photo et lieu. Rendre le lien lisible dans WhatsApp et dans un navigateur sans compte. Ouvrir la même liste dans SPAWT, avec accès à l’installation si nécessaire.
- **Lot 2** — enrichir la fiche publique avec photo, trace publiable et informations pratiques. Ajouter un lien de sortie quand l’app et le site savent transmettre la même identité et occurrence. Réutiliser la fonction Edge `public-share`, les routes du site et les pages de partage existantes. Un vote invité éventuel dispose d’une décision et d’une recette dédiées. La page partagée reste consultable sans compte. [Fonction de partage](../../supabase/functions/public-share).
- **Recette** — vérifier OG sur WhatsApp, navigateur avec/sans app, révocation, brouillon non visible, 404 et 503, dates d’Abidjan et contenu long sur petit écran. Vérifier les pages légales, l’étiquette « Sponsorisé » si un jour elle apparaît sur une page autorisée, et l’absence de pourcentage privé par le lien de partage. [Jalons](plan-directeur.md).
