import { useCallback, useEffect, useRef, useState } from "react";
import App from "./App.jsx";
import { AccessShell, AccessSpinner } from "./Access.jsx";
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
      <AccessShell title="Ton espace SPAWT Pro">
        <p className="access-wait" role="status">
          <AccessSpinner />
          Ouverture de ton espace…
        </p>
      </AccessShell>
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
      <AccessShell
        pose={error ? "erreur" : "confiance"}
        title="Ton espace SPAWT Pro"
      >
        {error ? (
          <p className="access-alert" role="alert">
            {error}
          </p>
        ) : (
          <p className="access-wait" role="status">
            <AccessSpinner />
            Chargement de ton établissement…
          </p>
        )}
        {!busy && (
          <div className="access-actions">
            <button className="button primary access-submit" onClick={load}>
              Réessayer
            </button>
            <button className="button access-secondary" onClick={signOut}>
              Se déconnecter
            </button>
          </div>
        )}
      </AccessShell>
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
  // Affichage seulement : ne change rien à ce qui est envoyé.
  const [passwordVisible, setPasswordVisible] = useState(false);
  return (
    <AccessShell
      pose={error ? "erreur" : "salut"}
      title="Heureux de te retrouver."
      description="Connecte-toi pour retrouver ton établissement."
    >
      <form
        className="access-form"
        aria-busy={busy}
        onSubmit={(e) => {
          e.preventDefault();
          const f = new FormData(e.currentTarget);
          onSubmit(f.get("email").trim(), f.get("password"));
        }}
      >
        <div className="access-field">
          <label htmlFor="access-email">Adresse email</label>
          <input
            id="access-email"
            type="email"
            name="email"
            autoComplete="username"
            autoCapitalize="none"
            spellCheck={false}
            required
            placeholder="toi@tonrestaurant.ci"
            readOnly={busy}
          />
        </div>
        <div className="access-field">
          <label htmlFor="access-password">Mot de passe</label>
          <div className="access-control">
            <input
              id="access-password"
              type={passwordVisible ? "text" : "password"}
              name="password"
              autoComplete="current-password"
              autoCapitalize="none"
              spellCheck={false}
              required
              minLength={8}
              readOnly={busy}
            />
            <button
              type="button"
              className="access-reveal"
              aria-controls="access-password"
              onClick={() => setPasswordVisible((visible) => !visible)}
            >
              {passwordVisible ? "Masquer" : "Afficher"}
            </button>
          </div>
        </div>
        {error && (
          <p className="access-alert" role="alert">
            {error}
          </p>
        )}
        <button
          className="button primary access-submit"
          type="submit"
          disabled={busy}
        >
          {busy && <AccessSpinner />}
          {busy ? "Connexion…" : "Se connecter"}
        </button>
        <p className="access-note">
          Accès privé · sauvegarde sur les serveurs SPAWT
        </p>
      </form>
    </AccessShell>
  );
}
