// Lectures et gestes de SPAWT Admin. Tout passe par les tables et fonctions que l'admin web utilise
// déjà : la RLS et les fonctions SECURITY DEFINER vérifient le rôle d'équipe côté serveur.
import { useCallback, useEffect, useRef, useState } from "react";
import { journaliser } from "./audit";
import { AXES, jourLocal, quatorzeJours, sansAdnEditorial, valeursApprouvees } from "./regles";
import { db } from "./supabase";

export { AXES, jourLocal, libelleMarque, quatorzeJours, sansAdnEditorial, totalAttente, valeursApprouvees } from "./regles";

// ── Petit outil de chargement ────────────────────────────────────────────
export function useCharge<T>(fn: () => Promise<T>, deps: unknown[] = []) {
  const [data, setData] = useState<T | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  const [enCours, setEnCours] = useState(true);
  const fnRef = useRef(fn);
  fnRef.current = fn;
  const recharger = useCallback(async () => {
    setEnCours(true);
    try {
      setData(await fnRef.current());
      setErreur(null);
    } catch (e) {
      setErreur(e instanceof Error ? e.message : String(e));
    } finally {
      setEnCours(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
  useEffect(() => { void recharger(); }, [recharger]);
  return { data, erreur, enCours, recharger };
}

class ErreurServeur extends Error {}
function ok<T>(r: { data: T | null; error: { message: string; code?: string } | null }): T {
  if (r.error) throw new ErreurServeur(r.error.message);
  return r.data as T;
}

/** Compte les lignes d'une requête sans les lire. null si la table n'existe pas encore (migration à venir). */
async function compter(table: string, filtre: (q: any) => any): Promise<number | null> {
  const r = await filtre(db.from(table).select("*", { count: "exact", head: true }));
  if (r.error) {
    if (r.error.code === "42P01" || r.error.code === "PGRST205" || /does not exist|schema cache/i.test(r.error.message ?? "")) return null;
    throw new ErreurServeur(r.error.message);
  }
  return r.count ?? 0;
}

// ── Tableau de bord ──────────────────────────────────────────────────────
export interface Tableau {
  attente: { signalements: number | null; retours: number | null; changements: number | null; propositions: number | null; lieuxProposes: number | null; paiements: number | null; revendications: number | null };
  sansAdn: number;
  lieuxPublies: number;
  sansPhoto: number;
  spawters: number;
  spawters7j: number;
  avis: number;
  avis7j: number;
  joignables: number;
  serie: { jour: string; comptes: number; avis: number; ouvertures: number }[];
}

/** Les seules files en attente, pour les pastilles des onglets (léger, relu chaque minute). */
export async function chargerAttente(): Promise<Tableau["attente"]> {
  const [signalements, retours, changements, propositions, lieuxProposes, paiements, revendications] = await Promise.all([
    compter("review_reports", (q) => q.eq("status", "pending")),
    compter("app_feedback", (q) => q.eq("status", "received")),
    compter("place_freshness_reports", (q) => q.eq("status", "pending")),
    compter("place_contributions", (q) => q.eq("status", "pending")),
    compter("place_suggestions", (q) => q.eq("status", "pending")),
    compter("payment_requests", (q) => q.eq("status", "pending")),
    compter("place_claims", (q) => q.eq("status", "pending")),
  ]);
  return { signalements, retours, changements, propositions, lieuxProposes, paiements, revendications };
}

export async function chargerTableau(): Promise<Tableau> {
  const depuis14 = new Date(Date.now() - 14 * 864e5).toISOString();
  const depuis7 = new Date(Date.now() - 7 * 864e5).toISOString();
  const reels = (q: any) => q.eq("is_seed", false).eq("is_demo", false).eq("is_internal", false);
  const avisReels = (q: any) => q.not("note_etoiles", "is", null).is("deleted_at", null).eq("is_seed", false);
  const [signalements, retours, changements, propositions, lieuxProposes, paiements, revendications, spawters, spawters7j, avis, avis7j, lieux, jetons, comptes14, avis14, ouv14] = await Promise.all([
    compter("review_reports", (q) => q.eq("status", "pending")),
    compter("app_feedback", (q) => q.eq("status", "received")),
    compter("place_freshness_reports", (q) => q.eq("status", "pending")),
    compter("place_contributions", (q) => q.eq("status", "pending")),
    compter("place_suggestions", (q) => q.eq("status", "pending")),
    compter("payment_requests", (q) => q.eq("status", "pending")),
    compter("place_claims", (q) => q.eq("status", "pending")),
    compter("spawters", reels),
    compter("spawters", (q) => reels(q).gte("created_at", depuis7)),
    compter("spawt_checkin", avisReels),
    compter("spawt_checkin", (q) => avisReels(q).gte("created_at", depuis7)),
    db.from("places").select("id,cover_photo_url,city_code,place_adn(" + AXES.map((a) => "base_" + a).join(",") + ")").eq("is_published", true).limit(2000),
    db.from("push_tokens").select("spawter_id").limit(5000),
    db.from("spawters").select("created_at").eq("is_seed", false).eq("is_demo", false).eq("is_internal", false).gte("created_at", depuis14).limit(5000),
    db.from("spawt_checkin").select("created_at").not("note_etoiles", "is", null).is("deleted_at", null).eq("is_seed", false).gte("created_at", depuis14).limit(5000),
    db.from("app_open_sessions").select("started_at").gte("started_at", depuis14).limit(10000),
  ]);
  const lieuxRows = ok(lieux) as unknown as { cover_photo_url: string | null; city_code: string | null; place_adn: Record<string, unknown> | Record<string, unknown>[] | null }[];
  const adnDe = (l: (typeof lieuxRows)[number]) => (Array.isArray(l.place_adn) ? l.place_adn[0] : l.place_adn);
  const jours = quatorzeJours();
  const compteParJour = (rows: { [k: string]: string }[] | null, champ: string) => {
    const m = new Map<string, number>();
    for (const r of rows ?? []) { const j = jourLocal(r[champ]!); m.set(j, (m.get(j) ?? 0) + 1); }
    return m;
  };
  const c14 = compteParJour(ok(comptes14) as any, "created_at");
  const a14 = compteParJour(ok(avis14) as any, "created_at");
  const o14 = compteParJour(ouv14.error ? [] : (ouv14.data as any), "started_at");
  return {
    attente: { signalements, retours, changements, propositions, lieuxProposes, paiements, revendications },
    sansAdn: lieuxRows.filter((l) => l.city_code === "abidjan" && sansAdnEditorial(adnDe(l))).length,
    lieuxPublies: lieuxRows.length,
    sansPhoto: lieuxRows.filter((l) => !l.cover_photo_url).length,
    spawters: spawters ?? 0,
    spawters7j: spawters7j ?? 0,
    avis: avis ?? 0,
    avis7j: avis7j ?? 0,
    joignables: new Set(((ok(jetons) as { spawter_id: string }[]) ?? []).map((j) => j.spawter_id)).size,
    serie: jours.map((jour) => ({ jour, comptes: c14.get(jour) ?? 0, avis: a14.get(jour) ?? 0, ouvertures: o14.get(jour) ?? 0 })),
  };
}

// ── Avis ─────────────────────────────────────────────────────────────────
export interface Avis {
  id: string; place_id: string; spawter_id: string; note_etoiles: number; texte_avis: string | null; photos: string[] | null;
  is_seed: boolean; created_at: string; flag_reason: string | null;
  places: { name: string } | null; spawters: { display_name: string; is_banned: boolean; warning_count: number } | null;
}
export async function chargerAvis(filtre: "tous" | "photo" | "signales"): Promise<Avis[]> {
  let q: any = db.from("spawt_checkin")
    .select("id,place_id,spawter_id,note_etoiles,texte_avis,photos,is_seed,created_at,flag_reason,places!spawt_checkin_place_id_fkey(name),spawters!spawt_checkin_spawter_id_fkey(display_name,is_banned,warning_count)")
    .not("note_etoiles", "is", null).is("deleted_at", null).eq("is_seed", false)
    .order("created_at", { ascending: false }).limit(50);
  if (filtre === "photo") q = q.not("photos", "eq", "{}");
  if (filtre === "signales") q = q.not("flag_reason", "is", null);
  return ok(await q) as unknown as Avis[];
}

/** Photos d'avis : seau privé place-photos, lu par lien signé d'une heure. */
export async function liensPhotos(chemins: string[]): Promise<string[]> {
  const propres = chemins.map((c) => c.replace(/^storage:\/\/place-photos\//, "")).filter((c) => !/^https?:/.test(c));
  const directs = chemins.filter((c) => /^https?:/.test(c));
  if (!propres.length) return directs;
  const r = await db.storage.from("place-photos").createSignedUrls(propres, 3600);
  return [...directs, ...((r.data ?? []).map((x) => x.signedUrl).filter(Boolean) as string[])];
}

export async function garderAvis(a: Avis): Promise<boolean> {
  return journaliser({ action: "review_keep", type: "spawt_checkin", id: a.id });
}

export async function retirerAvis(a: Avis, membreId: string, motif: string): Promise<void> {
  ok(await db.from("spawt_checkin").update({ deleted_at: new Date().toISOString(), deleted_by_staff_id: membreId, deleted_reason: motif }).eq("id", a.id).select("id").single());
  await journaliser({ action: "review_delete", type: "spawt_checkin", id: a.id, avant: { texte_avis: a.texte_avis, note_etoiles: a.note_etoiles }, motif });
}

// ── Signalements d'avis ──────────────────────────────────────────────────
export const MOTIFS_SIGNALEMENT: Record<string, string> = {
  fake_review: "Avis suspect ou faux",
  hater: "Méchanceté gratuite",
  gatekeeping: "Fausses infos volontaires",
  autre: "Autre",
};
export interface Signalement {
  id: string; reason_code: string; commentaire: string | null; created_at: string; spawt_checkin_id: string;
  spawt_checkin: { id: string; texte_avis: string | null; note_etoiles: number | null; spawter_id: string; places: { name: string } | null; spawters: { display_name: string } | null } | null;
  rapporteur: { display_name: string } | null;
}
export async function chargerSignalements(): Promise<Signalement[]> {
  return ok(await db.from("review_reports")
    .select("id,reason_code,commentaire,created_at,spawt_checkin_id,spawt_checkin(id,texte_avis,note_etoiles,spawter_id,places!spawt_checkin_place_id_fkey(name),spawters!spawt_checkin_spawter_id_fkey(display_name)),rapporteur:spawters!review_reports_reporter_spawter_id_fkey(display_name)")
    .eq("status", "pending").order("created_at", { ascending: false }).limit(50)) as unknown as Signalement[];
}
export async function traiterSignalement(s: Signalement, decision: "kept" | "removed" | "warned", membreId: string, motif: string): Promise<void> {
  if (decision === "removed" && s.spawt_checkin) {
    ok(await db.from("spawt_checkin").update({ deleted_at: new Date().toISOString(), deleted_by_staff_id: membreId, deleted_reason: motif || MOTIFS_SIGNALEMENT[s.reason_code] || "Signalement" }).eq("id", s.spawt_checkin.id).select("id").single());
  }
  if (decision === "warned" && s.spawt_checkin) {
    await modererSpawter(s.spawt_checkin.spawter_id, "warning", motif || MOTIFS_SIGNALEMENT[s.reason_code] || "Signalement");
  }
  ok(await db.from("review_reports").update({ status: "resolved", resolution_action: decision, resolved_by_staff_id: membreId, resolved_at: new Date().toISOString() }).eq("id", s.id).select("id").single());
  await journaliser({ action: decision === "kept" ? "report_kept" : decision === "removed" ? "report_removed" : "report_warned", type: "review_reports", id: s.id, motif: motif || null });
}

// ── Spawters ─────────────────────────────────────────────────────────────
export interface Spawter { id: string; display_name: string; created_at: string; stade: string | null; is_banned: boolean; warning_count: number; deletion_requested_at: string | null; neighborhood: string | null; total_spawts: number | null }
export async function chargerSpawters(recherche: string): Promise<Spawter[]> {
  let q: any = db.from("spawters").select("id,display_name,created_at,stade,is_banned,warning_count,deletion_requested_at,neighborhood,total_spawts")
    .eq("is_seed", false).eq("is_demo", false).order("created_at", { ascending: false }).limit(100);
  if (recherche.trim()) q = q.ilike("display_name", `%${recherche.trim().replace(/[%_]/g, "")}%`);
  return ok(await q) as Spawter[];
}
/** Avertir, bannir ou réintégrer : fonction moderate-spawter (vérifie l'équipe et journalise côté serveur). */
export async function modererSpawter(id: string, action: "warning" | "ban" | "unban", motif: string): Promise<void> {
  const { data, error } = await db.functions.invoke("moderate-spawter", { body: { spawter_id: id, action, reason: motif } });
  if (error) throw new ErreurServeur("La modération n'a pas abouti.");
  if (data && (data as { error?: unknown }).error) throw new ErreurServeur("La modération a été refusée par le serveur.");
}

// ── Bugs et retours ──────────────────────────────────────────────────────
export interface Retour { id: string; kind: "bug" | "idea" | "content"; message: string; context: string; diagnostics: Record<string, unknown>; status: "received" | "reviewing" | "resolved"; staff_reply: string; created_at: string; attachment_path: string | null; spawters: { display_name: string } | null }
export const GENRE_RETOUR = { bug: "Bug signalé", idea: "Idée", content: "Avis sur l'app" } as const;
export async function chargerRetours(etat: "received" | "reviewing" | "resolved"): Promise<Retour[]> {
  return ok(await db.from("app_feedback").select("id,kind,message,context,diagnostics,status,staff_reply,created_at,attachment_path,spawters(display_name)").eq("status", etat).order("created_at", { ascending: false }).limit(50)) as unknown as Retour[];
}
export async function lienCapture(chemin: string): Promise<string | null> {
  const r = await db.storage.from("app-feedback").createSignedUrl(chemin, 3600);
  return r.data?.signedUrl ?? null;
}
export async function repondreRetour(r: Retour, etat: Retour["status"], reponse: string): Promise<void> {
  ok(await db.from("app_feedback").update({ status: etat, staff_reply: reponse }).eq("id", r.id).select("id").single());
}

// ── « Quelque chose a changé ? » ─────────────────────────────────────────
export const GENRE_CHANGEMENT = { ferme: "Fermé ?", horaires: "Horaires", prix: "Prix" } as const;
export interface Changement { id: string; kind: keyof typeof GENRE_CHANGEMENT; created_at: string; place_id: string; places: { name: string; neighborhood: string | null } | null; spawters: { display_name: string } | null }
export async function chargerChangements(): Promise<Changement[]> {
  return ok(await db.from("place_freshness_reports").select("id,kind,created_at,place_id,places(name,neighborhood),spawters(display_name)").eq("status", "pending").order("created_at", { ascending: false }).limit(50)) as unknown as Changement[];
}
export async function deciderChangement(c: Changement, decision: "confirmed" | "rejected", note: string): Promise<void> {
  ok(await db.rpc("review_place_freshness_report", { p_id: c.id, p_decision: decision, p_note: note }));
}

// ── Propositions de fiche ────────────────────────────────────────────────
export interface Proposition { id: string; kind: "menu" | "location"; proposal: { photo_paths?: string[]; lat?: number; lng?: number; [k: string]: unknown }; comment: string; created_at: string; offered_reward_paws: number; place_id: string; places: { name: string; updated_at: string } | null; spawters: { display_name: string } | null }
export async function chargerPropositions(): Promise<Proposition[]> {
  return ok(await db.from("place_contributions").select("id,kind,proposal,comment,created_at,offered_reward_paws,place_id,places(name,updated_at),spawters(display_name)").eq("status", "pending").order("created_at", { ascending: false }).limit(50)) as unknown as Proposition[];
}
export async function liensContribution(chemins: string[]): Promise<string[]> {
  if (!chemins.length) return [];
  const r = await db.storage.from("place-contributions").createSignedUrls(chemins, 3600);
  return (r.data ?? []).map((x) => x.signedUrl).filter(Boolean) as string[];
}
export async function deciderProposition(p: Proposition, decision: "approved" | "rejected", note: string): Promise<void> {
  const valeurs = decision === "approved" ? valeursApprouvees(p) : {};
  if (valeurs === null) throw new ErreurServeur("Coordonnées absentes : valide cette position sur l'admin web.");
  ok(await db.rpc("moderate_place_contribution", { p_id: p.id, p_decision: decision, p_note: note, p_expected_place_updated_at: p.places?.updated_at ?? null, p_values: valeurs }));
}

// ── Lieux proposés ───────────────────────────────────────────────────────
export interface LieuPropose { id: string; name: string; neighborhood: string | null; commune: string | null; description: string | null; created_at: string; spawters: { display_name: string } | null }
export async function chargerLieuxProposes(): Promise<LieuPropose[]> {
  return ok(await db.from("place_suggestions").select("id,name,neighborhood,commune,description,created_at,spawters(display_name)").eq("status", "pending").order("created_at", { ascending: false }).limit(50)) as unknown as LieuPropose[];
}
export async function refuserLieuPropose(l: LieuPropose, motif: string): Promise<void> {
  ok(await db.from("place_suggestions").update({ status: "rejected", rejection_reason: motif }).eq("id", l.id).select("id").single());
  await journaliser({ action: "suggestion_reject", type: "place_suggestion", id: l.id, motif });
}

// ── Lieux, photos, logos ─────────────────────────────────────────────────
export interface Lieu { id: string; name: string; neighborhood: string | null; cuisine: string[] | null; cover_photo_url: string | null; is_published: boolean; updated_at: string; menu_urls: string[] | null; logo_url?: string | null }
export async function chargerLieux(recherche: string, filtre: "tous" | "sansPhoto"): Promise<Lieu[]> {
  let q: any = db.from("places").select("id,name,neighborhood,cuisine,cover_photo_url,is_published,updated_at,menu_urls").order("name").limit(300);
  if (filtre === "sansPhoto") q = q.is("cover_photo_url", null).eq("is_published", true);
  if (recherche.trim()) q = q.ilike("name", `%${recherche.trim().replace(/[%_]/g, "")}%`);
  return ok(await q) as Lieu[];
}
export async function chargerLieu(id: string): Promise<{ lieu: Lieu; logo: boolean; plats: { id: string; name: string; price_xof: number | null }[] }> {
  // logo_url n'existe qu'après la migration 0108 : on le demande à part pour que la fiche reste entière sans elle.
  const base = ok(await db.from("places").select("id,name,neighborhood,cuisine,cover_photo_url,is_published,updated_at,menu_urls").eq("id", id).single()) as Lieu;
  const logo = await db.from("places").select("logo_url").eq("id", id).single();
  const plats = await db.from("menu_items").select("id,name,price_xof").eq("place_id", id).order("name").limit(100);
  return { lieu: { ...base, logo_url: logo.error ? undefined : (logo.data as { logo_url: string | null }).logo_url }, logo: !logo.error, plats: (plats.data ?? []) as { id: string; name: string; price_xof: number | null }[] };
}

// ── Paiements Gold ───────────────────────────────────────────────────────
export interface Paiement { id: string; plan: string; method: string; amount_declare: number; reference: string | null; payer_phone: string | null; note: string | null; customer_type: string; created_at: string }
export async function chargerPaiements(): Promise<Paiement[]> {
  return ok(await db.from("payment_requests").select("id,plan,method,amount_declare,reference,payer_phone,note,customer_type,created_at").eq("status", "pending").order("created_at", { ascending: false }).limit(50)) as Paiement[];
}
export async function deciderPaiement(p: Paiement, accepter: boolean, motif: string): Promise<void> {
  ok(await db.rpc(accepter ? "approve_payment_request" : "reject_payment_request", { p_request_id: p.id, p_reason: motif }));
}

// ── Comptes et espaces Pro ───────────────────────────────────────────────
export async function chargerPro(): Promise<{ comptes: { id: string; role: string; contact_name: string | null; is_active: boolean; places: { name: string } | null }[]; espaces: { id: string; slug: string; is_demo: boolean; updated_at: string }[] }> {
  const [c, e] = await Promise.all([
    db.from("b2b_accounts").select("id,role,contact_name,is_active,places(name)").order("created_at", { ascending: false }).limit(100),
    db.rpc("staff_pro_workspaces"),
  ]);
  return { comptes: (ok(c) as any) ?? [], espaces: e.error ? [] : ((e.data as any[]) ?? []) };
}

// ── Revendications (table créée par la migration 0108) ───────────────────
export interface Revendication { id: string; place_id: string; contact_name: string; contact_phone: string | null; role: string | null; message: string | null; created_at: string; places: { name: string } | null }
export async function chargerRevendications(): Promise<Revendication[] | null> {
  const r = await db.from("place_claims").select("id,place_id,contact_name,contact_phone,role,message,created_at,places(name)").eq("status", "pending").order("created_at", { ascending: false }).limit(50);
  if (r.error) return null;
  return r.data as unknown as Revendication[];
}
export async function deciderRevendication(id: string, decision: "approved" | "rejected", note: string): Promise<void> {
  ok(await db.rpc("review_place_claim", { p_id: id, p_decision: decision, p_note: note }));
}
