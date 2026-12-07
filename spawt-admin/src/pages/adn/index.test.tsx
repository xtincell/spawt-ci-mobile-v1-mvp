import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { AdnEnSeriePage } from "./index";

const base0 = { base_axe_local_international: 0, base_axe_informel_etabli: 0, base_axe_budget_premium: 0, base_axe_decontracte_habille: 0, base_axe_populaire_prive: 0 };
const mock = vi.hoisted(() => ({ rows: [] as Record<string, unknown>[], rpc: vi.fn(), selects: [] as unknown[] }));
vi.mock("../../utility/supabaseClient", async () => {
  const { createFromMock } = await import("../../test/supabaseMock");
  return {
    supabaseClient: {
      from: createFromMock((ctx) => { mock.selects.push(ctx); return { data: mock.rows, error: null }; }),
      rpc: (...args: unknown[]) => mock.rpc(...args),
    },
  };
});

beforeEach(() => {
  mock.selects = [];
  mock.rpc.mockReset();
  mock.rpc.mockResolvedValue({ data: null, error: null });
  mock.rows = [
    { id: "a", name: "Chez Tantie", neighborhood: "Treichville", cuisine: ["ivoirienne"], price_tier: 1, avg_ticket_xof: null, cover_photo_url: null, place_adn: { updated_at: "t-a", ...base0 } },
    { id: "b", name: "Déjà qualifié", neighborhood: null, cuisine: [], price_tier: null, avg_ticket_xof: null, cover_photo_url: null, place_adn: { updated_at: "t-b", ...base0, base_axe_populaire_prive: 0.6 } },
    { id: "c", name: "Le Comptoir", neighborhood: "Plateau", cuisine: ["francaise"], price_tier: null, avg_ticket_xof: 18_000, cover_photo_url: null, place_adn: [{ updated_at: "t-c", ...base0 }] },
  ];
});
afterEach(cleanup);

const choice = (question: string, label: string) =>
  within(screen.getByRole("radiogroup", { name: question })).getByRole("radio", { name: label });

it("ne liste que les lieux publiés d'Abidjan sans ADN éditorial, avec les faits pré-cochés", async () => {
  render(<AdnEnSeriePage />);
  expect(await screen.findByRole("heading", { name: "Chez Tantie" })).toBeTruthy();
  expect(screen.getByText("2 lieux sans ADN")).toBeTruthy();
  expect(choice("Sa cuisine", "D’ici").getAttribute("aria-checked")).toBe("true");
  expect(choice("Son panier moyen", "Bas, assumé").getAttribute("aria-checked")).toBe("true");
  expect(choice("Sa place", "Je ne sais pas").getAttribute("aria-checked")).toBe("true");
  const query = mock.selects[0] as { calls: Record<string, unknown[][]> };
  expect(query.calls.eq).toEqual([["is_published", true], ["city_code", "abidjan"]]);
});

it("enregistre les cinq axes par le RPC de l'équipe, puis passe au lieu suivant", async () => {
  render(<AdnEnSeriePage />);
  await screen.findByRole("heading", { name: "Chez Tantie" });
  fireEvent.click(choice("Sa place", "Tout-venant"));
  fireEvent.click(choice("Son cadre", "Plutôt relax"));
  fireEvent.click(screen.getByRole("button", { name: "Enregistrer et suivant" }));
  await waitFor(() => expect(mock.rpc).toHaveBeenCalledTimes(1));
  expect(mock.rpc).toHaveBeenCalledWith("set_place_editorial_adn", {
    p_place_id: "a",
    p_axes: { axe_local_international: -0.6, axe_informel_etabli: -0.6, axe_budget_premium: -0.6, axe_decontracte_habille: -0.3, axe_populaire_prive: 0 },
    p_expected_updated_at: "t-a",
  });
  expect(await screen.findByRole("heading", { name: "Le Comptoir" })).toBeTruthy();
  expect(screen.getByText("1 lieu sans ADN · 1 enregistré pendant cette séance")).toBeTruthy();
  expect(choice("Son panier moyen", "Plutôt élitiste, budget élevé").getAttribute("aria-checked")).toBe("true");
});

it("« Passer » n'écrit rien ; un conflit garde le lieu et le dit", async () => {
  render(<AdnEnSeriePage />);
  await screen.findByRole("heading", { name: "Chez Tantie" });
  fireEvent.click(screen.getByRole("button", { name: "Passer" }));
  expect(await screen.findByRole("heading", { name: "Le Comptoir" })).toBeTruthy();
  expect(mock.rpc).not.toHaveBeenCalled();
  mock.rpc.mockResolvedValueOnce({ data: null, error: { message: "adn_revision_conflict" } });
  fireEvent.click(screen.getByRole("button", { name: "Enregistrer et suivant" }));
  expect(await screen.findByRole("alert")).toBeTruthy();
  expect(screen.getByRole("alert").textContent).toContain("modifié ailleurs");
  expect(screen.getByRole("heading", { name: "Le Comptoir" })).toBeTruthy();
});
