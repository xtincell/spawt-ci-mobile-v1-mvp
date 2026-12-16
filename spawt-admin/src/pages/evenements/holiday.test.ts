import { describe, expect, it } from "vitest";
import { EMPTY_EVENT_FORM, EMPTY_HOLIDAY_FORM, eventRowToForm, validateEventForm } from "./logic";

const form = {
  ...EMPTY_EVENT_FORM,
  place_id: "lieu-fictif",
  title: "Sortie fictive",
  starts_at: "2026-12-31T20:30",
  image_url: "https://example.org/photo.jpg",
  is_published: true,
  holiday: {
    ...EMPTY_HOLIDAY_FORM,
    kind: "reveillon" as const,
    verified_at: "2026-01-01T09:00",
    source: "Source fictive",
    adult_xof: "0",
  },
};

describe("vérification des fêtes dans la console", () => {
  it("enregistre l'heure d'Abidjan et conserve un tarif à zéro", () => {
    const validated = validateEventForm(form);
    expect(validated.ok).toBe(true);
    if (!validated.ok) return;
    expect(validated.row.starts_at).toBe("2026-12-31T20:30:00.000Z");
    expect(validated.row.verified_at).toBe("2026-01-01T09:00:00.000Z");
    expect(validated.row.adult_xof).toBe(0);
    expect(eventRowToForm({
      id: "event",
      created_at: "",
      updated_at: "",
      ...validated.row,
    }).starts_at).toBe("2026-12-31T20:30");
  });

  it("laisse préparer un brouillon sans preuve et refuse sa publication", () => {
    const incomplete = { ...form, holiday: EMPTY_HOLIDAY_FORM, image_url: "" };
    expect(validateEventForm(incomplete).ok).toBe(false);
    expect(validateEventForm({ ...incomplete, is_published: false }).ok).toBe(true);
  });

  it("écarte les sorties hors saison et les prix décimaux", () => {
    expect(validateEventForm({ ...form, starts_at: "2027-01-06T10:00" }).ok).toBe(false);
    expect(validateEventForm({ ...form, holiday: { ...form.holiday, adult_xof: "5.5" } }).ok).toBe(false);
  });
});
