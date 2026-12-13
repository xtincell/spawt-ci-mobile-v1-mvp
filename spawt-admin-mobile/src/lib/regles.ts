// Règles pures de SPAWT Admin (sans accès au serveur), testées par jest.

export const AXES = ["axe_local_international", "axe_informel_etabli", "axe_budget_premium", "axe_decontracte_habille", "axe_populaire_prive"] as const;


export function totalAttente(t: Record<string, number | null>): number {
  return Object.values(t).reduce<number>((s, n) => s + (n ?? 0), 0);
}

/** Les 14 derniers jours, du plus ancien au plus récent, en dates locales AAAA-MM-JJ. */
export function quatorzeJours(maintenant = new Date()): string[] {
  const jours: string[] = [];
  for (let i = 13; i >= 0; i--) {
    const d = new Date(maintenant.getFullYear(), maintenant.getMonth(), maintenant.getDate() - i);
    jours.push(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`);
  }
  return jours;
}

export function jourLocal(iso: string): string {
  const d = new Date(iso);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

/** Un lieu attend l'équipe tant qu'aucun des cinq axes éditoriaux n'est saisi (même règle que la page web). */
export function sansAdnEditorial(adn: Record<string, unknown> | null | undefined): boolean {
  if (!adn) return true;
  return AXES.every((a) => !Number(adn["base_" + a] ?? 0));
}


/** Même règle que l'admin web : un menu se valide tel quel ; une position reprend les coordonnées proposées. */
export function valeursApprouvees(p: { kind: "menu" | "location"; proposal: { lat?: unknown; lng?: unknown } }): Record<string, unknown> | null {
  if (p.kind === "menu") return {};
  const lat = Number(p.proposal.lat), lng = Number(p.proposal.lng);
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) return null;
  return { lat, lng };
}

/** Les marques de l'antifraude (déclencheurs de spawt_checkin), en mots. */
const MARQUES: Record<string, string> = {
  sans_geoloc: "sans position GPS",
  frequence_globale: "trop d'avis d'affilée",
  frequence_meme_lieu: "souvent au même lieu",
  incoherence_duree: "durée de visite incohérente",
  pattern_repetitif: "avis répétitifs",
  vitesse_anormale: "déplacement trop rapide",
};
export function libelleMarque(code: string): string {
  return MARQUES[code] ?? code.replace(/_/g, " ");
}
