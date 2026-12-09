import type { ReactNode } from "react";
import TestRenderer, { act } from "react-test-renderer";
import { AppState, Linking, Platform } from "react-native";

const mockReplace = jest.fn();
const mockStack = { canGoBack: jest.fn(() => true), goBack: jest.fn() };
let mockParams: Record<string, string> = {};
jest.mock("expo", () => {
  const expo = jest.requireActual("expo");
  return { ...expo, requireOptionalNativeModule: (name: string) => name === "SpawtMapCapabilities" ? { canRenderAsync: () => Promise.resolve(true) } : expo.requireOptionalNativeModule(name) };
});
jest.mock("expo-router", () => ({
  useRouter: () => ({ push: jest.fn(), replace: mockReplace }),
  useLocalSearchParams: () => mockParams,
  useNavigation: () => ({ getParent: () => mockStack }),
  useFocusEffect: (fn: () => void | (() => void)) => require("react").useEffect(fn, [fn]),
}));
jest.mock("react-native-safe-area-context", () => ({
  SafeAreaView: ({ children, testID }: { children: ReactNode; testID?: string }) => {
    const { View } = jest.requireActual("react-native");
    return <View testID={testID}>{children}</View>;
  },
}));
jest.mock("react-i18next", () => ({ useTranslation: () => ({ t: (key: string) => key }) }));
let mockFlag = true;
jest.mock("../../src/store/feature-flags", () => ({ useFlag: () => mockFlag }));
jest.mock("../../src/components/SpotsMap", () => ({ SpotsMap: () => require("react").createElement("SpotsMap") }));
const mockLeCha = {
  id: "le-cha", name: "Le Cha", cover_photo_url: "https://photos.example.test/le-cha.jpg",
  location: { lat: 5.2875504, lng: -3.9800921, descriptive_address: "Rue Paul Langevin", neighborhood: "Zone 4", city: "Abidjan" },
};
jest.mock("../../src/lib/data-source", () => ({ getPlace: jest.fn(() => Promise.resolve(mockLeCha)) }));
jest.mock("../../src/lib/place-preview", () => ({ peekPlace: () => null }));
let mockPosition = { lat: 5.3, lng: -3.99, source: "gps" as "gps" | "fallback" };
jest.mock("../../src/lib/use-spawter-position", () => ({ useSpawterPosition: () => mockPosition }));
const mockFetchRoute = jest.fn();
jest.mock("../../src/lib/place-freshness", () => ({ fetchRoute: (...a: unknown[]) => mockFetchRoute(...a) }));
jest.mock("@maplibre/maplibre-react-native", () => ({ Map: "Map", Camera: "Camera", GeoJSONSource: "GeoJSONSource", Layer: "Layer" }));
const mockLocation = {
  getForegroundPermissionsAsync: jest.fn(() => Promise.resolve({ status: "undetermined", canAskAgain: true })),
  requestForegroundPermissionsAsync: jest.fn(() => Promise.resolve({ status: "granted", canAskAgain: true })),
  getCurrentPositionAsync: jest.fn(() => Promise.resolve({ coords: { latitude: 5.31, longitude: -3.995 } })),
  Accuracy: { Balanced: 3 },
};
jest.mock("expo-location", () => mockLocation);

import CarteScreen from "../../app/(tabs)/carte";

let tree: TestRenderer.ReactTestRenderer;
const screen = async () => {
  await act(async () => { tree = TestRenderer.create(<CarteScreen />); });
  await act(async () => { await Promise.resolve(); });
};
const ids = () => tree.root.findAll((n) => typeof n.type === "string" && typeof n.props.testID === "string").map((n) => n.props.testID as string);
const press = async (testID: string) => {
  const node = tree.root.findAll((n) => typeof n.type !== "string" && n.props.testID === testID && typeof n.props.onPress === "function")[0]!;
  await act(async () => { node.props.onPress(); await Promise.resolve(); });
};
const loadStyle = () => act(() => tree.root.findByType("Map" as never).props.onDidFinishLoadingStyle());
const sources = () => tree.root.findAllByType("GeoJSONSource" as never);

beforeEach(() => {
  jest.clearAllMocks();
  Platform.OS = "android";
  AppState.currentState = "active";
  jest.spyOn(AppState, "addEventListener").mockReturnValue({ remove: jest.fn() } as never);
  mockParams = { lieu: "le-cha", mode: "itineraire" };
  mockFlag = true;
  mockPosition = { lat: 5.3, lng: -3.99, source: "gps" };
  mockFetchRoute.mockResolvedValue(null);
  mockStack.canGoBack.mockReturnValue(true);
});
afterEach(() => { act(() => tree?.unmount()); jest.restoreAllMocks(); });

