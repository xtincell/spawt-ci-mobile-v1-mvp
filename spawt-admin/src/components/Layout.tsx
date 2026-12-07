import { useState } from "react";
import { Outlet, NavLink } from "react-router";
import { useGetIdentity, useLogout } from "@refinedev/core";

interface StaffIdentity {
  id: string;
  display_name: string;
  email: string;
  role: "admin" | "moderator" | "operator";
}

export const Layout = () => {
  const { data: identity } = useGetIdentity<StaffIdentity>();
  const { mutate: logout } = useLogout();
  // L'avertissement de largeur était un panneau opaque plein écran, z-index
  // 9999, SANS aucun moyen de le fermer : sous 1024 px la console devenait
  // inutilisable, sans recours. Ce n'est pas un avertissement, c'est un mur —
  // et il tombe aussi sur un portable dont l'affichage est mis à l'échelle.
  // On prévient, on laisse passer.
  const [avertissementMasque, setAvertissementMasque] = useState(false);

  return (
    <div className="app-shell">
      <aside className="sidebar">
        {/* Wordmark texte en Klinsman — jamais de chat vectoriel (règle DS : Moka = PNG only). */}
        <h1 className="brand">
          <span className="brand-wordmark">SPAWT</span>
          <span className="brand-sub">admin</span>
        </h1>
        <nav>
          <NavLink to="/lieux" className={({ isActive }) => (isActive ? "active" : "")}>
            Lieux
          </NavLink>
          {/* Phase 4 du modèle v2 : l'ADN éditorial des lieux, en série. */}
          <NavLink to="/adn-en-serie" className={({ isActive }) => (isActive ? "active" : "")}>ADN en série</NavLink>
          <NavLink to="/recherche" className={({ isActive }) => (isActive ? "active" : "")}>Recherche & rédaction</NavLink>
          <NavLink to="/evenements" className={({ isActive }) => (isActive ? "active" : "")}>
            Événements
          </NavLink>
          <NavLink to="/promotions" className={({ isActive }) => (isActive ? "active" : "")}>
            Promotions
          </NavLink>
          <NavLink to="/explore" className={({ isActive }) => (isActive ? "active" : "")}>
            Explore
          </NavLink>
          <NavLink to="/defis" className={({ isActive }) => (isActive ? "active" : "")}>
            Défis
          </NavLink>
          <NavLink to="/suggestions" className={({ isActive }) => (isActive ? "active" : "")}>
            Suggestions
          </NavLink>
          <NavLink to="/moderation" className={({ isActive }) => (isActive ? "active" : "")}>
            Modération
          </NavLink>
          <NavLink to="/signalements" className={({ isActive }) => (isActive ? "active" : "")}>
            Signalements
          </NavLink>
          <NavLink to="/comptes" className={({ isActive }) => (isActive ? "active" : "")}>
            Comptes
          </NavLink>
          {/* Versements déclarés hors passerelle (Wave, Orange Money, MoMo…).
              Placé juste après Comptes : c'est le même geste — on regarde qui
              est en face avant de décider. */}
          <NavLink to="/paiements" className={({ isActive }) => (isActive ? "active" : "")}>
            Paiements
          </NavLink>
          {/* Les prix que la validation de Paiements facture : à côté. */}
          <NavLink to="/tarifs" className={({ isActive }) => (isActive ? "active" : "")}>
            Tarifs
          </NavLink>
          <NavLink to="/b2b" className={({ isActive }) => (isActive ? "active" : "")}>
            Comptes B2B
          </NavLink>
          {/* Ce que voient les restaurateurs dans SPAWT Pro, en lecture seule. */}
          <NavLink to="/espaces-pro" className={({ isActive }) => (isActive ? "active" : "")}>
            Espaces Pro
          </NavLink>
          <NavLink to="/actualites" className={({ isActive }) => isActive ? "active" : ""}>Actualités</NavLink>
          <NavLink to="/activite" className={({ isActive }) => isActive ? "active" : ""}>Activité dans l’app</NavLink>
          <NavLink to="/retours" className={({ isActive }) => isActive ? "active" : ""}>Retours de l’app</NavLink>
          <NavLink to="/contributions" className={({ isActive }) => isActive ? "active" : ""}>Contributions aux lieux</NavLink>
          <NavLink to="/guet" className={({ isActive }) => isActive ? "active" : ""}>Le Guet — coordonnées</NavLink>
          <NavLink to="/menus" className={({ isActive }) => isActive ? "active" : ""}>Menus et plats</NavLink>
          <NavLink to="/envies" className={({ isActive }) => isActive ? "active" : ""}>Spawts et plats favoris</NavLink>
          <NavLink to="/push" className={({ isActive }) => (isActive ? "active" : "")}>
            Push
          </NavLink>
          {/* Le back-office du Quiz Palais, avec la connexion de cet admin. */}
          <NavLink to="/quiz" className={({ isActive }) => (isActive ? "active" : "")}>
            Quiz
          </NavLink>
          {identity?.role === "admin" && <NavLink to="/pilote" className={({ isActive }) => isActive ? "active" : ""}>Funnel d’activation</NavLink>}
          <NavLink to="/metriques" className={({ isActive }) => (isActive ? "active" : "")}>
            Métriques
          </NavLink>
          <NavLink to="/fonctionnalites" className={({ isActive }) => (isActive ? "active" : "")}>
            Fonctionnalités
          </NavLink>
          {/* En dernier, détaché du reste : ce n'est pas un écran d'exploitation
              mais la documentation de la suite, pour qui reprend le code. */}
          <NavLink
            to="/runbook"
            className={({ isActive }) => (isActive ? "active nav-doc" : "nav-doc")}
          >
            Mode d&apos;emploi
          </NavLink>
        </nav>
      </aside>
      <main className="main">
        <header className="topbar">
          <div>
            {identity ? (
              <>
                <strong>{identity.display_name}</strong>
                <span className="role-badge">{identity.role}</span>
              </>
            ) : (
              "—"
            )}
          </div>
          <button type="button" onClick={() => logout()}>
            Déconnexion
          </button>
        </header>
        <section className="content">
          <Outlet />
        </section>
      </main>
      {!avertissementMasque && (
        <div className="viewport-warning" role="status">
          <span>Le panel SPAWT admin est prévu pour un écran d’au moins 1024&nbsp;px. En dessous, l’affichage peut être à l’étroit.</span>
          <button type="button" onClick={() => setAvertissementMasque(true)}>
            Continuer quand même
          </button>
        </div>
      )}
    </div>
  );
};
