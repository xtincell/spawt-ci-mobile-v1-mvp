import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import jardin from "./jardin.fixture.json";

const rpc = vi.hoisted(() => vi.fn());
vi.mock("../../utility/supabaseClient", () => ({ supabaseClient: { rpc } }));

import { getProWorkspace, listProWorkspaces, proImageSources, proUrl } from "../../lib/proWorkspaces";
import { ProWorkspacesPage } from "./index";
import { ProWorkspacePage } from "./show";

const JARDIN_ID = "978b45c8-4523-4897-b9a7-ba9a46a3a7ae";
const EMPTY_ID = "5e0b1c2d-0000-4000-8000-00000000000e";
const summary = (id: string, slug: string, place_name: string, neighborhood: string) => ({ id, slug, is_demo: true, place_name, neighborhood, version: 7, updated_at: "2026-11-04T18:00:00Z" });
const rows = {
  list: [summary(JARDIN_ID, "le-jardin-demo", "Le Jardin", "Zone 4, Abidjan"), summary(EMPTY_ID, "maquis-essai", "Maquis d’essai", "")],
  [JARDIN_ID]: { ...summary(JARDIN_ID, "le-jardin-demo", "", ""), data: structuredClone(jardin) },
  [EMPTY_ID]: { ...summary(EMPTY_ID, "maquis-essai", "", ""), data: { place: { name: "Maquis d’essai" }, menu: [], programs: [], actions: [], reviews: [], replies: {} } },
} as Record<string, unknown>;

function serve(overrides: Partial<Record<"list" | "one", { data: unknown; error: unknown }>> = {}) {
  rpc.mockImplementation(async (name: string, args?: { p_id: string }) => {
    if (name === "staff_pro_workspaces") return overrides.list ?? { data: rows.list, error: null };
    if (name === "staff_pro_workspace") return overrides.one ?? { data: rows[args?.p_id ?? ""] ? [rows[args!.p_id]] : [], error: null };
    return { data: null, error: { code: "PGRST202", message: "Could not find the function" } };
  });
}

function renderAt(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/espaces-pro" element={<ProWorkspacesPage />} />
        <Route path="/espaces-pro/:id" element={<ProWorkspacePage />} />
      </Routes>
    </MemoryRouter>,
  );
}

beforeEach(() => serve());
afterEach(() => {
  cleanup();
  rpc.mockReset();
});

describe("lecture des espaces Pro", () => {
  it("passe par les deux fonctions réservées à l'équipe, jamais par la table", async () => {
    await listProWorkspaces();
    await getProWorkspace(JARDIN_ID);
    expect(rpc.mock.calls).toEqual([["staff_pro_workspaces", undefined], ["staff_pro_workspace", { p_id: JARDIN_ID }]]);
  });

  it.each([
    [{ code: "PGRST202", message: "Could not find the function public.staff_pro_workspaces" }, "not_enabled"],
    [{ code: "42501", message: "Staff access required" }, "forbidden"],
    [{ code: "08006", message: "connexion perdue" }, "unavailable"],
  ])("traduit le refus %o en « %s »", async (error, reason) => {
    serve({ list: { data: null, error } });
    await expect(listProWorkspaces()).rejects.toMatchObject({ reason });
  });

  it("un espace absent est « introuvable », pas vide", async () => {
    await expect(getProWorkspace("inconnu")).rejects.toMatchObject({ reason: "not_found" });
  });

  it("charge la vignette légère de Pro, puis la photo complète, et refuse les adresses inattendues", () => {
    // Sans VITE_PRO_URL, l'adresse publique de Pro.
    if (!import.meta.env.VITE_PRO_URL) expect(proUrl).toBe("https://pro.spawt.online");
    expect(proImageSources("jardin-burrata")).toEqual([
      `${proUrl}/brand/thumb/jardin-burrata.webp`, `${proUrl}/brand/jardin-burrata.webp`,
    ]);
    expect(proImageSources("/brand/jardin-lieu.webp")).toEqual([
      `${proUrl}/brand/thumb/jardin-lieu.webp`, `${proUrl}/brand/jardin-lieu.webp`,
    ]);
    expect(proImageSources("data:image/webp;base64,AAAA")).toEqual(["data:image/webp;base64,AAAA"]);
    expect(proImageSources("https://ailleurs.example/x.png")).toEqual([]);
    expect(proImageSources("/brand/../secret.webp")).toEqual([]);
    expect(proImageSources("javascript:alert(1)")).toEqual([]);
    expect(proImageSources("")).toEqual([]);
  });

  it("passe à la photo complète si la vignette manque, puis à un cadre neutre", async () => {
    renderAt(`/espaces-pro/${JARDIN_ID}?onglet=fiche`);
    const photo = await screen.findByAltText("Photo de la fiche de Le Jardin");
    expect(photo).toHaveAttribute("src", `${proUrl}/brand/thumb/jardin-lieu.webp`);
    fireEvent.error(photo);
    const full = screen.getByAltText("Photo de la fiche de Le Jardin");
    expect(full).toHaveAttribute("src", `${proUrl}/brand/jardin-lieu.webp`);
    fireEvent.error(full);
    expect(screen.queryByAltText("Photo de la fiche de Le Jardin")).not.toBeInTheDocument();
    expect(screen.getAllByText("Image absente").length).toBeGreaterThan(0);
  });
});

