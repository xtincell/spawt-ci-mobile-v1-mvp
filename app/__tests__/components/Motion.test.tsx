import TestRenderer, { act } from "react-test-renderer";
import { AccessibilityInfo, Animated, Modal, Text } from "react-native";
import { MotionModal, MotionPressable, MotionView, useMotionPreference, motion } from "../../src/motion";
import { screenTransition } from "../../src/motion/navigation";

function Preference() {
  return <Text>{String(useMotionPreference())}</Text>;
}

describe("Mouvement et navigation", () => {
  let tree: TestRenderer.ReactTestRenderer;
  let change: (value: boolean) => void;
  let resolve: (value: boolean) => void;
  const remove = jest.fn();
  const run = { start: jest.fn(), stop: jest.fn(), reset: jest.fn() };
  beforeEach(() => {
    jest.useFakeTimers();
    jest.spyOn(AccessibilityInfo, "isReduceMotionEnabled").mockReturnValue(new Promise<boolean>(done => { resolve = done; }));
    const system: {
      addEventListener(name: "reduceMotionChanged", handler: (value: boolean) => void): { remove(): void };
    } = AccessibilityInfo;
    jest.spyOn(system, "addEventListener").mockImplementation((_, cb) => {
      change = cb;
      return { remove };
    });
    jest.spyOn(Animated, "timing").mockReturnValue(run);
  });
  afterEach(() => {
    act(() => { tree?.unmount(); });
    jest.restoreAllMocks();
    jest.clearAllMocks();
    jest.useRealTimers();
  });

  it("partage la lecture système et privilégie le changement le plus récent", async () => {
    act(() => { tree = TestRenderer.create(<><Preference /><Preference /></>); });
    expect(AccessibilityInfo.isReduceMotionEnabled).toHaveBeenCalledTimes(1);
    expect(AccessibilityInfo.addEventListener).toHaveBeenCalledTimes(1);
    act(() => change(true));
    await act(async () => { resolve(false); });
    expect(tree.root.findAllByType(Text).map(t => t.props.children)).toEqual(["true", "true"]);
    act(() => tree.unmount());
    expect(remove).toHaveBeenCalledTimes(1);
  });

  it("ne bloque pas le démarrage si Android ne répond pas", () => {
    act(() => { tree = TestRenderer.create(<Preference />); });
    expect(tree.root.findByType(Text).props.children).toBe("null");
    act(() => jest.advanceTimersByTime(500));
    expect(tree.root.findByType(Text).props.children).toBe("true");
    act(() => change(false));
    expect(tree.root.findByType(Text).props.children).toBe("false");
  });

  it("ne rejoue pas une transition sur un simple rendu et interrompt le mouvement à la demande", () => {
    const render = (key: string) => <MotionView replayKey={key} delay={500} preset="pop" />;
    act(() => { tree = TestRenderer.create(render("midi")); });
    act(() => change(false));
    act(() => tree.update(render("midi")));
    expect(run.start).not.toHaveBeenCalled();
    act(() => tree.update(render("soir")));
    expect(run.start).toHaveBeenCalledTimes(1);
    expect(Animated.timing).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({
      duration: motion.pop, delay: motion.maxDelay, isInteraction: false,
    }));
    act(() => change(true));
    expect(run.stop).toHaveBeenCalledTimes(1);
    act(() => tree.update(render("demain")));
    expect(run.start).toHaveBeenCalledTimes(1);
  });

  it("conserve le geste et les callbacks avec ou sans déplacement", () => {
    const down = jest.fn(), up = jest.fn();
    act(() => { tree = TestRenderer.create(<MotionPressable onPressIn={down} onPressOut={up} />); });
    // React Native memoizes Pressable. Find its animated handlers, not the
    // component's incoming callbacks or the internal host View.
    const controls = () => tree.root.findAll(node =>
      typeof node.props.onPressIn === "function" && node.props.onPressIn !== down &&
      typeof node.props.onPressOut === "function" && node.props.onPressOut !== up,
    )[0]!.props;
    const tap = () => {
      act(() => controls().onPressIn({}));
      act(() => controls().onPressOut({}));
    };
    tap();
    expect(run.start).not.toHaveBeenCalled();
    act(() => change(false));
    tap();
    expect(run.start).toHaveBeenCalledTimes(2);
    expect(down).toHaveBeenCalledTimes(2);
    expect(up).toHaveBeenCalledTimes(2);
  });

  it("adapte les fenêtres et la navigation à la préférence", () => {
    act(() => { tree = TestRenderer.create(<MotionModal transparent visible animationType="slide" />); });
    const animation = () => tree.root.findByType(Modal).props.animationType;
    expect(animation()).toBe("none");
    act(() => change(false));
    expect(animation()).toBe("slide");
    act(() => change(true));
    expect(animation()).toBe("none");
    expect(screenTransition("search", false)).toBe("fade_from_bottom");
    expect(screenTransition("place/[id]/index", false)).toBe("slide_from_right");
    expect(screenTransition("(tabs)", false)).toBe("fade");
    for (const page of ["search", "place/[id]/index", "vacances", "(tabs)"]) {
      expect(screenTransition(page, true)).toBe("none");
    }
  });
});
