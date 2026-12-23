import { Animated, StyleSheet } from "react-native";
import TestRenderer, { act } from "react-test-renderer";
import { ProgressFill } from "../../src/components/progression/ProgressFill";

let mockReduced = false;
jest.mock("../../src/motion", () => ({ useReducedMotion: () => mockReduced }));

const fill = (ratio: number) => <ProgressFill ratio={ratio} color="#172F29" testID="budget" />;

describe("Jauges des vacances et de la progression", () => {
  let ui: TestRenderer.ReactTestRenderer;
  const ratio = () => {
    const node = ui.root.findByType(Animated.View);
    return StyleSheet.flatten(node.props.style).transform[0].scaleX;
  };
  afterEach(() => {
    act(() => ui?.unmount());
    mockReduced = false;
    jest.restoreAllMocks();
  });

  it("affiche la valeur finale sans mouvement, bornée à la largeur disponible", () => {
    mockReduced = true;
    const timing = jest.spyOn(Animated, "timing");
    act(() => { ui = TestRenderer.create(fill(0.35)); });
    expect(ratio()).toBe(0.35);
    act(() => ui.update(fill(1.45)));
    expect(ratio()).toBe(1);
    act(() => ui.update(fill(-0.5)));
    expect(ratio()).toBe(0);
    expect(timing).not.toHaveBeenCalled();
  });

  it("interrompt le remplissage dès que la cible ou la préférence change", () => {
    const stop = jest.fn();
    const timing = jest.spyOn(Animated, "timing").mockImplementation(() => ({
      start: jest.fn(), stop, reset: jest.fn(),
    }));
    act(() => { ui = TestRenderer.create(fill(0.4)); });
    expect(timing).toHaveBeenLastCalledWith(expect.anything(), expect.objectContaining({
      toValue: 0.4, useNativeDriver: true, isInteraction: false,
    }));
    act(() => ui.update(fill(0.7)));
    expect(stop).toHaveBeenCalledTimes(1);
    mockReduced = true;
    act(() => ui.update(fill(0.7)));
    expect(stop).toHaveBeenCalledTimes(2);
    expect(timing).toHaveBeenCalledTimes(2);
    expect(ratio()).toBe(0.7);
  });
});
