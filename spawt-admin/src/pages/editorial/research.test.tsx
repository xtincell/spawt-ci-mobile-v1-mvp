import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { describe, expect, it, vi } from "vitest";
import { ResearchQueue } from "./research";

vi.mock("../../lib/usePlaces", () => ({ usePlaces: () => ({ places: [] }) }));

vi.mock("../../utility/supabaseClient", async () => {
  const { createFromMock } = await import("../../test/supabaseMock");
  const source = "corpus_recette";
  return {
    supabaseClient: {
      from: createFromMock(ctx => {
        if (ctx.calls.select?.[0]?.[0] === "source_id") {
          return { data: [{ source_id: source }], error: null };
        }
        const filters = new Map(ctx.calls.eq as [string, string][] | undefined);
        if (filters.get("source_id") !== source || filters.has("record_type") || filters.has("review_status")) {
          return { data: [], count: 0, error: null };
        }
        return {
          data: [{
            record_id: "recette-1",
            source_id: source,
            place_name: "Adresse à examiner",
            record_type: "selection",
            source_url: null,
            published_at: null,
            place_id: "lieu-1",
            review_status: "linked",
            facts: {},
          }],
          count: 2,
          error: null,
        };
      }),
    },
  };
});

describe("Recherche et rapprochement", () => {
  it("affiche tous les types et états quand un lien cible une source", async () => {
    render(<MemoryRouter initialEntries={["/recherche?source=corpus_recette"]}><ResearchQueue /></MemoryRouter>);

    expect(await screen.findByText("Adresse à examiner")).toBeInTheDocument();
    expect(screen.getByLabelText("Type")).toHaveValue("all");
    expect(screen.getByLabelText("État")).toHaveValue("all");
    expect(screen.getByText("2 références")).toBeInTheDocument();
  });

  it("adapte les filtres à un import choisi dans la liste récente", async () => {
    render(<MemoryRouter><ResearchQueue /></MemoryRouter>);
    expect(await screen.findByText("corpus recette")).toBeInTheDocument();
    expect(screen.getByLabelText("Type")).toHaveValue("place");

    fireEvent.change(screen.getByLabelText("Imports récents"), { target: { value: "corpus_recette" } });

    expect(await screen.findByText("Adresse à examiner")).toBeInTheDocument();
    expect(screen.getByLabelText("Source exacte")).toHaveValue("corpus_recette");
    expect(screen.getByLabelText("État")).toHaveValue("all");
  });
});
