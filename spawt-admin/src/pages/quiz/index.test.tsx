import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { QuizLeads, QuizStats } from "../../lib/quizAdmin";

const api = vi.hoisted(() => ({
  checkQuizAccess: vi.fn(),
  loadQuizStats: vi.fn(),
  loadQuizLeads: vi.fn(),
  loadQuizGallery: vi.fn(),
  setQuizTableVersion: vi.fn(),
  downloadQuizExport: vi.fn(),
}));
vi.mock("../../lib/quizAdmin", async () => {
  // Les erreurs et la liste des tables restent les vraies ; seuls les appels réseau sont remplacés.
  class QuizAdminError extends Error {
    constructor(readonly reason: string) { super(reason); }
  }
  return {
    ...api,
    QuizAdminError,
    quizAdminUrl: "https://quiz.example.test",
    quizFailure: (error: unknown) => (error instanceof QuizAdminError ? error.reason : "unavailable"),
    quizTableImage: (key: string, version: string) => `https://quiz.example.test/uploads/thumb/table-${key}${version === "b" ? "-b" : ""}.webp`,
    QUIZ_ARCHETYPES: [["braise", "La Braise"], ["oeil", "L’Œil"]],
  };
});

import { QuizAdminError } from "../../lib/quizAdmin";
import { QuizPage } from "./index";

const stats: QuizStats = {
  total: 1284,
  via_parrainage: 312,
  par_archetype: [{ archetype_name: "La Braise", n: 410 }, { archetype_name: "L’Œil", n: 96 }],
  recent: [{ email: "awa@example.test", archetype_name: "La Braise", created_at: "2026-11-28T18:04:00.000Z" }],
};
const leads: QuizLeads = {
  total: 1279, today: 14, last7: 133, via_parrainage: 310,
  per_day: [{ day: "2026-11-23", n: 9 }, { day: "2026-11-24", n: 21 }],
  by_source: [{ source: "instagram", n: 700 }, { source: null, n: 12 }],
  by_archetype: [{ archetype_name: "La Braise", n: 408 }],
  top_parrains: [{ referral_code: "K7QM2A", archetype_name: "Le Vent", referral_count: 17, pionnier: 42 }],
  brevo: { configured: true, list_id: 7, last_ok: true, last_at: "2026-11-29T09:00:00.000Z", last_error: null, pushed: 1201, failed: 3, queued: 2 },
  brand_observation: { state: "WAITING", pending: false },
};

function renderPage(entry = "/quiz") {
  return render(<MemoryRouter initialEntries={[entry]}><QuizPage /></MemoryRouter>);
}
const failWith = (reason: string) => new (QuizAdminError as unknown as new (reason: string) => Error)(reason);

beforeEach(() => {
  api.checkQuizAccess.mockResolvedValue({ ok: true, role: "admin", name: "Awa" });
  api.loadQuizStats.mockResolvedValue(stats);
  api.loadQuizLeads.mockResolvedValue(leads);
  api.loadQuizGallery.mockResolvedValue({ braise: "a" });
});
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  vi.useRealTimers();
});

it("vérifie l’accès avant toute lecture, puis ouvre l’aperçu avec ses chiffres", async () => {
  let admit!: (value: unknown) => void;
  api.checkQuizAccess.mockReturnValue(new Promise((resolve) => { admit = resolve; }));
  renderPage();
  expect(screen.getByRole("status")).toHaveTextContent("Vérification de l’accès au quiz…");
  expect(api.loadQuizStats).not.toHaveBeenCalled();
  expect(screen.queryByRole("tablist")).not.toBeInTheDocument();

  admit({ ok: true, role: "admin", name: "Awa" });
  const tabs = await screen.findByRole("tablist", { name: "Sections du quiz" });
  expect(within(tabs).getAllByRole("tab").map((tab) => tab.textContent)).toEqual(["Aperçu", "Leads", "Contacts", "Galerie", "Accès"]);
  expect(within(tabs).getByRole("tab", { name: "Aperçu" })).toHaveAttribute("aria-selected", "true");

  expect(await screen.findByText("1 284")).toBeInTheDocument();
  expect(screen.getByText("Via parrainage").closest("div")).toHaveTextContent("312");
  expect(screen.getByRole("region", { name: "Derniers inscrits" })).toHaveTextContent("awa@example.test");
});

