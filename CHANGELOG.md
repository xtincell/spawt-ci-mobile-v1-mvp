## 2026-12-17 — Accueil de SPAWT Bêta

- Quatre modes tiennent sur une rangée. Ton gbonhi regroupe les actions entre amis. La Bande conserve le fil social et la Carte son onglet.
- Les événements suivent le carrousel des trois suggestions et les fiches s’ouvrent depuis leur bouton.
- Rapide utilise les lieux ouverts, le carnet duo et les filtres de recherche. Le temps de service se calcule sur les visites vérifiées. La migration 0111 est appliquée.

## 2026-12-16 — Recette du partage et des mises en avant Fêtes

- La date choisie dans Envies arrive dans les listes partagées sur Android et sur SPAWT.online, avec statut et avis de modification.
- La tuile et la Une utilisent la date de validité calculée par le serveur. Les événements classiques restent disponibles sur les versions antérieures.
- 0110 et le rendu web ont été vérifiés sur données de recette. Migration cible, données validées et réception de l’APK restent à faire.

## 2026-12-16 — Préparation de Fêtes à Abidjan

- Accueil saisonnier sous le drapeau vacances-abidjan, calendrier et liste filtrés, fiche avec prix, source et date de vérification.
- Une du jour signée dans la console, sorties gardées dans Envies et partage des listes via le parcours existant.
- Les carnets gratuits affichent leur signature. Les choix du Chat restent réservés à la rédaction.
- Migration 0110 et retour arrière préparés. Drapeau éteint par défaut, sortie de production en attente de la recette des données et de la recette Android.

## 2026-10-30 — Raccordements du build 42 (candidat)

- Accès B2C gratuit conformément au référentiel v2 : cinq axes existants ouverts, retraits des interceptions Gold et des cartes masquées.
- Compteur public des lieux distincts raccordé aux visites explicites ; favoris, amorçage, annulations et passages passifs séparés.
- Signaux réels du lieu transmis à l'avis ; Palais et avis enregistrés dans la file durable existante, avec reprise et isolation par compte.
- Retour de la vérification de présence relu depuis le serveur, puis répercuté dans l'historique et la progression.
- Fraîcheur du classement raccordée à la dernière visite vérifiée (0091), sans changer la formule ni ses poids.
- Guet : activation serveur demandée le 30 octobre ; transitions du drapeau, des permissions et du compte raccordées. Son activation en production et la réception physique restent à constater.
- Version native 42 ; reprise de la lignée et de la signature du build 41. Aucun changement de design.

## 2026-10-22 — Envies de sortie (candidat 41, non déployé)

- Plats sourcés, envies de lieux/plats, listes par occasion et partage révocable ; reprise hors ligne et séparation des comptes.
- Accueil hybride, recherche de plats et accompagnements, choix avec la bande, métriques serveur et suivi des retours.
- Panel Menus/Envies/Guet, pages web de partage, liens Android vérifiés par domaine, diagnostics étendus.
- Guet corrigé : proximité distincte d’une visite, vérification serveur explicite, plafonds et coordonnées validées ; interrupteur public fermé jusqu’à réception physique.
- Migrations 0086–0089 et nouveau contrôle bloquant de publication Android. Voir `documentation/ENVIES_SORTIES_2026-10-22.md` pour les preuves et la réception restante.

## 2026-10-19 — Isolation des brouillons (build 40)

- Brouillons de retours et de contributions isolés dès le changement de compte, avant l’exécution des effets React. Les lectures tardives et mises à jour de l’ancien compte sont ignorées.
- Régression contrôlée : changement de compte pendant la lecture, persistance et callback tardif. Build 39 annulé avant publication pour intégrer cette correction.

## 2026-10-19 — Contributions modérées aux lieux (build 39)

- Menu photographié et budget proposé, relevé GPS ponctuel : preuves privées, brouillon conservé et accusé serveur.
- Panel Contributions : comparaison, validation ou refus motivé, récompense Paws unique et barème administrable avec historique.
- Mise à jour publique et récompense atomiques ; modification concurrente détectée, aucun spawt ni avis fabriqué.
- Menus validés lisibles dans l’app via des liens temporaires ; migration 0085 et tests des permissions, doublons, quotas et suppression de compte.
- Build 38 compilé comme étape intermédiaire ; livraison finale portée au build 39 pour intégrer ce circuit.

## 2026-10-19 — Catalogue public et exploration personnelle (build 38)

- Carnets publiés lisibles aussi sans connexion ; les brouillons restent réservés au staff (migration 0084).
- Publication indépendante d’une visite ou d’une note : GPS et prix inconnus acceptés, affichés comme à préciser ; aucun point fictif sur la carte.
- Carte et liste : Tous les lieux / À explorer / Mes spawts selon les seuls spawts confirmés du compte.
- 145 fiches documentaires rendues publiques après sauvegarde et vérifications ; 155 fiches au total, 111 localisées, 44 en liste. Aucun avis ni note ajouté.
- Build 37 intermédiaire arrêté avant livraison pour intégrer cette demande. La recette finale exige aussi le catalogue complet, une fiche non notée et l’exploration personnelle.

## 2026-10-19 — Accueil, lectures Android et retours privés (intégrés au build 38)

- « Choisir vite », titres gras et sous-textes légers rapprochés, largeur adaptée au texte.
- Trois usages incompatibles de `AbortSignal.timeout` remplacés : actualités, révision des contenus et activité de l’app.
- Aide et retours : cinq lectures vérifiables, partage du contrôle, brouillon conservé, accusé serveur et réponses privées de l’équipe.
- Migration 0082 : retours privés avec droits par auteur, tri du staff, idempotence et limite de débit.
- La livraison exigera une recette native connectée aux données réelles, en plus de l’ouverture.

## 2026-10-19 — Finalisation des tarifs, préparation Android 36

- Prix Gold codé en dur retiré des cartes verrouillées : l’app décrit l’accès Gold sans annoncer un montant qui peut changer depuis la console.
- Build 36 préparé sur la lignée du build 35 avec Firebase ; compilation et publication encore à recevoir.

## 2026-10-19 — Finalisation des tarifs et du paiement

- Reprise des PR 17/18 et de la PR 12 de la vitrine ; le prix Gold lieu est bien **60 000 F TTC**, administrable et figé à l'ouverture du paiement.
- Migration 0080 : rétablit 23 actions de journalisation du panel retirées par d'anciens CHECK SQL, sans effacer l'historique.
- Migration 0081 : confirmation prestataire réservée au serveur, montant/devise exacts, abonnement + rôle lieu + facture atomiques, répétitions sans double facture.
- Tests Deno typés (92), schéma PostgreSQL isolé complet, essais de permissions et retour arrière 0079–0081 ; workflow GitHub dédié.
- Build 36 : retrait d'un prix Gold écrit en dur dans l'app ; compilation et publication suivies dans la documentation de livraison.
- Migrations 0079–0081 et console déployées après sauvegarde ; recette réelle Xtincell reçue. Build 36 publié après recette native, canal et boutons Android actualisés. Incident de redémarrage résolu et garde du script corrigée ; bilan dans `documentation/FINALISATION_TARIFS_2026-10-19.md`.

## 2026-10-18 — Tarifs administrables, Gold lieu à 60 000 F (0079, non appliquée)

