import React, { type ReactNode } from "react";
// @ts-ignore -- react-test-renderer has no TypeScript declarations here.
import TestRenderer from "react-test-renderer";
import { DishRatingButton } from "../../src/components/DishRatingButton";
import { hasTastedMenuItem, readMenuItemRating, writeMenuItemRating } from "../../src/lib/menu-item-ratings";

jest.mock("../../src/lib/menu-item-ratings", () => ({ hasTastedMenuItem: jest.fn(), readMenuItemRating: jest.fn(), writeMenuItemRating: jest.fn() }));
jest.mock("react-native-safe-area-context", () => ({SafeAreaView: ({children}:{children:ReactNode}) => children}));
jest.mock("react-i18next", () => ({ useTranslation: () => ({t:(key:string) => key}) }));
jest.mock("expo-router", () => ({ useRouter: () => ({push:jest.fn()}) }));
const read=jest.mocked(readMenuItemRating);
const write=jest.mocked(writeMenuItemRating);
const tasted=jest.mocked(hasTastedMenuItem);
beforeEach(() => { read.mockReset(); write.mockReset(); tasted.mockReset().mockResolvedValue(true); });

async function mount(published = true) {
  let mounted!: ReturnType<typeof TestRenderer.create>;
  await TestRenderer.act(async () => { mounted=TestRenderer.create(<DishRatingButton owner="a" placeId="p" dishId="d" name="Eggs" published={published} />); });
  const press = async (id:string) => {
    const button=mounted.root.findAllByProps({testID:id}).find((node:{props:{onPress?:unknown}}) => typeof node.props.onPress === "function");
    if (!button) throw new Error("Missing control: " + id);
    await TestRenderer.act(async () => { await button.props.onPress(); });
  };
  return { press, has: (testID: string) => mounted.root.findAllByProps({testID}).length > 0 };
}

test("opens without assigning a score, and edits or clears only after a deliberate tap", async () => {
  read.mockResolvedValueOnce(null).mockResolvedValueOnce(4).mockResolvedValueOnce(2);
  write.mockResolvedValue(undefined);
  const { press } = await mount();
  await press("dish-rating-d");
  expect(tasted).toHaveBeenCalledWith("a", "p", "d");
  expect(write).not.toHaveBeenCalled();
  await press("dish-score-4");
  expect(write).not.toHaveBeenCalled();
  await press("dish-rating-save");
  await press("dish-rating-d"); await press("dish-score-2"); await press("dish-rating-save");
  await press("dish-rating-d"); await press("dish-rating-clear");
  expect(write.mock.calls).toEqual([["a","d",4],["a","d",2],["a","d",null]]);
});

test.each(["missing", "offline", "unpublished"])("garde l’effacement sans autoriser une note (%s)", async kind => {
  read.mockResolvedValue(4);
  if (kind === "offline") tasted.mockRejectedValue(new Error("offline"));
  else tasted.mockResolvedValue(false);
  const { press, has } = await mount(kind !== "unpublished");
  await press("dish-rating-d");
  if (kind === "unpublished") expect(tasted).not.toHaveBeenCalled();
  expect(has("dish-score-3")).toBe(false);
  expect(has("dish-rating-save")).toBe(false);
  expect(write).not.toHaveBeenCalled();
  await press("dish-rating-clear");
  expect(write.mock.calls).toEqual([["a", "d", null]]);
});

test("un retrait de la dégustation entre lecture et écriture ne laisse pas réessayer une note refusée", async () => {
  read.mockResolvedValue(null);
  write.mockRejectedValueOnce(new Error("product_not_tasted"));
  const { press, has } = await mount();
  await press("dish-rating-d"); await press("dish-score-3"); await press("dish-rating-save");
  expect(has("dish-rating-save")).toBe(false);
});