it.each([
  ["bridge_off", /n’accepte pas encore la connexion de l’admin/, true],
  ["forbidden", /Ton rôle ne donne pas accès au quiz/, false],
  ["session", /Ta session n’est plus valable/, true],
  ["not_configured", /n’est pas configurée dans cette version/, true],
] as const)("explique un accès refusé (%s) sans afficher de données", async (reason, message, linksOldAdmin) => {
  api.checkQuizAccess.mockRejectedValue(failWith(reason));
  renderPage();
  expect(await screen.findByRole("alert")).toHaveTextContent(message);
  expect(screen.queryByRole("tablist")).not.toBeInTheDocument();
  expect(api.loadQuizStats).not.toHaveBeenCalled();
  const oldAdmin = screen.queryByRole("link", { name: "Ouvrir l’ancien back-office du quiz" });
  if (linksOldAdmin) expect(oldAdmin).toHaveAttribute("href", "https://quiz.example.test/admin");
  else expect(oldAdmin).not.toBeInTheDocument();
});

it("réessaie l’accès quand le quiz ne répondait pas", async () => {
  api.checkQuizAccess.mockRejectedValueOnce(failWith("unavailable"));
  renderPage();
  expect(await screen.findByRole("alert")).toHaveTextContent("Le quiz ne répond pas pour le moment.");
  fireEvent.click(screen.getByRole("button", { name: "Réessayer" }));
  expect(await screen.findByRole("tablist")).toBeInTheDocument();
  expect(api.checkQuizAccess).toHaveBeenCalledTimes(2);
  expect(await screen.findByText("1 284")).toBeInTheDocument();
});

it("passe d’un onglet à l’autre au clavier et charge les leads", async () => {
  renderPage();
  const overview = await screen.findByRole("tab", { name: "Aperçu" });
  expect(await screen.findByText("1 284")).toBeInTheDocument();
  overview.focus();
  fireEvent.keyDown(overview, { key: "ArrowRight" });
  const leadsTab = screen.getByRole("tab", { name: "Leads" });
  expect(leadsTab).toHaveAttribute("aria-selected", "true");
  expect(leadsTab).toHaveFocus();
  expect(overview).toHaveAttribute("tabindex", "-1");

  expect(await screen.findByText("133")).toBeInTheDocument();
  expect(screen.getByRole("region", { name: "Répartition par source" })).toHaveTextContent("instagram");
  expect(screen.getByRole("region", { name: "Répartition par source" })).toHaveTextContent("direct");
  expect(screen.getByRole("region", { name: "Top parrains" })).toHaveTextContent("K7QM2A");
  expect(screen.getByRole("region", { name: "Dossier de marque" })).toHaveTextContent("Première réception en attente");
  expect(screen.getByRole("region", { name: "Brevo" })).toHaveTextContent("Dernier envoi réussi");

  fireEvent.keyDown(leadsTab, { key: "End" });
  expect(screen.getByRole("tab", { name: "Accès" })).toHaveAttribute("aria-selected", "true");
  fireEvent.keyDown(screen.getByRole("tab", { name: "Accès" }), { key: "ArrowRight" });
  expect(screen.getByRole("tab", { name: "Aperçu" })).toHaveAttribute("aria-selected", "true");
  expect(await screen.findByText("1 284")).toBeInTheDocument();
});

