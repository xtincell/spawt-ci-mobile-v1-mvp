// Public « beta » : hérite de prod, fonctions de la bêta allumées d'office, ligne beta contraire respectée.
import { BETA_FEATURES, RELEASE_FEATURES, resolveFlags } from "../feature-flags";
import type { FeatureFlag } from "../../types/feature-flag";

const row = (flag_code: string, scope: FeatureFlag["scope"], enabled: boolean, spawter_id: string | null = null): FeatureFlag => ({
  id: `${flag_code}-${scope}-${spawter_id ?? "g"}`,
  flag_code,
  spawter_id,
  enabled,
  scope,
  expires_at: null,
  created_at: "2026-12-09T00:00:00Z",
  updated_at: "2026-12-09T00:00:00Z",
});

describe("public beta des drapeaux", () => {
  const rows = [row("mode-explore", "prod", true), row("mode-crew", "prod", true), row("beta-jauge", "beta", false)];

  it("garde l'app du Play Store sans la bêta : seules les fonctions de la version en prod", () => {
    const f = resolveFlags(rows, null, "prod", {});
    expect(f["mode-explore"]).toBe(true);
    const sorties: readonly string[] = RELEASE_FEATURES;
    for (const code of BETA_FEATURES) {
      if (sorties.includes(code)) expect(f[code]).toBe(true);
      else expect(f[code]).toBeUndefined();
    }
  });

  it("hérite des drapeaux de prod et allume les fonctions de la bêta", () => {
    const f = resolveFlags(rows, null, "beta", {});
    expect(f["mode-explore"]).toBe(true);
    expect(f["mode-crew"]).toBe(true);
    expect(f["beta-gout"]).toBe(true);
    expect(f["matching-v2"]).toBe(true);
  });

  it("respecte une ligne beta contraire en base, puis l'override d'un Spawter", () => {
    expect(resolveFlags(rows, null, "beta", {})["beta-jauge"]).toBe(false);
    const avecSpawter = [...rows, row("beta-jauge", "beta", true, "s1")];
    expect(resolveFlags(avecSpawter, "s1", "beta", {})["beta-jauge"]).toBe(true);
  });
});

describe("drapeaux de la bêta avant la connexion", () => {
  it("sans aucune ligne en base, le scope beta allume déjà les fonctions de la bêta", () => {
    const f = resolveFlags([], null, "beta", {});
    expect(f["beta-google"]).toBe(true);
    expect(f["beta-gout"]).toBe(true);
  });
  it("le scope prod n'allume que Google d'abord et le nouvel onboarding", () => {
    expect(resolveFlags([], null, "prod", {})).toEqual({ "beta-google": true, "onboarding-v2": true });
  });
});

describe("fonctions de la version 1.2.0", () => {
  it("une ligne globale contraire du scope courant les éteint (interrupteur de secours)", () => {
    const f = resolveFlags([row("onboarding-v2", "prod", false)], null, "prod", {});
    expect(f["onboarding-v2"]).toBe(false);
    expect(f["beta-google"]).toBe(true);
  });
  it("restent allumées en bêta, même si la prod les éteint", () => {
    const f = resolveFlags([row("onboarding-v2", "prod", false)], null, "beta", {});
    expect(f["onboarding-v2"]).toBe(true);
  });
});
