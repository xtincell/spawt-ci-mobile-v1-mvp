import { useCallback, useEffect, useRef, useState } from "react";
import { Leaf, LockKeyhole, LogIn, RefreshCw } from "lucide-react";
import App from "./App.jsx";
import { backend, readWorkspace } from "./backend.js";

export default function ConnectedApp() {
  const [session, setSession] = useState(undefined),
    [workspace, setWorkspace] = useState(null),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false),
    [sync, setSync] = useState("saved");
  const version = useRef(0),
    queue = useRef(Promise.resolve()),
    lastSaved = useRef(""),
    mounted = useRef(true),
    latest = useRef(null);
  useEffect(() => {
    mounted.current = true;
    if (!backend) return;
    backend.auth.getSession().then(({ data }) => setSession(data.session));
    const {
      data: { subscription },
    } = backend.auth.onAuthStateChange((_event, s) => setSession(s));
    return () => {
      mounted.current = false;
      subscription.unsubscribe();
    };
  }, []);
  const load = useCallback(async () => {
    setError("");
    setBusy(true);
    try {
      const w = await readWorkspace();
      version.current = w.version;
      lastSaved.current = JSON.stringify(w.data);
      latest.current = w.data;
      setWorkspace(w);
    } catch {
      setError(
        "Cet espace n’est pas accessible à ce compte, ou le serveur ne répond pas. Réessaie ou reconnecte-toi.",
      );
    } finally {
      setBusy(false);
    }
  }, []);
  useEffect(() => {
    if (session?.user.id) load();
    else setWorkspace(null);
  }, [session?.user.id, load]);
  const persist = useCallback(
    (snapshot) => {
      latest.current = snapshot;
      const serial = JSON.stringify(snapshot);
      if (serial === lastSaved.current) return queue.current;
      setSync("saving");
      setError("");
      queue.current = queue.current
        .catch(() => {})
        .then(async () => {
          if (serial === lastSaved.current) return;
          const { data, error: e } = await backend.rpc("save_pro_workspace", {
            p_id: workspace.id,
            p_version: version.current,
            p_data: snapshot,
          });
          if (e) throw e;
          version.current = data.version;
          lastSaved.current = serial;
          if (mounted.current && latest.current === snapshot) setSync("saved");
        })
        .catch((e) => {
          if (mounted.current) {
            setSync("error");
            setError(
              e.code === "PT409" || e.code === "40001"
                ? "Cet espace a été modifié dans une autre fenêtre. Recharge la page avant de continuer."
                : "La sauvegarde en ligne a échoué. Tes changements restent affichés ici. Réessaie avant de fermer la page.",
            );
          }
        });
      return queue.current;
    },
    [workspace?.id],
  );
  async function signOut() {
    await queue.current;
    await backend.auth.signOut({ scope: "local" });
    setWorkspace(null);
    setSync("saved");
    setError("");
  }
  if (!backend) return <App />;
  if (session === undefined)
    return (
      <div className="auth-loading">
        <Leaf size={30} />
        <p>Ouverture de ton espace…</p>
      </div>
    );
  if (!session)
    return (
      <Login
        busy={busy}
        error={error}
        onSubmit={async (email, password) => {
          setBusy(true);
          setError("");
          try {
            const { error: e } = await backend.auth.signInWithPassword({
              email,
              password,
            });
            if (e)
              setError(
                "Adresse email ou mot de passe incorrect. Vérifie tes informations.",
              );
          } catch {
            setError("Connexion indisponible. Réessaie dans un instant.");
          } finally {
            setBusy(false);
          }
        }}
      />
    );
  if (!workspace)
    return (
      <div className="auth-loading">
        <Leaf size={30} />
        <h1>Ton espace SPAWT Pro</h1>
        <p>{error || "Chargement de ton établissement…"}</p>
        {!busy && (
          <>
            <button className="button primary" onClick={load}>
              Réessayer
            </button>
            <button className="button" onClick={signOut}>
              Se déconnecter
            </button>
          </>
        )}
      </div>
    );
  return (
    <>
      <App
        initialData={workspace.data}
        onPersist={persist}
        online
        syncState={sync}
        syncError={error}
        onRetry={() => persist(latest.current)}
        onSignOut={signOut}
      />
    </>
  );
}
function Login({ onSubmit, busy, error }) {
  return (
    <main className="login-shell">
      <section className="login-story">
        <a href="https://spawt.online" className="brand">
          <span>
            spawt<span className="brand-pro">pro</span>
          </span>
        </a>
        <div>
          <Leaf size={40} />
          <h1>
            Les bons moments
            <br />
            se cultivent.
          </h1>
          <p>
            Fais vivre ton lieu. Écoute ceux qui le vivent.
            <br />
            Et donne-leur de nouvelles raisons de revenir.
          </p>
        </div>
        <small>Le Jardin · établissement fictif de démonstration</small>
      </section>
      <section className="login-form-side">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const f = new FormData(e.currentTarget);
            onSubmit(f.get("email").trim(), f.get("password"));
          }}
        >
          <span className="login-icon">
            <LockKeyhole size={24} />
          </span>
          <p className="page-intro">Ton espace restaurateur</p>
          <h2>Heureux de te retrouver.</h2>
          <p>Connecte-toi pour retrouver ton établissement.</p>
          <label className="field">
            <span>Adresse email</span>
            <input
              type="email"
              name="email"
              autoComplete="username"
              required
              placeholder="toi@tonrestaurant.ci"
              disabled={busy}
            />
          </label>
          <label className="field">
            <span>Mot de passe</span>
            <input
              type="password"
              name="password"
              autoComplete="current-password"
              required
              minLength={8}
              disabled={busy}
            />
          </label>
          {error && (
            <p className="form-error" role="alert">
              {error}
            </p>
          )}
          <button className="button primary" type="submit" disabled={busy}>
            {busy ? (
              <RefreshCw className="spin" size={17} />
            ) : (
              <LogIn size={17} />
            )}{" "}
            {busy ? "Connexion…" : "Se connecter"}
          </button>
          <p className="login-note">
            <LockKeyhole size={12} /> Accès privé · sauvegarde sur les serveurs
            SPAWT
          </p>
        </form>
      </section>
    </main>
  );
}
