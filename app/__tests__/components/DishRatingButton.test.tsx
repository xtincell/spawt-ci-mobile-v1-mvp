import React, { type ReactNode } from "react";
// @ts-ignore -- react-test-renderer has no TypeScript declarations here.
import TestRenderer from "react-test-renderer";
import { DishRatingButton } from "../../src/components/DishRatingButton";
import { readMenuItemRating, writeMenuItemRating } from "../../src/lib/menu-item-ratings";

jest.mock("../../src/lib/menu-item-ratings", () => ({ readMenuItemRating: jest.fn(), writeMenuItemRating: jest.fn() }));
jest.mock("react-native-safe-area-context", () => ({SafeAreaView: ({children}:{children:ReactNode}) => children}));
jest.mock("react-i18next", () => ({ useTranslation: () => ({t:(key:string) => key}) }));
const mockPush = jest.fn();
jest.mock("expo-router", () => ({ useRouter: () => ({push:mockPush}) }));
const dishId = "00000000-0000-0000-0000-000000000001";
const visit = { place_id: "p", spawter_id: "a", checked_in_at: "2026-12-18", check_in_type: "manual", is_seed: false,
  is_cancelled: false, consumed_products: [{id: dishId, name: "Eggs"}] };
const mockState = { spawter: {id:"a"}, spawts: [visit] };
jest.mock("../../src/store/spawter-store", () => ({
  useSpawterStore: Object.assign((fn:(s:typeof mockState)=>unknown) => fn(mockState), {getState:()=>mockState}),
}));
const read=jest.mocked(readMenuItemRating);
const write=jest.mocked(writeMenuItemRating);
let mounted: ReturnType<typeof TestRenderer.create>;
const press = async (id:string) => {
  const button=mounted.root.findAllByProps({testID:id}).find((node:{props:{onPress?:unknown}}) => typeof node.props.onPress === "function");
  if (!button) throw new Error("Missing control: " + id);
  await TestRenderer.act(async () => { await button.props.onPress(); });
};
beforeEach(() => {
  jest.clearAllMocks(); read.mockResolvedValue(null); write.mockResolvedValue(undefined); mockState.spawts=[visit];
});
afterEach(() => {TestRenderer.act(()=>mounted.unmount());});
async function open(published = true) {
  await TestRenderer.act(async () => { mounted=TestRenderer.create(<DishRatingButton owner="a" placeId="p" dishId={dishId} name="Eggs" published={published} />); });
  await press("dish-rating-"+dishId);
}
test("la note privée est créée, modifiée et retirée après confirmation", async () => {
  read.mockResolvedValueOnce(null).mockResolvedValueOnce(4).mockResolvedValueOnce(2);
  await open();
  expect(write).not.toHaveBeenCalled();
  await press("dish-score-4");
  expect(write).not.toHaveBeenCalled();
  await press("dish-rating-save");
  await press("dish-rating-"+dishId); await press("dish-score-2"); await press("dish-rating-save");
  await press("dish-rating-"+dishId); await press("dish-rating-clear");
  expect(write).toHaveBeenCalledTimes(2);
  await press("dish-rating-confirm");
  expect(write.mock.calls).toEqual([["a",dishId,4],["a",dishId,2],["a",dishId,null]]);
});
test.each([
  { ...visit, place_id: "autre" }, { ...visit, spawter_id: "autre" }, { ...visit, is_cancelled:true },
  { ...visit, consumed_products:[] }, { ...visit, consumed_products:[{id:null,name:"Eggs"}] },
])("pas de note sans la bonne dégustation %#", async row => {
  mockState.spawts=[row as typeof visit];
  await open();
  expect(mounted.root.findAllByProps({testID:"dish-score-4"})).toHaveLength(0);
  await press("dish-rating-taste");
  expect(mockPush).toHaveBeenCalledWith({pathname:"/degustation",params:{placeId:"p"}});
  expect(write).not.toHaveBeenCalled();
});
test("recontrôle le produit au moment d’écrire", async () => {
  await open(); await press("dish-score-4"); mockState.spawts=[]; await press("dish-rating-save");
  expect(write).not.toHaveBeenCalled();
});
test("plat retiré sans spawt, seule la suppression confirmée reste possible", async () => {
  mockState.spawts=[]; read.mockResolvedValueOnce(5); await open(false);
  expect(mounted.root.findAllByProps({testID:"dish-rating-taste"})).toHaveLength(0);
  expect(mounted.root.findAllByProps({testID:"dish-rating-save"})).toHaveLength(0);
  await press("dish-rating-clear"); await press("dish-rating-cancel");
  expect(write).not.toHaveBeenCalled();
  await press("dish-rating-clear"); await press("dish-rating-confirm");
  expect(write).toHaveBeenCalledWith("a",dishId,null);
});
