> Copie datée du plan (rev 137, 16 décembre 2026). Source de vérité : le document Claude Docs https://claude.ai/artifact/1WnqEfw9TU6TSLWb7pkZck (accès réservé à Alexandre) — ce fichier peut avoir pris du retard.

# SPAWT 1.3 · Plan d'intégration fêtes, calendrier et agenda

Dec 15, 2026 @Alexandre Djengue

## En bref

Le plan réintègre tout ce que la v3 avait perdu, et bouche 30 trous d'UX propres aux fêtes et 16 points du flow complet de l'app. Chaque écran garde une seule décision principale. Donner envie est le socle ; rassurer est la promesse : « Sors sans mauvaise surprise ». La vue simple sert d'abord Grâce, la Suiveuse, cible primaire du dossier cohorte. Le mode Pro sert Betsy et Ange, les Éclaireurs. Les lieux financent le tout : Gold, missions et visibilité étiquetée « Sponsorisé ».

- **Pour le 20 décembre (lot express, build Android le 19)** : tuile avec un vrai mini calendrier au jour, calendrier et agenda, fiche événement complète (statut, source, Appeler, Y aller, fiche du lieu), « Ça me tente » rangé dans une liste « Mes fêtes 2026 » de l'écran Envies existant, données réelles et vérifiées. Le tout sous le flag `vacances-abidjan`.
- **Pendant et après les fêtes** : sélection de 10 envies, Crew, rappels, suivi des réservations, partage, retour après la sortie, fin de saison ; premiers boosts d'événement vendus aux lieux, étiquetés « Sponsorisé ».
- **Avant la Saint-Valentin** : mode Pro complet, widget agenda à l'année, temps forts réutilisables (Saint-Valentin, Ramadan, Tabaski, CAN), rapport de trafic Gold pour les lieux, régie Google Ad Manager avec la programmatique en complément.
- **15 décisions recommandées t'attendent en fin de document : 4 sont validées, 11 attendent ton arbitrage**.

