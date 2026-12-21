import TestRenderer from "react-test-renderer";
import TabsLayout from "../../app/(tabs)/_layout";

const mockSession = { hydrating: true, spawter: null as { id: string } | null };
jest.mock("../../src/store/spawter-store", () => ({
  useSpawterStore: (select: (state: typeof mockSession) => unknown) => select(mockSession),
}));
jest.mock("../../src/store/guet-active", () => ({ useGuetActiveZone: () => null }));
jest.mock("../../src/components/GuetIndicator", () => ({ GuetIndicator: () => null }));
jest.mock("../../src/components/primitives/TabBar", () => ({ TabBar: () => null }));
const mockMountTabs = jest.fn(() => null);
jest.mock("expo-router", () => ({
  Tabs: Object.assign(() => mockMountTabs(), { Screen: () => null }),
}));

it("ne monte pas les onglets tant que la session n’est pas restaurée et après déconnexion", () => {
  let rendered!: TestRenderer.ReactTestRenderer;
  TestRenderer.act(() => { rendered = TestRenderer.create(<TabsLayout />); });
  mockSession.hydrating = false;
  TestRenderer.act(() => rendered.update(<TabsLayout />));
  expect(mockMountTabs).not.toHaveBeenCalled();
  mockSession.spawter = { id: "spawter" };
  TestRenderer.act(() => rendered.update(<TabsLayout />));
  expect(mockMountTabs).toHaveBeenCalled();
  mockSession.spawter = null;
  TestRenderer.act(() => rendered.update(<TabsLayout />));
  expect(rendered.toJSON()).toBeNull();
  TestRenderer.act(() => rendered.unmount());
});
