// Session de l'équipe. Une session ne suffit pas : le serveur doit reconnaître un membre actif de
// l'équipe (current_staff(), SECURITY DEFINER). Sinon la session est refermée tout de suite.
// Pas de connexion par numéro ici : en production le code 123456 ouvre n'importe quel numéro.
import type { Session } from "@supabase/supabase-js";
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { journaliser } from "./audit";
import { db, extra } from "./supabase";

export type Role = "admin" | "moderator" | "operator";
export interface Membre { id: string; display_name: string; role: Role }

export type EtatSession =
  | { etat: "chargement" }
  | { etat: "sortie"; message?: string }
  | { etat: "equipe"; membre: Membre; session: Session };

interface Ctx {
  s: EtatSession;
  connexionEmail: (email: string, motDePasse: string) => Promise<string | null>;
  connexionGoogle: () => Promise<string | null>;
  deconnexion: () => Promise<void>;
}

const SessionCtx = createContext<Ctx | null>(null);

const REFUS = "Ce compte n'est pas dans l'équipe SPAWT. Rien n'est ouvert.";

async function lireMembre(): Promise<Membre | null | "erreur"> {
  const { data, error } = await db.rpc("current_staff").maybeSingle<Membre>();
  if (error) return "erreur";
  return data ?? null;
}

export function SessionProvider({ children }: { children: ReactNode }) {
  const [s, setS] = useState<EtatSession>({ etat: "chargement" });

  const verifier = useCallback(async (session: Session | null, journal = false) => {
    if (!session) { setS((p) => (p.etat === "sortie" ? p : { etat: "sortie" })); return; }
    const m = await lireMembre();
    if (m === "erreur") { setS({ etat: "sortie", message: "Le serveur ne répond pas. Vérifie le réseau et réessaie." }); return; }
    if (!m) { await db.auth.signOut(); setS({ etat: "sortie", message: REFUS }); return; }
    if (journal) await journaliser({ action: "login", type: "session" });
    setS({ etat: "equipe", membre: m, session });
  }, []);

  useEffect(() => {
    let vivant = true;
    void db.auth.getSession().then(({ data }) => { if (vivant) void verifier(data.session); });
    const { data } = db.auth.onAuthStateChange((evt, session) => {
      if (evt === "SIGNED_OUT") setS((p) => (p.etat === "sortie" ? p : { etat: "sortie" }));
      if (evt === "TOKEN_REFRESHED" && session) setS((p) => (p.etat === "equipe" ? { ...p, session } : p));
    });
    return () => { vivant = false; data.subscription.unsubscribe(); };
  }, [verifier]);

  const connexionEmail = useCallback(async (email: string, motDePasse: string) => {
    const { data, error } = await db.auth.signInWithPassword({ email: email.trim(), password: motDePasse });
    if (error || !data.session) return error?.message?.includes("Invalid login") ? "E-mail ou mot de passe incorrect." : "Connexion impossible. Réessaie dans un instant.";
    await verifier(data.session, true);
    return null;
  }, [verifier]);

  const connexionGoogle = useCallback(async () => {
    const webClientId = extra.googleWebClientId;
    if (!webClientId) return "Google n'est pas encore ouvert pour SPAWT Admin. Utilise l'e-mail.";
    try {
      // Chargé au toucher seulement : sans le module natif, l'écran reste entier.
      const g = await import("@react-native-google-signin/google-signin");
      g.GoogleSignin.configure({ webClientId });
      await g.GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: true });
      const r = await g.GoogleSignin.signIn();
      if (r.type !== "success") return null;
      const token = r.data.idToken;
      if (!token) return "Google n'a pas rendu de jeton. Utilise l'e-mail.";
      const { data, error } = await db.auth.signInWithIdToken({ provider: "google", token });
      if (error || !data.session) return "Le serveur a refusé la connexion Google.";
      await verifier(data.session, true);
      return null;
    } catch (e) {
      const code = (e as { code?: string | number })?.code;
      // DEVELOPER_ERROR (10) : l'app n'est pas encore déclarée chez Google (empreinte de la clé).
      if (code === "10" || code === 10 || String(e).includes("DEVELOPER_ERROR")) {
        return "Google n'est pas encore ouvert pour SPAWT Admin (déclaration Firebase à faire). Utilise l'e-mail.";
      }
      return "Connexion Google impossible. Utilise l'e-mail.";
    }
  }, [verifier]);

  const deconnexion = useCallback(async () => {
    await db.auth.signOut();
    setS({ etat: "sortie" });
  }, []);

  const v = useMemo(() => ({ s, connexionEmail, connexionGoogle, deconnexion }), [s, connexionEmail, connexionGoogle, deconnexion]);
  return <SessionCtx.Provider value={v}>{children}</SessionCtx.Provider>;
}

export function useSession(): Ctx {
  const c = useContext(SessionCtx);
  if (!c) throw new Error("SessionProvider manquant");
  return c;
}

export function useMembre(): Membre {
  const { s } = useSession();
  if (s.etat !== "equipe") throw new Error("Aucun membre connecté");
  return s.membre;
}

/** Ce que l'écran peut proposer. Le serveur refuse de toute façon ce qui n'est pas permis. */
export const peut = {
  moderer: (r: Role) => r === "admin" || r === "moderator",
  restaurateurs: (r: Role) => r === "admin" || r === "operator",
  admin: (r: Role) => r === "admin",
};
