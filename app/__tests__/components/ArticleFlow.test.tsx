import React from "react";
// @ts-ignore react-test-renderer est fourni sans déclarations dans ce projet
import TestRenderer from "react-test-renderer";
import { ThemeProvider } from "../../src/theme/ThemeProvider";
import { Announcements } from "../../src/components/Announcements";
const mockPush = jest.fn();
jest.mock("expo-router", () => ({ useRouter: () => ({ push: mockPush }) }));
jest.mock("react-i18next", () => ({ useTranslation: () => ({ t: (s: string) => s }) }));
jest.mock("../../src/components/DataLoadNotice", () => ({ DataLoadNotice: () => null }));
jest.mock("../../src/lib/content-sync", () => ({ useContentRevision: () => 0 }));
jest.mock("../../src/lib/announcements", () => ({
  listAnnouncements: async () => [{ id: "a", kind: "news", title: "Titre", body: "Corps", deep_link: "/actualites/a" }],
}));
it("ouvre le détail depuis le fil et ne propose plus de réouvrir le même article", async () => {
  const view = (id?: string) => <ThemeProvider><Announcements {...(id ? { id } : {})} /></ThemeProvider>;
  let tree!: ReturnType<typeof TestRenderer.create>;
  await TestRenderer.act(async () => { tree = TestRenderer.create(view()); });
  tree.root.findByProps({ testID: "article-open-a" }).props.onPress();
  expect(mockPush).toHaveBeenCalledWith("/actualites/a");
  await TestRenderer.act(async () => { tree.update(view("a")); });
  expect(tree.root.findByProps({ testID: "article-title-a" }).props.children).toBe("Titre");
  expect(tree.root.findAllByProps({ accessibilityRole: "button" })).toHaveLength(0);
  await TestRenderer.act(async () => tree.unmount());
});
