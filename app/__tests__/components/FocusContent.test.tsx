import TestRenderer, { act } from "react-test-renderer";
import { FocusContent } from "../../src/components/FocusContent";
import { FicheButton } from "../../src/components/place/FicheButton";
import { ThemeProvider } from "../../src/theme/ThemeProvider";
import { useFeatureFlagsStore } from "../../src/store/feature-flags";
import { SEED_PLACES } from "../../src/data/seed/places";

const mockPush = jest.fn();
jest.mock("expo-router", () => ({ useRouter: () => ({ push: mockPush }) }));
jest.mock("react-i18next", () => ({ useTranslation: () => ({ t: (key: string) => key }) }));
jest.mock("../../src/lib/content-sync", () => ({ useContentRevision: () => 0 }));
jest.mock("../../src/lib/data-source", () => ({ listExploreCollections: async () => [] }));
jest.mock("../../src/lib/service-speed", () => ({
  listServiceSpeed: async () => ({ p1: { minutes: 21, samples: 3 }, p2: { minutes: 12, samples: 5 } }),
}));
jest.mock("../../src/lib/place-ambiances", () => ({ usePlaceAmbiances: () => ({}) }));

const seed = SEED_PLACES[0]!;
const allDay = [{ open: "00:00", close: "12:00" }, { open: "12:00", close: "00:00" }];
const hours = { mon: allDay, tue: allDay, wed: allDay, thu: allDay, fri: allDay, sat: allDay, sun: allDay };
const ranked = [1, 2, 3, 4].map(i => ({
  place: { ...seed, id: "p" + i, name: "Lieu " + i, hours },
  adn: seed.adn, raw_score: 0.7, match_score: 80, distance_km: 5 - i,
}));
const open = jest.fn();
const screen = (hasGps: boolean) =>
  <ThemeProvider><FocusContent ranked={ranked} active hasGps={hasGps} onOpen={open} /></ThemeProvider>;
let tree: TestRenderer.ReactTestRenderer;
const button = (key: string) => tree.root.findAllByType(FicheButton).filter(node => node.props.label === key);
const press = (testID: string) => act(() => tree.root.findByProps({ testID }).props.onPress());
const flag = (key: string, value: boolean) =>
  act(() => useFeatureFlagsStore.getState().setLocalOverride(key, value));

beforeEach(async () => {
  jest.clearAllMocks();
  useFeatureFlagsStore.setState({ flags: { "mode-crew": false, "beta-social": true } });
  await act(async () => { tree = TestRenderer.create(screen(true)); });
});
afterEach(() => {
  act(() => tree.unmount());
  useFeatureFlagsStore.getState().reset();
});

it("garde le volet Pro ouvert pendant la bascule du vote sans changer l’ordre des hooks", () => {
  // Le vrai store Zustand déclenche les rendus. Ne pas simuler useFlag par une simple lecture.
  press("focus-pro");
  const plan = () => button("betaHome.focus.plan");
  expect(plan()).toHaveLength(0);
  flag("mode-crew", true);
  expect(plan()).toHaveLength(1);
  act(() => plan()[0]!.props.onPress());
  expect(mockPush).toHaveBeenCalledWith("/bande/decider");
  flag("mode-crew", false);
  expect(plan()).toHaveLength(0);
  flag("beta-social", false);
  flag("mode-crew", true);
  expect(plan()).toHaveLength(0);
  flag("beta-social", true);
  expect(plan()).toHaveLength(1);
  act(() => button("betaHome.focus.advanced")[0]!.props.onPress());
  act(() => button("betaHome.focus.saved")[0]!.props.onPress());
  expect(mockPush.mock.calls).toEqual([["/bande/decider"], ["/search"], ["/saved"]]);
  for (const b of tree.root.findAllByType(FicheButton)) expect(typeof b.props.icon).not.toBe("string");
});

it("limite les suggestions à trois, garde un repli sans GPS et trie les temps mesurés", () => {
  const results = () => button("home.card_open");
  expect(results()).toHaveLength(3);
  press("focus-order-near");
  act(() => results()[0]!.props.onPress());
  expect(open).toHaveBeenLastCalledWith(ranked[3]);
  act(() => tree.update(screen(false)));
  expect(tree.root.findByProps({ testID: "focus-order-near" }).props.disabled).toBe(true);
  act(() => results()[0]!.props.onPress());
  expect(open).toHaveBeenLastCalledWith(ranked[0]);
  press("focus-context-date");
  expect(JSON.stringify(tree.toJSON())).toContain("betaHome.focus.fallback");
  press("focus-order-service");
  expect(results()).toHaveLength(0);
  expect(JSON.stringify(tree.toJSON())).toContain("betaHome.focus.no_measure");
  press("focus-context-eat");
  expect(results()).toHaveLength(2);
  act(() => results()[0]!.props.onPress());
  expect(open).toHaveBeenLastCalledWith(ranked[1]);
});