it("drapeau éteint : la Carte de la 63, même avec le mode itinéraire", async () => {
  mockFlag = false;
  await screen();
  expect(tree.root.findAllByType("SpotsMap" as never)).toHaveLength(1);
  expect(ids()).not.toContain("fiche-itineraire-ecran");
});

it("drapeau allumé, sans le mode itinéraire : la Carte de la 63", async () => {
  mockParams = { lieu: "le-cha" };
  await screen();
  expect(tree.root.findAllByType("SpotsMap" as never)).toHaveLength(1);
});

it("ta position et le lieu cadrés, la durée de la fiche, et le tracé du service d'itinéraire", async () => {
  mockFetchRoute.mockResolvedValue({ coordinates: [[-3.99, 5.3], [-3.985, 5.295], [-3.9800921, 5.2875504]], durationS: 400, distanceM: 2800 });
  await screen();
  expect(ids()).toContain("fiche-itineraire-ecran");
  expect(mockFetchRoute).toHaveBeenCalledWith({ lat: 5.3, lng: -3.99 }, { lat: 5.2875504, lng: -3.9800921 });
  const camera = tree.root.findByType("Camera" as never);
  expect(camera.props.bounds).toEqual([-3.99, 5.2875504, -3.9800921, 5.3]);
  loadStyle();
  const [trace, points] = sources();
  expect(trace!.props.data.geometry.coordinates).toHaveLength(3);
  expect(points!.props.data.features.map((f: { properties: { kind: string } }) => f.properties.kind)).toEqual(["moi", "lieu"]);
  // Même estimation que la case « Trajet » de la fiche : 1,6 km environ, en voiture.
  expect(ids()).toContain("itineraire-duree");
  expect(JSON.stringify(tree.toJSON())).toContain("betaFiche.itinerary.mode_drive");
});

it("sans service d'itinéraire : les deux points, aucun trait inventé", async () => {
  await screen();
  loadStyle();
  const all = sources();
  expect(all).toHaveLength(1);
  expect(all[0]!.props.data.features).toHaveLength(2);
});

it("« Démarrer le trajet » ouvre l'app de cartes ; « Y aller en Yango » essaie l'app, puis sa page", async () => {
  const open = jest.spyOn(Linking, "openURL").mockImplementation((url: string) => url.startsWith("yango://") ? Promise.reject(new Error("no app")) : Promise.resolve(true));
  await screen();
  await press("itineraire-demarrer");
  expect(open).toHaveBeenLastCalledWith("https://www.google.com/maps/dir/?api=1&destination=5.28755,-3.980092&dir_action=navigate");
  await press("itineraire-yango");
  await act(async () => { await Promise.resolve(); await Promise.resolve(); });
  expect(open.mock.calls.map((c) => c[0])).toEqual(expect.arrayContaining([
    "yango://route?start-lat=5.3&start-lon=-3.99&end-lat=5.28755&end-lon=-3.980092",
    "market://details?id=com.yandex.yango",
  ]));
});

it("sans position : la feuille le dit, propose de la partager, et ne trace rien", async () => {
  mockPosition = { lat: 5.3364, lng: -4.0267, source: "fallback" };
  await screen();
  expect(ids()).toContain("itineraire-sans-position");
  expect(ids()).not.toContain("itineraire-duree");
  expect(mockFetchRoute).not.toHaveBeenCalled();
  expect(tree.root.findByType("Camera" as never).props.center).toEqual([-3.9800921, 5.2875504]);
  await press("itineraire-partager");
  await act(async () => { await Promise.resolve(); await Promise.resolve(); });
  expect(mockLocation.requestForegroundPermissionsAsync).toHaveBeenCalled();
  expect(ids()).toContain("itineraire-duree");
  expect(mockFetchRoute).toHaveBeenCalledWith({ lat: 5.31, lng: -3.995 }, { lat: 5.2875504, lng: -3.9800921 });
});

it("retour = la fiche : on retire l'onglet Carte poussé au-dessus d'elle", async () => {
  await screen();
  await press("itineraire-retour");
  expect(mockStack.goBack).toHaveBeenCalledTimes(1);
  mockStack.canGoBack.mockReturnValue(false);
  await press("itineraire-retour");
  expect(mockReplace).toHaveBeenCalledWith({ pathname: "/place/[id]", params: { id: "le-cha" } });
});