- Décision fondateur : Gold lieu (`b2b_gold`) = 60 000 F CFA TTC par mois, prix final payé par le lieu ; SPAWT absorbe TVA et frais (avant : 65 000 HT, 76 700 TTC). Facture : 50 847 HT + 9 153 de TVA = 60 000.
- `plans` devient la seule source des prix : l'équipe saisit le prix payé, la base dérive HT = round(TTC / 1,18) et TVA = TTC − HT (trigger, TVA fixe 18 %). Plus aucun montant dans les Edge Functions ni dans la console.
- Console : page Tarifs (lecture staff, écriture admin par la RPC `admin_update_plan`, motif obligatoire, avant/après journalisés) ; la page Paiements lit le tarif attendu dans `plans`.
- Checkout : plan lu en base, actif seulement, échec fermé ; HT et TTC figés sur l'abonnement. Webhook et validation manuelle facturent ces montants figés (facturé = encaissé).
- Migration 0079 + down + test SQL autonome, exécutés sur un PostgreSQL 16 local reconstruit depuis 0001 (montée, descente à l'identique, remontée). **Non appliquée en production.**

## 2026-10-18 — Firebase Android et publication automatique, build 35

- Application Android `com.upgraders.spawt` enregistrée dans le projet existant `spawt-ci`, avec la signature de distribution actuelle.
- Configuration client Firebase ajoutée au binaire ; contrôles du projet, du package et des ressources effectivement compilées.
- Compte technique FCM dédié ; workflow de liaison Expo par identité Google temporaire. La clé privée reste hors dépôt et hors APK.
- Build 35 compilé, signé et publié après recette native : cinq contrôles de démarrage/réouverture, animation et initialisation Firebase réussis. Validation Google sans envoi réel ; réception sur téléphone encore à vérifier.
- Publication Android : contrôle de l’empreinte de l’asset puis mise à jour automatique du manifeste public, sans régression de numéro. Les boutons de la vitrine suivent ce manifeste avec repli local.

## 2026-10-18 — liaison panel / app, build 34

- Actualités, informations et promotions éditoriales : brouillon, publication, programmation, retrait et suppression depuis le panel ; lecture dans le fil mobile.
- Liens directs Explore préservés pendant le chargement des fonctionnalités, indépendant du Guet.
- Actualisation des fiches, avis éditoriaux et communautaires, carnets, événements et offres au retour dans l’app et sur changement serveur (sonde 30 s ; échéances à la minute).
- Activité authentifiée : dernière présence au premier plan, version/build, état push et écritures du compte en attente, consultables par le staff.
- Push : estimation serveur paginée, cible individuelle, filtre Gold fermé en cas d’erreur, réservation atomique/idempotente et historique avant envoi ; correction CORS. Acceptation Expo distincte de la réception.
- Migrations 0077/0078 appliquées après sauvegarde. FCM Android non configuré dans les accès disponibles : aucune réception push mobile revendiquée.

## 18 octobre 2026 — Fiches documentaires sans note

- 145 nouveaux brouillons issus des missions, préparatifs, brunchs et recherches Drive, avec provenance et 147 rapprochements.
- Brouillons enregistrables sans GPS ni prix inventés ; publication bloquée tant que les champs nécessaires manquent. Absence de note affichée « — ».
- Aucun avis, visite ou changement des dix lieux publics.

## 2026-10-18 — Mise en service de la rédaction et du corpus

- Migration 0075 appliquée après sauvegarde PostgreSQL vérifiée. Import effectif de 31 492 références (31 sources), dont 129 enrichissements ; dix profils brouillons créés.
- Dix avis éditoriaux publiés sous le compte staff Xtincell, trois carnets et sept entrées publiés. Trente avis fondateurs conservés ; l'inventaire public reste à dix lieux.
- Admin déployé au commit c8ede0e : contexte racine partagé, Docker Node 22/nginx, mode statique Coolify désactivé. Cinq parcours navigateur authentifiés passent sans erreur API/JavaScript ; bundle public identique au build vérifié.
- Commentaires mobiles : insertion, trois notes, lecture et modification testées sous droits propriétaire en transaction annulée. Aucun texte dans les trois spawts mobiles et les neuf contributions quiz existants ; recette de l'app installée encore distincte. Voir `documentation/MISE_EN_SERVICE_EDITORIALE_2026-10-18.md`.

## 2026-10-18 — Audit admin et accès aux textes

- Complément Drive : base SQLite de 31 363 références, 129 enrichissements et rapports Missions 1/2 lus ; 44 fichiers du ZIP d'intégration identiques à la PR15. Circuits formulaire local/quiz/mobile/vitrine documentés ; quatre dépôts vérifiés et aucune branche locale non poussée dans les clones accessibles. Le Mac n'est pas monté. Voir `documentation/AUDIT_DRIVE_DEPOTS_2026-10-18.md`.

- Vérification publique : 10 lieux, 30 textes fondateurs attribués à Alexandre et 2 avis communautaires sans texte ; objets éditoriaux 0075 absents du backend et du panel déployé.
- Liste Lieux : compteur communautaire explicite et lien vers les avis du lieu, fondateurs inclus ; filtre correspondant dans Modération.
- Dix textes éditoriaux sourcés préparés pour Xtincell, sans publication. Accès serveur absent : migration, déploiement et recette authentifiée restent ouverts. Voir `documentation/AUDIT_ADMIN_COMMENTAIRES_2026-10-18.md`.

## 2026-10-17 — Recherche et espace éditorial (préparation build 32)

Profils identitaires, notes internes éditables et avis de terrain ; corpus privé rapprochable, publication explicite et historique. Horaires/galerie éditables, ADN de référence recalculé atomiquement, carnets duo gérés sur serveur et lecteur mobile de rubriques. Migration 0075 testée localement ; serveur/admin non déployés, compilation Android à recevoir. Voir documentation/ESPACE_EDITORIAL_ET_RECHERCHE_2026-10-17.md.

## 2026-10-13 — Contenu de prévalidation des mini-interfaces

- En duo : deux aperçus illustrés « Un café à deux » et « Une table pour deux », explicitement non publiés, sans lieux attribués arbitrairement.
- Les sélections : aperçus éditoriaux des maquettes si aucun carnet publié n’est accessible ; publications réelles prioritaires, flags et erreurs conservés.
- Carte indisponible : fiches des spots réels avec photo, quartier et navigation, sans inventer de géographie.
- TypeScript, vocabulaire, i18n, 1 055 tests mobile et export web vérifiés. Captures actualisées ; aucun APK ni écriture de production.

## 2026-10-13 — Mini-interfaces Accueil (prévalidation, aucun APK)

- Base build 29 `bd0b61f`, branche locale `codex/mini-interfaces-build29`.
- Suggestions, Rapide, Les sélections, En duo et Les spots dans le cadre commun ; moteurs swipe/carnets/carte partagés, classement Suggestions conservé.
- Carnets en liste verticale, duo vide explicite en attente de curation, erreurs/réessais et retours protégés ; texte agrandi sans troncature dans les accès et la navigation inférieure.
- 1 054 tests mobile réussis, TypeScript/vocabulaire/i18n et export web réussis. Captures web réelles à 320/360/393 px ; carte native et accessibilité système restent à vérifier.
- Aucun changement de flags ou données de production. Validation des captures obligatoire avant APK. Voir `documentation/PREVALIDATION_MINI_INTERFACES.md`.

## Android 1.1.1 — build 29, La Bande (2026-10-13, préparation)

- Fil communautaire réel : avis, notes détaillées, avatars Moka, photos officielles ou illustration explicite, coups de cœur et partage natif.
- Lecture des auteurs via `spawters_public` : l’ancienne jointure sur les profils privés masquait les autres membres. Aucun élargissement des droits ni migration.
- Filtres Tout/Avis/Coups de cœur, pagination chronologique, rechargement au retour et après publication, conservation du contenu en cas de panne et protection des requêtes concurrentes.
- Filtres adaptatifs avec grand texte ; Crew temporaire secondaire. Tanière durable et abonnements réservés à la V2.
- Accueil discret et tuiles illustrées inclus. Voir `documentation/ANDROID_1_1_1_BUILD29_BANDE.md`.

## 2026-10-13 — Accueil compact et La Bande (revue, non publié)

- Sélecteur discret Suggestions / Se poser / Découvrir / Sélections, quatre SVG dédiés et états actifs mobiles.
- Carrousel éditorial indépendant du feed Palais ; carnets sur place, lecture sous flag avec chargement/erreur/vide/réessai.
- Tuiles avec photos et illustration d’attente explicite, y compris en cas d’image défaillante.
- La Bande garde son fil ; Crew secondaire replié, contextes duo/groupe sans nouvelle mécanique. Formulaire sans débordement.
- Tests source et captures web : `documentation/ACCUEIL_BANDE_2026_10_13.md`. Pas de build natif, déploiement ou migration.

# SPAWT — Changelog

Toutes les modifications notables du repo. Format : Conventional Commits versionné par Sprint.

---

## Réconcilier la source publiée avant la recette native 31 (2026-10-16)

La préparation 29 du raccord de session est abandonnée : le build 29 avait déjà
été publié et le build 30 compilé le 13 octobre depuis une lignée conservée par
ses tags, sans branche à sa tête. La compilation 38897200580 est annulée ; elle
n’a livré aucun APK. Le numéro de la branche d’audit (28) ne représentait donc
pas la dernière application existante.

Les trois commits menant à `3cc5e92` sont réintégrés avec leurs interfaces
Accueil/La Bande/mini-interfaces, leurs tests, leurs assets et leurs preuves
existantes. Le raccord de session partagé est conservé. La prochaine source
passe au numéro natif 31, version applicative 1.1.1. Typage, vocabulaire,
i18n, 1 075 tests mobile (quatre ignorés) et conformité passent sur cet ensemble.
CI mobile/console verte sur `699d67d` (38898635497). APK31 compilé et signé
sur la recette existante (38899084321) ; version, backend, CRC et signature
contrôlés avant dépôt de l’artefact. La passe Android35 (38902277011) reçoit
l’ouverture et le téléphone anonymes dans deux processus, avec cinq assertions,
analyse vidéo réussie et deux captures examinées. Fichier complet reçu localement : taille, SHA-256 et CRC identiques ; `aapt`
confirme le paquet/version/code31, `apksigner` confirme la signature et sa
continuité avec le build29 publié. Session signée/AsyncStorage,
clients historiques et appareil physique ne sont pas reçus. Aucune release31,
OTA ou publication store livrée par cette passe.
La recette existante refuse désormais un numéro déjà occupé par un autre tag
et vérifie que la source préserve sa précédente compilation réussie. Un APK
produit reste conservé comme diagnostic si sa réception ultérieure échoue ;
seul un run entièrement réussi peut le qualifier.

La recette ADB existante prépare aussi une passe `opening` sur cet APK exact :
ouverture filmée, écran téléphone anonyme, arrêt du processus et réouverture.
Cette passe n’envoie aucun OTP et n’utilise aucun compte ; elle ne reçoit pas
la reprise de session signée ni AsyncStorage après changement de signature.
Les anciennes recettes 27/29 restent attachées à leurs révisions historiques.

## Préparation 29 abandonnée avant artefact (2026-10-16)

La source passe au numéro natif 29 pour distinguer le prochain binaire contenant
le raccord de session reçu sur SDK et console. Version applicative 1.1.1,
backend, permissions et signature existants conservés. Les recettes 28/27
restent des preuves historiques ; aucune compilation, réception sur appareil,
OTA ou publication de cette version n’est déduite du seul numéro. Le journal
des APK sera complété après réception de l’artefact réel.

La recette Android locale existante sélectionne maintenant le descripteur de
build : source exacte, numéro, date et dernière CI mobile/console verte. Elle
conserve le profil EAS et la signature précédents, puis contrôle le paquet natif,
le backend réellement embarqué, le CRC et l’empreinte avant dépôt de l’artefact.
La source 29 a passé les deux jobs de CI ; le bundle Android Hermes compile.
Les tests source utilisent leur environnement habituel ; les variables du profil
distribuable restent réservées à la compilation. La persistance AsyncStorage
après rotation fictive reste à recevoir sur le binaire natif.

## Reprendre une session dont le jeton a été invalidé (2026-10-16)

Après une rotation de signature, un jeton local peut sembler encore valable
alors que le serveur le refuse. Le mobile et la console réutilisent désormais
`auth.refreshSession()` du SDK pour reprendre une lecture d’identité ou une
requête REST ainsi rejetée. Le raccord est partagé ; les stockages, comptes,
permissions et règles métier existants restent les autorités.

La reprise est limitée au jeton de la session courante et à un rejeu. Les appels
simultanés partagent le renouvellement. Une déconnexion, un changement de compte,
un refus de droits, une panne réseau ou une clé de passerelle inconnue ne sont
pas convertis en accès. L’identité Auth est relue après libération du verrou SDK ;
les transports Auth, Storage et Edge ne sont pas interceptés.

Régression reproduite sur les SDK épinglés 2.105.1 et 2.106.0, puis correction
éprouvée sur une copie isolée avec GoTrue, PostgREST et Kong réels : six scénarios
identité/lectures simultanées/écriture, six renouvellements automatiques, deux
écritures présentes chacune une seule fois et refus RLS conservés. Les six clients
recréés reprennent les nouveaux jetons via un adaptateur mémoire de test. Les
145 règles RLS sont identiques ; conteneurs et accès de test arrêtés.
Validation locale sur checkout complet : typage, vocabulaire, i18n, 1 043 tests
mobile (4 ignorés), 191 tests console, quatre gardes EAS et compilations web
mobile/console réussis. CI distante encore à recevoir.

Cette preuve SDK ne reçoit ni AsyncStorage sur appareil, ni localStorage en
navigateur, ni l’APK publié, ni les sessions historiques. Storage, Realtime et Edge
restent à recevoir avant une rotation réelle coordonnée. Aucun secret de production
roté, aucune migration ni nouvelle permission ; aucun APK, OTA ou déploiement livré
par ce lot. Le gestionnaire d’appels IA du Shinkiro reste celui de La Fusée.

## Android 1.1.1 — Accueil et la bande (2026-10-12, build 28 compilé)

- « Accueil » remplace « Feed » dans la navigation et les retours du mode Rapide.
- « La bande » harmonise les 46 textes concernés : communauté, invitations,
  badges, défis, héritage du quiz, bilans, suggestions et partage.
- Les libellés accessibles et les secours de navigation utilisent le même catalogue.
- « Ton Crew » reste un groupe sur invitation, distinct de la communauté.
  Les routes, identifiants, codes et droits sont conservés.
- TypeScript, vocabulaire, i18n, 1 023 tests mobile (4 ignorés), quatre tests
  de configuration EAS et export web réussis ; 191 tests admin en CI réussis.
- APK 28 compilé et signé ; version, empreinte, CRC et libellés du bundle
  vérifiés après téléchargement. Recette native sur appareil encore à faire ;
  les preuves du build 27 restent historiques.

Voir `documentation/ANDROID_1_1_1_BUILD28_VOCABULAIRE.md`.

## Android 1.1.1 — affichage, Moka et avis (2026-10-10)

Le splash natif utilise le repère-carte du pack fourni « SPAWT fenêtre V2 »,
sur fond blanc. Sur Android, ses tracés sont convertis en VectorDrawable et
cadrés pour conserver la pointe entière dans le masque du splash système.
Le PNG original reste copié à l’identique. L’ouverture reprend ensuite les
images exactes de la vidéo fournie : surgissement, rebond, étoiles et clin d’œil.
Deux textures PNG contiennent les 69 cadres, chargés avant le retrait du splash.
Le mouvement se joue sur le thread UI avec Reanimated, dans 200 × 320 dp, sans
rendu React par image ni décodeur vidéo. Une frame tardive ralentit la séquence
pour préserver ses poses. Sa durée nominale de 1,15 seconde précède une sortie
de 260 ms ; le passage tactile et la réduction des mouvements restent accessibles.
La restauration du compte se poursuit derrière l’ouverture. Le retrait réel du
splash attend le module Android SpawtOpening, deux frames natives puis React.
Les erreurs de chargement et l’absence de fin ont un secours borné.
La politique OTA `nativeVersion` isole les APK avec le nouveau module natif.
Le contrôle vidéo exige le surgissement, le clin d’œil puis sa réouverture et
l’absence de surface noire. Les lecteurs vidéo intermédiaires ont été refusés
après inspection. Le build final 27 réussit la recette native : surgissement,
œil fermé puis rouvert, aucune surface noire et restauration du compte.
Les 31 contrôles photos/réseau réussissent et les captures sont inspectées.
Les comptes et fichiers de recette sont supprimés par les fonctions auditées ;
les deux démos fournies et les 30 avis fondateurs sont conservés.

Les deux entrées « Spawt le ! » et Spawter créent ou reprennent la même visite
avant d'ouvrir le formulaire avec le nom du lieu. Cuisine, cadre et service
sont obligatoires dans le nouveau formulaire ; leur moyenne est affichée à
une décimale, avec un entier compatible pour les anciennes APK. Les brouillons
et photos survivent à la fermeture ; un upload refusé garde tout le brouillon.
La file fusionne visite et avis et distingue publication distante et attente.
Une mise à jour à zéro ligne n'est plus acquittée. Les avis se rafraîchissent
après publication et reprise de la file.

Les titres des cartes disposent de deux lignes, l'interlignage Klinsman est
corrigé, les badges se replient et les boutons restent dans le flux au-dessus
du clavier. Un avatar partagé cadre le visage de Moka ; les photos personnelles
et les erreurs de chargement utilisent le même composant, y compris en Meute.
Les uploads Android utilisent les octets Expo FileSystem.

Migrations 0071–0074 déployées après sauvegarde et recette SQL annulée : notes
détaillées, attribution publique des 30 avis fondateurs à Alexandre (profil
mobile confirmé), accès signé aux seules photos d'avis visibles et réparation
du journal de purge. Le propriétaire technique, les poids et les compteurs
fondateurs restent conservés. Les jointures des anciennes APK restent valides.
Les retours arrière sont fournis, avec protection de l'audit historique.

La recette native a révélé puis corrigé le débordement de la carte profil avec
le texte agrandi, le bouton couvert par le clavier Android et les pluriels
absents de Hermes. Les libellés du formulaire et les onglets sont lisibles.
La carte native calcule sa hauteur depuis la largeur mesurée, sans ratio qui
élargit aussi la carte.
Les en-têtes d’accueil/favoris se replient et les modes adaptent leur largeur
au texte système pour garder les mots complets.
Un échec d’envoi est immédiatement signalé par une alerte, même quand le
message du formulaire se trouve hors de la zone visible.
La file relance automatiquement un avis même si le réseau revient avant
la fin de son délai de réessai.

Contrôles source : 1 017 tests mobile et 191 tests admin réussis (4 mobile
ignorés), TypeScript, vocabulaire, i18n et conformité réussis. La recette
Android native et le lien du nouvel APK sont consignés dans RELEASES.md.

## Audit avant recompilation et comptes démo alpha (2026-10-09)

L’ouverture ne redémarre plus ses animations lors des rendus du layout et attend
la restauration/navigation avant de révéler l’écran. Réduction des mouvements,
secours des polices, échec de restauration et relais du splash natif sont traités.
Les erreurs de lecture des lieux affichent une relance au lieu d’un faux vide ;
une actualisation conserve le dernier résultat et ignore les réponses obsolètes.
La reprise d’un compte récupère aussi historique et collection, avec isolation
des sessions dans les caches, flags et progression.
Le parcours connecté a aussi révélé puis corrigé un plantage du carrousel,
un retour sans historique sur fiche et des boutons HTML imbriqués dans le profil.

La console retrouve pagination, filtres cohérents, erreurs visibles et auth via
`current_staff()`. La migration 0070 ajoute les profils `is_demo`, protégés côté
serveur, et leur suppression admin auditée avec confirmation exacte du nom.
Les titres suivent désormais la suppression du compte sans autoriser leur
effacement direct. Deux démos sans avis public sont provisionnées sur l’alpha ;
elles sont exclues des métriques de comptes. Script de création idempotent fourni.

Les partages ouvrent les routes de l’app installée au lieu du domaine indisponible
`spawt.ci`. La vérification EAS bloque aussi les réponses réseau indéterminées.
Les modules Expo sont alignés sur SDK 55. Détails des contrôles et limites de
recette : `documentation/AUDIT_AVANT_COMPILATION_2026-10-09.md`.
Après validation de la CI, APK Android build 9 compilé et disponible le 9 octobre
depuis `2e28acb` (liens dans `RELEASES.md`). Aucun IPA ni OTA publié ; recette sur
téléphone encore à faire.

## Reprendre le compte après connexion (2026-10-08)

Après OTP, l’app relit le profil et le Palais par les RLS existantes. Un compte
complet retrouve ses axes mûris, son stade, son rang et ses consentements sans
upsert d’initialisation. Le lecteur utilisé seulement par l’accès de développement
est factorisé avec le parcours normal ; ses identifiants et son opt-in restent
strictement dans la voie `__DEV__`.

Une absence confirmée ouvre l’inscription. Un profil sans premier Palais et sans
progression reprend le formulaire prérempli ; la sauvegarde conserve sa date,
son rang et ses consentements d’origine. Une relecture finale adopte un Palais
apparu entre-temps sans le remplacer ni compter une seconde activation.
Une panne de lecture reste distincte d’un compte absent : le bouton de reprise
réutilise la session ouverte sans renvoyer l’OTP déjà consommé.

Les réponses après déconnexion/changement de session sont rejetées. La publication
locale sérialisée pose le profil après le Palais et les consentements ; une panne
intermédiaire ne laisse pas l’ancien profil associé au nouveau Palais.
Aucune migration, permission, table ni fonction serveur ajoutée.

Cinq contre-exemples d’écran rouges avant correction. Tests source et CI qualifiés
dans la réception Shinkiro ; les médias du checkout local sont simulés, l’export
complet doit passer en CI. OTP réel, deux appareils, récupération de tout
l’historique/collection, persistance durable du Palais et finalisations simultanées
restent ouverts. Un compte déjà avancé dont le Palais manque exige une réparation,
jamais une remise à zéro. Cette reprise ne reçoit pas le parcours entier.

## Transmettre les réponses La Meute au Palais (2026-10-08)

Le quiz et l’application utilisent les mêmes cinq axes. Le retour OTP conserve
maintenant le vecteur complet, y compris Foule ↔ Secret porté par la sixième
question. Un héritage complet rejoint directement la révélation ; « Revoir mes
préférences » rouvre la calibration existante. Un héritage absent ou incomplet
conserve le parcours habituel. Carte, analytics et première sauvegarde utilisent
un calcul partagé ; conversion inverse exacte du moteur existant (÷2).

La migration 0069 étend `claim_meute_heritage` sans nouveau schéma ni droit :
preview sans création de profil, puis claim après profil et Palais. Le téléphone
confirmé dans Auth remplace le téléphone public modifiable pour le propriétaire.
Le chemin Edge service_role post-OTP reste compatible. Les profils déjà vivants
ne voient pas leurs axes réinitialisés. Un choix explicite de recalibrer conserve
le rang de pionnier et son nouvel archétype.

Trois critères applicatifs et deux contre-exemples SQL rouges avant correction.
Après : 878 tests source verts, quatre sauts et quatre snapshots, typage,
vocabulaire et i18n verts. PostgreSQL local jetable : preview, isolation, numéro
non confirmé, JSON invalide, idempotence et retour arrière/réapplication reçus.
3 125 vecteurs vérifient la conversion sans perte. CI complète et déploiement
restent à recevoir à ce point. Aucun OTP réel, consentement, GPS, EAS, OTA ou
magasin. Ces contrôles ne valident pas scientifiquement la déduction du quiz,
ne reconstituent pas une sixième réponse historique et ne reçoivent pas la
reprise durable du Palais ni le cycle réel sur deux appareils.

## Différer la télémétrie sans session (2026-10-08)

L’entrée non connectée n’envoie plus un lot de signaux pour apprendre son absence
de session par un refus 401. L’adaptateur vérifie la session existante, puis renvoie
`false` sans insertion lorsqu’elle est absente, refusée ou sans identité. Le wrapper
conserve son chemin local de persistance et de reprise à la connexion. Le compte lu
est fixé sur les lignes envoyées ; une session remplacée ne doit pas les attribuer
implicitement au nouveau compte. Les choix et textes de consentement restent intacts.

Cinq critères rouges avant correction, sept contrôles verts après. Suite complète
locale sans cache : 856 tests, quatre sauts et quatre snapshots ; typage, vocabulaire
et i18n verts. Les médias restent simulés dans le checkout de sources, export complet
attendu en CI. La première suite avait conservé un ancien transform Jest ; le même
contrôle d’interopérabilité passe sans cache, sans retoucher l’adaptateur.

La file analytics historique n’est toujours pas identifiée par compte ; concurrence,
acquittement durable, reprise après relance et données illisibles restent à recevoir.
Ce lot ne reçoit pas l’apprentissage du Palais ni un parcours authentifié.

## Refus de sauvegarde du profil et du Palais (2026-10-08)

Les deux écrivains Supabase remontent désormais une réponse d’erreur de la base,
comme une panne réseau, au lieu de résoudre leur promesse comme si la sauvegarde
avait été acceptée. La reprise existante du profil peut ainsi mettre l’action en
file ; les callers du Palais peuvent détecter leur échec. Aucun schéma, règle
métier, calcul d’axe ou appel réseau supplémentaire.

Deux contre-exemples rouges avant correction, six contrôles du contrat après.
Typage, vocabulaire et i18n verts ; suite locale source : 849 tests verts,
quatre sauts conservés, quatre snapshots. Les médias absents du checkout partiel
sont substitués uniquement dans Jest. CI 37711836611 reçue : 849 tests et export
complet ; aperçu servi depuis cb26f04, bundle natif et public rapprochés.
Ce lot ne corrige pas le rejeu d’avis, les écritures concurrentes de Palais ni sa
reprise durable : les appels qui ne font qu’avertir restent à recevoir. La recette
authentifiée, deux appareils et la distribution native restent ouvertes.

## Imports différés du dispositif Jest (2026-10-08)

L'adaptateur de test enveloppe aussi les modules CommonJS en namespace avec leur
export par défaut, comme un import différé. Le mock officiel AsyncStorage pouvait
sinon faire échouer un test avant d'atteindre la mutation étudiée. Un contre-exemple
verrouille cette interopérabilité. Ce changement est réservé à Jest : le chemin
Expo/Metro du binaire reste inchangé.

## Continuité des favoris et de la session — réception Shinkiro (2026-10-07)

Deux choix simultanés sont conservés. Cache et intentions non acquittées sont
écrits ensemble dans le document existant `spawt:saved_places`, identifié par
compte. Une lecture du serveur ne pousse plus automatiquement les anciens
favoris absents : les suppressions faites sur un autre appareil sont respectées.
Seuls les ajouts et retraits explicitement en attente sont repris au lancement,
au retour réseau et au retour en avant-plan. Une réponse ancienne ne peut pas
acquitter un choix contraire plus récent ; le réseau ne bloque pas les gestes locaux.
Les erreurs renvoyées par Supabase ne sont plus assimilées à un succès.

Un échec disque remonte aux trois écrans concernés. Une liste illisible reste
intacte et affiche une erreur avec reprise dans Mes favoris ; les autres parcours
restent disponibles. Les caches de compte et consentements sont aussi effacés à
la déconnexion. Les retours tardifs de favoris, Gold, statut interne et archétype
sont écartés après la sortie du compte.

Limites : un ancien tableau de favoris ne distinguait pas cache et ajout hors
ligne ; il reste lisible hors ligne mais ne constitue pas une preuve d'ajout à
rejouer. La déconnexion conserve sa politique de purge locale explicite, y compris
les favoris non synchronisés. La file des spawts, les autres mutations asynchrones,
l'apprentissage du Palais et la recette avec deux comptes réels restent à recevoir.

## Raccords de l’entrée — réception Shinkiro (2026-10-07)

L’écran de consentement ouvre les pages existantes de confidentialité et de CGU
sur le site actif `spawt.online`, à la place des deux liens `spawt.ci` dont le
domaine ne résout pas lors de la vérification. Les textes et les décisions de
consentement sont conservés. Les mentions de validation juridique dans les pages
restent ouvertes ; rendre le document consultable ne constitue pas son approbation.


## Reprise hors ligne — réception Shinkiro (2026-10-07)

Deux actions simultanées et les ajouts pendant un envoi pouvaient s'écraser.
La file locale sérialise désormais ses écritures et acquitte chaque entrée par
une identité persistée avant l'envoi ; elle relit le disque au retour du réseau.
Les déclencheurs simultanés partagent le même envoi. Une purge explicite ne peut
plus être annulée par une réponse tardive.

Une erreur de stockage remonte au caller. Une file illisible reste intacte et
l'inspecteur affiche l'échec au lieu de « Tout est synchronisé ». Au plafond de
200 entrées, le nouvel ajout est refusé sans supprimer les actions déjà acceptées.
Les actions ne sont plus effacées après cinq tentatives : le délai de reprise
reste plafonné à 60 secondes. Les anciennes entrées sont migrées à la lecture,
sans changement de clé de stockage.

Huit contre-exemples reproduits avant correction ; neuf tests de régression ajoutés,
dont le rendu de l'erreur de lecture. CI indépendante des builds EAS pour les gates
et l'export web. La livraison native, l'isolation de la file entre comptes et la
remontée des erreurs des callers restent à recevoir séparément.

La déclaration de la fiche lieu dans le Stack utilise aussi son nom de route
réel `place/[id]/index` : l'ancien nom désignait une route inexistante et
produisait un avertissement à chaque rendu observé de l'aperçu web.

## Corrections boucle adversariale (2026-07-26)

**Passe de chasse aux bugs vérifiée (file:line + scénario + correctif) — 10 findings corrigés, un par groupe logique. Branche `claude/app-finale-ios-android-f8ewrp`. Triple gate mobile verte (757 jest, tsc 0, vocab, i18n), gate admin verte (135 vitest, lint, build), migration 0051 + tests SQL validés sur Postgres local.**

### `fix(db)` — migration `0051_fix_adversarial_findings` (+ .down)
- **P0** — héritage « La Meute » jamais réclamable pour un nouveau spawter : `claim_meute_heritage` (0033) échouait toujours au 1er login (la ligne `spawters` n'existe qu'au finalizeOnboarding, après l'OTP) puis se verrouillait sur `quiz_archetype` posé localement → archétype quiz + n° Pionnier + parrainage perdus. Colonne dédiée `heritage_claimed_at` comme critère d'idempotence (plus `quiz_archetype`) ; ne verrouille rien si la ligne est absente (`spawter_pending` → l'app re-claim) ; réclamable par le propriétaire authentifié (téléphone dérivé de sa ligne, anti-usurpation) ou service_role. Backfill défensif.
- **P2#6+#14** — Crew : `crew_proposals.created_at` (+ index) pour un départage « premier proposé » déterministe ; `crew_sessions` ajoutée à la publication realtime.
- **P2#10** — RPC `claim_push_token` (SECURITY DEFINER) : réassigne le token du device courant à `auth.uid()` là où l'upsert client échouait sous la RLS owner-only (0034) après un logout non-propre.
- Tests SQL : `meute_heritage_claim.sql`, `push_token_claim.sql` (+ non-régression `meute_heritage.sql`).

### `fix(payment)` / `fix(otp)` — Edge Functions
- **P1#2** — rappel J-0 (« ton Gold expire aujourd'hui ») inatteignable : `daysUntil` passait par `Math.ceil` (échéance 12:00, cron 08:00 → 1). Passage à `Math.floor` ; table de vérité J-3/J-2/J-1/J0/grâce/expiration vérifiée.
- **P1#5** — le webhook réactivait une sub `expired`/`grace` sur re-notification d'une vieille transaction acceptée : n'active plus QUE depuis `pending`/`cancelled` (helper `isActivatableStatus` + garde atomique `.in(...)` sur l'UPDATE), sinon `noop_terminal_status`. Déduplication facture conservée.
- **P2#11** — gate reviewer incohérent (otp-send skip-SMS sur numéro seul vs otp-verify exigeant `REVIEWER_OTP_CODE` bien formé → numéro brické en SMS réel) : source unique `_shared/reviewer.ts`, skip-SMS et login sur le MÊME prédicat (tout-ou-rien).

### `fix(app)` — client React Native
- **P0 (suite)** — rattrapage héritage au finalizeOnboarding (après l'upsert, RPC best-effort + `applyMeuteHeritage` écrase l'archétype local, pose `pionnier_seq`, couvre la réinstallation).
- **P1#3** — `resolvePushExternalUrl` : le deep_link https du rappel Gold ouvre le portail (`Linking.openURL`, whitelist stricte `EXPO_PUBLIC_PORTAL_URL`) au lieu de n'ouvrir « rien ».
- **P2#7** — `reset()` purge résas / suggestions / session Crew / token push + `useCrewStore.leave()` (fuite inter-comptes sur le même device).
- **P2#12** — refiltre `isEventCurrent`/`isPromoActive` côté client : un compte staff ne voit plus les brouillons/passés/hors-fenêtre remontés par la RLS staff (0049/0050).
- **P2#13** — course hydrate/reset de `progression-store` : le guard in-flight est invalidé au reset + comparaison `spawterId` avant le set → plus de fuite des données de A dans le store de B.

### `fix(admin)`
- **P2#9** — MRR faux pour les abonnements annuels : `computeMrr` sommait `price_ht` brut (un `gold_annual` 25000/an comptait ×12). Normalisation par la période du plan (`planPeriodMonths`, annual → /12).

## v1.7.0 — Les 13 archétypes + héritage quiz « La Meute » (2026-07-26)

**PRD final §5.5 : l'app passe de 5 à 13 archétypes, avec la mue (constat neutre) et l'héritage du résultat quiz à la première connexion. Branche `claude/app-finale-ios-android-f8ewrp`. Triple gate verte (457 jest, tsc 0, vocab, i18n).**

- `feat(archetypes)` moteur `archetype-engine.ts` porté fidèlement du quiz (parité vérifiée par 20 fixtures générées par le moteur JS du quiz — `app/scripts/gen-archetype-fixtures.mjs` ; conversion Palais [-1,1]→[-2,2] ×2, **aucun axe inversé**, garde-fous omnivore reproduits) ; catalogue 13 (codes SPWT-XX-NNN, raretés, paires) + 13 visuels webp (~1,4 Mo) ; strings via i18n `archetype.*`.
- `feat(archetypes)` **mue** = constat neutre : inertie PRD §5.5 (candidat identique sur 5 recalculs consécutifs, compteur AsyncStorage), event `archetype_mue`, titre `title.archetype.*` en collection (source `'badge'`, CHECK 0014 inchangée), bulle de Chat sobre sur le profil (silencieuse au stade Guide). Archétype initial calculé à la fin de la calibration (event `archetype_assigned`).
- `feat(heritage)` `otp-verify` appelle la RPC `claim_meute_heritage` (contrat migration 0033) **après** l'émission de session, strictement non bloquant (P-07) — réponse enrichie `meute_heritage` ; l'app en fait l'archétype INITIAL + `pionnier_seq` (badge « Pionnier n°X », mention sur l'écran de révélation). Mode démo inchangé. Colonnes `spawters.quiz_archetype`/`pionnier_seq` = archétype courant (UPDATE ciblé + rattrapage hydrate live).
- `feat(ui)` `ArchetypeCard` (visuel + nom + code + rareté + devise, fallback typographique tokens-only) sur `palais-reveal` (animation sobre FadeInDown, R8 : radar toujours interne) et l'onglet profil.

## v1.6.0 — MAJ consolidée MVP V1 : retours build 04/06 + alignement DS (2026-07-07)

**Note consolidée Stephanie Bidje (rédaction Alexandre Djengue, data Kidam Balle) : correctifs R1→R21 + décisions Q1→Q3 appliqués, design system aligné sur les 3 surfaces (app, admin, quiz). Branche `spawt/v1-maj-consolidee`. Quadruple gate verte (403 tests mobile, 29 vitest admin, 20 tests Deno Edge).**

### P0 — Authentification OTP (#V07)
- `fix(otp)` mode MOCK par défaut sur `otp-send`/`otp-verify` (aucun secret requis : mock sauf `MOCK_TERMII=false`+`TERMII_API_KEY`), code de test universel **12345678** (8 chiffres), OTP_RE 6-8. Écran OTP 8 cases fluides. Bascule SMS réel documentée. **Déployé et vérifié curl sur les 2 backends** (self-hosted Coolify + cloud `ucymjsxmnzdxvvupgaof` v3) : send → verify → session réelle (access+refresh tokens GoTrue).

### Onboarding (R1-R4, R16)
- `feat(onboarding)` primitive `Select` (Modal bottom-sheet, multi) ; commune d'Abidjan en liste déroulante (R1, P0) + aide (R2) ; pays résidence/origine en Select (R3, skip conservé) ; date de naissance jj/mm/aaaa + aide (R4) ; calibration cuisine en Select multi (R16).

### Feed & Palais (R6-R9, R20)
- `feat(feed)` modes définitifs Manger·Découvrir·En groupe·En duo + icônes fork/users (R6) ; bloc Chat « Voici mes 3 suggestions du jour. » avant le carrousel (R7) ; lieux OUVERTS priorisés — lib `opening-hours` créneaux nocturnes inclus (R20).
- `feat(palais)` radar RETIRÉ du parcours utilisateur (R8, P0) : palais-reveal épuré titre + Moka celebration (R9), carte spawter en barres d'axes tous tiers.

### Fiche lieu (R10-R12, R17-R19, R21, Q1-Q2)
- `feat(place)` rang Appeler/WhatsApp supprimé (R10, P0), CTA « Spawt le ! » (R11), onglets **Média·Menu·Avis** + ordre carte/horaires/« Divers » (R17/R18/R19), prix moyen `~N F CFA` depuis `avg_ticket_xof` fallback ₣ (R21 — méthode de calcul = décision Q4 OUVERTE), galerie des spawters depuis les photos de spawts (Q1). Migration `0030_places_menu_urls` (+down) propagée type/Zod/data-source/seeds/admin.

### Design system (3 surfaces) + thème (R13-R15)
- `feat(ds)` **plus aucun chat vectoriel** : CatIcon supprimé, CatMark/CatMarkBadge PNG (26 poses Moka stagées), CatBubble/EmptyState/ChatBubble portés (mapping moment→pose). Splash ANIMÉ logo carte (primaire) → Moka salut (R15). Fond blanc `surface.base #FFFFFF` (R14). Copy sans « on » (R13). Q3 : compteurs « Spawts » (lieux) / « Favoris » clarifiés.
- `feat(admin)` tokens blancs, Klinsman/Gotham embarquées, moka-salut au login, moka-erreur en ErrorBoundary, champ « Photos du menu ».
- `feat(quiz)` (repo spawt-meute-quiz) `/api/health` réel (SELECT 1, 200/503) + vues opérateur Postgres ; fond blanc R14 sur landing + jeu. **Quiz LIVE sur base Postgres dédiée** (`spawt-quiz-db`), parcours complet vérifié (inscription, verrou anti-triche, parrainage).

### Ouvert (décisions produit)
- **Q4** : méthode de calcul du prix moyen (Kidam) ; **R3** : maintien « Pays d'origine » (Stephanie).

## v1.5.0 — Finalisation MVP iOS/Android : câblages + release readiness (2026-07-01)

**Mandat carte blanche « version finale iOS & Android ». 11 chantiers livrés — les mécaniques laissées débranchées en Sprint 1 sont fermées, la chaîne de build des deux plateformes est complète. Triple gate verte (363 tests mobile, 26 vitest admin). Plan : `_bmad-output/planning-artifacts/mvp-finalisation-plan.md`, part humaine : `HUMAN_TODO.md`.**

### Le Guet bout-en-bout (le gap PASS 2 fermé)
- `feat(spawt)` `guet-orchestrator.ts` : `armGuet()` (jamais appelé) désormais orchestré — boot post-onboarding, ENTER → row pending persistée (`guet-pending.ts`, survit OS-kill) + notif 15 min, EXIT <15 min annule (anti-fraude), confirm/snooze/passif → `registerSpawt` + queue offline + modal avis, finalisation passive au foreground, re-arm throttlé AppState, `shutdownGuet` au logout. `buildPendingSpawt` ajouté. 10 tests machine à états.
- `feat(infra)` flag `guet-geofence` beta → true dans le seed (UPDATE live documenté).

### Câblages data
- `feat(spawt)` `use-spawter-position.ts` : position GPS réelle (fin des DEMO_LAT/LNG) sur feed, recherche, fiche lieu — sans prompt OS additionnel.
- `feat(infra)` migration `0024_create_saved_places` : favoris cross-device (RLS owner-only), sync fire-and-forget + union-merge à l'hydrate.
- `feat(infra)` migration `0025_place_adn_server_recompute` : port PL/pgSQL fidèle de place-adn-update.ts en trigger SECURITY DEFINER — l'ADN communautaire s'accumule enfin côté serveur. 6 scénarios de tests SQL.
- `feat(spawt)` migration `0026_create_review_reports` + bouton « Signaler » (ReportReviewSheet, motifs Faux-Pas, doublon géré) + event `review_reported`.

### Portail admin
- `feat(admin)` page **Signalements** : file pending/résolus, jointures avis+lieu+auteur+signaleur, actions garder/supprimer (soft-delete C1)/avertir (moderate-spawter), audit log étendu (`report_*`), 6 tests vitest.

### Release readiness
- `feat(infra)` assets brandbook : icône 1024 (fond noir), adaptive icon, splash lockup vertical, favicon, icône notification blanche — couleurs canoniques recomposées depuis les SVG (style perdu à l'export identifié par rendu de contrôle).
- `feat(infra)` `app.json` : icon/adaptiveIcon/web.favicon + plugins expo-splash-screen, expo-notifications.
- `feat(infra)` chaîne iOS : tag CI `build-ios-YYYY-MM-DD-N` (profil production), profil EAS `preview-ios-device`, squelettes `submit.production` iOS/Android, `app/secrets/` gitignoré.
- `feat(infra)` Sentry env-gated (`monitoring.ts`, no-op sans `EXPO_PUBLIC_SENTRY_DSN`, sendDefaultPii false). Push token serveur → V1.5 (décision documentée).
- `chore(release)` versionCode/buildNumber → 4.

### Fondations agent & docs
- `docs` `CLAUDE.md` racine + skills `.claude/skills/spawt-{context,dev,release,guet}` + `HUMAN_TODO.md` (Apple Developer, Termii, juriste, ⚠️ migration Coolify annoncée à clarifier).

---

## v1.4.0 — Epic 4 dev-story PASS 1 : 7 stories livrées en review (2026-05-19)

**Epic 4 « Le Spawt » livré en une seule passe dev-story (feedback `adversarial_timing` : adversarial review reportée à la fin de tous les epics). Stories 4.1 → 4.7 toutes passées de `ready-for-dev` à `review`. Code livré sans dette technique critique. Triple gate verte (`tsc --noEmit` 0 erreur, `lint:vocab` ✓, `i18n:check` ✓, **211 tests passed / 4 skipped / 0 failed** — +58 vs Epic 3). Attente DoD externe.**

### Le Guet — fondation backgound (Story 4.1)
- `feat(infra)` migration `0011_create_spawt_checkin.sql` + `.down.sql` : table `spawt_checkin` (24 colonnes : cycle Guet + géoloc + anti-fraude + avis + seed), 3 index (spawter, place, active partiel `WHERE left_at IS NULL`), trigger `updated_at`, 3 RLS policies (`spawter_id = auth.uid()` + `is_seed = false`).
- `feat(infra)` seed `feature_flags_guet.sql` : `guet-geofence` activé `internal`/`alpha`, désactivé `beta`/`prod`.
- `feat(spawt)` `lib/guet/` créé : `geofence.ts` (armGuet/disarmGuet/isGuetArmed + helper pur `selectClosestPlaces` cap 20 via `haversineKm`), `guet-task.ts` (`TaskManager.defineTask` top-level + lookup + callback), `guet-notifications.ts` (channel Android + cleanup).
- `feat(spawt)` `store/guet-active.ts` micro-store Zustand éphémère + composant `GuetIndicator` (pastille verte Reanimated + `accessibilityLiveRegion="polite"`).
- `chore(deps)` `expo-task-manager@~14.0.7`.

### Notif + Premier Spawt + helpers confirm (Story 4.2)
- `feat(spawt)` `guet-permissions.ts` (`ensureNotifPermissionPostOTP` gated geoloc consent ARTCI).
- `feat(spawt)` `guet-spawt-actions.ts` helpers purs : `computeConfirmPatch` (NFR-GEO-02 accuracy > 30m → manual, NFR-GEO-04 battery < 10% → passive), `computeSnoozePatch` (cap 3), `computePassivePatch` (fenêtre +30min), `buildManualSpawt` (mode démo).
- `feat(spawt)` `guet-notifications.ts` étendu : `setupGuetCategories` (Confirmer/Snooze) + `scheduleGuetPrompt` Option C (OS scheduler + re-vérif handler) + `registerNotificationResponseHandler`.
- `feat(spawt)` composant `BadgePremierSpawt` (Modal fade-in 300ms, pas de confettis, pas de son — PRD §9.3 anti-Duolingo) + `spawter-store` détection 1er spawt verified + `pendingBadge` state + anti-replay AsyncStorage `spawt:badge:premier_spawt_celebrated`.
- `feat(spawt)` event `spawt_first_completed` émis (PRD §16.1 funnel cold start) + refactor `place/[id].tsx:handleSpawt` → `buildManualSpawt`.
- `feat(spawt)` moment `guet_prompt` ajouté à `CHAT_MOMENTS` (V1 body neutre, mapping stade-aware D-408 Sprint 2).
- **PASS 2 differred** : wire end-to-end timer 15min `onPresenceThresholdReached` côté `guet-task.ts` (primitives exposées).

### Offline queue résilience (Story 4.3)
- `feat(infra)` `lib/offline-queue.ts` créé : `enqueue` / `inspect` / `purge` / `flush` / `saveSpawtToSupabaseOrEnqueue` + cap 200 FIFO + retries MAX 5 + backoff progressif 0/5s/15s/30s/60s via `last_attempt_at`.
- `feat(infra)` `lib/offline-queue-init.ts` : wire NetInfo découplé via import dynamique tolérant (web/test).
- `feat(spawt)` `data-source` étendu : `upsertSpawtToSupabase` + `updateSpawtInSupabase` + wrappers no-op mode fallback.
- `feat(spawt)` composant `OfflineQueueInspector` Modal + bouton conditionnel `(tabs)/profile.tsx` (polling 5s) + 7 strings i18n.
- `chore(deps)` `@react-native-community/netinfo@^11.4.1`.

### Anti-fraude 6 triggers SQL (Story 4.4)
- `feat(infra)` migration `0012_antifraud_triggers.sql` + `.down.sql` : helper `antifraud_haversine_km` IMMUTABLE + 6 triggers PL/pgSQL :
  - **NFR-FRAUD-01** `trg_antifraud_frequence_meme_lieu` (REJET < 4h).
  - **NFR-FRAUD-02** `trg_antifraud_frequence_globale` (FLAG > 5/24h).
  - **NFR-FRAUD-03** `trg_antifraud_vitesse_anormale` (FLAG > 100 km/h).
  - **NFR-FRAUD-05** `trg_antifraud_pattern_repetitif` (FLAG 10+ identiques 7j).
  - **NFR-FRAUD-06** `trg_antifraud_incoherence_duree` (FLAG active < 5min).
  - **`sans_geoloc`** `trg_antifraud_sans_geoloc` (FLAG !verified active/manual).
- Tous les triggers bypass `is_seed = true`. Priorité d'écrasement : `IF NEW.flag_reason IS NULL` (1er match alphabétique gagne).
- `supabase/tests/antifraud_triggers.sql` : 6 scénarios BEGIN/ROLLBACK reproductibles (Stéphanie alpha).
- `feat(spawt)` `data-source.supabase.ts` émission `antifraud_flag_raised` post-fetch avec set in-memory anti-replay session.
- `test(spawt)` snapshot inline `ANTIFRAUD_RULES` (verrou TS ↔ SQL).

### Avis structuré post-spawt (Story 4.5)
- `feat(infra)` migration `0013_storage_buckets_place_photos.sql` + `.down.sql` : bucket `place-photos` privé + 3 RLS policies sub-folder `<auth.uid()>/<spawt_id>/`. Pas de DELETE policy (modération Story 6.4).
- `feat(review)` `lib/storage-photos.ts` : `photoPath` / `compressPhoto` (expo-image-manipulator resize 1920 + quality 0.8) / `uploadReviewPhoto` (silencieux échec) / `getReviewPhotoUrl` (signed TTL 7j).
- `feat(review)` écran modal `app/review/[spawt_id].tsx` : Note (Stars 1-5) + 5 chips REVIEW_TAGS multi-select + TextInput 500c + 0-3 photos (long press → remove). Sticky CTA disabled tant que note === null. 4 events analytics.
- `feat(review)` action store `attachReviewToSpawt(spawt_id, patch)` : local-first AsyncStorage + fire-and-forget Supabase via `saveSpawtToSupabaseOrEnqueue` (Story 4.3). Chaîne couplage : data → Palais 4.6 → ADN 4.7.
- `chore(deps)` `expo-image-picker@~17.0.8` + `expo-image-manipulator@~14.0.7`.

### Apprentissage Palais (Story 4.6)
- `feat(palais)` `lib/palais-signals.ts` créé : `TAG_TO_SIGNALS` (5 tags × 1-2 axes, 10 entries) + `PLACE_SIGNAL_TO_SIGNALS` (3 signaux × 1-2 axes, 5 entries) + `noteToSignals` (note 3 = no-op, 5/1 poids 0.04, 4/2 poids 0.02). **`TOTAL_SIGNAL_MAPPINGS = 15`** (vs 13 PRD §20.5 — delta documenté, à valider Alexandre).
- `feat(palais)` `applyReviewToPalais({ current, unique_spots, note, tags, place_signals })` pure helper : reuse `palais-engine.updateAxis` (learningFactor + clamp [-1, 1]) + recompute `dominant_axes` + `confidence_score` + emit `palais_updated` analytics.
- Couplage `attachReviewToSpawt` Story 4.5 → fire-and-forget via savePalaisLocal + `void savePalais` Supabase.

### Mise à jour ADN du Lieu (Story 4.7)
- `feat(place)` `lib/place-adn-signals.ts` créé : mapping ReviewTag → 5 axes ADN (**différent** du Palais 4.6) + `noteToAdnSignals`.
- `feat(place)` `lib/place-adn-update.ts` : `applyReviewToAdn(current, review)` pure helper avec `is_seed` bypass `total_reviews` (compteur public). `weighted_rating` approximé via moyenne pondérée (limite numérique < 0.1 sur 100 reviews/place, exact incremental Sprint 2 via migration `0014` accumulators).
- `recomputeAndPersistPlaceAdn` orchestrateur local-only V1 (RLS UPDATE `place_adn` non câblée + Edge Function `recompute-place-adn` reportée Sprint 2 server-authoritative).

### Feedback / Retro Epic 4 (à venir)
- Retro Epic 4 (`epic-4-retrospective: optional`) reste à lancer après round 1 code review.
- Critical path : tous les epics dev-story livrés → adversarial code review en passe finale (feedback `adversarial_timing`).

### Defers groupés (vers Sprint 2 sauf indication)
D-401/402/404/405/406/407 (Le Guet) — D-408/409/410/411/412/413 (Notif/Badge) — D-414/415/416/417/418 (Offline queue) — D-419/420/421/422/423/424 (Anti-fraude) — D-425/426/427/428/429/430 (Avis structuré) — D-431/432/433/434/435 (Palais learning) — D-436/437/438/439/440 (ADN update). Traces complètes dans `_bmad-output/implementation-artifacts/4-X-*.md` Dev Agent Record.

---

## v1.3.0 — Epic 3 dev-story pass 1 : 9 stories livrées en review (2026-05-18)

**Epic 3 « Découverte » livré en une passe dev-story : Stories 3.1 → 3.7 (incluant 3.3a/b/c) toutes passées de `ready-for-dev` à `review`. Code livré sans dette technique critique. Triple gate verte (`tsc --noEmit` 0 erreur, `lint:vocab` ✓, `i18n:check` ✓, **153 tests passed / 4 skipped / 0 failed**). Attente DoD externe : matrice 4 devices + dashboard Kidam + audit verbal Tantie Rose Alexandre.**

### Moteurs purs (cible #1 PRD §Testing Rules)
- `feat(review)` Story 3.2 — `lib/weighted-rating.ts` créé : `computeWeightedRating(reviews)` + `incrementalWeightedRating(state, newReview)` totaux, sans I/O. Constante figée `STADE_WEIGHTS = { touriste:1, explorateur:1.5, detective:2, djidji:2.5, guide:3 }` exportée depuis `types/stade.ts`. 15 tests passants couvrant cas nominal, propriétés mathématiques (bornes, symétrie, stabilité, robustesse), incrémental cohérent avec from-scratch. Cohérent PRD §3.1 Feature 6 + §20.6.
- `feat(feed)` Story 3.3b — `lib/matching.ts` étendu : exports publics `WEIGHTS`, `FAVORITE_BONUS`, `rankPlaces(ctx, candidates)`, `PlaceWithScore`, `haversineKm`. `MatchingContext` étend avec `saved_place_ids: Set<string>` (Story 3.6 — breaking change documenté). `computeRawScore` ajoute `+0.05` capped si favori (FR-004). 23 tests couvrant gel WEIGHTS (PRD §8.1), composantes individuelles (cosine, distance, note, recency, novelty), displayedScore borné [50, 99] (PRD §8.3), rankPlaces tri stable + tiebreaker `place.id.localeCompare` + non-mutation + déterminisme.

### Data & fondation (Story 3.3a)
- `feat(infra)` migration `0010_create_places_place_adn.sql` + `.down.sql` : tables `places` + `place_adn` 1:1, RLS SELECT public sur lieux publiés, index partiels neighborhood/cuisine GIN/signals GIN/location, triggers updated_at.
- `feat(place)` seed `supabase/seed/places.sql` : 12 INSERT idempotent avec UUIDs séquentiels 1-12 matchant `SEED_PLACES` TS.
- `feat(place)` schémas Zod `place.schema.ts` : `PlaceSchema`/`PlaceAdnSchema`/`PlaceWithAdnSchema`. **Décision Zod UUID** : regex permissive au lieu de `.uuid()` strict (Zod 4 valide RFC 4122 v4 nibbles, incompatible avec UUIDs séquentiels dev). `data-source.supabase.ts` durci avec parseRows pivot DB flat → TS nested + `safeParse` fail-safe.
- `refactor(place)` `data/seed/places.ts` : 12 IDs slug (`place_bo_zinc`) → UUID séquentiel (`00000000-0000-0000-0000-000000000001`). Side-effect bonus : `analytics.ts` `UUID_RE` matche désormais, `place_id` n'est plus stripé à `null` dans les events.
- `chore(deps)` `zod@4.4.3` ajouté.

### Navigation & shell (Story 3.1)
- `feat(infra)` `(tabs)/_layout.tsx` réécrit avec TabBar canonique 5 onglets (Story 1.3). FAB stub V1 = `Alert.alert` (vraie SpawtSheet livrée Story 4.2). Écrans stub `carte.tsx` + `meute.tsx` avec EmptyState. Composant `EmptyState.tsx` créé (UX spec §1329/§1411).

### Home & feed personnalisé (Story 3.3c)
- `feat(feed)` `(tabs)/index.tsx` refondu en HomeD canonique : `Masthead` daté → `ModeStories` chips → `UneCarousel` top 3 → `ChatBubble edito` → `FeuilletonRow`. 5 nouveaux composants. 5 events analytics. Moment `home_edito` ajouté à `CHAT_MOMENTS` + 5 strings i18n (Guide volontairement vide).

### Fiche lieu (Story 3.4 + 3.6 + 3.7 intégrés)
- `feat(place)` `app/place/[id].tsx` refondu (UX spec §1127) : header overlay (back / heart / share) → photo hero → titre Klinsman → CTAs Appel/WhatsApp → MatchScore + Stars + distance → signaux → section ADN (AdnTags ou « ADN en construction ») → InfoLines → sticky CTA bas. Composant `AdnTags.tsx` créé (chips polarité, radar préservé pour fiche spawter). 5 events analytics : `place_viewed` (referrer `?ref=`), `place_first_view`, `adn_under_construction_seen`, `place_call_tapped`, `place_whatsapp_tapped`.

### Recherche & filtres (Story 3.5)
- `feat(search)` écran `app/search.tsx` modal au root + moteur pur `lib/search.ts` (accent-insensitive NFD, filtres AND, pondération nom×3 + cuisine×2 + neighborhood×1). 3 composants : `SearchBar`, `FilterChips`, `FilterSheet` (Modal RN natif). 2 events analytics : `search_submitted` (debounce 800ms + dedup), `filter_applied`. `storage.ts` étendu avec `getRecentSearches`/`addRecentSearch`/`clearRecentSearches` (cap 10 FIFO).

### Favoris (Story 3.6)
- `feat(favorites)` `spawter-store.ts` étendu : `savedPlaceIds: Set<string>` + `toggleSaved` + `isSaved`. Local-first immédiat. Option A V1 (pas de sync Supabase). Écran `app/saved.tsx` + composant `ListeCard.tsx`. 2 events analytics : `place_saved` / `place_unsaved`. Signal matching `FAVORITE_BONUS=0.05` capped dans `computeRawScore`.

### Partage (Story 3.7)
- `feat(share)` bouton share header fiche lieu — API native `Share.share` RN. Payload via i18n `share.message_template`. 2 events analytics : `share_initiated` / `share_completed`. URL `https://spawt.ci/place/<uuid>` — universal links Sprint 2.

### Verify
- `tsc --noEmit` : 0 erreur
- `npm run lint:vocab` : ✓ Vocabulaire SPAWT respecté
- `npm run i18n:check` : ✓ Aucune string FR hardcodée hors fr.json
- `npm test` : **153 passed / 4 skipped / 0 failed** (23 suites passées)

### Triple sign-off
- ⏳ **Stéphanie** — review tech pending (matrice 4 devices Tecno/Infinix/Samsung A + iPhone, TTI 3G < 3s feed / < 2s fiche)
- ⏳ **Kidam** — analytics events conformes events.md, dashboard funnel cohorte Epic 3 à monter
- ⏳ **Alexandre** — Test Tantie Rose sur HomeD édito Chat + Masthead premium feeling + AdnTags wording + sticky CTA fiche

---

## v1.2.6 — Story 2.3a round 3 : 31 patches code review Epic 2 (2026-05-18)

**Round 3 du code review Epic 2 (2026-05-18) : 31/31 patches appliqués (P-01 → P-31 round 3), 14 defers tracés (D-1 à D-14 round 3 dans [`deferred-work.md`](_bmad-output/implementation-artifacts/deferred-work.md)), 5 decisions en attente sign-off humain (DN-1 audit verbal Alexandre wording Tantie Rose CGV/géoloc, DN-2 doc drift Kidam `events.md`, DN-3 voix du Chat post-Google/Apple, DN-4 ARTCI `revokeConsent`, DN-5 sémantique filter `v !== 0` skip vs neutral résolu). Story 2.3a reste en `review` en attente sign-off triple Stéphanie / Kidam / Alexandre. Acceptance Auditor confirme **33/34 patches Round 2 corrects** (P-19 reclassé P-12 round 3 — refactor cosmétique). Triple gate verte (tsc 0 erreur, lint:vocab ✓, i18n:check ✓, **97 tests passed / 4 skipped / 0 failed**).**

### OAuth / Crypto (P-01 → P-05)
- `fix(auth)` P-01 — `GoogleButton.tsx` + `AppleButton.tsx` : `generateSecureNonce()` refactor sur `Crypto.getRandomBytes(16)` (expo-crypto) au lieu de `globalThis.crypto.getRandomValues`. RN Hermes n'expose pas `globalThis.crypto` nativement → le pattern précédent désactivait silencieusement les boutons sur device réel.
- `fix(auth)` P-02 — `GoogleButton.tsx` : ajout `processedTokenRef` pour idempotency du useEffect réponse Google. Évite que `signInWithIdToken` soit appelé 2× si le parent recrée `onError` à chaque render.
- `fix(auth)` P-03 — `GoogleButton.tsx` : `platformClientId` Platform-aware (`iOS → iosClientId`, `Android → androidClientId`, web → webClientId). Un `iosClientId` truthy sur Android ne configure plus rien silencieusement.
- `fix(auth)` P-04 — `GoogleButton.tsx` : `response.type === "error"` propage désormais via `onError?.("auth.error_google_unavailable")`. Plus de bouton silencieux post-error.
- `fix(auth)` P-05 — `GoogleButton.tsx` : `useAuthRequest` config mémoïsée via `useMemo([webClientId, iosClientId, androidClientId, hashedNonce])`. Plus de re-init à chaque render parent.

### Edge Functions security (P-06 → P-11)
- `fix(auth)` P-06 — `otp-verify/index.ts` : `updateUserById` error check + un-burn + return 500 `session_provisioning_failed`. Plus de continuation silencieuse avec un user sans email valide.
- `fix(auth)` P-07 — `otp-send/index.ts` : `phoneCount` query error check explicite → 500 `rate_limit_check_failed`. Bypass rate-limit phone bloqué si Supabase query intermittent. Idem `ipCount`.
- `fix(auth)` P-08 — `otp-send/index.ts` + `otp-verify/index.ts` : `AbortSignal.timeout(10_000)` sur les fetch Termii. Plus d'attente jusqu'au cap Supabase 60s + return 504 `provider_timeout` distinct.
- `fix(auth)` P-09 — `otp-send/index.ts` + `otp-verify/index.ts` : CORS fallback `allowed[0]` retiré → toujours `"null"` pour origin non-whitelistée. Plus de comportement contradictoire (browser bloque + serveur a quand même répondu une whitelisted origin au mauvais demandeur).
- `fix(auth)` P-10 — `otp-verify/index.ts` : `isTransient` détecte aussi les erreurs `createUser` sans `code` ni `status` via regex sur le message (`/timeout|network|fetch|ECONN|temporarily/i`). Plus de classification "duplicate" erronée pour les CrashedRPC.
- `fix(auth)` P-11 — `otp-verify/index.ts` : `unburn()` log `console.warn` si l'update échoue. Diagnostic en cas de lock-out user.

### OTP screen (P-12 → P-16)
- `refactor(auth)` P-12 — `otp.tsx` : `setAttempts` simple read+set `const nextAttempts = attempts + 1; setAttempts(nextAttempts)` au lieu du functional setter alambiqué de Round 2. Le gate `submitting` empêche déjà le double-tap.
- `fix(auth)` P-13 — `otp.tsx` : split `abortRef` en `submitAbortRef` + `resendAbortRef`. Un tap rapide submit→resend ne tue plus le fetch de l'autre flow.
- `fix(auth)` P-14 — `otp.tsx` : `useEffect([ready, friction, submitting])` (au lieu de `[ready]` seul). Plus d'auto-submit malgré `friction = true` si attempts atteint 3 entre setDigits et l'effet.
- `fix(auth)` P-15 — `otp.tsx` : `onResend` reset `error` au début. Plus d'erreur précédente affichée pendant le nouveau call.
- `fix(auth)` P-16 — `otp.tsx` + `phone.tsx` : `maskPhone` retourne `"REDACTED"` au lieu du numéro en clair quand `length < 6`. Plus de fuite analytics sur deep-link malformé.

### Phone screen (P-17 + P-18)
- `fix(auth)` P-17 — `phone.tsx` : `timeoutRef` cleanup avant chaque nouveau `setTimeout` + dans cleanup unmount. Plus de timer orphelin qui aborterait un nouveau fetch.
- `fix(auth)` P-18 — `phone.tsx` : `setSending(true)` guard dans la branche démo. Plus de double-push vers `/otp?demo=1` sur tap rapide.

### Calibration / Palais-Reveal (P-19 → P-22)
- `fix(onboarding)` P-19 — `palais-reveal.tsx` : `mountedRef` guard dans `onContinue` catch. Plus de setState-after-unmount React warning.
- `fix(onboarding)` P-20 — `palais-reveal.tsx` : `finally { setSubmitting(false) }` ajouté. Le CTA ne reste pas en submitting visuel pendant la transition `router.replace`.
- `test(onboarding)` P-21 — `PalaisRevealScreen.test.tsx` : `mockStackScreen` capture `options` passées à `<Stack.Screen>` + assertion `gestureEnabled=true` au mount. Régression P-24 désormais détectable.
- `test(onboarding)` P-22 — `PalaisRevealScreen.test.tsx` : test "finalize throw" assert désormais que `onboarding_completed` n'est PAS émis. Couverture explicite du timing track APRÈS finalize success.

### Profile (P-23 + P-24)
- `fix(onboarding)` P-23 — `profile.tsx` : `alphaCount(trimmedName) >= 2` au lieu de `NAME_RE.test(trimmedName)` (présence d'1 lettre/chiffre). Bloque les noms `"a😀😀..."` (1 lettre + N emoji).
- `fix(onboarding)` P-24 — `profile.tsx` : `capGraphemes(v, 50)` synchroniquement dans les onChangeText display_name + neighborhood. L'user ne peut plus dépasser la limite et se voir refuser silencieusement.

### Storage / Store (P-25 + P-26)
- `fix(infra)` P-25 — `storage.ts` : `migrationPromise` reset à null sur rejection. Plus de blocage permanent des writes consent si une migration crash.
- `feat(infra)` P-26 — `spawter-store.ts` : `recordConsent` retourne `Promise<boolean>` (true = write effectif, false = no-op set-once). Les callers analytics peuvent différencier les replays idempotents des écritures réelles.

### Apple-specific (P-27 + P-28)
- `fix(auth)` P-27 — `AppleButton.tsx` : `if (!existingName) setDraftField("display_name", ...)`. N'écrase plus un nom déjà saisi par l'user avant Apple Sign-In.
- `fix(auth)` P-28 — `AppleButton.tsx` : `capGraphemes(composed, 50)` sur le nom Apple. Plus de pousser un draft hors-borne ProfileScreen.

### Consent (P-29 + P-30)
- `fix(onboarding)` P-29 — `consent.tsx` : try/catch sur `recordConsent` + setError visible si throw. Plus de continuation silencieuse sur erreur store.
- `fix(onboarding)` P-30 — `consent.tsx` : `mountedRef` guard + `setError` state. Plus de setState-after-unmount post `router.push`.

### Tests (P-31)
- `test(auth)` P-31 — `OtpScreen.test.tsx` : test live mode `setSession failure` scaffold `it.skip` car `isSupabaseConfigured` mocké statiquement au module-level rend le toggle live/demo non-trivial dans un test isolé. Defer D-14 round 3 : suite live dédiée Sprint 2 (`jest.resetModules` + ré-import).

### Verify

| Audit | Résultat |
|---|---|
| `cd app && npx tsc --noEmit` | ✓ 0 erreur |
| `cd app && npm run lint:vocab` | ✓ vocab respecté |
| `cd app && npm run i18n:check` | ✓ aucune string FR hardcodée |
| `cd app && npm test` | ✓ **97 tests / 18 suites passent + 4 skipped + 0 failed** |

### Decisions resolved (DN-1 → DN-5)

- **DN-1 (Alexandre)** — Wording temporaire CGV/géoloc validé en self-audit brand contre les invariants `project-context.md` (voix Tantie Rose conforme). Sign-off Alexandre formel = étape process humaine avant merge `main`, pas de patch code requis.
- **DN-2 (Kidam)** — `docs(analytics)` `documentation/analytics/events.md` : table `calibration_answered` mise à jour avec `value (-0.4 | 0 | +0.4 | null)` + `skipped?: boolean` + blockquote sémantique (skip vs neutral résolu vs directionnel). Filtrage downstream documenté.
- **DN-3 (Alexandre)** — Voix du Chat post-Google/Apple : `chat(voice)` `chat-voice.ts:CHAT_MOMENTS` — commentaire de traçabilité ajouté actant la décision « réutiliser `post_calibration` » (aucun écran post-auth ne monte ChatBubble, le Chat parle uniquement à `palais-reveal` qui suit l'auth dans le funnel). Pas de nouvelles clés i18n.
- **DN-4 (juriste/Stéphanie)** — ARTCI compliance set-once : `docs(infra)` `spawter-store.ts:recordConsent` JSDoc enrichi avec le contrat set-once + le path explicite de révocation via DELETE /me (Cahier §5.2, soft-delete + anonymisation J+30, à livrer avant beta publique). L'invariant set-once protège l'auditabilité ARTCI du timestamp ; un `revokeConsent` séparé casserait cette garantie.
- **DN-5 (Stéphanie/Kidam)** — `fix(onboarding)` filter sémantique : `palais-reveal.tsx:45-49` + `spawter-store.ts:152-156` passent à `(v): v is number => v !== null` (drop le `&& v !== 0`). Le `value=0` issu d'un mix posa+néga délibéré est désormais compté comme une vraie réponse dans la confidence (cohérent avec sa nature de signal équilibré). Seul le skip explicite (sentinel `null`, P-33) est exclu. Test dédié `finalize-onboarding.test.ts:DN-5` lock le nouveau comportement.

### Triple sign-off

Toujours pending (process humain). **Statut story 2.3a : reste `review`** — l'intégralité des patches + décisions est techniquement résolue, attente sign-off formel Stéphanie/Kidam/Alexandre avant merge `main`.

---

## v1.2.5 — Story 2.3a round 2 : 34 patches code review Epic 2 (2026-05-18)

**Round 2 du code review Epic 2 (2026-05-18) : 34/34 patches appliqués (P-01 → P-34), 16 defers tracés [`deferred-work.md`](_bmad-output/implementation-artifacts/deferred-work.md), 4 decisions résolues (D-A → P-32 wording temporaire, D-B → defer D-16 SMTP sandbox Stéphanie, D-C → P-33 sentinel null, D-D → P-34 variante b autoconfig). Story 2.3a repasse en `review` pour sign-off Stéphanie / Kidam / Alexandre. Sécurité OAuth durcie (nonce CSPRNG strict, anti-replay OIDC, CORS Edge Functions restreint via `ALLOWED_ORIGINS`, mismatch user/session bloqué, compensation un-burn OTP). UX OTP affinée (codes erreurs distincts `expired`/`already_used`/`invalid`, paste handler corrigé, AbortController actif, friction reset au resend). Calibration : sentinel `null` distingue skip explicite de neutral résolu. Profile : validation graphème pour emoji surrogate. Storage : migration race-safe via promesse mémoïsée. Triple gate verte (95 tests passed / 3 skipped / 0 failed) + smoke web bundle OK (2.6 MB).**

### OAuth security (P-01 → P-06)
- `fix(auth)` P-01 — `GoogleButton.tsx` + `AppleButton.tsx` : nonce CSPRNG strict (`globalThis.crypto.getRandomValues`), hard-fail `auth.error_crypto_unavailable` si indisponible. Plus de fallback `Math.random()` qui défait l'anti-replay OIDC d'un identityToken Apple/Google volé.
- `fix(auth)` P-02 — `GoogleButton.tsx` : `WebBrowser.maybeCompleteAuthSession()` déplacé du top-level vers un `useEffect(() => {...}, [])`. Évite le side-effect à chaque import / hot-reload.
- `fix(auth)` P-03 — `GoogleButton.tsx` : prop `disabled` du bouton gate sur `hashedNonce !== null` + `cryptoReady`. Évite la race entre tap user et résolution `Crypto.digestStringAsync` (Supabase rejetait le token en silence sans nonce).
- `fix(auth)` P-04 — `AppleButton.tsx` : persiste `credential.email` dans `draft.email` (Apple ne le renvoie qu'à la 1re auth → account recovery). Ajout champ `OnboardingDraft.email: string | null`.
- `fix(auth)` P-05 — `GoogleButton.tsx` + `AppleButton.tsx` : `auth_signed_in { method, demo: !isSupabaseConfigured }` émis aussi pour Google + Apple (aligné `events.md:128`).
- `test(auth)` P-06 — `PhoneScreen.test.tsx` : tautologie `length >= 0` remplacée par assertion stricte `> 0` sur le bouton Apple.

### Edge Functions (P-07 → P-11)
- `fix(auth)` P-07 — `supabase/functions/otp-verify/index.ts` : si provisioning user (createUser/listUsers) ou émission session (generateLink/verifyOtp) échoue après le burn atomique du `pinId`, on UN-burn (`verified_at = null`) pour permettre une nouvelle tentative. Trade-off : on prend replay-risk (fenêtre minuscule, pinId Termii TTL 5 min) vs user-locked-out.
- `fix(auth)` P-08 — `otp-verify/index.ts` : assertion `verifyData.session.user.id === userId` avant de renvoyer les tokens. Bloque le mismatch silencieux lié à une collision sur l'email synthétique (cf. defer D-16).
- `fix(auth)` P-09 — `otp-verify/index.ts` : `createUser` distingue erreurs `user_already_exists` / `phone_exists` / `email_exists` (continue → listUsers OK) vs transients 5xx/429 (return 500 `provisioning_transient_error` + un-burn).
- `fix(auth)` P-10 — `otp-send/index.ts` : check `insertError` après `.insert()` (mock + live) — return 500 `audit_insert_failed` au lieu de SMS sent / DB row absent silencieusement.
- `fix(auth)` P-11 — `otp-send/index.ts` + `otp-verify/index.ts` : **CORS strict** via env `ALLOWED_ORIGINS` (CSV), origin reflétée jamais `*`. Empêche un site malveillant de POST avec l'anon key et brûler le quota SMS d'une victime. READMEs mis à jour.

### OTP screen (P-12 → P-19)
- `fix(auth)` P-12 — `otp.tsx` : distinction des codes d'erreur server (`no_pending_otp` → `auth.error_otp_expired`, `otp_already_used` → `auth.error_otp_already_used`, autres 400/401 → `auth.error_invalid_otp`). 2 nouvelles clés i18n.
- `fix(auth)` P-13 + P-15 — `otp.tsx` : `abortRef` stocké via `useRef` et `.abort()` dans cleanup (onSubmit + onResend). AbortError swallowed silencieusement.
- `fix(auth)` P-14 — `otp.tsx` : `setCooldown(RESEND_COOLDOWN_S)` déplacé APRÈS `resp.ok` dans `onResend`. Plus de blocage 30s si fetch échoue.
- `fix(auth)` P-16 — `otp.tsx` : paste handler distribue désormais à partir de `cell[0]` quelle que soit la cellule du paste. Plus de clobber des premiers digits sur iOS auto-fill SMS dump arrivant cell[3].
- `fix(auth)` P-17 — `otp.tsx` : `onResend` reset `attempts` en plus de `cooldown` au succès. La friction ne persiste plus post-resend.
- `fix(auth)` P-19 — `otp.tsx` : `setAttempts` via functional setter `(a) => a + 1`. Plus de stale closure sur double-tap.

### Phone screen (P-18 + P-20 + P-21)
- `fix(auth)` P-18 — `phone.tsx` : `setOauthError(null)` au tap "Recevoir mon code". Plus d'erreur Google/Apple périmée pendant le flow OTP.
- `fix(auth)` P-20 — `phone.tsx` : `AbortController` + `setTimeout(30_000)` sur le fetch `otp-send`. Affiche `auth.error_network` après timeout.
- `fix(auth)` P-21 — `phone.tsx` : `mountedRef` guard + cleanup `.abort()` au unmount.

### Calibration / Palais-Reveal (P-22 → P-28 + P-33)
- `fix(onboarding)` P-22 — `palais-reveal.tsx` : `track("onboarding_completed")` déplacé APRÈS `await finalizeOnboarding()` réussi. Le funnel KPI Kidam ne gonfle plus vs taux de finalize réel.
- `fix(onboarding)` P-23 — `palais-reveal.tsx` : `submittingRef = useRef(false)` + `useEffect([submitting])`. Plus de stale closure dans le BackHandler listener (race entre commit React et back press).
- `fix(onboarding)` P-24 — `palais-reveal.tsx` : `<Stack.Screen options={{ gestureEnabled: !submitting }} />` ajouté pour bloquer aussi le swipe-back iOS pendant finalize.
- `fix(onboarding)` P-25 — `calibration.tsx` : flag `skipped: true` dans `track("calibration_answered")` pour distinguer skip explicite vs neutral résolu via cartes. Type `CalibrationAnswered.skipped?: boolean` ajouté.
- `test(onboarding)` P-26 — `CalibrationScreen.test.tsx` : test `Pas d'avis` → assert `value: null`, `skipped: true`, `setCalibration(axis, null)`.
- `fix(onboarding)` P-27 — `palais-reveal.tsx` : `toRadar` clamp `[0, 1]` + null → 0.5. Garde contre drift store (NaN, valeur hors plage).
- `fix(onboarding)` P-28 — `spawter-store.ts` : `recordConsent` log `__DEV__ console.warn` si caller tente un revoke (`accepted=false`) après timestamp set. Documente l'invariant set-once ARTCI (trigger SQL `assert_consent_set_once`).
- `feat(onboarding)` **P-33** (ex-D-C) — sentinel `null` pour calibration skip explicite. `OnboardingDraft.calibration_answers: Record<axis, number | null>`, `setCalibration(axis, value: number | null)`, `CalibrationAnswered.value: -0.4 | 0 | 0.4 | null`. `palais-reveal.tsx` + `spawter-store.ts` filtrent `(v): v is number => v !== null && v !== 0`. `finalizeOnboarding` normalise `null → 0` à la frontière DB (axe_* `REAL NOT NULL`).

### Profile (P-29 + P-30)
- `fix(onboarding)` P-29 — `profile.tsx` : `NAME_RE.test(trimmedName)` au lieu de la valeur brute. Cohérence avec `trim().length >= 2`.
- `fix(onboarding)` P-30 — `profile.tsx` : comptage en graphèmes via `Array.from(str).length`. Emoji surrogate pairs préservés. `maxLength` TextInput bumpé à 100 (hard cap UTF-16), validation borne à 50 graphèmes.

### Storage (P-31)
- `fix(infra)` P-31 — `storage.ts` : `_consentMigrationDone` boolean remplacé par une promesse mémoïsée (`migrationPromise: Promise<void> | null`). Tous les appelants concurrents `setConsent`/`getConsent` `await` la même promesse. Idempotent + race-safe.

### Decisions résolues (P-32, P-34)
- `feat(i18n)` **P-32** (ex-D-A) — `fr.json` : wording temporaire Tantie Rose pour `consent.cgv_body` + `consent.geoloc_body`. Remplace `[pending juriste]` qui aurait bloqué le merge `main`. Audit verbal Alexandre à coordonner. Juriste passe en review derrière (le wording final restera DR-CGV-01 avant lancement public).
- `chore(infra)` **P-34** (ex-D-D) — **résolu en variante (b)** : `expo-auth-session` et `expo-crypto` n'ont pas de `app.plugin.js` dans `node_modules` → autoconfig SDK 55 confirmé. Tenter de les ajouter à `app.json:plugins` casse `expo export` avec `PluginError: Unable to resolve a valid config plugin for expo-auth-session`. Entries NON ajoutées (variante (a) initialement tentée puis annulée). Smoke `expo export --platform web` vert (bundle 2.6 MB).

### Verify
- `cd app && npx tsc --noEmit` : 0 erreur ✓
- `cd app && npm run lint:vocab` : ✓ Vocabulaire SPAWT respecté
- `cd app && npm run i18n:check` : ✓ Aucune string FR hardcodée
- `cd app && npm test` : **95 tests passent / 18 suites + 3 skipped (PGlite scaffold) / 0 failed** ✓
- `cd app && npx expo export --platform web` : bundle 2.6 MB compile sans erreur ✓

### Triple sign-off
- **Stéphanie** (tech) : pending — review (a) compensation un-burn P-07 (trade-off replay-risk vs lockout), (b) CORS `ALLOWED_ORIGINS` à provisionner avant alpha live (sinon CORS = `"null"`, browsers bloquent), (c) défer D-16 SMTP désactivé côté projet Supabase alpha Termii sandbox.
- **Kidam** (analytics) : pending — `calibration_answered.value: null | -0.4 | 0 | 0.4` + `skipped?: boolean` (P-25 + P-33) à documenter dans `events.md`. Funnel `onboarding_completed` désormais émis APRÈS finalize success (P-22) — dashboard à recalibrer.
- **Alexandre** (brand) : pending — audit verbal Tantie Rose sur `consent.cgv_body` + `consent.geoloc_body` (P-32). Audit verbal aussi sur les 3 nouveaux messages d'erreur OTP (`error_otp_expired` / `error_otp_already_used` / `error_crypto_unavailable`).

### Résidus / à suivre (deferred-work.md round 2)
- **D-16** : `auth.admin.generateLink` SMTP send vers email synthétique. Sign-off Stéphanie alpha Termii sandbox avec SMTP désactivé côté projet Supabase. Pas de code à patcher V1.
- 15 autres defers tracés dans [`deferred-work.md`](_bmad-output/implementation-artifacts/deferred-work.md) section round 2.

---

## v1.2.4 — Story 2.3a : Google + Apple Sign-In + session JWT serveur ouvrable (2026-05-17)

**Résout D1+D2 de la review Epic 2 (2026-05-17). Google Sign-In + Apple Sign-In wirés sous le bouton OTP primaire de `phone.tsx`. La session Supabase Auth s'ouvre désormais bout-en-bout en mode live : `otp-verify` retourne `{access_token, refresh_token, user_id}` via le pattern `auth.admin.generateLink({type:'magiclink'})` + `verifyOtp` server-side (tokens GoTrue officiels, refresh natif côté SDK mobile), le client mobile appelle `supabase.auth.setSession()` avant de naviguer vers `/profile`. Conséquence : `finalizeOnboarding` Story 2.6 ne throw plus `FINALIZE_NO_AUTH_USER` en mode live. AC #6 review aussi résolu : Resend + Change phone rendus DANS le panneau friction quand `attempts >= 3`. Tests Deno otp-send/otp-verify scaffoldés (validation payload + CORS + env, success path = défer alpha).**

- `feat(auth)` Story 2.3a AC #3 — `supabase/functions/otp-verify/index.ts` : remplace le stub `{user_id}` par un retour `{access_token, refresh_token, user_id}`. Pipeline interne : `admin.createUser({phone, email: <synth>, phone_confirm, email_confirm})` (ou `listUsers({perPage:1000})` fallback P6) → `admin.updateUserById` si email manquant (legacy) → `admin.generateLink({type:'magiclink', email})` → `anonClient.verifyOtp({type:'magiclink', token_hash})` → tokens retournés. Email synthétique format `phone-<userId>@phone.spawt.local`, non exposé UI.
- `feat(auth)` Story 2.3a AC #3 — `app/app/(onboarding)/otp.tsx` : après `otp-verify` 200, lit `access_token` + `refresh_token` et appelle `supabase.auth.setSession({...})` avant les tracks + nav. Erreur setSession → toast `auth.error_network`, pas de nav.
- `feat(auth)` Story 2.3a AC #1 — `app/src/components/auth/GoogleButton.tsx` créé. `expo-auth-session/providers/google` flow id_token implicit + nonce SHA256 via `expo-crypto`. Au retour idToken → `supabase.auth.signInWithIdToken({provider:'google', token, nonce})`. Lit `googleClientId` / `googleIosClientId` / `googleAndroidClientId` depuis `Constants.expoConfig.extra` ou env `EXPO_PUBLIC_GOOGLE_*_CLIENT_ID`. Démo / config absente : toast graceful (`auth.demo_google_unavailable` / `auth.error_google_unavailable`).
- `feat(auth)` Story 2.3a AC #2 — `app/src/components/auth/AppleButton.tsx` créé. iOS only (Platform.OS + `isAvailableAsync()`). Utilise le composant natif `AppleAuthentication.AppleAuthenticationButton` (style guide Apple §4.0). Nonce raw + hash SHA256 (Apple veut hash, Supabase veut raw). `AppleAuthentication.signInAsync({requestedScopes:[FULL_NAME, EMAIL], nonce})` → `signInWithIdToken({provider:'apple', token, nonce: rawNonce})`. Pre-fill `draft.display_name` depuis `credential.fullName` (Apple ne renvoie ces champs qu'à la 1re auth). `ERR_CANCELED` silencieux.
- `feat(auth)` Story 2.3a AC #1+#2 — `app/app/(onboarding)/phone.tsx` : retire le commentaire « REPORTÉS » de la Story 2.3, ajoute séparateur « Or » + `<GoogleButton/>` + `<AppleButton/>` sous le bouton OTP primaire. État local `oauthError` rendu en `<Text testID="phone-oauth-error">`.
- `fix(auth)` Story 2.3a AC #6 — `app/app/(onboarding)/otp.tsx` : Resend + Change phone rendus DANS le `<View testID="otp-friction">` quand `friction === true` (3+ essais ratés). Hors friction, conservés en bas du screen comme avant.
- `feat(infra)` Story 2.3a AC #4 — `supabase/functions/otp-send/index.test.ts` + `supabase/functions/otp-verify/index.test.ts` créés (Deno). Couvrent : validation payload (E.164, OTP regex, JSON parsing), méthodes HTTP (OPTIONS preflight, POST, autres → 405), CORS headers, missing env vars → `edge_misconfigured`. Refactor `index.ts` des 2 functions : extraction d'un `handleRequest` exporté testable, `Deno.serve(handleRequest)` reste l'entry point. Success path complet = défer alpha (mock Supabase admin SDK non trivial sans projet live).
- `feat(infra)` Story 2.3a AC #5 — `supabase/functions/otp-verify/README.md` réécrit : nouveau contrat `{access_token, refresh_token, user_id}`, pipeline interne documenté (createUser → updateUserById → generateLink → verifyOtp), pourquoi pas JWT signing direct (refresh_token fabriqué ≠ GoTrue → logout 1h), env vars `SUPABASE_ANON_KEY` requis explicitement. README otp-send : note Story 2.3a ajoutée.
- `chore(infra)` Story 2.3a — `app.json` : ajout `ios.usesAppleSignIn: true` + plugins `expo-apple-authentication` + `expo-web-browser`. `package.json` : ajout deps `expo-apple-authentication@~55.0.13`, `expo-auth-session@~55.0.16`, `expo-crypto@~55.0.15`, `expo-web-browser@~55.0.16` (versions Expo SDK 55 strict).
- `test(auth)` Story 2.3a — `__tests__/components/PhoneScreen.test.tsx` : mock `GoogleButton` + `AppleButton` (évite deps natives en Jest), 2 nouveaux tests « Google button rendu » + « Apple button rendu sur iOS ». `__tests__/components/OtpScreen.test.tsx` : mock `supabase.auth.setSession`, nouveau test « 3 essais → friction panel contient Resend + Change phone », nouveau test « démo : setSession jamais appelé ».

### Verify
- `npx tsc --noEmit` : 0 erreur ✓
- `npm run lint:vocab` : ✓ Vocabulaire SPAWT respecté
- `npm run i18n:check` : ✓ Aucune string FR hardcodée
- `npm test` : 94 tests passent / 18 suites + 3 skipped ✓
- `npx expo export --platform web` : bundle compile sans erreur ✓
- Tests Deno : à exécuter en CI (Deno non installé localement Windows).

### Triple sign-off
- **Stéphanie** (tech) : pending — review pattern `generateLink + verifyOtp` server-side (Edge Function), trade-off email synthétique, alpha Termii sandbox green à valider avec projet Supabase live.
- **Kidam** (analytics) : pending — `auth_signed_in { method: "google" | "apple" }` déjà présent dans `events.md` ligne 128 (P10 appliqué).
- **Alexandre** (brand) : pending — voix du Chat post-Google/post-Apple identique à post-OTP (pas de variant dédié — décision : réutiliser le pattern). Test Tantie Rose sur les 2 boutons « Continuer avec Google » / « Continuer avec Apple » (wording standard, conforme).

### Résidus / à suivre (deferred-work.md)
- **OAuth provider config** : `googleClientId` / `googleIosClientId` / `googleAndroidClientId` à provisionner côté Supabase Auth + Google Cloud Console + Apple Developer. Sans config, les boutons rendent toast graceful « Google indisponible » / « Apple indisponible » — pas de crash.
- **Tests Deno success path** : nécessite mock Supabase admin SDK ou test contre projet Supabase de test. À câbler en CI dédiée Supabase functions.
- **Email synthétique en DB** : `auth.users.email = phone-<userId>@phone.spawt.local` pollue la table. Trade-off accepté V1 (alternative = JWT signing direct → refresh KO après 1h). Si écran de récupération email ajouté Sprint 2+, prévoir `updateUserById` pour basculer.
- **`listUsers({perPage:1000})` plafond** : au-delà de 1000 spawters auth, basculer sur query SQL directe `auth.users WHERE phone = $1`. Defer hardening pré-public.

---

## v1.2.2 — Epic 2 livré : funnel onboarding complet (Splash → Palais initial) (2026-05-17)

**Batch des 5 stories d'Epic 2 (2.2 → 2.6) livré en review en une seule itération. Le funnel onboarding est complet de bout en bout : Splash `gr-night` → Consent ARTCI bloquant → Phone OTP → OTP 6 cases → Profile 6 champs (nom + quartier + 4 PII) → Calibration 5 questions `OnbMidfi` cartes visuelles → Palais Reveal `gr-night` + premier titre Touriste → `(tabs)`. Mode démo Expo Go traversable sans Supabase ni Termii (`123456` accepte OTP). Mode live consomme migrations 0006 (rename `data_consent_at` → `cgv_accepted_at`), 0007 (`otp_attempts` rate-limit + Termii pin_id), 0008 (`user_palais` 5 axes + RLS). Edge Functions Deno `otp-send` / `otp-verify` scaffoldées en `supabase/functions/` (non déployées, READMEs livrés). `finalizeOnboarding` réécrit : `auth.uid()` + persist `cgv_accepted_at`/`geoloc_consent_at` + reset draft. Triple gate verte + 90 tests passent + smoke web compile (bundle 2.6 MB).**

- `feat(onboarding)` Story 2.2 — Splash `gr-night` (`LinearGradient gradient.night`) + CTA « Entrer dans la Meute » émettant `onboarding_started`. Consent ARTCI bloquant : 2 checkboxes (`ConsentCheckbox` interne, `accessibilityRole="checkbox"`, hit slop 8), CatBubble intro Touriste, bouton « Continuer » gated tant que `!cgv || !geoloc`. Émissions ordonnées `consent_recorded(cgv) → consent_recorded(geoloc) → onboarding_step_completed{step:"consent"}`.
- `feat(onboarding)` Story 2.3 — `phone.tsx` réécrit (regex CIV stricte `+225(0[157]|2)\d{8}` + fallback étranger, `fetch /functions/v1/otp-send`, 429/500 toasts, démo bypass). `otp.tsx` créé (6 cases auto-advance, autoFocus cell-0, backspace retro, auto-submit, mode démo `123456`, panneau friction après 3 essais, cooldown 30s renvoi). Google/Apple buttons reportés Story 2.3a (deps natives non installées).
- `feat(onboarding)` Story 2.4 — `profile.tsx` étendu de 4 à 6 champs (ajout `country_code` + `origin_country_code` avec « Préfère ne pas dire »). Validation 5 champs requis, `accessibilityRole="radio"` sur Choice, `minHeight: 44`. Émet `onboarding_step_completed{step:"profile"}`.
- `feat(onboarding)` Story 2.5 — Migration `0008_create_user_palais.sql` (PK `spawter_id` overwrite, 5 axes `real CHECK BETWEEN -1 AND 1`, RLS, trigger updated_at). Primitive `OnbCard` (grille 2 colonnes selected gold). Moteur pur `calibration-mapping.ts` (`CALIBRATION_QUESTIONS` 5 axes × 24 cartes, `resolveDirection` 0→neutral, all-neg→neg, all-pos→pos, mix→neutral). `calibration.tsx` réécrit OnbMidfi multi-select + progress bar 5 segments. Émet `calibration_answered` par question puis `onboarding_step_completed{step:"calibration"}` puis push `palais-reveal`. **Critical path Epic 2 §5.2 #4 résolu**.
- `feat(onboarding)` Story 2.6 — `palais-reveal.tsx` créé : `gr-night` plein écran + ChatBubble `post_calibration` variant `edito` + PalaisRadar `underConstruction` (confidence=0) + premier titre « Touriste » `palette.gold` + CTA. `OnboardingDraft.started_at: number | null` ajouté. Splash CTA écrit `started_at = Date.now()`. `finalizeOnboarding` réécrit : `auth.uid()` en mode live (fallback `SAMPLE_SPAWTER.id` démo), persist `cgv_accepted_at`/`geoloc_consent_at`, local-first + fire-and-forget Supabase, reset draft. Émet `onboarding_completed` avec `time_to_complete_seconds` + `palais_initial_dominant_axes`. **Clôt Epic 2**.
- `feat(infra)` Migration `0006_rename_data_consent_to_cgv_accepted.sql` — rename `spawters.data_consent_at` → `cgv_accepted_at`, recréation du trigger set-once `assert_consent_set_once`. Down migration restaure version 0005. `supabase/README.md` table « État Sprint 1 » mise à jour : 0006 (2.2), 0007 (2.3 `otp_attempts`), 0008 (2.5 `user_palais`), 0009-0014 décalées d'1 cran.
- `feat(infra)` Edge Functions Deno scaffoldées :
  - `supabase/functions/otp-send/{index.ts, README.md}` — Termii bridge + rate-limit (5 envois/phone/h, 20/IP/h) + `MOCK_TERMII=true` mode CI.
  - `supabase/functions/otp-verify/{index.ts, README.md}` — Termii verify + provisioning user via `auth.admin.createUser({phone, phone_confirm:true})`. Stub V1 : retourne `{user_id}`, l'émission session JWT direct est traçée Defer (Story 2.3 §7).
- `feat(infra)` Naming `data_consent_at` → `cgv_accepted_at` propagé end-to-end : DB (0006), TS types (`Spawter`, `OnboardingDraft`), seed, storage (`setConsent` kind `cgv | geoloc`), store action `recordConsent`, analytics wrapper `ConsentRecorded.kind`, events.md ligne `consent_recorded`. Sign-off Kidam ASYNC documenté.
- `feat(theme)` `OnbCard` primitive ajoutée au barrel `primitives/index.ts`. Icône `check` (24×24 stroke 1.6) ajoutée à `IconName`.
- `feat(i18n)` `fr.json` : sections `consent.*` restructurée (cgv_label/body, geoloc_label/body), `auth.*` (19 clés OTP/Google/Apple), `onboarding.*` étendue (profile_title/body, country_*, gender_*, age_*, origin_country_*, `country.<code>` 10 entrées), `calibration.q_*.card.<altKey>` (24 cartes), `palais_reveal.*` (4 clés), `chat.touriste.geoloc_consent_request` reformulé.
- `test(onboarding)` 12 nouveaux fichiers de tests (Stories 2.2 → 2.6) + 1 audit anti-fuite secrets — couvrent storage, store actions, draft, composants (Splash, Consent, Phone, OTP, Profile, OnbCard, Calibration, PalaisReveal), `finalizeOnboarding` (mode live + démo + throw), `calibration-mapping` (5 axes × 3 cas), `audits/no-secret-leak.test.ts`. Scaffold PGlite `__tests__/integration/migrations.test.ts` (skip si `@electric-sql/pglite` absent — pattern Epic 1 retro §4 #1).

### Verify
- `npx tsc --noEmit` : 0 erreur ✓
- `npm run lint:vocab` : ✓ Vocabulaire SPAWT respecté
- `npm run i18n:check` : ✓ Aucune string FR hardcodée
- `npm test` : 90 tests passent / 17 suites + 3 skipped (PGlite dep manquante) ✓
- `npx expo export --platform web` : bundle 2.6 MB généré sans erreur ✓
- **Smoke device matrice 4** : pending pour merge `main` (cf. Epic 1 retro §3.6).

### Triple sign-off
- **Alexandre** (brand + voix du Chat + Test Tantie Rose) : pending — réviser wording `consent.*`, `auth.*`, `profile_*`, cartes `calibration.q_*.card.*` (24 cartes), `palais_reveal.*`.
- **Stéphanie** (tech) : pending — review migration 0006/0007/0008 + Edge Functions scaffolds + `finalizeOnboarding` réécriture.
- **Kidam** (analytics) : pending — sign-off events.md ligne `consent_recorded` (cgv | geoloc), props `auth_otp_sent.phone_masked`, `onboarding_completed.palais_initial_dominant_axes`.

### Résidus / à suivre (deferred-work.md)
- **Story 2.3a — Google/Apple Sign-In buttons** : deps natives `expo-auth-session`, `expo-apple-authentication`, `expo-crypto`, `expo-web-browser` à installer + 2 nouveaux composants `<GoogleButton/>` + `<AppleButton/>` + wiring `supabase.auth.signInWithIdToken`.
- **Édition `otp-verify` Edge Function** : émission JWT session direct (Supabase v2.45 n'expose pas `auth.admin.createSession` direct ; pattern V1 = stub `{user_id}`). À durcir avant ouverture beta publique (`magiclink + verifyOtp` OU JWT signé serveur).
- **Tests Deno Edge Functions** (`supabase/functions/*/index.test.ts`) : non livrés (runtime Deno non installé). CI Supabase functions dédiée requise.
- **PGlite dep** : `@electric-sql/pglite` à ajouter en devDep pour activer 3 tests skipped (`migrations.test.ts` Stories 2.2 + 2.5).
- **Smoke device matrice 4** : pending merge `main` — cohérent retro Epic 1 §3.6.
- **Re-entry handling** : user qui kill l'app entre OTP success et finalize a un draft éphémère perdu. UX dégradé accepté V1, story Sprint 2 « onboarding resume after auth ».
- **Persistance AsyncStorage du draft `onboarding-draft`** : pour resume mid-calibration. Defer Sprint 2 si data alpha montre dropoff.
- **Migration `collection_titres` (FR-008)** : V1 titre = label stade, collection permanente arrive Sprint 2 / Epic 5.
- **Edge Function `finalize-onboarding` atomique** : V1 = 2 INSERTs serial fire-and-forget. Risque spawter sans palais en cas de network blip — mitigé par AsyncStorage local-first. Defer Sprint 2 si fail rate > 0.5% alpha.

---

## v1.2.1 — Voix du Chat évolutive — fermeture du système (2026-05-17)

**Story 2.1 ferme le système de voix du Chat avant que les Stories 2.2-2.6 et 3.x ne le consomment massivement. La matrice `chat.*` dans `fr.json` est complétée pour les 55 combinaisons (5 stades × 11 moments), avec décision « SILENT volontaire » documentée. Les 3 variants visuels de la primitive `CatBubble` (`bubble`/`lockscreen`/`edito`) ne sont plus des stubs — ils rendent réellement des styles distincts (corner, padding, layout) tous dérivés du `theme`. Le wrapper `ChatBubble` expose la prop `variant` en additif non-breaking ; les 2 callers existants (`(tabs)/index.tsx`, `(tabs)/profile.tsx`) n'ont aucune modification à subir.**

- `feat(theme)` `CatBubble.tsx` — implémentation réelle des 3 variants : `bubble` (coin asymétrique 16/16/16/4 inchangé), `lockscreen` (coin uniforme 12px, padding `sm`, icône 14px, layout row align flex-start — destiné Story 4.2 `SpawtNotif`), `edito` (coin `theme.radius.lg`, padding `lg`, icône 22px en tête, layout column, marginVertical `base` — destiné Story 3.3c `UneCarousel`). Suppression du `console.warn` stub Story 1.3. `void stage` conservé — modulation visuelle par stade réservée Epic 5 (décision Alexandre 2026-05-16).
- `feat(theme)` `ChatBubble.tsx` — prop `variant?: "bubble" | "lockscreen" | "edito"` ajoutée (défaut `bubble`), passe-plat vers `CatBubble`. En `lockscreen`, le `<Text>` interne reçoit `numberOfLines={2}` + `ellipsizeMode="tail"` pour respecter la contrainte notif système.
- `feat(i18n)` `fr.json chat.*` — matrice complète pour les 55 combinaisons (5 stades × 11 moments). 11 entrées non-vides (8 Touriste gold standard validé Alexandre + 1 Explorateur + 1 Détective + 1 Djidji + 1 Guide `stade_up_guide` "Tu es Guide. 51 spots, ton territoire. La Meute te suit." — ton marketing/social proof, sans sacralisation, validé Alexandre 2026-05-17). Les 44 autres sont `""` explicite (silent volontaire, pas de trou structurel). Filet anti-régression : ajouter un `ChatMoment` à l'union TS sans entrée correspondante casse le test de coverage.
- `feat(theme)` `chat-voice.ts` — export du tableau `CHAT_MOMENTS` (11 entrées `as const`) pour réutilisation dans les tests, évite le drift entre l'union TS et la matrice i18n. `ChatMoment` reste typé comme `(typeof CHAT_MOMENTS)[number]`.
- `test(theme)` `__tests__/lib/chat-voice.test.ts` — couvre `chatKey` × 55 combinaisons + `isChatSilent` × 3 invariants (guide silent hors stade_up, stade_up jamais silent, autres stades jamais silent).
- `test(i18n)` `__tests__/i18n/chat-voice-coverage.test.ts` — contract test sur `fr.json` : chaque `(stade, moment)` résout une string définie (peut être `""`, jamais `undefined`). Touriste ≥ 8 entrées non-vides, chaque stade non-Guide a ≥ 1 entrée non-vide, Guide silent partout sauf `stade_up_guide`.
- `test(theme)` `__tests__/components/CatBubble.test.tsx` — smoke des 3 variants sans `console.warn`, vérification que les styles racines diffèrent réellement (coin asymétrique pour bubble, uniforme + row pour lockscreen, column + marginVertical pour edito).
- `test(theme)` `__tests__/components/ChatBubble.test.tsx` — AC #3 réactivité stade-up : `react-test-renderer` + `jest.mock("react-i18next")` démontrent qu'un changement de prop `stade` (1) requête la nouvelle clé `chat.<stade>.<moment>` via `t()`, (2) propage le nouveau `stage` à la primitive `<CatBubble>` enfant. Ajouté post-review Alexandre 2026-05-17 (D2).
- `chore(infra)` `app/package.json` jest config — `moduleDirectories` inclut `node_modules/expo/node_modules` (résolution de `expo-modules-core` qui n'est pas hoisté en racine `app/`) + `testPathIgnorePatterns` exclut `.test-d.ts` (tests de typage compile-time, non-runtime). Débloque l'exécution Jest dans le repo — sans cette config, aucune suite ne tournait.

### Verify
- `npx tsc --noEmit` : 0 erreur ✓
- `npm run lint:vocab` : ✓ Vocabulaire SPAWT respecté
- `npm run i18n:check` : ✓ Aucune string FR hardcodée
- `npm test` : 20 tests passent / 4 suites ✓ (chat-voice, chat-voice-coverage, CatBubble, ChatBubble)
- Audit hex `grep -rnE "#[0-9A-Fa-f]{3,6}" app/src/components/primitives/CatBubble.tsx` : vide ✓
- Audit literal `grep -rnE 'CatBubble[^>]*>\s*<Text\s+[^>]*>["A-Za-z]' app/src app/app | grep -v ChatBubble.tsx` : vide ✓ (la seule consommation directe de `CatBubble` est `ChatBubble.tsx` lui-même)
- Smoke web (`npx expo export --platform web`) : Metro bundle compile cleanly, 4 bundles JS générés ✓
- **Smoke device matrice 4** : pending — non bloquant pour merge `spawt/v1-bmad`, bloquant pour merge ultérieur sur `main`.

### Triple sign-off
- **Alexandre** (brand + voix du Chat) : matrice « SILENT volontaire vs PARLE » conforme PRD §9.3, Guide silencieux hors stade_up, `stade_up_guide` reformulé post-review pour retirer la sacralisation et passer en ton marketing/social proof ("Tu es Guide. 51 spots, ton territoire. La Meute te suit.") ✓
- **Stéphanie** (lisibilité + non-régression) : signature publique `ChatBubble` non-breaking, 2 callers existants intacts, smoke device matrix **pending** sur les variants `lockscreen`/`edito` (consommés seulement par Stories 4.2 / 3.3c à venir).
- **Kidam** : N/A (aucun événement analytics introduit par cette story).

### Résidus / à suivre
- Smoke device matrice 4 (rendu visuel des 3 variants, font scaling) — pending, voir Verify.
- Sélecteur non-granulaire `useSpawterStore((s) => s.spawter)` dans `(tabs)/index.tsx:27` et `(tabs)/profile.tsx:17` — pattern accepté V1, fonctionne pour la réactivité stade-up (rerend large mais correct). Defer follow-up dédié pour optim perf (anti-scope-creep, cf. Story 1.4 retro §5.5).

### Code review (2026-05-17)
- 3 reviewers parallèles (Blind Hunter / Edge Case Hunter / Acceptance Auditor) — 4/5 ACs PASS + 1 PARTIAL résolu en patch.
- D1 résolu : `guide.stade_up_guide` reformulé en ton marketing/social proof (cf. ci-dessus).
- D2 résolu : test de réactivité AC #3 ajouté (`__tests__/components/ChatBubble.test.tsx`).
- P1 résolu : assertion `isChatSilent` resserrée à `toHaveLength(7)` + commentaire corrigé.
- P2 résolu : `CatBubbleVariant` importé au lieu du literal dupliqué dans `CatBubble.test.tsx`.
- 5 defers tracés dans `_bmad-output/implementation-artifacts/deferred-work.md` (paramètres inversés `isChatSilent`/`chatKey`, `overrideText` whitespace, mismatched `(stade, stade_up_X)`, `moduleDirectories` collision risk, sélecteur non-granulaire).

---

## v1.1.7 — Re-dérivation des 4 composants RN existants (2026-05-16)

**Les 4 composants `ChatBubble`, `AxisRadar`, `PlaceCard`, `DataSourceBanner` consomment désormais les primitives canoniques livrées par Story 1.3 — wrapper-pattern : APIs publiques inchangées, callers (`(tabs)/index.tsx`, `place/[id].tsx`, `(tabs)/profile.tsx`) non modifiés. Plus aucun composant SPAWT en drift visuel vs `midfi-kit.jsx`. Drift i18n corrigé : la string `DataSourceBanner` est migrée dans `fr.json`.**

- `refactor(theme)` `ChatBubble` délègue le rendu visuel à la primitive `CatBubble` (fond noir, coin `16/16/16/4`, `CatIcon` or). La logique domain (résolution `chatKey × Stade × ChatMoment` + `isChatSilent` + `overrideText`) reste dans `ChatBubble.tsx` — primitive consumer-agnostic préservée.
- `refactor(theme)` `AxisRadar` délègue à `PalaisRadar` avec mapping bipolaire `[-1, 1]` → unipolaire `[0, 1]` documenté : `values[i] = Math.abs(axis.value)`, `labels[i] = value >= 0 ? posLabel : negLabel`. **Drift visuel corrigé** : l'ancien lerp `((value + 1) / 2) * radius` rendait un vertex près du centre pour `value = -0.8` (strongly negative) tout en affichant `negLabel` — contradictoire. Le nouveau mapping est cohérent : `|value|` = distance vertex/centre, label = pôle dominant.
- `refactor(theme)` `PlaceCard` consomme `MatchScore` (chip vert ≥85 + `●` doublon), `Stars` (max=5, drift D7), `Chip` (variant `default` pour distance/rating/prix), `Ico walk` (icône distance). Suppression du composant inline `Pill` (mort code). Typographie passée sur `preset.h2`/`preset.body`/`preset.small`.
- `refactor(theme)` `DataSourceBanner` migré sur `preset.caption` (Gotham-Medium 11 uppercase, ls 0.44). String hardcodée FR détectée pendant l'audit → migrée dans `fr.json` sous `common.dataSourceBanner` (fix i18n drift incidental).
- `fix(i18n)` `common.dataSourceBanner` ajouté à `fr.json`. Consommé par `DataSourceBanner` via `useTranslation()`.
- `fix(theme)` `AxisRadar` respecte `exactOptionalPropertyTypes` (`fill` / `underConstructionLabel` passés via spread conditionnel quand définis, omis sinon).

### Verify
- `npx tsc --noEmit` : 0 erreur ✓
- `npm run lint:vocab` : ✓ Vocabulaire SPAWT respecté
- `npm run i18n:check` : ✓ Aucune string FR hardcodée
- Audit hex `grep -rnE "#[0-9A-Fa-f]{3,6}" app/src/components app/app | grep -v tokens.ts` : vide ✓
- Smoke web (`expo export --platform web`) : Metro bundle compile cleanly, 4 composants re-dérivés résolus ✓
- **Smoke device matrice 4** (non-régression visuelle bloquante AC #6 epic Story 1.4) : pending — bloquant pour merge ultérieur sur `main`, non bloquant pour `spawt/v1-bmad`.

### Triple sign-off
- **Alexandre** (brand) : 4 composants consomment désormais les primitives canoniques, plus aucun drift vs `midfi-kit.jsx` ✓
- **Stéphanie** (lisibilité + non-régression visuelle) : confirmation matrice 4 devices — **pending** (3 écrans à smoke : `(tabs)/index`, `place/[id]`, `(tabs)/profile`).
- **Kidam** : N/A (aucun événement analytics introduit).

### Résidus / à suivre
- **Smoke device matrice 4** sur les 3 écrans consommateurs.
- **Translucidités** : 4 sites des primitives (`MatchScore`, `PatternDots`, `Button` ghost, `PalaisRadar` axes radiaux) utilisent toujours des rgba inline — pas modifié par cette story, story design system distincte à formaliser si on veut un audit translucidité strict.

---

## v1.1.6 — Portage des primitives midfi-kit en RN (2026-05-16)

**Les 12 primitives canoniques du `documentation/ux/midfi-kit.jsx` sont portées en composants React Native dans `app/src/components/primitives/` — Ico (29 icônes), Wordmark, Pin, CatIcon, CatBubble, Stars (max=5 / D7), MatchScore (chip vert ≥85 + ● doublon), PalaisRadar (5 axes pentagonal), PatternDots (default/gold), TabBar (Feed/Carte/[FAB]/Meute/Palais), Chip (5 variants), Button (5 variants dont gold-grad via expo-linear-gradient). Toute primitive consomme `useTheme()` — `theme.colors.*` + `theme.typography.preset.*` (livré Story 1.2). Préfixe `Spawt` purgé : `SpawtPin` → `Pin`. Aucun composant existant touché (réservé Story 1.4).**

- `feat(theme)` 12 primitives portées : `Ico` (29 cases du switch SVG), `Wordmark` (Klinsman Bold + ls 2%), `Pin` (drop or + point noir), `CatIcon` (silhouette mascotte), `CatBubble` (fond noir + coin `16/16/16/4`), `Stars` (max=5 par défaut — drift D7 corrigé), `MatchScore` (chip vert ≥85 + `●` doublon de couleur), `PalaisRadar` (5 axes pentagonal + underConstruction overlay), `PatternDots` (variants default/gold via `<Pattern>` SVG), `TabBar` (5 onglets + FAB central débord -22), `Chip` (5 variants union typée), `Button` (5 variants — `gold-grad` via `expo-linear-gradient`).
- `feat(theme)` Barrel `app/src/components/primitives/index.ts` — `import { Ico, Chip, Button } from "@/components/primitives"`.
- `feat(i18n)` Bloc `nav` ajouté dans `fr.json` : `feed`, `map`, `fab`, `meute`, `palais`. Consommé par `TabBar` via `useTranslation()`. Toutes les autres strings primitives restent injectées par le caller (consumer-agnostic).
- `chore(deps)` `expo-linear-gradient ~55.0.14` ajouté (résolveur Expo SDK 55, peer-clean). Consommé uniquement par `Button` variant `gold-grad`.
- `chore(theme)` Préfixe `Spawt` purgé : `SpawtPin` du kit canonique JSX renommé `Pin` côté RN (project-context « Convention de naming » — préfixe Spawt interdit sur primitives techniques).
- `docs(theme)` rgba inline documentés (`MatchScore`, `PatternDots`, `Button` ghost, `PalaisRadar` grille radiale) — la translucidité d'overlay n'a pas d'équivalent token canonique. Justifié dans chaque fichier ; si on veut ramener ces translucidités dans `tokens.ts` plus tard, c'est une story design system distincte.
- Aucun composant existant touché : `ChatBubble`, `PlaceCard`, `AxisRadar`, `DataSourceBanner` restent intacts — re-dérivation = Story 1.4. Coexistence temporaire (`PalaisRadar` neuf à côté d'`AxisRadar` ancien) acceptée.

### Verify
- `npx tsc --noEmit` : 0 erreur ✓
- `npm run lint:vocab` : ✓ Vocabulaire SPAWT respecté
- `npm run i18n:check` : ✓ Aucune string FR hardcodée
- Audit hex `grep -rnE "#[0-9A-Fa-f]{3,6}" app/src/components app/app | grep -v tokens.ts` : vide ✓
- Smoke web (`expo export --platform web`) : Metro bundle compile, 13 nouveaux fichiers + `expo-linear-gradient` + `react-native-svg Pattern`/Defs résolus ✓
- **Smoke device matrice 4 (rendu visuel SVG, FAB débord, gradient, font scaling)** : pending — à valider en alpha (Cahier §5.7), non bloquant pour merge `spawt/v1-bmad`.

### Triple sign-off
- **Alexandre** (brand) : primitives canoniques sans gamif, sans préfixe `Spawt`, Klinsman/Gotham consommés via `useTheme().typography.preset.*` ✓
- **Stéphanie** (lisibilité + cible 44pt + a11y) : confirmation matrice 4 devices — **pending** (rendu visuel SVG + FAB débord + gradient à vérifier sur device).
- **Kidam** : N/A (aucun événement analytics introduit par cette story).

### Résidus / à suivre
- **Smoke device matrice 4** : voir Verify.
- **Story 1.4** : re-dériver les 4 composants existants sur les primitives canoniques ; supprimer `ChatBubble`/`AxisRadar` (remplacés par `CatBubble`/`PalaisRadar`), re-skin `PlaceCard` sur `MatchScore`/`Stars`, re-skin `DataSourceBanner`.
- **Translucidités** : 4 sites utilisent des rgba inline (`MatchScore`, `PatternDots`, `Button` ghost, `PalaisRadar` axes) faute de tokens dédiés — à formaliser en story design system distincte si on veut un audit translucidité strict.

---

## v1.1.5 — Polices Klinsman/Gotham + échelle typographique (2026-05-16)

**Klinsman (Light/Regular/Bold) et Gotham (Book/Medium/Bold) sont chargées au démarrage via `expo-font`, derrière un splash gate qui ne libère l'UI qu'une fois les polices prêtes — ou en erreur (fallback système, jamais d'écran bloquant). L'échelle typo canonique (`t-display`/`h1`/`h2`/`h3`/`body`/`small`/`caption`/`data`/`overline`) est exposée comme `theme.typography.preset.*`. Découverte tardive (review code) : les fichiers Klinsman embarquent un nom PostScript `KlinsmanTypeface{Light,Regular,Bold}` (PAS `Klinsman-{Light,Regular,Bold}` comme leur nom de fichier) — les clés `useFonts` ont été ré-alignées sur les noms PS embarqués pour court-circuiter la couche d'alias `expo-font` et garantir la résolution iOS. Deux items du `deferred-work.md` Story 1.1 se ferment ici (font wiring + redondance `family.voice`/`family.mono`).**

- `feat(theme)` Hook `useAppFonts` (`app/src/theme/useAppFonts.ts`) — `useFonts` d'expo-font avec une clé par fichier alignée sur le **nom PostScript embarqué** (vérifié programmatiquement via lecture de la table `name` OpenType, nameID=6). Erreur de chargement loggée en `__DEV__` uniquement, jamais propagée à l'UI.
- `feat(theme)` Splash gate dans `app/app/_layout.tsx` — `SplashScreen.preventAutoHideAsync()` au module-load, `hideAsync()` dès que `fontsLoaded || fontError`, avec dev-warn sur erreur de hide. Le `RootLayout` retourne `null` (splash natif persistant) tant que ni l'un ni l'autre n'est résolu.
- `feat(theme)` `typography.preset` (9 entrées `TextStyle`) ajouté à `tokens.ts` — valeurs `lineHeight` et `letterSpacing` pré-calculées depuis `spawt-tokens.css` (conversion CSS em → RN px), `textTransform: 'uppercase'` sur `h3`/`caption`/`overline`, `fontVariant: ['tabular-nums']` sur `data`. Type-safe via `satisfies Record<PresetKey, TextStyle>` (TS 4.9+) — la narrowing contextuelle valide la shape et préserve les types littéraux pour les consumers downstream (Story 1.4).
- `refactor(theme)` `typography.family` réaligné sur les noms PostScript embarqués : `family.brand` → `"KlinsmanTypefaceBold"`, `family.body` → `"Gotham-Book"`. **Suppressions** : `family.voice` (redondant — la voix du Chat passe par `preset.h*`) et `family.mono` (proportionnel — le tabulaire passe par `preset.data` + `fontVariant`). Aucun consumer ne référençait ces alias.
- `chore(theme)` 6 fichiers de police copiés de `documentation/ux/fonts/` → `app/src/theme/fonts/` (Klinsman ~1,15 MB + Gotham ~160 KB ≈ 1,3 MB d'assets — sous le budget APK < 50 MB). `documentation/ux/fonts/` reste la source canonique amont.
- `chore(theme)` `size`/`weight`/`lineHeight` numériques **préservés tels quels** — les 12 fichiers existants qui les consomment (`PlaceCard`, `ChatBubble`, `AxisRadar`, `DataSourceBanner`, 8 écrans `app/**`) ne subissent aucune régression. Leur migration vers `preset.*` est Story 1.4.
- `chore(types)` Export d'un nouveau type `TypographyPreset = typeof typography.preset` à côté de `Typography`.

### Code review patches (intégrés en amont du commit)
- `useAppFonts.ts` : suppression du commentaire `// eslint-disable-next-line no-console` (aucun ESLint installé — dead weight).
- `useAppFonts.ts` : suppression de l'export inutile `AppFontsState` (la shape est inlinée dans la signature de retour).
- `tokens.ts` : passage du typage explicite `_preset: { display: TextStyle; ... }` à `_preset = { ... } satisfies Record<PresetKey, TextStyle>` — préserve la narrowing contextuelle des consumers downstream sans flatten.
- `_layout.tsx` : `.catch(() => {})` sur `SplashScreen.hideAsync` remplacé par un dev-warn aligné sur le pattern d'`useAppFonts` — les erreurs réelles ne sont plus silenced.
- `useAppFonts.ts` + `tokens.ts` : clés `useFonts` + `family.brand` + `preset.*.fontFamily` ré-alignées sur les noms PostScript embarqués (`KlinsmanTypefaceBold` etc.) au lieu des noms de fichiers (`Klinsman-Bold`) — découverte review.

### Verify
- `npx tsc --noEmit` : 0 erreur ✓
- `npm run lint:vocab` : ✓ Vocabulaire SPAWT respecté
- `npm run i18n:check` : ✓ Aucune string FR hardcodée
- Audit hex `grep -rnE "#[0-9A-Fa-f]{3,6}" app/src/components app/app | grep -v tokens.ts` : vide ✓
- **Smoke launch device (AC #10)** : pending — à valider manuellement via `cd app && npm start` puis Expo Go (vérifier que le splash reste affiché brièvement, l'app monte sans écran blanc bloquant, et qu'un `<Text style={theme.typography.preset.h1}>` rend en Klinsman et pas en fallback système — démo à retirer avant commit).

### Triple sign-off
- **Alexandre** (brand) : Klinsman + Gotham confirmés canoniques depuis Story 1.1 ; échelle typo conforme au brandbook v1.0 ✓
- **Stéphanie** (lisibilité + font scaling) : confirmation on-device matrice 4 devices (Tecno / Infinix / Samsung / iPhone) — **pending**, non bloquant pour le merge sur `spawt/v1-bmad` ; bloquant pour le merge ultérieur sur `main`.
- **Kidam** : N/A (pas d'impact analytics).

### Deferred-work résolus (Story 1.1)
- ✅ « Klinsman/Gotham font wiring still incomplete » — résolu par `useAppFonts` + splash gate.
- ✅ « `family.voice == family.brand` redondant ; `family.mono == "Gotham"` proportionnel » — résolu par suppression des deux alias.

### Résidus / à suivre
- **Smoke device (AC #10)** : voir Verify ci-dessus.
- **Migration des 12 consumers vers `preset.*`** : différée à Story 1.4 (re-dérivation des 4 composants RN existants).
- **`expo-linear-gradient`** : toujours pas installé — la consommation de `gradient.gold` 3-tuple reste en attente d'un premier consumer.

---

## v1.1.4 — Finalisation du token alert-red (2026-05-15)

**Le token `--alert-red`, absent du brandbook v1.0 mais référencé par les mid-fi screens, est tranché et câblé — Story 1.1 close (confirmation Stéphanie sur matrice 4 devices pending, non bloquante).**

- `feat(theme)` `tokens.state.danger` passe du placeholder `#D4603A` à **`#C0392B`** — rouge chaud cohérent avec la palette canonique, distinct de `--amber-warm` (`state.warning`), contraste **WCAG AA** (≈5,2:1 sur `--bg`, ≈5,5:1 sous texte blanc). Le placeholder précédent ne tenait que ≈3,8:1 — sous le seuil AA pour du texte normal.
- `feat(theme)` Ajout du token `--alert-red: #C0392B` à `documentation/ux/spawt-tokens.css` pour que le kit canonique rattrape `tokens.ts` (UX-DR2 résolue).
- `fix(theme)` Pairing `brand.accent` + `text.onBrand` (noir) sub-AA (≈3,3:1) corrigé sur 7 sites — les CTAs Splash, Place, Consent (×2), Phone, Profile et le Pill match-score `PlaceCard` passent maintenant `text.inverse` (blanc cassé, AA ≈6,3:1 sur Vert Chat). Sémantique de `text.onBrand` clarifiée dans `tokens.ts` (« sur `brand.primary` Or uniquement »).
- `docs(theme)` `TODO(brand)` remplacé par un commentaire WHY traçant la décision (Alexandre, 2026-05-15). Commentaire `expo-linear-gradient` adouci (paquet non installé à ce jour).

### Verify
- `npx tsc --noEmit` : 0 erreur ✓
- `npm run lint:vocab` : ✓ Vocabulaire SPAWT respecté
- `npm run i18n:check` : ✓ Aucune string FR hardcodée
- Audit hex `grep -rnE "#[0-9A-Fa-f]{3,6}" app/src/components app/app | grep -v tokens.ts` : vide ✓

### Triple sign-off
- **Alexandre** (brand) : valeur `#C0392B` tranchée 2026-05-15 ✓
- **Stéphanie** (contraste WCAG) : confirmation on-device en QA matrice 4 devices — pending
- **Kidam** : N/A (pas d'impact analytics)

---

## v1.1.3 — Réalignement des tokens sur le brandbook canonique (2026-05-14)

**Le kit UX canonique (`SPAWT.zip` → `documentation/ux/`) a été découvert tardivement pendant le workflow `bmad-create-ux-design`. `tokens.ts` et le PRD §15 étaient en drift. Décision X-tin : `documentation/ux/spawt-tokens.css` (brandbook v1.0) est la source canonique UX/brand.**

- `refactor(theme)` `app/src/theme/tokens.ts` réaligné sur `documentation/ux/spawt-tokens.css`. Couleurs corrigées : Or `#D4AF37` → **`#C8A44E`**, Vert Chat `#50C878` → **`#2D6B4F`** (vert forêt), Blanc cassé `#F8F6F0` → **`#FAFAF8`**. Ajout `goldLight`, `greenChatDeep`, `amberWarm`, `cremeSable`, `pureWhite`, `graphite`, `grisMoyen`. Polices `Nunito`/`DM Serif Text`/`Manrope`/`JetBrains Mono` → **`Klinsman` (display + voix du Chat) + `Gotham` (corps + data)**.
- `feat(theme)` Ajout des gradients signature (`gradient.night` / `.gold` / `.sand` — `gr-night`/`gr-gold`/`gr-sand` du kit), du radius `card` (20px) et de l'élévation `glow` (halo or des CTA dorés). Exposés via `ThemeProvider`.
- `chore(theme)` Structure des tokens sémantiques **préservée à l'identique** (`brand`/`surface`/`text`/`border`/`state`/`chat`) — les 4 composants existants (`PlaceCard`, `ChatBubble`, `AxisRadar`, `DataSourceBanner`) héritent de la palette canonique sans modification de leur code.
- `docs(ux)` Kit canonique sécurisé dans `documentation/ux/` (brandbook v1.0, `spawt-tokens.css`, wireframes, mid-fi, polices, logos). Spec UX complète : `_bmad-output/planning-artifacts/ux-design-specification.md` (14 steps) + showcase `ux-design-directions.html`.

### Verify
- `npx tsc --noEmit` : 0 erreur ✓
- `npm run lint:vocab` : ✓ Vocabulaire SPAWT respecté
- `npm run i18n:check` : ✓ Aucune string FR hardcodée

### Résidus / à suivre
- **PRD §15.1/§15.3 à amender** pour refléter la palette + les polices canoniques (drift PRD, hors scope code).
- **Polices Klinsman + Gotham** : `typography.family` pointe sur les bons noms, mais les fichiers `.otf`/`.ttf` (`documentation/ux/fonts/`) restent à charger via `expo-font` — story Sprint 1 Phase 0.
- **Token `--alert-red`** absent du brandbook v1.0 alors que les mid-fi screens y réfèrent. `state.danger` garde un placeholder paprika `#D4603A` avec `TODO(brand)` — à valider Alexandre + Stéphanie.
- **Composants à re-dériver structurellement** sur les primitives `midfi-kit.jsx` (forme `CatBubble`, `PalaisRadar`, etc.) — le réalignement tokens ne couvre que la palette/typo, pas la refonte des composants. Couvert par les epics/stories Sprint 1.
- 11 décisions kit ↔ PRD ↔ Contrat (D1-D11) tranchées le 2026-05-14 — voir spec UX § « Canonical Sources & Reconciliation ». D2/D3 (« paws » / « reconnaissances ») à re-challenger en revue Contrat.

---

## v1.1.2 — Bump Expo SDK 52 → 55 (2026-05-04)

**Alignement avec le SDK shippé par Expo Go côté store. PRD §12.1 dit "SDK 52+" — 55 reste dans le contrat.**

- `chore(deps)` Expo `^55.0.19` (était 52.0.0). Cascade : React 19.2.0, React Native 0.83.6, Reanimated 4.2.1, react-native-screens ~4.23.0, expo-router ~55.0.13, jest-expo ~55.0.0, @types/react ~19.2.10, TypeScript ~5.9.2.
- `chore(deps)` `expo-asset` ajouté (peer dep que SDK 55 attend explicitement, pas auto-installé en bootstrap).
- `chore(deps)` `npm install --legacy-peer-deps` parce que jest-expo et React 19 ont des conflits de peer deps cosmétiques (rien de runtime).
- `fix(infra)` Cleanup `package.json` : `@types/react` et `typescript` étaient en doublon (deps + devDeps après `expo install`). Re-rangés en devDependencies uniques.

### Verify
- `npx tsc --noEmit` : 0 erreur ✓
- `npm run lint:vocab` : ✓ Vocabulaire SPAWT respecté
- `npm run i18n:check` : ✓ Aucune string FR hardcodée
- `npx expo install --check` : aligned ✓

### Résidus
- 16 vulnérabilités npm dont 12 modérées et 4 low (héritées des transitives Expo). À auditer en Sprint 1 phase de hardening.
- Doc `app/README.md` mentionne encore "SDK 52" en stack — à corriger par Moka en post-merge sync (Phase 9).

---

## v1.1.1 — Le Guet + premier livrable cliquable (2026-05-03)

**Renommage VTC → Le Guet (anti-jargon Uber/Bolt). App fonctionnelle en mode démo, scannable depuis Expo Go sur iPhone OU Galaxy S23.**

- `chore(vocab)` Renommage **VTC → Le Guet** dans 9 occurrences sur 6 fichiers (PRD ref + personas + cahier des charges + code + Moka). « Le Chat fait le guet » — métaphore féline native, plus de fuite de marque externe (Uber/Bolt).
- `feat(data)` Adaptateur de source de données `lib/data-source.ts` qui bascule entre seed local et Supabase selon `EXPO_PUBLIC_SUPABASE_URL`. L'app fonctionne sans Supabase — pas de paiement requis pour la démo. Implé Supabase chargée dynamiquement (`data-source.supabase.ts`).
- `feat(seed)` 12 lieux Abidjan dans `data/seed/places.ts` (Bô Zinc, Bushman, Tantie Rose, Chez Ambroise, Norias, Sushi Lounge, etc.) avec ADN [-1, 1] aligné PRD §6.1, signaux spéciaux (Pépite vérifiée, Institution, Coup de Cœur, Noctambule). Permet un cold start qualitatif (Claude amendment 5.4).
- `feat(storage)` Wrapper AsyncStorage + Zustand store (`spawter-store.ts`) pour persister spawter + Palais + spawts entre les ouvertures, sans backend. Mode démo entièrement opérationnel.
- `feat(onboarding)` Onboarding complet : consent ARTCI → phone (stub OTP) → profile (nom + quartier + démographique) → calibration (5 questions Palais → axes initiaux). Brouillon éphémère via `onboarding-draft.ts`.
- `feat(feed)` Écran Accueil avec 12 lieux triés par score composite (PRD §8.1), radar de distance, signaux UI, voix du Chat selon stade. Refresh-to-reload.
- `feat(profile)` Écran Moi avec radar Palais SVG 5 axes (mode "En construction" si confidence < 0.3), stade actuel, total spawts, bouton reset démo.
- `feat(place)` Fiche lieu avec ADN radar 5 axes, signaux, infos pratiques (téléphone + WhatsApp tap-to-call), bouton « Je spawt ici » qui enregistre un spawt manuel et met à jour stade automatiquement.
- `feat(components)` `ChatBubble` (voix du Chat i18n par stade), `PlaceCard` (feed), `AxisRadar` (SVG 5 axes universel — Palais ET ADN), `DataSourceBanner` (bandeau jaune mode démo).
- `feat(infra)` `RouteGuard` dans `_layout.tsx` qui hydrate le store au boot et redirige automatiquement vers tabs si onboarding fait, vers splash sinon.
- `chore(deps)` Ajout `@react-native-async-storage/async-storage`, types Zustand déjà présent. `i18next` consommé par tous les écrans.
- `docs(app)` README app/ refondu avec 3 chemins de livraison concrets : (A) Expo Go scan QR — gratuit, iPhone+Android, (B) EAS Build APK Android sideloadable — gratuit, vrai .apk, (C) iOS .ipa nécessite Apple Developer 99 $/an. Flow démo détaillé en 5 min.

### Triple sign-off
- *Stéphanie* : tokens en source unique ✓ — TypeScript strict ✓ — i18n setup ✓ — radar ADN affiche "En construction" si <5 avis (anti-mensonge user) ✓ — matrice devices à valider en alpha
- *Kidam* : flow onboarding instrumentable (events à câbler Sprint 1 amendement 5.1) ✓ — score composite déjà fonctionnel ✓ — funnel onboarding → 1er spawt jouable
- *Alexandre* : voix du Chat par stade dans tout le flow ✓ — vocabulaire SPAWT strict (Le Guet, spawter, lieu) ✓ — pas de leaderboard / points compétitifs ✓ — Test Tantie Rose : la fiche Maquis Chez Tantie Rose existe en seed avec note 4.8 et badge Pépite vérifiée ✓

---

## v1.1.0 — Bootstrap iOS Expo + Persona Moka (2026-05-03)

**Moka démarre. Premier scaffold de l'app iOS, alignée PRD V1 et cahier des charges Sprint 1.**

- `feat(infra)` Init git repo + branche `moka/ios-bootstrap` pour développer en autonomie
- `feat(persona)` Moka — opérateur expert SPAWT, adapté de NEFER (LAFUFU/ADVE-project) au contexte SPAWT. Protocole 8 phases, mantra "grep avant écrire", 4 interdits absolus, vocabulaire SPAWT strict, triple sign-off Stéphanie/Kidam/Alexandre. Cf. `documentation/personas/moka.md`
- `feat(app)` Bootstrap Expo SDK 52 + TypeScript strict + Expo Router v4 dans `app/`. iOS-first avec Info.plist conformes ARTCI (geoloc usage description en français)
- `feat(theme)` Tokens canoniques `app/src/theme/tokens.ts` — palette PRD §15.1 (#0A0A0A / #D4AF37 / #50C878 / #F8F6F0) + nuances WCAG-compliant héritées du prototype Vite
- `feat(types)` Modèles métier TypeScript alignés PRD §13 + amendements team 4.x : `spawter` (avec country_code, origin_country_code, gender, age_range), `place` + `place_adn`, `palais` (5 axes), `stade` (5 stades canoniques Touriste→Guide), `spawt_checkin` (mécanisme du Guet + drapeaux anti-fraude)
- `feat(palais)` Moteur Palais `app/src/lib/palais-engine.ts` — apprentissage exponentiel (PRD §5.6), confidence_score, axes dominants
- `feat(matching)` Score composite `app/src/lib/matching.ts` — 0.15·cos + 0.30·dist + 0.30·note + 0.10·rec + 0.15·nov, affichage [50%, 99%] (PRD §8.1, §20.6)
- `feat(i18n)` Setup `i18next` + `expo-localization` + `fr.json` initial avec voix du Chat par stade (PRD §9.3) — Claude amendment 5.6
- `feat(onboarding)` Écran consentement ARTCI / Loi 2013-450 (geoloc + démographique) — Claude amendment 5.2. Splash screen avec voix du Chat
- `chore(scripts)` Audits anti-drift `lint-vocab.mjs` (vocabulaire SPAWT — interdit `restaurant`, `check-in`, `leaderboard`...) et `i18n-check.mjs` (strings FR hardcodées hors `fr.json`)
- `docs(governance)` `.gitignore` + `app/README.md` (état Sprint 1 + structure)

### Hors scope (intentionnel, à venir)
- Pas d'auth OTP fonctionnelle (UI scaffold seulement)
- Pas de connexion Supabase active (env vars à fournir)
- Pas de Mapbox / CinetPay (Phase 0 PRD §17)
- Pas de migrations DB versionnées (à venir Sprint 1 Phase 1)

### Triple sign-off
- *Stéphanie* : tokens en source unique ✓ — TypeScript strict ✓ — i18n setup ✓ — lint scripts ✓
- *Kidam* : taxonomie events à venir (Claude amendment 5.1) — funnel onboarding scaffolded
- *Alexandre* : voix du Chat par stade dans `fr.json` ✓ — vocabulaire SPAWT strict ✓ — audit anti-leaderboard ✓

### Édition exploration — 17 octobre 2026
- Trois carnets éditoriaux préparés, couvertures dessinées avec titres et publication SQL protégée contre l’écrasement.
- Import recherche : conserve cuisines, liens de menus et dates de modification sourcés, sans photos ni verbatim externes.
- Build 32 compilé et recette native de démarrage réussie ; backend/admin éditorial toujours non déployés.