it("garde les derniers chiffres affichés quand une actualisation échoue", async () => {
  renderPage("/quiz?onglet=leads");
  expect(await screen.findByText("133")).toBeInTheDocument();
  api.loadQuizLeads.mockRejectedValueOnce(failWith("unavailable"));
  fireEvent.click(screen.getByRole("button", { name: "Actualiser" }));
  expect(await screen.findByRole("alert")).toHaveTextContent(/Actualisation impossible/);
  expect(screen.getByText("133")).toBeInTheDocument();
  expect(screen.getByText("1 279")).toBeInTheDocument();
});

it("active une version de table et l’annonce ; sans réglage, la version B est l’active", async () => {
  api.setQuizTableVersion.mockResolvedValue({ braise: "b" });
  renderPage("/quiz?onglet=galerie");
  const braise = await screen.findByRole("listitem", { name: "La Braise" });
  expect(within(braise).getByText("Version A").closest("div")).toHaveTextContent(/Active$/);
  const oeil = screen.getByRole("listitem", { name: "L’Œil" });
  expect(within(oeil).getByText("Version B").closest("div")).toHaveTextContent(/Active$/);
  expect(within(braise).getAllByRole("presentation", { hidden: true })[0]).toHaveAttribute("src", "https://quiz.example.test/uploads/thumb/table-braise.webp");

  fireEvent.click(screen.getByRole("button", { name: "Activer la version B pour La Braise" }));
  await waitFor(() => expect(api.setQuizTableVersion).toHaveBeenCalledWith("braise", "b"));
  expect(await within(braise).findByRole("status")).toHaveTextContent("Version B activée pour La Braise.");
  expect(within(braise).getByText("Version B").closest("div")).toHaveTextContent(/Active$/);
});

it("signale un choix de table non enregistré sans changer la version affichée", async () => {
  api.setQuizTableVersion.mockRejectedValue(failWith("unavailable"));
  renderPage("/quiz?onglet=galerie");
  const braise = await screen.findByRole("listitem", { name: "La Braise" });
  fireEvent.click(screen.getByRole("button", { name: "Activer la version B pour La Braise" }));
  expect(await within(braise).findByRole("alert")).toHaveTextContent("Le choix n’a pas été enregistré.");
  expect(within(braise).getByText("Version A").closest("div")).toHaveTextContent(/Active$/);
});

it("télécharge le fichier des contacts et le confirme", async () => {
  api.downloadQuizExport.mockResolvedValue(new Blob(["seq,created_at"], { type: "text/csv" }));
  const createObjectURL = vi.fn(() => "blob:quiz");
  const revokeObjectURL = vi.fn();
  vi.stubGlobal("URL", Object.assign(URL, { createObjectURL, revokeObjectURL }));
  const click = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => undefined);

  renderPage("/quiz?onglet=contacts");
  const panel = await screen.findByRole("region", { name: "Fichier CSV complet" });
  expect(await within(panel).findByText("1 284 contacts dans la base")).toBeInTheDocument();
  fireEvent.click(within(panel).getByRole("button", { name: "Télécharger le CSV" }));
  expect(await within(panel).findByText("Fichier téléchargé.")).toBeInTheDocument();
  expect(click).toHaveBeenCalledTimes(1);
  expect(createObjectURL).toHaveBeenCalledTimes(1);
  expect(revokeObjectURL).toHaveBeenCalledWith("blob:quiz");
  click.mockRestore();
});

it("l’onglet Accès nomme la connexion utilisée et renvoie les réglages de mot de passe à l’ancien back-office", async () => {
  renderPage("/quiz?onglet=acces");
  const connection = await screen.findByRole("region", { name: "Ta connexion" });
  expect(connection).toHaveTextContent("Awa");
  expect(connection).toHaveTextContent("admin");
  const legacy = screen.getByRole("region", { name: "Ancien back-office" });
  expect(legacy).toHaveTextContent(/ni affichés ni modifiables/);
  expect(within(legacy).getByRole("link")).toHaveAttribute("href", "https://quiz.example.test/admin");
  expect(screen.queryByLabelText(/mot de passe/i)).not.toBeInTheDocument();
});
