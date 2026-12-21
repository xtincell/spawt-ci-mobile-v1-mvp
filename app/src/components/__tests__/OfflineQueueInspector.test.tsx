// eslint-disable-next-line @typescript-eslint/ban-ts-comment
// @ts-ignore — react-test-renderer ships JS only.
import TestRenderer from "react-test-renderer";
import { Text } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { OfflineQueueInspector } from "../OfflineQueueInspector";

const mockT = (key: string) => key;
jest.mock("react-i18next", () => ({ useTranslation: () => ({ t: mockT }) }));

it("en bêta, distingue visites, avis et préférences sans références internes", async () => {
  const dev = __DEV__;
  const key = "spawt:offline:queue";
  try {
    Reflect.set(globalThis, "__DEV__", false);
    const common = { enqueued_at: "2026-12-18T10:05:00Z", attempts: 2, last_attempt_at: null };
    await AsyncStorage.setItem(key, JSON.stringify([
      { ...common, kind: "spawt_insert", row: { id: "fixture-visit", place_id: "fixture-place" } },
      { ...common, kind: "spawt_update", row_id: "fixture-visit", patch: {} },
      { ...common, kind: "palais_upsert", row: { spawter_id: "fixture-owner" } },
    ]));
    let rendered!: TestRenderer.ReactTestRenderer;
    await TestRenderer.act(async () => {
      rendered = TestRenderer.create(<OfflineQueueInspector visible onClose={() => undefined} />);
    });
    const view = JSON.stringify(rendered.root.findAllByType(Text).map(node => node.props.children));
    expect(view).toContain("offline_queue.visit");
    expect(view).toContain("offline_queue.change");
    expect(view).toContain("offline_queue.preferences");
    expect(view).not.toMatch(/attempts|fixture-|2026-12-18T/);
    await TestRenderer.act(async () => rendered.unmount());
  } finally {
    Reflect.set(globalThis, "__DEV__", dev);
    await AsyncStorage.removeItem(key);
  }
});

it("une file illisible affiche l'échec, jamais Tout est synchronisé, et permet une nouvelle lecture", async () => {
  await AsyncStorage.setItem("spawt:offline:queue", "{interrompu");
  let rendered: { toJSON: () => unknown; root: { findAllByProps: (props: Record<string, unknown>) => Array<{ props: Record<string, unknown> }> }; unmount: () => void };
  await TestRenderer.act(async () => {
    rendered = TestRenderer.create(<OfflineQueueInspector visible onClose={() => undefined} />);
  });
  const view = JSON.stringify(rendered!.toJSON());
  expect(view).toContain("offline_queue.error");
  expect(view).not.toContain("offline_queue.empty");
  const sync = rendered!.root.findAllByProps({ accessibilityLabel: "offline_queue.sync_now" });
  expect(sync.length).toBeGreaterThan(0);
  expect(sync[0]!.props.disabled).toBe(false);
  expect(await AsyncStorage.getItem("spawt:offline:queue")).toBe("{interrompu");
  await TestRenderer.act(async () => rendered!.unmount());
});
