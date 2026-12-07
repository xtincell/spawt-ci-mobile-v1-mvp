import { StaffRecoveryRequest, StaffRecoveryReset } from "./pages/recovery";
import { PilotPage } from "./pages/pilote";
import { GuetPage } from "./pages/guet";
import { ActualitesList } from "./pages/actualites";
import { MenusPage } from "./pages/menus";
import { AdnEnSeriePage } from "./pages/adn";
import { EnviesPage } from "./pages/envies";
import { RetoursList } from "./pages/retours";
import { ContributionsList } from "./pages/contributions";
import { ActiviteList } from "./pages/activite";
import { Authenticated, Refine } from "@refinedev/core";
import { dataProvider, liveProvider } from "@refinedev/supabase";
import routerProvider from "@refinedev/react-router";
import { BrowserRouter, Route, Routes, Navigate } from "react-router";

import { supabaseClient, supabaseConfigError } from "./utility/supabaseClient";
import { authProvider } from "./providers/authProvider";
import { Layout } from "./components/Layout";
import { LoginPage } from "./pages/login";
import { LieuxList } from "./pages/lieux";
import { LieuCreate } from "./pages/lieux/create";
import { LieuxImport } from "./pages/lieux/import";
import { LieuEdit } from "./pages/lieux/edit";
import { ModerationList } from "./pages/moderation";
import { SignalementsList } from "./pages/signalements";
import { ComptesList } from "./pages/comptes";
import { CompteShow } from "./pages/comptes/show";
import { MetriquesDashboard } from "./pages/metriques";
import { FonctionnalitesList } from "./pages/fonctionnalites";
// Console admin complète 07/2026
import { EvenementsList } from "./pages/evenements";
import { PromotionsList } from "./pages/promotions";
import { DefisList } from "./pages/defis";
import { SuggestionsList } from "./pages/suggestions";
import { PaiementsList } from "./pages/paiements";
import { TarifsPage } from "./pages/tarifs";
import { RunbookPage } from "./pages/runbook";
import { B2bList } from "./pages/b2b";
import { PushCampaigns } from "./pages/push";
import { PlaceEditorial } from "./pages/editorial";
import { ResearchQueue } from "./pages/editorial/research";
import { ExploreCuration } from "./pages/explore";
import { QuizPage } from "./pages/quiz";
import { ProWorkspacesPage } from "./pages/pro";
import { ProWorkspacePage } from "./pages/pro/show";

// CR Chunk B C6 — Guard d'auth wrapper. Refine v5 `<Authenticated>` redirige
// vers `/login` si l'utilisateur n'est pas authentifié OU si le check()
// retourne false (staff inactif / désactivé). Wrap toutes les routes protégées
// pour bloquer le bypass UX (sidebar + topbar rendus sans session sinon).
// Layout possède son propre <Outlet /> donc on n'a pas besoin de l'injecter.
const ProtectedLayout = () => (
  <Authenticated key="admin-protected" fallback={<Navigate to="/login" replace />}>
    <Layout />
  </Authenticated>
);

/**
 * Écran de configuration manquante — remplace l'écran blanc qu'un `throw` au
 * chargement du module `supabaseClient` produisait. Rendu AVANT tout le reste
 * pour qu'un exploitant comprenne immédiatement ce qui manque, plutôt que
 * d'ouvrir la console du navigateur.
 */
const ConfigError = ({ message }: { message: string }) => (
  <div
    role="alert"
    style={{
      maxWidth: 640,
      margin: "10vh auto",
      padding: 24,
      fontFamily: "system-ui, sans-serif",
      lineHeight: 1.55,
    }}
  >
    <h1 style={{ fontSize: 20, marginBottom: 12 }}>Console SPAWT — configuration incomplète</h1>
    <p style={{ marginBottom: 16 }}>{message}</p>
    <p style={{ opacity: 0.75, fontSize: 14 }}>
      La console ne peut pas démarrer tant que le backend n&apos;est pas renseigné.
      Après avoir posé les variables, il faut <strong>reconstruire</strong> — pas
      seulement redéployer.
    </p>
  </div>
);