**Reprendre ce travail.** Tout est sur la branche GitHub `feat/1.3-fetes-passation` du dépôt `xtincell/spawt-ci-mobile-v1-mvp`, dans `docs/maj-1.3-fetes/`. Lis d'abord `README.md` (l'état, ce qui est fait, ce qui bloque, la prochaine action), puis ce plan. Ce document reste la source de vérité ; `plan-integration.md` en est une copie datée. La maquette se lance avec `python3 -m http.server --directory docs/maj-1.3-fetes/maquette` (les polices exigent http, pas file://). Tout développement part de `release/1.2.0` (SPAWT 1.2.0, build 64), pas de `main`, qui a 225 commits de retard. Le dépôt GitHub est public : les données des partenaires n'y vont jamais, elles sont dans le [dossier Drive privé](https://drive.google.com/drive/folders/19mw211-LQfwdhyWQo3qgqKYZRraXai5z).

## La boucle SPAWT : tout commence par l'envie

Donner envie est le socle ; rassurer est la promesse, celle de SPAWT : « Sors sans mauvaise surprise », avec l'adresse et le prix vérifiés. Chaque écran sert une étape de la boucle, et la première compte le plus : si une sortie ne donne pas envie, rien d'autre ne sert. L'encouragement transforme l'envie en confiance, et l'expérience partagée à la fin nourrit l'envie de la personne suivante.

| Étape | Ce que la personne vit | Écrans | Ce qui doit sauter aux yeux |
| --- | --- | --- | --- |
| 1. Désirer | « Ça me tente. » | Tuile des fêtes, Composer, calendrier, fiche événement | La photo ou la vidéo d'origine, le type, le prix dès, la meilleure trace de la Meute |
| 2. Être encouragé | « D'autres y sont allés et ont adoré. » | Fiche événement, fiche lieu, Crew | Le prix vérifié et daté, « conforme à la vidéo », les traces positives, la note, ce que sa Bande en pense |
| 3. Aller essayer | « J'y vais. » | Programme, ajout, Appeler, Y aller, réservation | Une action claire, la date, comment y aller |
| 4. Partager sa satisfaction | « J'y étais, et c'était top. » | Après la sortie, spawt, trace, carte de partage | Le spawt en un geste, avec le prix payé et « conforme à la vidéo ? », la trace, la carte à partager |

Deux usages traversent la boucle :

- Usage simple (Grâce, la Suiveuse, et ses facettes Dominic, Vanessa et Brice) : désirer, essayer, partager. Aucun réglage demandé, aucune gestion de budget imposée. Le prix par personne vérifié reste toujours visible : c'est sa première question. Un filtre « Petits prix » ou « Gratuit » reste disponible, comme une envie parmi d'autres.
- Usage Pro (Betsy et Ange, les Éclaireurs, partenaires créateurs de trafic) : budget par personne, enveloppe, groupe (adultes, enfants), comparateur, réservations, rappels, source et date des relevés. Il s'ajoute à la boucle sans la masquer.

Pour les lieux, la boucle est leur vitrine : leurs meilleures traces apparaissent sur chaque carte et en tête de fiche. La trace mise en avant est choisie par SPAWT, la plus utile parmi les avis les mieux notés ; jamais par le lieu ni contre paiement (Contrat SPAWT). Un lieu peut payer pour être vu, sous l'étiquette « Sponsorisé » ; jamais pour une trace, une note ou un verdict.

## Le triple positionnement à l'épreuve

SPAWT tient sur trois piliers à la fois : un média critique spécialisé, une communauté foodie, et le Palais. La plateforme de marque dans La Fusée écrit le troisième ainsi : « un chat qui comprend ton Palais et te guide vers le bon lieu, maintenant, pour toi », un compagnon de goût personnel, « ni catalogue, ni TripAdvisor local, ni marketplace de réservation ». Sa règle tient en une phrase : « la recommandation suit ton Palais, jamais qui paie le plus ». Chaque pilier porte une part de la boucle : le média et le Palais font désirer, la bande encourage, les trois rassurent. Relus dans le code de `main`, les trois existent ; aucun n'est encore servi à pleine force.

| Pilier | Ce qu'il promet | Ce que l'app a déjà | Ce qui l'affaiblit aujourd'hui | Correctif et lot |
| --- | --- | --- | --- | --- |
| **Média critique spécialisé** | Un regard indépendant, signé et daté : où aller, quoi y goûter, conforme ou non à la vidéo | « Le regard de SPAWT » sur la fiche : identité, À goûter, occasion, budget, service, « Informations vérifiées le… », « Les visites de la rédaction » signées et datées. Masthead « Édition du jour ». Carnets | Sur la fiche, le regard de SPAWT arrive sous les onglets Médias, Menu et Avis, et sous les événements et promos des lieux : ce qu'un lieu peut payer passe avant le jugement indépendant. « À la une » n'est pas un choix de la rédaction : ce sont les trois premiers lieux du score de matching. Les carnets affichent « en préparation ». Aucun verdict court ne résume le regard | **Lot 1** : le regard remonte juste sous le bouton principal, en version courte (verdict d'une ligne, signature, date) qui ouvre la version longue ; événements et promos passent dessous. **Lot 2** : une Une de saison choisie et signée par la rédaction (décision 13). **Lot 3** : une charte publique « Comment on juge », liée depuis chaque verdict |
| **Communauté foodie** | Des expériences partagées par des gens comme toi, crédibles parce que pondérées | La bande (avis, Coups de cœur, filtres), Crew et vote, note pondérée par stade (Touriste ×1 à Guide ×3), badges, Coups de cœur rares, « Ce qu'en dit la bande », traces | La pondération ne se voit pas : des étoiles, sans dire qu'un Djidji pèse plus qu'un Touriste. Le fil de la bande annonce « X a laissé un avis » au lieu de montrer la photo et la phrase qui donnent envie. Les deux questions du Guet (prix payé, conforme à la vidéo) ne sont pas encore posées. « Selon votre Palais » et « vous attendent » vouvoient, alors que la marque tutoie | **Lot express** : « Selon ton Palais », « t'attendent ». **Lot 1** : « Ce qu'en dit la bande » ouvre sur la meilleure phrase positive, avec photo, stade et date de son auteur, et la mention « note pondérée par la bande » qui s'explique d'un geste. **Lot 2** : le fil montre photo et extrait ; Le Guet pose ses deux questions |
| **Le Palais, compagnon de goût** | Une recommandation qui te parle de toi, et qui ne s'achète pas | Quiz et révélation du Palais, 13 archétypes, 5 stades, titres à collectionner, radar, « X % pour ton Palais », Wrapped « ton Palais dans le temps » | Le chip dit « pour ton Palais », mais le Palais ne pèse que 15 % du score (distance 30 %, note 30 %, récence 10 %, nouveauté 15 %) : il mesure surtout la proximité et la note. Rien ne dit pourquoi un lieu est proposé. Les sorties des fêtes ne passent pas par le Palais | **Lot 1** : le chip devient « X % pour toi » (décision 12). **Lot 2** : une ligne « Pourquoi pour toi » sous chaque suggestion : l'axe du Palais qui colle, la distance, ce qu'en dit la bande. La tuile des fêtes trie les sorties par affinité avec le Palais quand le lieu a un ADN. **Lot 3** : remonter la part du Palais après mesure, avec Kidam |

### Ce que la publicité ne touche jamais

Les trois piliers bornent la régie. Un boost « Sponsorisé » se place à côté des listes, jamais dedans : il ne change ni le score du Palais, ni la Une de la rédaction, ni la note pondérée de la bande. Le moteur de score ne lit pas les campagnes, comme aujourd'hui pour les événements et promos, que `rankPlaces` ne voit jamais. Un lieu Gold ou boosté peut recevoir un verdict défavorable, et la rédaction ne vend pas sa Une. Une mission paie la visite, jamais le verdict.

### Le document « market intelligence », confronté à la cohorte

Ce document décrit bien deux piliers, le profil de goût façon Vivino et la communauté façon Yelp et Untappd, mais ignore le média critique. Plusieurs de ses affirmations sont dépassées par les décisions de la cohorte du 22 octobre :

- « Aucun concurrent direct » : la cohorte recense Ouwaler (gratuite depuis 2023, « 1 k+ » téléchargements Android), Restoo (25 maisons partenaires annoncées), Yango Food (plus de 2 000 restaurants), BAAB.ci et Afrofoodie. Personne n'est installé, mais le terrain n'est pas vide.
- « Freemium géographique » et abonnement des spawters : retirés. Le B2C est gratuit, sans rayon de 3 km ; seul Gold lieu est payant, 60 000 FCFA par mois, prix final.
- « Tarifs B2B par paliers » : une seule offre lieu, Gold ; Premium et Featured sont retirés.
- « WhatsApp, premier canal de découverte » : la cohorte observe TikTok comme canal de découverte (médiane de 24 900 vues par vidéo food). WhatsApp reste plausible pour la décision du groupe, sans avoir été observé dans les entretiens.
- « Faire des influenceurs des membres fondateurs avec un archétype rehaussé » : contraire à la marque. Les ambassadeurs ont un statut séparé, hors Palais.
- « Badges sponsorisés par les restaurants » : seulement sous forme de missions étiquetées, jamais un titre du Palais ni un badge de crédibilité.
- Serial Foodie et Afrofoodie présentés comme actifs : leurs blogs ont publié 2 articles en 2025 pour l'un, 1 en 2024 pour l'autre. Le travail continue sur Instagram, sans structure.
- Chiffres de marché (43 000 maquis, 1,75 million d'utilisateurs, 235 000 à 2,84 millions de dollars de revenu) : non sourcés dans la cohorte. La Fusée retient plus de 15 000 lieux non structurés, et la cible de lancement reste 150 utilisateurs actifs par semaine hors équipe.

Ce qui tient et que le plan garde : la leçon Vivino (construire la donnée du Palais avant de monétiser), la menace Glovo, le risque d'une app vide au démarrage, et l'ancrage culturel comme barrière à l'imitation.

## Être encouragé : toutes les formes

L'encouragement prend 28 formes : 18 existent déjà dans l'app, une en partie. Le plan les fait toutes travailler, au lieu d'en inventer une seule. Chacune donne envie, rassure, ou les deux.

| Forme | Effet | Dans l'app aujourd'hui | Où elle doit apparaître |
| --- | --- | --- | --- |
| Vidéo d'origine : la vidéo TikTok qui a fait naître l'envie, créditée à son créateur | Donne envie | À créer | En tête de fiche ; vignette sur la carte |
| Prix payé par personne, vérifié et daté | Rassure | En partie : ticket moyen en FCFA et date de vérification obligatoire | En tête de fiche, sur chaque carte |
| Verdict « Conforme à la vidéo », posé par Le Guet après la visite | Rassure | À créer | Fiche, près du prix ; carte quand il est récent |
| Avis de la bande (« Ce qu'en dit la bande ») | Les deux | Oui, `PlaceReviews`, mais dans le 3e onglet de la fiche | Meilleure trace sur chaque carte ; bloc en haut de fiche |
| Note pondérée | Rassure | Oui, `Stars` | Carte, fiche |
| Compatibilité avec ton Palais (« 92 % pour ton Palais ») | Les deux | Oui, `MatchScore` | Carte, fiche, tuile |
| Coup de Cœur (rare, quota mensuel) | Donne envie | Oui, `CoupDeCoeurButton` | Pastille sur la carte, fiche, fil de la bande |
| Signaux : Pépite vérifiée, Institution, Fidélité, Découverte, Table diverse, Noctambule | Les deux | Oui, sur les Unes | Pastille sur la carte et dans la tuile |
| Avis fondateur | Rassure | Oui | Fiche, en premier quand il n'y a pas d'autre avis |
| Le regard de SPAWT : à goûter, pour quelle occasion, le budget en pratique, le service, bon à savoir | Les deux | Oui, `PlaceEditorial`, sous les onglets | Fiche, juste après les avis |
| « Informations vérifiées le … » et visites de la rédaction | Rassure | Oui | Fiche, près du prix et des horaires |
| La galerie des spawters | Donne envie | Oui, onglet Média | Fiche ; une photo de spawter sur la carte si le lieu n'a pas de photo officielle |
| Menu et plats, prix relevés et datés | Rassure | Oui, onglet Menu et `MenuItemCard` | Fiche ; un plat phare sur la carte |
| ADN du lieu (Copieux, Ambiance top…) | Les deux | Oui, `AdnTags` | Carte (2 mots au plus), fiche |
| Fil de la bande (avis et Coups de Cœur récents) | Donne envie | Oui, onglet La bande | La bande ; lien depuis la fiche |
| Votes du Crew (un nombre, jamais de noms) | Rassure | Oui | Fiche, Composer, programme |
| Carnets « Les choix du Chat », En duo | Donne envie | Oui, mais vides (« Curation à préparer ») | Modes Sélections et En duo, remplis par les carnets des fêtes |
| Voix du Chat selon le stade | Donne envie | Oui, `chat-voice.ts` | Tuile, fin de Composer, programme |
| Le Guet (« Le Chat fait le guet chez … ») | Donne envie au bon moment | Oui | Pendant une sortie du programme |
| Envie partagée par lien | Donne envie à ceux qui la reçoivent | Oui, `liste/[token]` | Partage du programme |
| Statut et source d'un événement (Confirmé, Détails à venir) | Rassure | À créer | Fiche événement, Pro |
| Ce qui est inclus, heures de début et de fin | Rassure | À créer | Fiche événement |
| Prix dès, tarif enfant, Gratuit | Rassure | À créer | Carte, fiche |
| Réponse du lieu à un avis ou à une question (offre Gold lieu) | Rassure | À créer | Sous l'avis concerné |
| Photo officielle du lieu (offre Gold lieu) | Donne envie | À créer | Carte, fiche |
| Carte « J'y étais » partagée après un avis | Donne envie aux autres | À créer | Fin de l'avis, WhatsApp, Instagram |
| Trouvailles de la semaine des ambassadeurs, mention « Invitation » | Donne envie | Dans la bible, à créer | Carnets, fil de la bande |
| Badges d'exploration (Chasseur de Pépites, défi « nouveaux lieux ») | Donne envie d'essayer | Oui, derrière un flag | Palais, fin d'un avis |

Règles de dosage (Miller, Von Restorff) :

- Une carte montre au plus 2 formes : une qui donne envie (photo, Coup de Cœur ou signal) et une qui rassure (meilleure trace ou note).
- La fiche montre tout, dans cet ordre : donner envie (photo ou vidéo d'origine, signal, Coup de Cœur), puis rassurer (prix vérifié et daté, conforme à la vidéo, ce qu'en dit la bande, regard de SPAWT, inclus, horaires).
- Jamais de compteur public (« 120 personnes y vont »), jamais d'urgence fabriquée : rassurer, c'est dire vrai.

## Pour qui

Grâce, la Suiveuse, est la cible primaire : chaque écran simple la sert d'abord, puis passe les tests des autres personas avant de partir. Les personas suivent le dossier cohorte v6.2 : des comportements observés, sans âge, revenu ni métier inventés.

| Persona | Usage | Ce qu'elle ou il attend des fêtes | Ce que le plan lui garantit |
| --- | --- | --- | --- |
| **Grâce, la Suiveuse** (cible primaire, gratuite) | Simple | Savoir où c'est, combien ça coûte et si ce sera comme sur la vidéo, avant de proposer la sortie à son groupe | Prix par personne vérifié et daté, adresse exacte, vidéo d'origine, traces ; « Ça me tente », Proposer à la Bande, page web sans installation |
| **Ses facettes** : Dominic (budget serré), Vanessa (relais de découverte), Brice (sortie à enjeu) | Simple | Des sorties pas chères ; de belles images à partager ; un dîner qui ne déçoit pas | Filtres Gratuit et Petits prix ; photos en vedette et carte de partage 9:16 ; traces en tête de fiche, En duo, Appeler, Réserver en 1 geste |
| **Betsy et Ange, les Éclaireurs** (partenaires créateurs de trafic) | Pro | Organiser des sorties, répondre une fois pour toutes à « c'est où ? c'est combien ? », prouver les visites qu'ils génèrent | Mode Pro : budget, groupe, comparateur, réservations, source et date des relevés ; carnets ; missions de la Troupe |
| **Koffi, le Lieu qui paie** (cible secondaire) | Gold | Remplir sa salle pendant les fêtes avec des clients bien informés, une preuve de visite, un prix fixe sans commission | Meilleure trace sur chaque carte, saisie des événements, boost d'événement étiqueté, rapport de trafic agrégé |
| **Stéphanie, Qualité** | Équipe | Que ça marche à Yopougon, en 3G, sur un Tecno | Hors ligne, images légères, pas de fiche fantôme |
| **Kidam, Performance** | Équipe | Un levier mesuré | Boucle mesurée étape par étape, rattachée à la north star et au premier spawt |
| **Alexandre, Marque** | Équipe | Le Contrat, le vocabulaire, les rituels | Voix du Chat par stade, rituel de décembre, anti-classement |

Règle n°1 : chaque écran donne envie d'essayer avant de demander quoi que ce soit. Les autres règles non négociables viennent de la spec UX, du code et de la bible :

- Une seule action principale par écran. Bouton principal noir ; or réservé aux moments forts.
- Pas de FOMO, pas de compteur public, pas de classement.
- Votes du Crew anonymes : un nombre, jamais des noms.
- Une promotion est un affichage étiqueté : elle n'entre jamais dans la note ni dans le classement.
- Les spawters ne paient jamais. Les lieux paient (Gold, missions, visibilité) ; toute visibilité payée porte l'étiquette « Sponsorisé » et n'entre jamais dans la note, les traces, les verdicts ni le classement.
- 3 à 4 notifications par semaine au maximum, hors Le Guet (FR-019).
- Honnêteté : ce qui n'est pas confirmé est écrit (« Détails à venir », « Prix pas encore publié »).
- Test Tantie Rose sur chaque écran : un seul « non » et l'écran repart en atelier.

## Règles de conception

Chaque loi devient une règle vérifiable en revue : si un écran la viole, il ne part pas.

| Loi | Règle dans SPAWT 1.3 | Où elle s'applique |
| --- | --- | --- |
| Preuve sociale | La meilleure trace de la Meute est visible sur chaque carte et en tête de fiche ; la note du lieu l'accompagne ; jamais de compteur public ni de classement | Cartes, fiche événement, fiche lieu |
| Esthétique-utilisabilité | La photo occupe au moins 40 % de chaque carte et la moitié de la fiche ; une belle sortie paraît plus facile à vivre | Tuile, Composer, calendrier, fiche |
| Hick | Au plus 5 options par choix visible ; les filtres vont dans une feuille, les filtres actifs restent visibles en puces | Filtres, temps forts, activation du Pro |
| Fitts | Cibles de 44 px au moins, 48 dp sur Android ; action principale large et en bas, sous le pouce | Toutes |
| Miller | Les 17 jours sont regroupés en 5 temps forts ; une carte affiche 6 informations au plus | Tuile, calendrier, cartes |
| Jakob | Calendrier mensuel, liste par jour, bouton retour : les formes qu'on connaît ailleurs ; pas de carrousel qui cache du contenu | Calendrier, navigation |
| Tesler | L'app porte la complexité : conflits, trajets, jours à choisir ; en Pro, budget et total du groupe | Ajout, programme, Pro |
| Von Restorff | Une seule touche d'or par écran ; une seule tuile sombre sur l'accueil | Tuile, boutons |
| Proximité | Ce qui va ensemble est groupé : la trace avec le lieu ; date, heure et lieu ; en Pro, prix, total et budget | Fiche, cartes |
| Figure / fond | Jamais de texte posé sur une photo sans dégradé ; le calendrier est sur fond uni | Photos, calendrier |
| Divulgation progressive | 3 niveaux : vue simple, puis « Plus de détails » sur place, puis mode Pro | Toutes |
| Gradient d'objectif | La progression se voit : « 3 sur 10 », « 3 temps forts sur 5 » | Composer, programme |
| Zeigarnik | Ce qui reste à faire reste visible, sans pression : temps forts vides, spawt à faire après une sortie | Programme, après la sortie |
| Pic-fin | Le parcours finit sur un moment fort : la satisfaction partagée après la sortie | Après la sortie |
| Doherty | Chaque geste répond en moins de 400 ms, réseau ou pas (écriture locale d'abord) | Toutes |
| Tolérance à l'erreur | Tout retrait ou refus s'annule pendant 5 secondes | Composer, programme |

### Budget de charge cognitive par écran

Ce budget est un plafond : le mode Pro peut l'atteindre, la vue simple reste en dessous.

| Écran | Étape de la boucle | Décision principale | Action principale | Actions visibles (simple / Pro) | Infos par carte (simple / Pro) |
| --- | --- | --- | --- | --- | --- |
| Tuile des fêtes | Désirer | Est-ce que ça me tente ? | Voir les fêtes | 2 / 2 | 5 / 5 |
| Composer | Désirer | Je garde ou je passe ? | Je garde | 2 / 2 | 6 / 6 |
| Calendrier et agenda | Désirer, essayer | Quel jour, quelle sortie ? | Ajouter (+) | 4 / 6 | 6 / 7 |
| Fiche événement | Être encouragé, essayer | J'y vais ? | Ajouter à mon programme | 4 / 6 | sans objet |
| Programme | Essayer | Qu'est-ce que je fais et quand ? | Y aller (prochaine sortie) | 3 / 5 | 4 / 6 |
| Après la sortie | Partager | C'était comment ? | Spawter ce lieu | 2 / 2 | sans objet |
| Activation du Pro | Essayer (organiser) | Avec qui, pour combien ? | Continuer | 3 questions + Passer | sans objet |
| Comparateur (Pro) | Essayer (organiser) | Laquelle choisir ? | Garder celle-ci | sans objet / 3 | sans objet / 8 |

## Le parcours en un coup d'œil

*Diagram: Tout part du désir, et la satisfaction partagée le relance (boucle SPAWT · 4 étapes, vitrine des lieux, mode Pro)*

Le désir est l'étape mise en avant : c'est là que se joue tout le reste. La vitrine des lieux nourrit l'encouragement ; le mode Pro s'accroche à l'essai sans toucher au désir.

## Vue simple et mode Pro

Le mode Pro ajoute de la donnée, jamais une deuxième action principale. Il s'active une fois, depuis le programme ou le Palais (« Organiser mes sorties »), et reste mémorisé. À la première activation, chaque bloc ajouté porte une fois le libellé « Pro » pour qu'on sache d'où il vient.

| Écran | Vue simple (par défaut, pour tous) | Le mode Pro ajoute (Betsy et Ange, les Éclaireurs) |
| --- | --- | --- |
| Tuile des fêtes | Photo, type, prix dès, meilleure trace de la Meute, mini calendrier, une action | Rien : l'accueil reste léger |
| Composer | 10 envies variées, gratuit inclus, trace sur chaque carte | Sélection limitée à son budget et adaptée à son groupe |
| Calendrier et agenda | Temps forts, jours, toutes les sorties, prix dès, type, heure, trace ; filtres Gratuit et Petits prix | Budget appliqué d'office (le reste replié et compté), coût pour le groupe, statut, filtre commune, vue liste de tous les jours |
| Fiche événement | Photo ou vidéo d'origine, type, date et heures, prix dès « Vérifié le … », ce qu'en dit la bande, ce qui est inclus, lieu SPAWT, Appeler, Y aller | Total pour le groupe et badge budget, tarif enfant détaillé, source de l'info, statut de réservation, rappel 48 h / 24 h / 2 h, comparateur |
| Programme | Mes sorties par temps fort, prochaine sortie, conflits, moments perso, partage | Budget du groupe (adultes, enfants, enveloppe), alerte de Moka si l'enveloppe est dépassée, statut de chaque réservation, nombre de personnes par sortie |
| Comparateur | Absent | Jusqu'à 4 sorties côte à côte : date, heure, prix, total du groupe, inclus, distance, trace |
| Réservations | Une ligne « à confirmer » si une demande est en cours | L'écran réservations existant (`app/reservations.tsx`), avec les statuts Retenu, Demande envoyée, Confirmée, Annulée |

Regroupement des données Pro : elles arrivent dans une ligne dédiée sous le bloc qu'elles complètent (proximité), dans le texte secondaire (jamais en or), et ne déplacent pas l'action principale.

## Accueil : ordre des widgets

L'accueil garde tous ses widgets actuels ; la saison ajoute un seul emplacement, en haut, et évite les doublons. Ordre de l'onglet Idées, de haut en bas :

1. **En-tête et recherche.** La recherche trouve aussi les sorties des fêtes (titre, lieu, commune, type).
2. **Les 5 modes.** Pendant la saison, chacun a une porte vers les fêtes : Rapide « Ce soir, près de toi », Sélections « Carnets des fêtes », En duo « Dîners et réveillons à deux », Les spots « Carte des lieux de l'agenda ».
3. **Annonces** (existant). L'article « Mes vacances à Abidjan » du fil du Chat reste, comme deuxième porte d'entrée.
4. **Emplacement saisonnier** (un seul à la fois) :
   1. **Tuile des fêtes**, du 15 décembre au 5 janvier.
   2. **Wrapped**, du 1er au 14 décembre puis du 6 au 15 janvier (sa fenêtre actuelle va du 1er décembre au 15 janvier).
   3. **Widget agenda**, le reste de l'année, seulement s'il y a au moins un plan dans les 7 jours.
   4. Rien sinon.
5. **Une du jour** (existant, inchangé).
6. **« Ça bouge cette semaine »** (existant). Masqué pendant la saison, car il montre les mêmes `place_events` que la tuile. Hors saison, il revient, avec un « + » agenda sur chaque carte.
7. **Carnets, plats et fil personnalisé** (existants), avec leurs pastilles Événement et PROMO.
8. **Emplacement sponsorisé** (un seul, dans le fil) : un lieu ou une sortie vendus en visibilité contextuelle (voir Publicité). Jamais en tête de l'accueil, jamais dans la tuile des fêtes.

### Le mini calendrier de la tuile

Il revient au niveau du jour, sans perdre le regroupement : 5 temps forts en onglets (Avant Noël, Noël, Entre-deux, Nouvel An, Après), puis le ruban des jours du temps fort choisi. Chaque jour fait 44 px de large au moins et affiche son numéro, un point s'il a des sorties (en Pro : dans son budget), un liseré vert s'il a un plan. Pas de photo dans les cases (figure / fond). Toucher un jour ouvre le calendrier sur ce jour.

### Le widget agenda, toute l'année

Hors saison, l'emplacement montre « Cette semaine » : les 7 prochains jours, et les plans qu'ils contiennent (réservations, sessions Crew, sorties gardées, moments perso). Une seule action : « Voir mon agenda ». S'il n'y a rien, il ne s'affiche pas (pas de widget vide).

## Écran par écran

15 écrans ou feuilles, chacun avec une seule action principale. Les écrans 1 à 7 suivent la boucle pour tout le monde ; 8 à 10 forment le mode Pro ; 11 à 15 relient la Bande, le web, les lieux et la fin de saison.

1. **Tuile des fêtes** (accueil, étape Désirer). Action : Voir les fêtes.
   - Contenu : une grande photo d'une sortie qui donne envie, son type, son prix dès, la meilleure trace de la Meute sur ce lieu ; mini calendrier (temps forts + jours) ; prochaine sortie si un programme existe. Phrase du Chat selon le stade (`chat-voice.ts`).
   - États : première visite, programme vide, programme en cours, « Ce soir » pendant une sortie, saison finie.
   - Lois : esthétique-utilisabilité, preuve sociale, Von Restorff, Miller, Fitts.
2. **Composer** (10 envies, étape Désirer), sur le paquet existant de Rapide. Action : Je garde.
   - Carte : photo pleine, type, prix dès, date, lieu et compatibilité avec son Palais, une trace de la Meute (« Le buffet est long : viens avec faim »), et le nombre de votes de son Crew s'il y en a (jamais de noms).
   - Sélection variée (types, temps forts, gratuit inclus), sans aucune promo ni publicité dans le calcul. En Pro : limitée au budget et adaptée au groupe.
   - Fin : « Tu as gardé N envies », puis Les placer dans le calendrier. Passer s'annule pendant 5 s.
3. **Calendrier et agenda** (Désirer, Essayer). Action : Ajouter (+).
   - Deux vues : Calendrier (temps forts, puis jours) et Liste (tous les jours à la suite). Cartes photo avec type, heure, prix dès et trace.
   - Filtres dans une feuille : type (Brunchs, À table, Réveillons, Marchés, Offres, Sorties), Gratuit, Petits prix, commune ; filtres actifs en puces effaçables. En Pro : budget appliqué d'office, le hors-budget replié et compté.
   - Un boost d'événement au plus par jour, étiqueté « Sponsorisé », jamais en première position. Jours passés grisés, sorties terminées masquées. Lois : Miller, Hick, figure / fond, divulgation progressive.
4. **Fiche événement** (Être encouragé, Essayer). Action : Ajouter à mon programme.
   - Ordre : photo ou vidéo d'origine (moitié de l'écran), type et statut s'il n'est pas « Confirmé », date et heures, prix dès « Vérifié le … » ; puis **Ce qu'en dit la bande** (note du lieu, verdict « conforme à la vidéo », 2 traces positives, lien vers toutes les traces) ; puis ce qui est inclus.
   - En pratique : Appeler (gratuit), Y aller (itinéraire), Réserver en 1 geste, enfants. Le lieu SPAWT en carte, ou « Suggérer ce lieu » s'il n'est pas relié. Secondaires : Proposer à la Bande, partager.
   - En Pro : total du groupe, badge budget, source, statut de réservation, rappel, comparateur.
5. **Ajout** (feuille, seulement s'il manque une info). Action : Ajouter.
   - Sortie sur plusieurs jours : choisir le jour. Heure à confirmer : midi ou soir. Sinon, ajout en un geste, sans feuille.
   - Conflit détecté à l'ajout (même créneau, ou trajet trop court entre deux communes éloignées), dit tout de suite.
6. **Programme** (Essayer). Action : Y aller, sur la prochaine sortie.
   - Prochaine sortie en tête, avec Y aller et Appeler ; puis les sorties par temps fort, temps forts vides en pointillé, moments perso (« À toi de prévoir »).
   - Conflit : deux boutons, l'autre sortie passe en plan B ; « Chercher une alternative » préfiltré sur le même créneau.
   - Secondaire : partager le programme (lien de liste existant `spawt.online/liste/…`, carte 9:16). En Pro : budget du groupe, enveloppe, statuts, export vers le calendrier du téléphone.
7. **Après la sortie** (Partager sa satisfaction). Action : Spawter ce lieu.
   - Le Guet demande l'avis quand la visite est détectée ; sinon, une notification de secours le lendemain matin, une par sortie au plus. Le spawt existant, puis une trace en une phrase, puis une carte « J'y étais » à partager (photo de la sortie, nom du lieu, sa trace).
   - Sa trace rejoint la fiche du lieu et nourrit l'envie des suivants : la boucle se referme. Activation mesurée par Kidam.
8. **Activation du Pro** (feuille, une fois). Action : Continuer. Trois questions : avec qui (à deux, en Bande, en famille, avec le nombre d'adultes et d'enfants), budget par personne, enveloppe totale (facultative). « Passer » active le Pro sans budget.
9. **Comparateur** (Pro). Action : Garder celle-ci. Jusqu'à 4 sorties en cartes alignées ligne à ligne ; la moins chère, la plus proche et la mieux notée sont signalées.
10. **Réservations** (Pro). Réutilise `app/reservations.tsx`. Statuts Retenu, Demande envoyée, Confirmée, Annulée ; question « C'est confirmé ? » le lendemain d'une demande.
11. **Proposer à la Bande** (Crew existant). Action : Lancer le vote. Jusqu'à 4 sorties, code à 5 caractères, votes anonymes ; la sortie gagnante entre dans le programme de chacun.
12. **Page partagée** (web, sans compte). Action : Ouvrir dans SPAWT. Photos, dates, lieux, traces ; installation de l'app pour voter.
13. **Fiche lieu** : rangée « Pendant les fêtes » (puis « À venir ici » toute l'année), avec le « + » agenda, sous les traces.
14. **Fin de saison** : le programme devient « Mes fêtes 2026 » dans le Palais, les rappels s'arrêtent le 5 janvier, Wrapped reprend l'emplacement.
15. **Console** (équipe et lieux) : formulaire d'événement avec tous les nouveaux champs ; mise en avant seulement avec une photo et un lieu relié ; boost d'événement saisi avec ses dates et son contexte, refusé si la sortie n'est pas vérifiée ; le lieu voit un retour agrégé (« ajouté à N programmes », « N spawts après la sortie »), jamais de noms.

## Le flow complet de l'app à l'épreuve

Relu dans le code de `main`, le parcours de l'app sert mal l'encouragement et la fin de la boucle : la fiche lieu cache ses avis, et une expérience vécue ne se partage pas. 16 points, hors fêtes : 10 trous et 6 opportunités, chacun rattaché à sa loi.

| Écran | Constat dans le code | Loi ou principe | Nature | Correctif | Lot |
| --- | --- | --- | --- | --- | --- |
| Fiche lieu | Les avis sont dans le 3e onglet, Média s'ouvre par défaut ; le regard de SPAWT est sous les onglets | Hiérarchie visuelle, preuve sociale | Trou | Bloc « Ce qu'en dit la bande » sous le titre (meilleure trace, note, signal), onglets ensuite ; regard de SPAWT avant l'ADN | 1 |
| Fiche lieu | Une dizaine de blocs empilés avant les infos pratiques (note, match, Coup de Cœur, envies, en ce moment, onglets, regard, ADN, carte, horaires, divers) | Charge cognitive, Miller | Trou | Trois zones dans l'ordre de la boucle : donner envie (photo, signal), rassurer (bande, regard, vérifié le), y aller (horaires, adresse, Appeler) ; le reste replié | 1 et 2 |
| Fiche lieu | Bouton principal « Spawt le ! » pour tout le monde, même avant d'y être allé ; Appeler relégué dans « Divers » | Une action principale par étape, Fitts | Trou | Bouton selon l'étape : Y aller ou Réserver avant la visite, Spawt le ! sur place (Le Guet) ou après ; Appeler dans « En pratique » | 3, après le pic |
| Fin d'un avis | Retour à la fiche, aucun partage : la satisfaction reste dans l'app | Pic-fin | Trou | Écran « J'y étais » avec une carte à partager (le Palais et Wrapped en ont déjà une), badge s'il y en a un | 3 |
| Pages web publiques (`spawt.online/lieu/…`) | Nom et adresse seulement, sans photo ni avis : un lien partagé ne donne pas envie | Esthétique-utilisabilité, preuve sociale | Trou | Photo, meilleure trace, note, regard de SPAWT, « Ouvrir dans SPAWT » | 2 |
| Message de partage d'un lieu | Il contient « % pour ton Palais », le score de l'expéditeur, sans sens pour qui le reçoit | Clarté | Trou | Message centré sur le lieu : nom, quartier, meilleure trace, note | 2 |
| Accueil | Vouvoiement (« Suggestions pour vous », « Selon votre Palais », « Retrouvez les lieux ») alors que SPAWT tutoie | Cohérence, voix de marque | Trou | Tout au tu, comme le reste de l'app | 1 |
| Modes Sélections et En duo | Aperçus « Curation à préparer » visibles : modes vides, l'envie retombe | Charge cognitive inutile | Trou | Remplis par les carnets des fêtes pendant la saison ; masqués tant qu'ils sont vides ensuite | 1 |
| Crew | Vote pensé pour quelques minutes (« 5 minutes »), pas pour un réveillon prévu une semaine avant | Adéquation à la tâche | Trou | Durée choisie à la création : ce soir, 48 h, jusqu'à la date de la sortie | 2 |
| Flags par défaut | Rapide, Événements et promos, Progression et Wrapped sont éteints par défaut dans le code | Honnêteté du plan | Trou | Vérifier l'état réel en prod : plusieurs formes d'encouragement peuvent être invisibles aujourd'hui | 0 |
| Rapide | Le paquet « Je le garde / Passe » existe déjà | Jakob (cohérence interne) | Opportunité | Composer réutilise ce paquet, ses gestes et ses libellés | 2 |
| Le Guet | Il demande déjà un avis après une visite détectée | Économie de notifications | Opportunité | « Après la sortie » passe par Le Guet ; notification de secours seulement si la visite n'est pas détectée | 3 |
| Envies | « Choisir ce lieu » ne demande pas quand : le choix ne devient pas une sortie datée | Zeigarnik, Tesler | Opportunité | « Quand ? » facultatif : le choix entre dans l'agenda, avec rappel | 4 |
| Fil de la bande | Avis et Coups de Cœur sans lien avec les sorties à venir | Proximité | Opportunité | Sur une fiche événement, « La bande a aimé ce lieu » avec la dernière trace | 2 |
| Carte | Les lieux, sans les événements | Cohérence | Opportunité | Lieux de l'agenda marqués, filtre « Ce soir » | 4 |
| Palais | Cinq entrées séparées : Coups de Cœur, envies, spawts, progression, réglages | Hick | Opportunité | Une entrée « Mes sorties » : envies, programme, spawts passés | 4 |

## Trous d'UX bouchés

30 trous repérés dans la v3 et la maquette Vacances ; 13 doivent être bouchés avant le 20 décembre. Les 3 premiers touchent directement l'envie.

| Trou | Risque | Solution | Loi ou principe | Priorité |
| --- | --- | --- | --- | --- |
| Sortie sans photo | Elle ne donne pas envie et abîme la vitrine du lieu | Photo de l'événement, sinon celle de la fiche du lieu ; sans les deux, jamais mise en avant | Esthétique-utilisabilité, pas de fiche fantôme | P0 · avant le 20 déc. |
| Lieu sans aucune trace | Rien n'encourage à essayer | « Pas encore de trace ici : sois le premier à raconter » ; le lieu reste visible | Honnêteté, boucle | P0 · avant le 20 déc. |
| Choix de la trace mise en avant | Soupçon de trace achetée ou choisie par le lieu | SPAWT choisit la plus utile parmi les mieux notées ; « Voir toutes les traces » toujours là ; jamais contre paiement | Contrat SPAWT, confiance | P0 · avant le 20 déc. |
| Sortie sur plusieurs jours (marchés du 20 au 31) | Impossible à placer dans le programme | L'ajout demande le jour, parmi les jours possibles | Tesler | P0 · avant le 20 déc. |
| Heure à confirmer | Conflits indétectables | L'ajout demande midi ou soir ; « à confirmer » reste écrit | Tesler, honnêteté | P0 · avant le 20 déc. |
| Sortie annulée ou modifiée après l'ajout | Elle se déplace pour rien | Bandeau sur le plan, notification prioritaire, alternative proposée sur le même créneau | Tesler, confiance | P0 · avant le 20 déc. |
| Aucun retour arrière sur Passer ou Retirer | Perte d'une envie par erreur | Barre « Annuler » pendant 5 secondes | Tolérance à l'erreur | P0 · avant le 20 déc. |
| Hors ligne, 3G | Programme vide au moment d'y aller | Programme lisible hors ligne ; ajouts en file d'attente, marqués « en attente » | Doherty, Stéphanie | P0 · avant le 20 déc. |
| Images lourdes sur un Tecno | Écrans lents, forfait mangé | Vignettes de 400 px, chargement progressif, place réservée sans saut | Doherty | P0 · avant le 20 déc. |
| Lieu sans fiche SPAWT (21 lieux sur 26) | « Voir la fiche » cassé | Lieu affiché sans lien, avec « Suggérer ce lieu » (écran existant) ; jamais mis en avant avant d'être relié | Pas de fiche fantôme | P0 · avant le 20 déc. |
| Plafond de 3 à 4 notifications par semaine | Rappels, annulations et retours dépassent le plafond | Priorité : annulation, puis rappel, puis après la sortie, puis prix publié ; regroupés en un message | FR-019, sérénité | P0 · avant le 20 déc. |
| Accessibilité | Exclusion, refus en recette | Tout geste de glissement a son bouton ; ordre de lecture ; texte agrandi ; dégradé sous tout texte sur photo | WCAG, Fitts | P0 · avant le 20 déc. |
| Premier contact avec la tuile | On ne sait pas ce qu'on y gagne | Une photo qui donne envie et une phrase du Chat ; aucun réglage demandé | Désirer d'abord, Hick | P0 · avant le 20 déc. |
| Deux sorties trop proches dans des communes éloignées | Assinie à 21 h après un dîner à Cocody à 19 h | Conflit « trop serré » si moins de 3 h entre deux communes à plus de 30 km | Tesler | P1 · pendant les fêtes |
| Prix pas encore publié | Impasse, l'envie retombe | « Me prévenir quand le prix sort », dans le plafond de notifications | Zeigarnik | P1 · pendant les fêtes |
| Sortie décevante | Partage forcé, trace biaisée | Le partage n'est proposé qu'après une note de 4 ou plus ; sinon merci et trace honnête | Honnêteté, pic-fin | P1 · pendant les fêtes |
| Réservation faite hors app (Pro) | Statut jamais mis à jour | Le lendemain de la demande : « C'est confirmé ? » oui ou non | Zeigarnik | P1 · pendant les fêtes |
| Groupe différent selon la sortie (Pro) | Total faux | Nombre de personnes par plan, prérempli par le réglage | Tesler | P1 · pendant les fêtes |
| Tarif enfant pour tous (Pro) | Bruit pour qui sort sans enfant | Tarif enfant affiché seulement si le groupe compte des enfants | Divulgation progressive | P1 · pendant les fêtes |
| Retour arrière après une notification | La flèche ramène au démarrage | Pile de navigation recréée : fiche, puis programme | Jakob | P1 · pendant les fêtes |
| Destinataires WhatsApp sans l'app | Lien qui ne mène à rien | Page web lisible sans compte, avec « Ouvrir dans SPAWT » | Boucle (partage) | P1 · pendant les fêtes |
| Paywall géographique encore présent dans le code | Blocage en plein élan, contraire au modèle | Flag laissé éteint, code retiré au lot 4 : aucun paywall pour les spawters | Désirer d'abord | P1 · pendant les fêtes |
| Fin de saison | Programme et rappels qui traînent | Archive « Mes fêtes 2026 », rappels arrêtés après le 5 janvier | Sérénité | P1 · pendant les fêtes |
| « Pas pour moi » et la note du lieu | Un refus qui pénalise un lieu | Le refus ne sert qu'à sa propre sélection, jamais à la note ni au classement | Contrat SPAWT | P1 · pendant les fêtes |
| Sorties déjà passées | Envie déçue | Jours passés grisés, sorties terminées masquées | Honnêteté | P1 · pendant les fêtes |
| Sortie récurrente (brunch du dimanche) | Une date ambiguë | « Tous les dimanches », et ajout d'une date précise | Clarté | P2 · après les fêtes |
| Permission du calendrier refusée | Export impossible | Le programme reste complet dans SPAWT ; fichier .ics proposé | Tolérance à l'erreur | P2 · après les fêtes |
| Vote du Crew sans l'app | La Bande ne peut pas trancher | Code à 5 caractères à dicter ; lecture seule sur le web | Boucle | P2 · après les fêtes |
| Moment perso en conflit avec une sortie | Doublon de soirée | Même détection de conflit que les sorties | Tesler | P2 · après les fêtes |
| Recherche sans résultat | Impasse | Proposer un autre jour, un autre type ou le gratuit | Désirer d'abord | P2 · après les fêtes |

## Modèle économique et Contrat SPAWT

Les spawters ne paient jamais ; les lieux financent SPAWT. Gold lieu coûte 60 000 FCFA par mois, prix final. S'y ajoutent les missions sponsorisées et la visibilité vendue aux lieux. Toute visibilité payée est étiquetée « Sponsorisé », séparée du classement éditorial et des verdicts (dossier cohorte v6.2).

| Fonction | Spawters | Lieux | Règle |
| --- | --- | --- | --- |
| Toute l'app : tuile, Composer, calendrier, fiches, programme, mode Pro | Gratuit | Sans objet | Aucun paywall, aucune fonction réservée |
| Réserver en 1 geste | Gratuit | Reçoivent les demandes | Aucune commission ; la confirmation se joue avec le lieu |
| Crew : créer, rejoindre, voter | Gratuit | Sans objet | Votes anonymes |
| Wrapped et cartes de partage | Gratuit, complet | Sans objet | Partager sa satisfaction ferme la boucle |
| Traces, note, verdict « conforme à la vidéo » | Gratuit | Ne les choisissent pas, ne les achètent pas | Une mission paie la visite, jamais le verdict ; aucun lieu ne paie une note ni un classement |
| Gold lieu | Sans objet | 60 000 FCFA par mois, prix final (SPAWT absorbe taxes et frais) | Fiche vérifiée, réponses aux questions, visibilité sponsorisée étiquetée, rapport de trafic, une mission par mois |
| Missions sponsorisées | Rémunèrent les éclaireurs, dès le rang Djidji | Payées à la visite vérifiée ; prix à fixer | Le verdict reste libre |
| Boost d'événement, visibilité contextuelle | Voient l'étiquette « Sponsorisé » | Payants ; prix à fixer | Sortie vérifiée seulement ; hors note, traces et classement |
| Programmatique Google | Voient l'étiquette « Sponsorisé » | Sans objet : annonceurs tiers | Remplit les emplacements invendus ; formats natifs, catégories bloquées |
| Rapport de trafic : fiches ouvertes, ajouts au programme, visites vérifiées, traces reçues, tendances | Sans objet | Inclus dans Gold | Agrégé et anonymisé, jamais de noms ; une présence ne prouve pas l'attribution |
| Promotion d'un lieu | Pastille PROMO | Saisie dans la console | Affichage étiqueté, hors note et hors classement |
| Plus tard : marques sponsors, indice des prix, fonctions partenaires | Sans objet | À définir | Jamais d'effet sur la sélection ni sur la note |

Dans le code, le Gold côté spawters n'a plus d'objet : `spawter-gold.ts`, `GoldUpsellSheet` et le paywall géographique restent éteints, et leur retrait est prévu au lot 4. Le Gold lieu reste l'offre B2B : le code l'affichait le 18 octobre à 65 000 FCFA HT (76 700 TTC), à aligner sur 60 000 FCFA prix final. Fiscalité, tarif des missions et prix des boosts restent à arbitrer.

## Publicité : boosts d'événement, visibilité contextuelle et programmatique Google

La publicité a deux étages dans une seule régie. SPAWT vend en direct aux lieux des boosts d'événement et une visibilité contextuelle ; la programmatique Google remplit ensuite les emplacements invendus. Tout est étiqueté « Sponsorisé » et ciblé par le contexte, jamais par la personne. Rien ne touche la note, les traces, les verdicts ni le classement.

### Formats

| Format | Ce que l'annonceur obtient | Où | Garde-fous | Lot |
| --- | --- | --- | --- | --- |
| Boost d'événement | Sa sortie remonte dans l'agenda du jour et du temps fort, et dans « Ce soir, près de toi » | Calendrier et liste, mode Rapide « Ce soir », carte | 1 par jour et par temps fort, 2e position au mieux ; sortie vérifiée (photo, lieu relié, prix publié, vérifiée depuis moins de 7 jours) | 2 |
| Visibilité contextuelle | Sa fiche apparaît quand le contexte correspond : moment, commune, type, tranche de prix, occasion | Fil de l'accueil (1 emplacement), recherche (1 résultat), carte (épingle) | Même carte que l'éditorial, étiquette lisible ; jamais deux à la suite | 4 |
| Programmatique Google | Des annonceurs tiers sur les emplacements invendus | Mêmes emplacements que la visibilité contextuelle | Formats natifs seulement ; annonces non personnalisées ; catégories bloquées (paris et jeux d'argent, crypto, crédit rapide, rencontres, politique) | 4 |
| Parrainage de saison | « Les fêtes de SPAWT, avec … » sous la tuile | Ligne de texte sous la tuile des fêtes | Une marque sponsor, jamais un lieu de l'agenda ; la sélection reste éditoriale | 2027 |

### Zones sans publicité

- Composer, programme, vote du Crew, après la sortie et l'avis, traces et note, Wrapped, photo principale de la tuile : l'envie et la confiance ne se louent pas.
- Aucune notification payante : le plafond de 3 à 4 par semaine reste aux rappels que la personne a demandés.
- Sur la fiche d'un lieu Gold, aucune publicité d'un autre lieu.
- Un seul emplacement sponsorisé visible par écran ; chaque annonce porte « Pourquoi je vois ça ? », « Masquer » et « Signaler ».

### Champs pour la programmatique Google

Les champs se posent au lot 0, même si la régie n'arrive qu'au lot 4 : ils coûtent peu maintenant et évitent de reprendre le code ensuite. Le ciblage passe par des clés de contexte, les key-values de Google Ad Manager.

| Clé | Valeurs | Source |
| --- | --- | --- |
| ecran | accueil, agenda, fiche\_evenement, fiche\_lieu, carte, recherche | Écran affiché |
| saison | fetes\_2026, hors\_saison | Date du jour |
| temps\_fort | avant\_noel, noel, entre\_deux, nouvel\_an, apres | Jour affiché |
| moment | midi, soir, nuit | Heure de la sortie affichée |
| type\_sortie | brunch, a\_table, reveillon, marche, offre, sortie | Type de la sortie (`place_events.kind`) |
| commune | cocody, marcory, plateau, yopougon, treichville… | Commune de la fiche ou du filtre, jamais le GPS |
| tranche\_prix | gratuit, petits\_prix, …, la\_liasse | Tranches de prix de l'app (La liasse : 25 000 FCFA et plus), à reprendre du code |
| occasion | famille, amis, a\_deux, enfants | Tags de la sortie |
| lieu\_id, evenement\_id | Identifiants SPAWT | Fiche affichée ; sert aux exclusions sur une fiche Gold |

Jamais transmis : l'identifiant du spawter, son Palais et sa compatibilité, sa position précise, son Crew, ses visites, son âge, son genre. Google interdit d'y passer des données qui identifient une personne ; le contexte suffit à cibler une sortie.

| Élément | Champs | Lot |
| --- | --- | --- |
| `ad_campaigns` | Lieu, sortie, format, dates, contextes ciblés (temps forts, communes, types, tranches), modèle de prix (forfait ou par visite vérifiée), montant en FCFA, statut (brouillon, validée, en cours, terminée, refusée), visuel, titre (40 caractères), accroche (90 caractères), lien vers la fiche SPAWT, identifiants Google Ad Manager | 0 |
| `ad_slots` | Clé de l'emplacement, écran, position minimale, actif, programmatique autorisée (oui ou non), plafond par jour | 0 |
| Événements de mesure | ad\_impression, ad\_opened, ad\_saved, ad\_hidden, plus Appeler, Y aller et visite vérifiée par Le Guet, chacun avec l'identifiant de campagne | 2 |
| Unités publicitaires | /réseau/spawt\_app/écran/emplacement, par exemple agenda/jour\_natif\_1 | 4 |
| Format natif personnalisé | Visuel, titre, type, prix dès, date, lieu, lien, étiquette ; affiché avec les cartes SPAWT | 4 |
| Conformité | Consentement (Google UMP), politique de confidentialité, fiche Sécurité des données de Google Play, `app-ads.txt` sur spawt.online, identifiant publicitaire Android | 4 |

Les champs sponsorisés vivent dans leurs propres tables : `place_events`, la note et le classement n'en lisent aucun.

Le lieu reçoit un rapport par campagne : affichages, fiches ouvertes, ajouts, appels, itinéraires et visites vérifiées. Une visite vérifiée prouve une présence, pas que le boost l'a causée ; le rapport le dit.

À l'échelle du pré-lancement (cible de 150 utilisateurs actifs par semaine), la programmatique rapporterait très peu. La vente directe aux lieux porte le revenu ; la régie Google prend le relais quand l'audience grandit.

## Partenaires : Numeric Products et la sélection de Stéphanie

Deux nouvelles sources de carnets arrivent pendant les fêtes : un partenaire qui vend sa sélection, et une sélection gratuite de l'équipe. Les deux suivent la même règle que le reste de l'app : chaque carnet est signé par son auteur, et seul le regard de la rédaction s'appelle « Le regard de SPAWT ».

### Numeric Products, « On sort où ? »

Le document reçu est un guide de 375 pages, « Pack de +300 sorties en Côte d'Ivoire en fonction de ton envie et de ton budget », première édition, informations relevées en novembre 2026. Il compte 181 fiches détaillées, 38 « coups de cœur » et 96 rubriques. Une bonne part sort du champ de SPAWT : shopping, santé, laveries, lieux de culte, hébergement, autres villes du pays.

Le 16 décembre, Numeric Products a fourni son tableur. Il est traité : 141 des 181 fiches entrent dans le périmètre de SPAWT, dont 38 coups de cœur, plus 248 adresses de répertoire et 45 parcours. Les 610 lignes sont prêtes pour `research_records` (lecture réservée à l'équipe, rien de publié), avec un script de retrait ; les deux sont sur le Drive privé. Le générateur, sans aucune donnée, est sur la branche : `docs/maj-1.3-fetes/outils/numeric_products_import.py`.

**Import fait le 16 décembre.** 181 fiches publiques, 181 sélections et 248 adresses sont dans `research_records`, toutes en attente de relecture : rien n'est publié. La tâche temporaire et le fichier déposé sur le serveur pour l'import sont supprimés. Restent à faire : le compte Numeric Products, leurs carnets payants et la sélection des bûches de Stéphanie. La suite se trouve dans la session « Lancer l'import Numeric Products dans la base SPAWT ».

| Couche | Ce qu'elle contient | Ce qu'elle devient dans SPAWT | Accès |
| --- | --- | --- | --- |
| **Publique** | Nom, type, adresse et repère, contacts, horaires, budget (F, FF, FFF), prix relevés en novembre 2026 | Des fiches brouillons dans la base, avec la source « Numeric Products » et la date du relevé. Une fiche ne se publie qu'après vérification par SPAWT, comme toutes les autres | Gratuit pour tous |
| **Sélection** | Les rubriques (« Premier rendez-vous », « Maquis et grillades »…), les coups de cœur, « Pourquoi on aime », « À goûter », l'ambiance, « Bon à savoir », les sorties clés en main | Des carnets signés « La sélection Numeric Products », jamais présentés comme le regard de SPAWT | Payant à la consultation, avec un aperçu gratuit |

Périmètre proposé : les sorties à Abidjan et alentour (En amoureux, En famille, Entre amis, Les soirées, Manger, Plages et nature, Culture et découverte, Détente). Le reste attend une décision.

Ce qu'il faut construire : un compte partenaire distinct des comptes équipe et lieu ; des carnets avec un propriétaire, un accès gratuit ou payant et un prix ; un déblocage par consultation, payé par demande manuelle (le circuit des lieux) tant que CinetPay n'est pas branché ; un relevé des consultations pour le partenaire. L'aperçu gratuit montre le titre, la photo, le nombre d'adresses et la première adresse.

Où en sont l'import et la publication :

- **La source.** Numeric Products a fourni son tableur source (« Sorties\_Cote\_Ivoire.xlsx », six feuilles : fiches, répertoire, index, parcours, calendrier, texte du guide) ; c'est le maximum qu'ils peuvent donner. Leur guide se vend aujourd'hui sur Chariow, avec une expérience faible, alors que leur audience est chez SPAWT. Garder une trace écrite du partage des revenus. Leurs données sont privées : elles vivent dans le [dossier Drive « SPAWT 1.3 — Partenaires (privé) »](https://drive.google.com/drive/folders/19mw211-LQfwdhyWQo3qgqKYZRraXai5z), jamais dans le dépôt GitHub, qui est public.
- **Le paiement des spawters.** Le déblocage d'un carnet par consultation est une fonction en cours de construction pour Numeric Products (décision 14, validée). Tant qu'elle n'est pas en service, leurs carnets restent en brouillon.
- **La base.** L'import est fait (voir plus haut). La production est un Supabase auto-hébergé sur le VPS (Coolify, `api.spawt.online`). Avant de numéroter la migration des carnets signés et payants, lire l'état réel de `schema_migrations` : `main` s'arrête à 0089 ; 0108 est un brouillon non appliqué, retiré de main, à ne pas réutiliser ; le code de production est sur `release/1.2.0`, dont les migrations vont jusqu'à 0109.

### Les bûches de Noël de Stéphanie

Une sélection gratuite, signée « Le choix de Stéphanie », qui sert le pilier média critique. Son ordre : 1. Maison Kayser, 2. DGDP, 3. Pistache et Chocolat, 4. Pikado, 5. Nael Taan.

État : DGDP est Des Gâteaux et du Pain. Le tableur de Numeric Products ne cite que Pistache et Chocolat, Pikado et La Cerise (Zone 4) et Nael Tan (Riviera Golf), dans une fiche groupée sans adresse précise. Stéphanie conseille Glovo pour les produits. Maison Kayser et Des Gâteaux et du Pain y ont une boutique, et Pikado y apparaît comme partenaire ; Pistache et Chocolat et Nael Taan n'y ont pas été trouvés. Le 16 décembre, la recherche « bûche » ne donnait rien chez Des Gâteaux et du Pain (Abidjan Nord) : sa catégorie « Produits Festifs » ne s'affichait pas sans adresse de livraison, puis Glovo a refusé l'accès automatisé. Reste à relever, depuis l'app Glovo ou sur place : le nom, la taille et le prix de chaque bûche, avec la date. Une fois publiée, la sélection peut tenir la Une de saison les 22 et 23 décembre (décision 13).

## Lots de livraison

Cinq lots, du plus urgent au plus durable. Le lot express ne garde que ce qui fait désirer et essayer, plus les 13 trous P0 ; tout le reste attend la recette du lot précédent.

1. **Lot 0 · Données et console (16 et 17 décembre).**
   - Migration `place_events` : `kind`, `adult_xof`, `child_xof`, `price_label`, `ends_at`, `status`, `source`, `phone`, `booking_url`, `includes`, `tags`, `image_url` rempli.
   - Import des 64 sorties ; liaison des lieux des sorties mises en avant (5 lieux reliés sur 26 aujourd'hui) ; photos.
   - Critère : aucune sortie mise en avant sans photo ni lieu relié. Relevé de l'état des flags en prod (Rapide, Événements et promos, Progression, Wrapped). Tables ad\_campaigns et ad\_slots posées, sans écran.
2. **Lot 1 · Express fêtes (17 au 19 décembre, build Android le 19).**
   - Tuile avec mini calendrier ; calendrier et liste avec filtres ; fiche événement avec « Ce qu'en dit la bande », Appeler, Y aller, Suggérer ce lieu ; « Ça me tente » qui range dans la liste « Mes fêtes 2026 » de l'écran Envies existant ; hors ligne. Seules les sorties vérifiées sont mises en avant. Fiche lieu réordonnée (la bande en haut), accueil au tu, modes Sélections et En duo remplis par les carnets des fêtes. Sous le flag `vacances-abidjan`.
   - Critères : les 4 tests personas, test terrain de Stéphanie (Tecno, 3G), contrôle du vocabulaire, réponse de chaque geste sous 400 ms.
   - Risque : la revue Google Play peut prendre plusieurs jours ; l'APK direct sur spawt.online sert de filet.
3. **Lot 2 · Pendant les fêtes (22 au 30 décembre).**
   - Programme complet (ajout, conflits, moments perso, plan B), Composer (sur le paquet de Rapide), Crew à durée choisie et vote web sans compte, partage (lien de liste et carte 9:16), pages web publiques qui donnent envie, message de partage centré sur le lieu, rappels dans le plafond, annulations.
   - Mode Pro, première version, gratuite : activation, budget appliqué, total du groupe. Confirmation des 10 sorties les plus ajoutées 48 h avant le 24 et le 31. Boost d'événement vendu en direct : saisie dans la console, étiquette « Sponsorisé », règle de position, rapport simple au lieu.
4. **Lot 3 · Clôture (31 décembre au 10 janvier).**
   - Après la sortie, via Le Guet : spawt, trace, écran « J'y étais » à partager, aussi à la fin de tout avis ; badge Veteran. Bouton de la fiche lieu selon l'étape, mesuré avec Kidam. Fin de saison, archive, retour de Wrapped. Premières mesures de la boucle.
5. **Lot 4 · À l'année (avant le 14 février, Saint-Valentin).**
   - Widget agenda sur l'accueil, « Ça bouge cette semaine » avec le « + », fiche lieu « À venir ici ».
   - Mode Pro complet : comparateur, réservations, enveloppe. Temps forts réutilisables (Saint-Valentin, Ramadan, Tabaski, CAN). Gold lieu aligné sur 60 000 FCFA, avec son rapport de trafic. Régie Google Ad Manager : visibilité contextuelle, format natif, consentement, app-ads.txt, programmatique en complément. Retrait du Gold côté spawters (paywall géographique, GoldUpsellSheet). « Quand ? » sur un choix d'envie, lieux de l'agenda sur la carte, entrée unique « Mes sorties » dans le Palais.

Risque principal pour l'envie : peu de lieux de la liste ont aujourd'hui des traces dans SPAWT. Sans traces, l'étape « Être encouragé » est vide ; le lot 0 doit donc relier en priorité les lieux qui en ont, et le lot 3 en produira pour l'an prochain.

## Mesure

On mesure la boucle étape par étape. Chaque étape alimente un indicateur existant : la north star de l'app (personnes distinctes ayant enregistré, proposé ou choisi une sortie sur 7 jours) et l'activation (premier spawt). S'y ajoutent l'étoile polaire de la cohorte, la sortie vérifiée sans mauvaise surprise, et la preuve du pré-lancement : fiche ouverte puis même lieu ajouté aux favoris, pour une cible de 150 utilisateurs actifs par semaine hors équipe. Les seuils sont des hypothèses à valider par Kidam.

| Étape | Ce qu'on mesure | Événements | Alimente | Seuil proposé |
| --- | --- | --- | --- | --- |
| Désirer | Part des ouvertures de la tuile qui donnent au moins une envie gardée | `season_tile_opened`, `envie_kept` | north star (enregistré) | 35 % |
| Être encouragé | Part des fiches ouvertes où les traces sont lues | `event_opened`, `event_traces_viewed` | qualité du désir | 30 % |
| Essayer | Part des envies gardées qui deviennent un plan ; Y aller et Appeler | `agenda_entry_added`, `go_tapped`, `call_tapped`, `crew_proposed` | north star (choisi, proposé) | 20 % |
| Partager | Part des sorties prévues suivies d'un spawt ; traces ; cartes partagées | `post_outing_spawt`, `trace_written`, `share_card_sent` | activation (premier spawt), référence | 25 % |
| Lieux | Ajouts au programme et spawts après la sortie, par lieu, agrégés | les mêmes, regroupés par lieu | revenu B2B | sans seuil la première saison |
| Publicité | Fiches ouvertes, ajouts et visites vérifiées par campagne ; part des annonces masquées ou signalées | `ad_impression`, `ad_opened`, `ad_saved`, `ad_hidden` | revenu B2B, confiance | sans seuil la première saison |

## Décisions recommandées

Une règle tranche les quinze décisions : ce qui donne envie passe en premier, et rien ne sort qui puisse causer une mauvaise surprise. Il te reste à valider ou refuser chaque ligne « À valider ».

| Décision | Recommandation | Pourquoi, au regard de la promesse | Ce que ça coûte | Statut |
| --- | --- | --- | --- | --- |
| 1. Lot express pour le 20 décembre | Livrer le 19 un lot natif réduit : tuile, calendrier, fiche événement, et « Ça me tente » qui range dans une liste « Mes fêtes 2026 » de l'écran Envies existant (partage et « Choisir avec la bande » inclus). APK direct le 19, Play ensuite ; la maquette web reste le filet, liée depuis l'annonce | L'envie est là dès l'ouverture de la saison, et aucun écran neuf ne risque de décevoir en plein pic | Conflits, budget et moments perso attendent le lot 2 | À valider |
| 2. Mode Pro | Gratuit, pour tous : les spawters ne paient jamais | Organiser fait partie de l'envie de sortir : c'est offert à tous, comme le reste de l'app | Aucun : le revenu vient des lieux | Validé |
| 3. Wrapped | Ouvert à tous et complet, avec « ton Palais dans le temps » et sa carte de partage | Partager sa satisfaction est l'étape 4 : rien ne doit la freiner, c'est le bouche-à-oreille de SPAWT | Aucun | Validé |
| 4. « Ça bouge cette semaine » pendant la saison | Masqué du 15 décembre au 5 janvier ; il revient ensuite avec le « + » agenda | Montrer deux fois les mêmes sorties alourdit l'accueil et dilue l'envie | Aucun | À valider |
| 5. Publicité native et visibilité contextuelle | Oui, vendue aux lieux et toujours étiquetée « Sponsorisé » : boost d'événement dès le lot 2, visibilité contextuelle au lot 4 ; jamais dans la note, les traces, les verdicts ni le classement | Les lieux paient déjà leur visibilité sur TikTok et Meta, sans preuve de visite. Chez SPAWT, une sortie boostée reste vérifiée, et l'étiquette garde la confiance | Saisie console, étiquette, règle de position, rapport ; prix à fixer | Validé |
| 6. Vote du Crew sans compte | Oui, pour les votes longs des fêtes : voter depuis la page partagée avec un prénom, sans compte, un vote par appareil, résultats en nombres | Le groupe de Grâce vit sur WhatsApp ; exiger l'installation bloque la décision. Chaque votant voit photos et traces, donc l'envie | Une page web et un contrôle anti-abus | À valider |
| 7. Rituel de décembre | Cette année : le badge Veteran de la bible, donné au premier spawt d'une sortie des fêtes, visible sur le Palais, sans classement. Le Spawters Gala attend 2027 | Célébrer celles et ceux qui partagent leur expérience referme la boucle, sans compétition (Contrat) | Un badge dans le moteur de progression existant | À valider |
| 8. Bouton principal de la fiche lieu | Selon l'étape : « Y aller » avant la visite (horaires, itinéraire, Appeler) ; « Spawt le ! » quand Le Guet détecte la présence ou le lendemain d'une sortie prévue ; un lien « J'y suis déjà allé·e » garde le spawt à un geste. Au lot 3, après le pic, avec retour en arrière si le taux de spawt baisse de plus de 10 % | On ne demande pas de raconter une expérience pas encore vécue ; la spec fait de « Y aller » le seul bouton de visite | Risque sur l'activation, mesuré avec Kidam | À valider |
| 9. Programmatique Google | Champs posés au lot 0, régie Google Ad Manager au lot 4. La programmatique ne remplit que les emplacements invendus : natif, annonces non personnalisées, catégories bloquées | La vente directe garde la main sur ce qu'on montre ; un annonceur tiers mal filtré ferait douter de tout le reste | Consentement, app-ads.txt, revue Play ; revenu faible tant que l'audience reste petite | À valider |
| 10. Notifications payantes | Non : aucun boost ne s'achète une notification ; le plafond de 3 à 4 par semaine reste aux rappels demandés | Une notification payante casse la sérénité promise et use le plafond FR-019 | Un levier de vente en moins | À valider |
| 11. Zones sans publicité | Composer, programme, vote du Crew, après la sortie et l'avis, traces et note, Wrapped, photo principale de la tuile ; aucune publicité d'un autre lieu sur une fiche Gold | C'est là que naissent l'envie et la confiance : les louer ferait douter de la sélection | Moins d'inventaire publicitaire | À valider |
| 12. Le chip « % pour ton Palais » | Au lot 1, il devient « X % pour toi », avec une ligne « Pourquoi pour toi » au lot 2. Au lot 3, la part du Palais dans le score remonte après mesure, avec Kidam | « La recommandation suit ton Palais » : écrire « pour ton Palais » sur un score qui en dépend à 15 % fragilise la promesse dès qu'un spawter le remarque | Un libellé et une ligne d'explication ; la repondération touche des poids figés par le PRD §8.1 | À valider |
| 13. La Une de la saison | Du 20 décembre au 5 janvier, une sortie par jour choisie et signée par la rédaction, posée à côté des trois suggestions du Palais ; chacune porte son nom (« Le choix de la rédaction », « Pour toi ») | Un média critique assume ses choix ; aujourd'hui « À la une » recopie le score de matching et ne dit rien du regard de SPAWT | Une saisie console par jour pendant la saison ; jamais vendue | À valider |
| 14. Sélections payantes des partenaires | Oui, validé le 16 décembre : un aperçu gratuit (titre, photo, nombre d'adresses, première adresse), la couche publique gratuite pour tous, et le déblocage payant en construction pour eux. Leur guide se vend aujourd'hui sur Chariow ; leur audience est chez SPAWT | Le spawter ne paie toujours rien à SPAWT : il paie, s'il le veut, le travail signé d'un partenaire. L'adresse, le prix et l'horaire restent gratuits, donc la promesse tient | Une table d'accès, un écran d'aperçu, un circuit de paiement et un relevé pour le partenaire | Validé |
| 15. Carnets signés hors rédaction | Chaque carnet porte la signature de son auteur (« Le choix de Stéphanie », « La sélection Numeric Products ») ; un carnet partenaire n'est jamais présenté comme le regard de SPAWT ni placé dans la Une | Le média critique tient parce qu'on sait qui parle. Un carnet vendu par un partenaire ne doit pas emprunter la voix de la rédaction | Un champ auteur et une étiquette sur la carte du carnet | À valider |

### Recommandations transverses

Six règles tiennent la promesse sur toute la saison :

1. **Ne mettre en avant que le vérifié.** La tuile, Composer et les carnets ne montrent que des sorties confirmées, avec photo, lieu relié et prix publié. Les autres restent dans le calendrier, avec leur statut. La règle vaut contre paiement : un boost n'est accepté que pour une sortie vérifiée.
2. **Dater la vérification.** Chaque fiche événement affiche « Vérifié le … ». Sans vérification depuis 7 jours, la sortie quitte les mises en avant.
3. **Une trace fraîche et signée.** La trace mise en avant est la plus utile parmi les avis notés 4 ou plus des 12 derniers mois, signée avec le stade de son auteur.
4. **Confirmer avant le pic.** 48 h avant le 24 et le 31 décembre, l'équipe appelle les lieux des 10 sorties les plus ajoutées ; un changement déclenche l'alerte d'annulation.
5. **Demander d'abord si c'était à la hauteur.** Après une sortie, une question en un geste : un oui ouvre l'avis puis la carte « J'y étais » ; un non ouvre l'avis, sans invitation à partager.
6. **Montrer aux lieux de l'agenda leur data des fêtes.** Ajouts au programme, spawts après la sortie, traces reçues, agrégés : le lieu voit ce que SPAWT lui apporte, et c'est le rapport de trafic que Gold lui vendra ensuite.

## Sources

- [Maquette « Mes vacances à Abidjan »](https://spawt-vacances-abidjan.xtincell.chatgpt.site/) : toutes les vues, le mode Pro et les 64 sorties de `agenda.json`.
- [Planche avant / après v3](https://claude.ai/artifact/YWkUvUw7CdQS9kyt2Qhp57).
- [Spec UX](https://github.com/xtincell/spawt-ci-mobile-v1-mvp/blob/main/_bmad-output/planning-artifacts/ux-design-specification.md) et [PRD](https://github.com/xtincell/spawt-ci-mobile-v1-mvp/blob/main/_bmad-output/planning-artifacts/PRD.md) du dépôt.
- Personas d'équipe : [Stéphanie](https://github.com/xtincell/spawt-ci-mobile-v1-mvp/blob/main/documentation/personas/stephanie.md), [Kidam](https://github.com/xtincell/spawt-ci-mobile-v1-mvp/blob/main/documentation/personas/kidam.md), [Alexandre](https://github.com/xtincell/spawt-ci-mobile-v1-mvp/blob/main/documentation/personas/alexandre.md), [Moka](https://github.com/xtincell/spawt-ci-mobile-v1-mvp/blob/main/documentation/personas/moka.md).
- Code de l'accueil : [`app/(tabs)/index.tsx`](<https://github.com/xtincell/spawt-ci-mobile-v1-mvp/blob/main/app/app/(tabs)/index.tsx>), [`WrappedBanner.tsx`](https://github.com/xtincell/spawt-ci-mobile-v1-mvp/blob/main/app/src/components/share/WrappedBanner.tsx), [`EventsWeekRow.tsx`](https://github.com/xtincell/spawt-ci-mobile-v1-mvp/blob/main/app/src/components/EventsWeekRow.tsx), [`place-activity.ts`](https://github.com/xtincell/spawt-ci-mobile-v1-mvp/blob/main/app/src/lib/place-activity.ts) (promotions hors classement), [`crew-types.ts`](https://github.com/xtincell/spawt-ci-mobile-v1-mvp/blob/main/app/src/lib/crew/crew-types.ts) (votes anonymes), [`spawter-gold.ts`](https://github.com/xtincell/spawt-ci-mobile-v1-mvp/blob/main/app/src/lib/spawter-gold.ts) (Gold côté spawters, à retirer).
- Bible SPAWT (personas historiques, offres B2B, publicité native et visibilité contextuelle, rituels annuels) : fichier local `SPAWT PROJECT/project_spawt/SPAWT_BIBLE_COMPLETE.md`.
- [Dossier cohorte v6.2](https://docs.google.com/document/d/1bZXGTGGjgOnyjXZ8MCy9BivJBx2YFG1hOrtuMYj7G0U/edit), 22 octobre 2026 : personas regroupés, B2C gratuit, Gold lieu à 60 000 FCFA, visibilité sponsorisée signalée.
- [Personas v3.2](https://docs.google.com/document/d/1bQ4rPQH7KfwwOmy5EsOehJouW23cDlUNy6DrFFZBnuE/edit) : Ange et Betsy, Grâce, Koffi.
- [Lean Canvas v5.2](https://docs.google.com/document/d/1XkpV-F41_8P-2YmSnJMGbFcFpmcqGL7jbeM-85eM9To/edit) : proposition de valeur, revenus, étoile polaire.
- [Pré-lancement, review du 4 décembre 2026](https://docs.google.com/document/d/1PEs4p-G-pfzotPPSFBX0DcZDhTGHUQWgYTGa3vnX1x0/edit) : preuve d'activation et cible de 150 utilisateurs actifs par semaine.
- Plateforme de marque SPAWT dans La Fusée, « SPAWT — La carte du bon goût » : positionnement, promesse maître, mantras, sous-promesses (lue le 16 décembre 2026)
- [Proposition de valeur v3.1, 22 octobre 2026](https://docs.google.com/document/d/1qlq4Gwr_p3_XD7pasMx-NZT-M8Q0ABzxkDRrOK3eGss/edit)
- [ADVE réconcilié du 22 octobre 2026](https://docs.google.com/spreadsheets/d/1GR1MWWBU71l-DhtlEju8amuTJ14h6Fw6iKNKkkPaL5Q/edit)
- Code de `main` relu pour l'audit : `matching.ts` (poids du score), `weighted-rating.ts` (pondération par stade), `home-editorial.ts` (la Une), `PlaceEditorial.tsx` et l'ordre de la fiche lieu
- Guide Numeric Products « On sort où ? », première édition, relevés de novembre 2026 : fichier reçu le 16 décembre, copie sous licence personnelle, ni importé ni publié
