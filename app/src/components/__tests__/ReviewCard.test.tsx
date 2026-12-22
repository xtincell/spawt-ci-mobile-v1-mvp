// 0116 — marque équipe et titre affiché de l'auteur sur la carte d'avis.

// eslint-disable-next-line @typescript-eslint/ban-ts-comment
// @ts-ignore — react-test-renderer ships JS only
import TestRenderer from "react-test-renderer";
import { Text } from "react-native";

jest.mock("react-i18next", () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));
jest.mock("@react-native-async-storage/async-storage", () =>
  require("@react-native-async-storage/async-storage/jest/async-storage-mock"),
);

import { ThemeProvider, useTheme } from "../../theme/ThemeProvider";
import { ReviewCard } from "../ReviewCard";
import type { PlaceReview } from "../../lib/data-source";

const base: PlaceReview = {
  id: "r1",
  spawter_id: "s1",
  spawter_display_name: "Alexandre",
  spawter_stage: "touriste",
  spawter_avatar_url: null,
  note_etoiles: 4,
  texte_avis: null,
  photos: [],
  created_at: "2026-03-08T12:00:00Z",
  is_seed: true,
};

function Card({ review }: { review: PlaceReview }) {
  const theme = useTheme();
  return <ReviewCard review={review} theme={theme} />;
}

function texts(review: PlaceReview): string[] {
  let renderer: ReturnType<typeof TestRenderer.create> | undefined;
  TestRenderer.act(() => {
    renderer = TestRenderer.create(
      <ThemeProvider>
        <Card review={review} />
      </ThemeProvider>,
    );
  });
  return renderer!.root
    .findAllByType(Text)
    .map((node: { props: { children?: unknown } }) => node.props.children)
    .filter((c: unknown): c is string => typeof c === "string");
}

describe("ReviewCard — auteur", () => {
  it("montre la marque équipe et le titre choisi devant le stade", () => {
    const shown = texts({ ...base, spawter_is_team: true, spawter_title_key: "title.archetype.braise" });
    expect(shown).toContain("review.team_badge");
    expect(shown.some((line) => line.startsWith("title.archetype.braise · "))).toBe(true);
  });

  it("n'ajoute rien pour un auteur hors équipe sans titre affiché", () => {
    const shown = texts(base);
    expect(shown).not.toContain("review.team_badge");
    expect(shown.some((line) => line.includes("title.archetype"))).toBe(false);
  });
});
