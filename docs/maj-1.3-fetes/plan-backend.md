# Backend SPAWT · Schéma, publication et exploitation

Révisé le 16 décembre 2026. SPAWT utilise Supabase auto-hébergé dans Coolify, derrière `api.spawt.online`. Le guide de bascule historique documente l’origine de cette architecture. Les confirmations de production viennent du registre de la base. [Guide Coolify](../../MIGRATION_COOLIFY.md) · [Migrations](../../supabase/migrations).

## État du schéma

- Sur `release/1.2.0`, le dernier fichier est `0109_numero_a_verifier`. L’utilisateur confirme `0108_admin_mobile` et `0109_numero_a_verifier` appliquées, 106 entrées au total et `0090` absent. Conserver les numéros. Pour une base neuve, reprendre les SQL d’origine de 0108 et leur retour arrière depuis la branche Admin. Sur une base existante, vérifier le registre puis les objets avant toute opération. [Référence 0108](https://github.com/xtincell/spawt-ci-mobile-v1-mvp/blob/claude/admin-mobile/supabase/migrations/0108_admin_mobile.sql).
- Le travail local `b6b76de` prépare `0110_fetes_abidjan`, son retour arrière et ses tests. Relever le registre à nouveau au moment d’appliquer, vérifier la compatibilité avec 0108, répéter sur une copie et conserver la preuve de restauration. Les quatre scopes démarrent avec `vacances-abidjan` éteint.
- Le schéma de carnets partenaires existe hors registre. Comparer colonnes, contraintes, policies, GRANT et déclencheurs réels au contrat attendu. Écrire une migration de réconciliation qui atteste le schéma compatible et ajoute seulement ce qui manque, avec tests sur base neuve et base déjà équipée. Réserver les scripts de données et de retour arrière à l’espace privé. [Procédure carnets](partenaires/numeric-products.md).

## Contrat commun des sorties

- `place_events` porte l’événement, le lieu, les dates/heures et le statut. Garder les notions de publication et de mise en avant distinctes. Un agenda peut montrer un événement publié avec une mention explicite si un détail reste inconnu. Une mise en avant exige confirmation, photo utilisable, lieu publié, tarif public (zéro pour gratuit) et vérification datant de moins de sept jours. Évaluer la fraîcheur à la lecture, y compris pour la Une et les boosts. Les transitions d’état passent par l’Admin et sont journalisées.
- Envies conserve l’événement. Le Programme conserve le jour ou l’occurrence choisi pour un événement en plusieurs jours. Les propositions d’événement du Crew, le résultat et le lien partagé conservent cette identité et la date, y compris quand deux sorties ont le même lieu. Garder la compatibilité des listes et votes existants centrés sur les lieux et plats. Le Crew actuel ne propose que des lieux. Jusqu’au raccordement, présenter ce geste comme un choix de lieu et réserver le choix d’une sortie datée au parcours qualifié.
- Les listes publiques réutilisent `public_outing_list` et `public-share`. Contrôler le statut réel et l’accès à chaque lecture. Une liste révoquée répond 404, une panne répond 503, les événements annulés se signalent avec leur statut et perdent leurs actions de réservation. Préserver les Envies et les archives lors d’une désactivation.
- Compter les intentions dans le flux existant `outing_intent_events`, en utilisant des écritures idempotentes. Le flux local de sauvegarde d’événement doit encore y être raccordé. Isoler les comptes internes et distinguer l’intérêt, l’inscription à un programme et le spawt vérifié. Le rapprochement par lieu seul ne constitue pas une attribution à un événement.

## Contrat des carnets payants

L’aperçu public comprend le titre, la photo, le nombre d’entrées et la première adresse. Les détails sélectionnés restent protégés côté serveur pour les clients actuels, anciens et web. La fiche factuelle du lieu reste gratuite. Vérifier la fuite éventuelle par requête directe des collections, entrées et projections. Un paiement approuvé produit atomiquement un déblocage pour le compte et le carnet, avec le prix figé et une référence au paiement. Le traitement réutilise le principe de rapprochement manuel et son audit, avec opération distincte des abonnements Gold. La validation d’un carnet ne doit créer aucun abonnement. Vérifier l’accord commercial, le tarif, les droits du partenaire et le rapprochement avant publication.

## Recette et rétablissement

Tester migrations et restauration, lecture anonyme, accès par compte, rôles équipe, doublons de mutation et de paiement, annulation, retrait de publication et compatibilité de la 1.2.0. Rejouer l’ouverture avec les flags actifs et éteints. En incident public, éteindre le flag et conserver les données. Le retour arrière SQL est réservé à un état compatible et sauvegardé. Une fois des listes ou des événements créés, préférer une migration corrective. [Plan directeur](plan-directeur.md).
