import { type ReactNode } from "react";
import { Alert } from "react-native";
// @ts-ignore — react-test-renderer ships JS only.
import TestRenderer from "react-test-renderer";
import type { PersonalListItem } from "../../src/lib/outings";

const mockPush = jest.fn();
const mockAccount = { spawter: { id: "me", display_name: "A", avatar_url: null }, savedPlaceIds: new Set() };
const mockFlags: Record<string,boolean> = {};
const mockCrew = {
  self: { id: "me" }, session: null as { id: string; status: string; expires_at: string } | null,
  proposals: [] as {session_id: string; place_id: string}[], offline: false,
  start: jest.fn(), refresh: jest.fn(), propose: jest.fn(),
};
const mockPlaces = ["a","b","c"].map(id => ({id, name: "Lieu " + id, location: { neighborhood: "Zone 4" }}));
const mockItems: PersonalListItem[] = [];
const mockDishes = ["1","2"].map(id => ({id, place_id:"a", name:"Plat " + id, place_name:"Lieu a",
  price_xof:1000, observed_on:"2026-12-20", photo_url:null, is_published:true}));
const start = "2026-12-24T12:00:00Z";
const mockHoliday = {status:"ready", events:[{ id:"event", status:"confirmed", place_id:"c", starts_at:start }]};
const holiday = {id:"e", list_id:"list", place_id:null, menu_item_id:null, event_id:"event",
  event_title:"Noël", event_place_id:"c", event_starts_at:start, event_selected_on:"2026-12-24" };
jest.mock("react-native-safe-area-context", () => ({SafeAreaView: ({children}: {children:ReactNode}) => children}));
jest.mock("react-i18next", () => ({ useTranslation: () => ({t:(key:string) => key}) }));
jest.mock("expo-router", () => ({useLocalSearchParams: () => ({list:"list"}), useRouter: () => ({ push:mockPush })}));
jest.mock("../../src/components/OutingActions", () => ({OutingActions: () => null}));
jest.mock("../../src/lib/use-places", () => ({usePlaces: () => ({places:mockPlaces})}));
jest.mock("../../src/lib/use-menu-items", () => ({useMenuItems: () => ({items:mockDishes})}));
jest.mock("../../src/store/feature-flags", () => ({useFlag: (code:string) => mockFlags[code]}));
jest.mock("../../src/store/holiday-events-store", () => ({useHolidayEvents: () => mockHoliday}));
jest.mock("../../src/store/outings-store", () => ({useOutings: () => ({snapshot: {
  lists:[{id:"list", title:"Mes sorties"}], items: mockItems, dishes: mockDishes,
}})}));
jest.mock("../../src/store/spawter-store", () => ({useSpawterStore: Object.assign(
  (select:(s:typeof mockAccount) => unknown) => select(mockAccount), {getState: () => mockAccount})}));
jest.mock("../../src/store/crew-store", () => ({useCrewStore: {getState: () => mockCrew}}));
import SavedScreen from "../../app/saved";

let rendered: ReturnType<typeof TestRenderer.create>;
const render = async () => TestRenderer.act(async () => { rendered = TestRenderer.create(<SavedScreen />); });
const button = () => rendered.root.findAllByProps({testID:"saved-vote"})[0];
const vote = async (twice=false) => TestRenderer.act(async () => {
  const press = button()!.props.onPress;
  press(); if (twice) press();
});
const add = async ({id}:{id:string}) => {
  mockCrew.proposals.push({session_id:"session", place_id:id});
  return "ok";
};
beforeEach(() => {
  jest.clearAllMocks();
  jest.spyOn(Alert,"alert").mockImplementation(() => {});
  jest.spyOn(Date,"now").mockReturnValue(Date.parse("2026-12-19T10:00:00Z"));
  mockFlags["mode-crew"] = mockFlags["beta-social"] = true;
  mockAccount.spawter.id = "me";
  mockHoliday.status = "ready"; mockHoliday.events[0]!.status = "confirmed";
  mockCrew.session = null; mockCrew.proposals = []; mockCrew.offline = false;
  mockCrew.start.mockImplementation(async () => {
    mockCrew.session = {id:"session", status:"open", expires_at:"2099-01-01T00:00:00Z"};
    return {session_id:"session"};
  });
  mockCrew.propose.mockImplementation(add);
  mockCrew.refresh.mockResolvedValue(undefined);
  mockItems.splice(0, mockItems.length, ...mockDishes.map(d => ({id:d.id,list_id:"list",menu_item_id:d.id,place_id:null})));
});
afterEach(() => { TestRenderer.act(()=>rendered?.unmount()); jest.restoreAllMocks(); });

