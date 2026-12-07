import React from "react";
// @ts-ignore — react-test-renderer ships JS only.
import TestRenderer from "react-test-renderer";
import { resetPlacesInventory, usePlaces } from "../use-places";
import { listPlaces, type PlaceWithAdn } from "../data-source";

jest.mock("../data-source", () => ({ listPlaces: jest.fn() }));
const read = listPlaces as jest.MockedFunction<typeof listPlaces>;
let state!: ReturnType<typeof usePlaces>;
let other!: ReturnType<typeof usePlaces>;
function Probe() { state = usePlaces(); return null; }
function Other() { other = usePlaces(); return null; }
function pending<T>() {
  let resolve!: (v: T) => void;
  const promise = new Promise<T>((yes) => { resolve = yes; });
  return { promise, resolve };
}
const places = [{ id: "place-1", name: "Spot" }] as PlaceWithAdn[];
beforeEach(() => { jest.resetAllMocks(); resetPlacesInventory(); });

it("shares one read between every screen that needs the inventory", async () => {
  const first = pending<PlaceWithAdn[]>();
  read.mockReturnValueOnce(first.promise);
  let tree!: ReturnType<typeof TestRenderer.create>;
  await TestRenderer.act(async () => { tree = TestRenderer.create(<><Probe /><Other /></>); });
  expect(state).toMatchObject({ loading: true, failed: false });
  await TestRenderer.act(async () => { first.resolve(places); });
  expect(read).toHaveBeenCalledTimes(1);
  expect(state.places).toEqual(places);
  expect(other.places).toEqual(places);
  TestRenderer.act(() => tree.unmount());
});

it("keeps readable places quietly when a refresh fails, then refreshes on retry", async () => {
  read.mockResolvedValueOnce(places)
    .mockRejectedValueOnce(new Error("offline")).mockRejectedValueOnce(new Error("offline"))
    .mockResolvedValueOnce([...places, { id: "place-2", name: "Autre" } as PlaceWithAdn]);
  let tree!: ReturnType<typeof TestRenderer.create>;
  await TestRenderer.act(async () => { tree = TestRenderer.create(<Probe />); });
  expect(state.places).toEqual(places);
  await TestRenderer.act(async () => { await state.reload(); });
  expect(state).toMatchObject({ places, failed: false, loading: false, refreshing: false });
  await TestRenderer.act(async () => { await state.reload(); });
  expect(state.places).toHaveLength(2);
  TestRenderer.act(() => tree.unmount());
});

it("tries twice before showing a first-read error instead of an empty success", async () => {
  read.mockRejectedValue(new Error("unavailable"));
  let tree!: ReturnType<typeof TestRenderer.create>;
  await TestRenderer.act(async () => { tree = TestRenderer.create(<Probe />); });
  expect(read).toHaveBeenCalledTimes(2);
  expect(state).toMatchObject({ places: [], failed: true, loading: false });
  TestRenderer.act(() => tree.unmount());
});

it("recovers silently when the second attempt succeeds", async () => {
  read.mockRejectedValueOnce(new Error("timeout")).mockResolvedValueOnce(places);
  let tree!: ReturnType<typeof TestRenderer.create>;
  await TestRenderer.act(async () => { tree = TestRenderer.create(<Probe />); });
  expect(state).toMatchObject({ places, failed: false, loading: false });
  TestRenderer.act(() => tree.unmount());
});
