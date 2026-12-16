# SPAWT Admin · Plan web et Android

Révisé le 16 décembre 2026 à partir du plan mobile du 13 décembre, de la console de `release/1.2.0` et du code Android 0.1.3. [Application Android et distribution](https://github.com/xtincell/spawt-ci-mobile-v1-mvp/tree/claude/admin-mobile/spawt-admin-mobile) · [Console web](../../spawt-admin).

## État et fonctions propres à chaque interface

| Domaine | Console web | Android équipe |
|---|---|---|
| Accueil et files | Pilotage, historique et indicateurs détaillés | Tableau de bord, urgences du jour et ouverture directe de la file |
| Communauté | Avis et photos, modération, contributions, aptitudes des Spawters, suivi des retours | Trois onglets, cloche, avis et photos, bugs/retours, changements, propositions, lieux proposés, Spawters et ADN en série |
| Activité des lieux | Fiches, menus, comptes et espaces Pro, revendications, tarifs et paiements | Fiches, logos/photos, revendications, comptes Pro et paiements Gold selon le rôle |
| Fêtes | Saisie, rapprochement, vérification et programmation éditoriale. Le formulaire existe dans les travaux locaux 1.3. | Après l’express, proposer consultation, correction rapide et annulation d’un événement. Vérifier les droits avant d’ouvrir une action. |
| Notifications | Pilotage et historique des actions de l’équipe | Préférences par type et envoi d’essai. Titre seul sur écran verrouillé. Tester chaque lien vers la bonne file. |

Les **avis signalés** relèvent de la modération des avis. Les **bugs et retours** passent par `app_feedback`. Les **changements de fiche** passent par `place_freshness_reports` et son RPC de traitement, déjà utilisé sur Android. Raccorder cette dernière file au web sans mélanger ses compteurs avec les avis signalés. Garder le compteur ADN et les chiffres d’activité dans le tableau de bord, avec une source partagée et sans notification pour les simples variations d’activité.

## Livraison

1. **Express** — utiliser la console web déjà prévue. Préparer la file de vérification, les Unes signées, les droits de publication et le retrait rapide. Rédaction et qualité vérifient date, lieu, photo, source, prix et statut. Le personnel autorisé publie. Ne pas bloquer l’express sur la parité Android.
2. **Android équipe** — qualifier le paquet `com.upgraders.spawt.admin`, le build signé 0.1.3, Google et le secours e-mail/mot de passe. La migration `0108_admin_mobile` est confirmée en production par le contrôle de l’utilisateur. La réception réelle d’un push et la remise de l’APK équipe restent à établir. Installer à côté du public sur un téléphone de l’équipe.
3. **Après l’express** — publier/annuler depuis une seule règle serveur. Ajouter l’inventaire de campagnes, leurs rapports agrégés et le suivi des brouillons partenaires quand les règles de paiement sont prêtes. Conserver le rapprochement et les décisions financières dans la console.

## Recette

Tester un compte hors équipe, un opérateur, un membre de modération et un admin. Le serveur décide via les policies et RPC existantes, y compris si l’interface est contournée. Vérifier motifs, journal, compteurs, séparation des jetons d’équipe et rappel du bon dossier depuis un push. Couvrir la fraîcheur d’un événement, le conflit de programmation d’une Une et la disparition d’une mise en avant après annulation. [Contrats serveur](plan-backend.md) · [Jalons](plan-directeur.md).