describe("vue d'ensemble", () => {
  it("montre un espace par ligne avec ce qui permet de repérer ceux à aider", async () => {
    renderAt("/espaces-pro");
    const table = await screen.findByRole("table");
    const jardinRow = within(table).getByRole("link", { name: "Le Jardin" }).closest("tr")!;
    expect(jardinRow).toHaveTextContent("Zone 4, Abidjan");
    expect(jardinRow).toHaveTextContent("Démo");
    expect(jardinRow).toHaveTextContent("Données au 4 nov. 2026");
    expect(jardinRow).toHaveTextContent(/Service\s*3,\d\s*\/ 5/);
    expect(jardinRow).toHaveTextContent("3 à suivre");
    expect(jardinRow).toHaveTextContent("Le brunch du dimanche");
    expect(jardinRow).toHaveTextContent("Complète");
    expect(within(table).getByRole("link", { name: "Le Jardin" })).toHaveAttribute("href", `/espaces-pro/${JARDIN_ID}`);

    const emptyRow = within(table).getByRole("link", { name: "Maquis d’essai" }).closest("tr")!;
    expect(emptyRow).toHaveTextContent("Quartier à préciser");
    expect(emptyRow).toHaveTextContent("Aucune note");
    expect(emptyRow).toHaveTextContent("Aucun publié");
    expect(emptyRow).toHaveTextContent("À compléter : Adresse, Horaires, Contact, Menu & tarifs, Photos");
  });

  it("un espace illisible n'empêche pas de voir les autres", async () => {
    rpc.mockImplementation(async (name: string, args?: { p_id: string }) =>
      name === "staff_pro_workspaces" ? { data: rows.list, error: null }
      : args?.p_id === EMPTY_ID ? { data: null, error: { code: "08006", message: "coupure" } }
      : { data: [rows[JARDIN_ID]], error: null });
    renderAt("/espaces-pro");
    expect(await screen.findByText("Lecture impossible pour le moment.")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Le Jardin" }).closest("tr")).toHaveTextContent("Complète");
  });

  it("dit que la lecture n'est pas activée tant que staff-read.sql manque, et permet de réessayer", async () => {
    serve({ list: { data: null, error: { code: "PGRST202", message: "Could not find the function" } } });
    renderAt("/espaces-pro");
    expect(await screen.findByRole("alert")).toHaveTextContent("La lecture des espaces Pro n’est pas encore activée.");
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
    serve();
    fireEvent.click(screen.getByRole("button", { name: "Réessayer" }));
    expect(await screen.findByRole("table")).toBeInTheDocument();
  });

  it("refuse clairement un compte hors équipe, sans bouton inutile", async () => {
    serve({ list: { data: null, error: { code: "42501", message: "Staff access required" } } });
    renderAt("/espaces-pro");
    expect(await screen.findByRole("alert")).toHaveTextContent("Ton compte n’a pas accès aux espaces Pro.");
    expect(screen.queryByRole("button", { name: "Réessayer" })).not.toBeInTheDocument();
  });
});

describe("miroir d'un établissement", () => {
  it("reprend les cinq rubriques de Pro dans le même ordre, en lecture seule", async () => {
    renderAt(`/espaces-pro/${JARDIN_ID}`);
    expect(await screen.findByRole("heading", { level: 1, name: "Le Jardin" })).toBeInTheDocument();
    expect(screen.getByText("Lecture seule")).toBeInTheDocument();
    expect(screen.getByText("Démonstration")).toBeInTheDocument();
    const tabs = screen.getByRole("tablist", { name: "Rubriques de SPAWT Pro" });
    expect(within(tabs).getAllByRole("tab").map((t) => t.textContent)).toEqual([
      "Dashboard", "Ma fiche", "Programmes & promos", "Retour des spawters", "Améliorer l’expérience",
    ]);
    expect(within(tabs).getByRole("tab", { name: "Dashboard" })).toHaveAttribute("aria-selected", "true");
    // Aucun champ de saisie de données : seuls les sélecteurs de période.
    expect(screen.queryAllByRole("textbox")).toHaveLength(0);
  });

  it("le Dashboard montre les chiffres du restaurateur et suit la période", async () => {
    renderAt(`/espaces-pro/${JARDIN_ID}`);
    const activity = await screen.findByLabelText("Activité du lieu");
    expect(within(activity).getByText("Spawts").closest("div")).toHaveTextContent(/Spawts\s*\d+/);
    expect(screen.getByRole("region", { name: "La prochaine amélioration" })).toHaveTextContent("Le service mérite l’attention");
    expect(screen.getByRole("region", { name: "Une raison de revenir" })).toHaveTextContent("Le brunch du dimanche");
    expect(screen.getByRole("region", { name: "Préparer la sortie" })).toHaveTextContent("Fiche prête pour une première visite");
    expect(screen.getAllByRole("listitem").filter((li) => /spawts, dont/.test(li.getAttribute("aria-label") ?? ""))).toHaveLength(30);
    fireEvent.change(screen.getByLabelText("Période"), { target: { value: "7" } });
    expect(screen.getAllByRole("listitem").filter((li) => /spawts, dont/.test(li.getAttribute("aria-label") ?? ""))).toHaveLength(7);
  });

  it("navigue entre les rubriques au clavier et les garde dans l'adresse", async () => {
    renderAt(`/espaces-pro/${JARDIN_ID}?onglet=fiche`);
    const place = await screen.findByRole("tab", { name: "Ma fiche" });
    expect(place).toHaveAttribute("aria-selected", "true");
    expect(screen.getByRole("region", { name: "Le lieu" })).toHaveTextContent("Rue des Jardins, Zone 4, Abidjan");
    expect(screen.getByRole("region", { name: "Horaires" })).toHaveTextContent("Fermé");
    expect(screen.getByRole("region", { name: "Menu" })).toHaveTextContent(/6\s500 FCFA/);

    place.focus();
    fireEvent.keyDown(place, { key: "ArrowRight" });
    const programs = screen.getByRole("tab", { name: "Programmes & promos" });
    expect(programs).toHaveFocus();
    expect(screen.getByLabelText("Programmes par statut")).toHaveTextContent("Publié · 2");
    expect(screen.getByText("Une soirée, de nouvelles saveurs").closest("li")).toHaveTextContent("Brouillon");

    fireEvent.keyDown(programs, { key: "ArrowRight" });
    expect(screen.getByRole("region", { name: "Synthèse des notes" })).toHaveTextContent("Service");
    const sara = screen.getByRole("listitem", { name: "Retour de Sara" });
    expect(sara).toHaveTextContent("Djidji");
    expect(sara).toHaveTextContent("Pas encore de réponse du lieu.");
    fireEvent.change(screen.getByLabelText("Période"), { target: { value: "all" } });
    expect(screen.getByRole("listitem", { name: "Retour de Yann" })).toBeInTheDocument();

    fireEvent.keyDown(screen.getByRole("tab", { name: "Retour des spawters" }), { key: "End" });
    const todo = screen.getByRole("region", { name: "À faire" });
    expect(todo).toHaveTextContent("Fluidifier le service du brunch");
    expect(todo).toHaveTextContent("Inspirée du retour de Sara");
    expect(screen.getByRole("region", { name: "En cours" })).toHaveTextContent("Ajouter une option plus légère");

    fireEvent.keyDown(screen.getByRole("tab", { name: "Améliorer l’expérience" }), { key: "Home" });
    expect(screen.getByRole("tab", { name: "Dashboard" })).toHaveAttribute("aria-selected", "true");
  });

  it("affiche la réponse enregistrée par le lieu sous le retour", async () => {
    const withReply = { ...(rows[JARDIN_ID] as object), data: { ...structuredClone(jardin), replies: { sara: "Merci Sara, on renforce le service du dimanche." } } };
    serve({ one: { data: [withReply], error: null } });
    renderAt(`/espaces-pro/${JARDIN_ID}?onglet=retours`);
    const sara = await screen.findByRole("listitem", { name: "Retour de Sara" });
    expect(sara).toHaveTextContent("Réponse du lieu : Merci Sara, on renforce le service du dimanche.");
  });

  it("un espace inconnu renvoie vers la liste", async () => {
    renderAt("/espaces-pro/inconnu");
    expect(await screen.findByRole("alert")).toHaveTextContent("Cet espace Pro n’existe pas, ou plus.");
    expect(screen.getAllByRole("link", { name: "Tous les espaces Pro" }).length).toBeGreaterThan(0);
  });
});
