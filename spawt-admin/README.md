# SPAWT — Panel admin

Greenfield codebase Refine v5 + Vite + React 18 + TS pour l'équipe interne.
**Aucune communication runtime avec `app/`** — seul lien = projet Supabase partagé.

## Stack

- Refine v5 (`@refinedev/core`, `@refinedev/supabase`, `@refinedev/react-router`)
- Vite + React 18 + TypeScript strict
- Zod (validation formulaires, port autonome depuis `app/`)
- Recharts (Story 6.5 dashboard)

## Workflow dev

```bash
cd spawt-admin
npm install
cp .env.example .env  # renseigner VITE_SUPABASE_URL + VITE_SUPABASE_ANON_KEY
npm run dev           # → http://localhost:5173
```

## Triple gate

```bash
cd spawt-admin
npx tsc --noEmit
npm run lint
npm test
npm run build         # produit dist/
```

⚠️ La triple gate **mobile** (`cd app && tsc + lint:vocab + i18n:check`) reste séparée.
`spawt-admin/` ne touche jamais `app/`.

## Déploiement Cloudflare Pages

1. **Framework preset** : Vite.
2. **Build command** : `npm run build`.
3. **Build output** : `dist`.
4. **Root directory** : `spawt-admin`.
5. **Node version** : `20.x`.
6. **Env vars** (côté dashboard Cloudflare, jamais commit) : `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`.
7. **Preview deploys** activés sur chaque PR.
8. **Cloudflare Access** : allowlist d'emails `spawt_staff` (Email OTP free tier 50 users).
9. `public/_headers` pose les en-têtes de sécurité (X-Frame-Options DENY, etc.).
10. `public/_redirects` redirige `/* /index.html 200` (SPA fallback).

Provisioning Cloudflare live = handoff Stéphanie (defer D-601).

## Section Quiz (Quiz Palais)

`/quiz` reprend le back-office du quiz (`quiz.spawt.online/admin`) : aperçu,
leads, export des contacts, version A/B des tables. Elle s'ouvre avec la
connexion de cet admin.

- **Pont d'authentification** : la page envoie au serveur du quiz le jeton de
  session de la personne connectée (`Authorization: Bearer …`, jamais de
  cookie). Le quiz le fait vérifier par `current_staff()` sur la passerelle
  Supabase, puis répond ou refuse. Aucun secret dans ce bundle. Code :
  `src/lib/quizAdmin.ts` ici, `server/staff-bridge.mjs` dans `spawt-meute-quiz`.
- **Variable de build** : `VITE_QUIZ_ADMIN_URL` (adresse publique du quiz ;
  défaut `https://quiz.spawt.online` dans le `Dockerfile`). Absente en dev, la
  section affiche « non configurée ».
- **Côté quiz** (application Coolify `spawt-quiz`) : `STAFF_AUTH_URL`,
  `STAFF_AUTH_ANON_KEY`, et au besoin `STAFF_ADMIN_ORIGINS`,
  `STAFF_ADMIN_ROLES` (défaut `admin`). Tant qu'elles manquent, la section dit
  que le pont n'est pas activé et renvoie vers l'ancien back-office.
- **Hors périmètre, volontairement** : le mot de passe partagé et le code de
  récupération de l'ancien back-office ne sont ni lus ni modifiés d'ici.

## Espaces Pro (miroir de SPAWT Pro)

`/espaces-pro` montre, en lecture seule, ce que voient les restaurateurs dans
SPAWT Pro (`pro.spawt.online`) : une ligne par espace (spawts, avis, point
faible, améliorations à suivre ou en retard, prochain programme, fiche), puis
`/espaces-pro/:id` avec les cinq rubriques de Pro dans le même ordre.

- **Lecture** : deux fonctions SQL réservées aux membres actifs de l'équipe,
  `staff_pro_workspaces()` et `staff_pro_workspace(id)`
  (`spawt-pro/deploy/staff-read.sql`). La table `pro_workspaces` reste lisible
  par son seul propriétaire ; aucune écriture n'est possible d'ici. Tant que le
  fichier n'est pas appliqué, la page dit que la lecture n'est pas activée.
- **Calculs** : `src/pages/pro/logic.ts` reprend `dashboardModel.js` et
  `model.js` de Pro, avec leurs tests. Modifier l'un sans l'autre ferait
  diverger les chiffres de l'équipe et ceux du restaurateur.
- **Variable de build facultative** : `VITE_PRO_URL` (images de Pro et lien
  « Ouvrir SPAWT Pro », défaut `https://pro.spawt.online`).

## Sécurité

- **Jamais `SUPABASE_SERVICE_ROLE_KEY` côté client.** Toute opération privilégiée passe par une Edge Function.
- Auth `spawt_staff` distincte des `spawters` mobile (PRD FR-027). Double vérification : RLS `spawt_staff_select_own` + applicative `authProvider`.
- Audit log append-only (`admin_audit_log`, migration 0017).
- Cloudflare Access + Supabase Auth + RLS `spawt_staff` = 3 barrières indépendantes.

## Liens

- Story 6.1 — bootstrap codebase.
- Story 6.2 — CRUD lieux.
- Story 6.3 — pré-chargement inventaire (Edge Function + CSV).
- Story 6.4 — modération avis + ban spawter.
- Story 6.5 — dashboard métriques.