it.each(["mode-crew","beta-social"])("le vote disparaît quand %s est coupé, sans masquer la liste", async key => {
  mockFlags[key] = false;
  await render();
  expect(button()).toBeUndefined();
  expect(JSON.stringify(rendered.toJSON())).toContain("outings.share");
});
it("deux plats du même lieu et une sortie annulée donnent une seule proposition, même après un double toucher", async () => {
  mockItems.push(holiday); mockHoliday.events[0]!.status = "cancelled";
  await render(); await vote(true);
  expect(mockCrew.start).toHaveBeenCalledTimes(1);
  expect(mockCrew.propose.mock.calls).toEqual([[{id:"a", name:"Lieu a", neighborhood:"Zone 4"}]]);
  expect(mockPush).toHaveBeenCalledWith("/crew/session");
});
it("une sortie confirmée transmet son lieu seul", async () => {
  mockItems.splice(0,mockItems.length,holiday);
  await render(); await vote();
  expect(mockCrew.propose.mock.calls).toEqual([[{id:"c",name:"Lieu c",neighborhood:"Zone 4"}]]);
});
it.each(["cancelled","tentative","sold_out","offline","past","moved"])("sortie non éligible (%s) sans vote", async state => {
  mockItems.splice(0,mockItems.length,{...holiday});
  if (state==="offline") mockHoliday.status = "offline";
  else if (state==="past") jest.spyOn(Date,"now").mockReturnValue(Date.parse("2026-12-26T10:00:00Z"));
  else if (state==="moved") mockItems[0]!.event_selected_on = "2026-12-25";
  else mockHoliday.events[0]!.status = state;
  await render();
  expect(button()).toBeUndefined();
  expect(mockCrew.start).not.toHaveBeenCalled();
});
it("ne lance pas une liste tronquée quand une adresse manque au catalogue", async () => {
  mockItems.push({id:"x",list_id:"list",place_id:"absent",menu_item_id:null});
  await render();
  expect(button()).toBeUndefined();
  expect(JSON.stringify(rendered.toJSON())).toContain("betaSocial.decider.incomplete");
});
it("reprend le même vote après un deuxième ajout refusé sans dupliquer le premier lieu", async () => {
  mockItems.push({id:"x",list_id:"list",place_id:"b",menu_item_id:null});
  mockCrew.propose.mockImplementationOnce(add).mockResolvedValueOnce("error");
  await render(); await vote();
  expect(mockPush).not.toHaveBeenCalled();
  expect(Alert.alert).toHaveBeenCalledWith("betaSocial.decider.missing");
  await vote();
  expect(mockCrew.start).toHaveBeenCalledTimes(1);
  expect(mockCrew.propose.mock.calls.map(([p])=>p.id)).toEqual(["a","b","b"]);
  expect(mockPush).toHaveBeenCalledWith("/crew/session");
});
it("relit les propositions avant navigation, même en cas d'accusé positif", async () => {
  mockCrew.propose.mockResolvedValueOnce("ok");
  await render(); await vote();
  expect(mockPush).not.toHaveBeenCalled();
  expect(Alert.alert).toHaveBeenCalledWith("betaSocial.decider.incomplete");
});
it("ne continue pas si le compte change en cours de vote", async () => {
  mockCrew.refresh.mockImplementationOnce(async () => {mockAccount.spawter.id = "other";});
  await render(); await vote();
  expect(mockPush).not.toHaveBeenCalled();
});
