// Bandeau du SPAWT Wrapped (refait le 07/12/2026) : il raconte l'année de la personne, se ferme
// sur l'accueil, et reste dans le Palais (variante sans fermeture).

// @ts-ignore — react-test-renderer ships JS only.
import TestRenderer from "react-test-renderer";

jest.mock("react-i18next", () => ({
  useTranslation: () => ({ t: (key: string, o?: { count?: number }) => (o?.count !== undefined ? `${key}:${o.count}` : key) }),
}));

import { ThemeProvider } from "../../../theme/ThemeProvider";
import { WrappedBanner } from "../WrappedBanner";

type Node = { props: Record<string, unknown> };
type Tree = { root: { findAll: (p: (n: Node) => boolean) => Node[] }; toJSON: () => unknown; unmount: () => void };
/** Les textes rendus, dans l'ordre (feuilles de l'arbre). */
function texts(tree: Tree): string[] {
  const out: string[] = [];
  const walk = (n: unknown) => {
    if (typeof n === "string") out.push(n);
    else if (Array.isArray(n)) n.forEach(walk);
    else if (n && typeof n === "object" && "children" in n) walk((n as { children: unknown }).children);
  };
  walk(tree.toJSON());
  return out;
}

function render(el: React.ReactElement): Tree {
  let tree!: Tree;
  TestRenderer.act(() => { tree = TestRenderer.create(<ThemeProvider>{el}</ThemeProvider>) as unknown as Tree; });
  return tree;
}

it("tells the year in numbers and closes from the home page", () => {
  const onClose = jest.fn();
  const tree = render(<WrappedBanner year={2026} tables={12} places={7} onPress={jest.fn()} onClose={onClose} />);
  const shown = texts(tree);
  expect(shown).toContain("12");
  expect(shown).toContain("wrapped.banner_tables:12");
  expect(shown).toContain("wrapped.banner_places:7");
  expect(shown).toContain("wrapped.banner_cta");
  const close = tree.root.findAll((n) => n.props.testID === "wrapped-banner-close")[0];
  TestRenderer.act(() => { (close!.props.onPress as () => void)(); });
  expect(onClose).toHaveBeenCalledTimes(1);
  tree.unmount();
});

it("stays in the Palais without a close button, as an invitation when the year is empty", () => {
  const tree = render(<WrappedBanner testID="palais-wrapped" flush year={2026} tables={0} places={0} onPress={jest.fn()} />);
  const shown = texts(tree);
  expect(tree.root.findAll((n) => n.props.testID === "palais-wrapped-close")).toHaveLength(0);
  expect(shown).toContain("wrapped.banner_empty_title");
  expect(shown).not.toContain("0");
  tree.unmount();
});