export const App = () =>
  supabaseConfigError ? (
    <ConfigError message={supabaseConfigError} />
  ) : (
  <BrowserRouter>
    <Refine
      dataProvider={dataProvider(supabaseClient)}
      liveProvider={liveProvider(supabaseClient)}
      authProvider={authProvider}
      routerProvider={routerProvider}
      resources={[
        {
          name: "places",
          list: "/lieux",
          create: "/lieux/create",
          edit: "/lieux/edit/:id",
          meta: { label: "Lieux" },
        },
        // CR Chunk B m12 — déclare place_adn comme resource (PlaceForm utilise
        // useCreate/useUpdate sur cette resource, sinon warn Refine). Refine v5
        // n'a pas de notion native de "child" — on déclare juste un meta.hide
        // pour ne pas l'afficher dans la sidebar.
        {
          name: "place_adn",
          meta: { label: "ADN lieu", hide: true },
        },
        { name: "spawt_checkin", list: "/moderation", meta: { label: "Modération" } },
      { name: "review_reports", list: "/signalements", meta: { label: "Signalements" } },
        {
          name: "spawters",
          list: "/comptes",
          show: "/comptes/show/:id",
          meta: { label: "Comptes" },
        },
        { name: "metriques", list: "/metriques", meta: { label: "Métriques" } },
        // MAJ consolidée 07/2026 — page Fonctionnalités (feature flags produit).
        // Query directe Supabase comme metriques ; la resource n'existe que
        // pour la cohérence menu/breadcrumb Refine.
        { name: "feature_flags", list: "/fonctionnalites", meta: { label: "Fonctionnalités" } },
        // Console admin complète 07/2026 — événements/promos/défis/suggestions/
        // B2B/push/Explore. Les pages en query directe Supabase déclarent la
        // resource pour la cohérence menu/breadcrumb ; suggestions passe par
        // useTable (dataProvider).
        { name: "place_events", list: "/evenements", meta: { label: "Événements" } },
        { name: "place_promotions", list: "/promotions", meta: { label: "Promotions" } },
        { name: "challenges", list: "/defis", meta: { label: "Défis" } },
        { name: "place_suggestions", list: "/suggestions", meta: { label: "Suggestions" } },
        // Paiement à validation manuelle (0063) : CinetPay est devenu secondaire,
        // l'essentiel arrive par Wave / Orange Money / MoMo et se valide ici.
        { name: "payment_requests", list: "/paiements", meta: { label: "Paiements" } },
        // Tarifs (0079) : `plans` est la seule source des prix, administrée ici.
        { name: "plans", list: "/tarifs", meta: { label: "Tarifs" } },
        // Mode d'emploi de la suite — pas une ressource de données, juste une
        // entrée de menu vers la page runbook.
        { name: "runbook", list: "/runbook", meta: { label: "Mode d'emploi" } },
        { name: "b2b_accounts", list: "/b2b", meta: { label: "Comptes B2B" } },
        { name: "push_campaigns", list: "/push", meta: { label: "Push" } },
        { name: "explore_collections", list: "/explore", meta: { label: "Explore" } },
        // Quiz Palais : pas une table de cette base. La page parle au serveur du
        // quiz avec la session de cet admin (src/lib/quizAdmin.ts).
        { name: "quiz", list: "/quiz", meta: { label: "Quiz" } },
        // Espaces SPAWT Pro, en lecture seule, via deux fonctions réservées à
        // l'équipe (spawt-pro/deploy/staff-read.sql) : la table reste privée.
        { name: "pro_workspaces", list: "/espaces-pro", show: "/espaces-pro/:id", meta: { label: "Espaces Pro" } },
      ]}
      options={{
        syncWithLocation: true,
        warnWhenUnsavedChanges: true,
      }}
    >
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/mot-de-passe-oublie" element={<StaffRecoveryRequest />} />
        <Route path="/reinitialiser" element={<StaffRecoveryReset />} />
        <Route element={<ProtectedLayout />}>
          <Route path="/" element={<Navigate to="/lieux" replace />} />
          <Route path="/lieux" element={<LieuxList />} />
          <Route path="/menus" element={<MenusPage />} />
          <Route path="/adn-en-serie" element={<AdnEnSeriePage />} />
          <Route path="/guet" element={<GuetPage />} />
          <Route path="/envies" element={<EnviesPage />} />
          <Route path="/lieux/create" element={<LieuCreate />} />
          <Route path="/lieux/import" element={<LieuxImport />} />
          <Route path="/lieux/edit/:id" element={<LieuEdit />} />
          <Route path="/lieux/editorial/:id" element={<PlaceEditorial />} />
          <Route path="/recherche" element={<ResearchQueue />} />
          <Route path="/moderation" element={<ModerationList />} />
          <Route path="/signalements" element={<SignalementsList />} />
          <Route path="/retours" element={<RetoursList />} />
          <Route path="/contributions" element={<ContributionsList />} />
          <Route path="/comptes" element={<ComptesList />} />
          <Route path="/comptes/show/:id" element={<CompteShow />} />
          <Route path="/metriques" element={<MetriquesDashboard />} />
          <Route path="/pilote" element={<PilotPage />} />
          <Route path="/fonctionnalites" element={<FonctionnalitesList />} />
          <Route path="/evenements" element={<EvenementsList />} />
          <Route path="/promotions" element={<PromotionsList />} />
          <Route path="/defis" element={<DefisList />} />
          <Route path="/suggestions" element={<SuggestionsList />} />
          <Route path="/paiements" element={<PaiementsList />} />
          <Route path="/tarifs" element={<TarifsPage />} />
          <Route path="/runbook" element={<RunbookPage />} />
          <Route path="/b2b" element={<B2bList />} />
          <Route path="/actualites" element={<ActualitesList />} />
          <Route path="/activite" element={<ActiviteList />} />
          <Route path="/push" element={<PushCampaigns />} />
          <Route path="/explore" element={<ExploreCuration />} />
          <Route path="/quiz" element={<QuizPage />} />
          <Route path="/espaces-pro" element={<ProWorkspacesPage />} />
          <Route path="/espaces-pro/:id" element={<ProWorkspacePage />} />
        </Route>
      </Routes>
    </Refine>
  </BrowserRouter>
  );
