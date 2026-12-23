import TestRenderer, { act } from "react-test-renderer";
import { Animated, AppState } from "react-native";
import { FeedSkeleton } from "../../src/components/FeedSkeleton";
import { GuetIndicator } from "../../src/components/GuetIndicator";
import { Stars } from "../../src/components/primitives/Stars";
import { AnimatedLogoMark } from "../../src/components/brand/AnimatedLogoMark";

let mockReduced = false;
jest.mock("../../src/motion/preference", () => ({
  useMotionPreference: () => mockReduced,
  useReducedMotion: () => mockReduced,
}));
jest.mock("react-i18next", () => ({ useTranslation: () => ({ t: (key: string) => key }) }));

describe("Mouvements de marque et indicateurs", () => {
  let renderer: TestRenderer.ReactTestRenderer;
  const initialState = AppState.currentState;
  const run = { start: jest.fn(), stop: jest.fn(), reset: jest.fn() };
  beforeEach(() => {
    mockReduced = false;
    AppState.currentState = "active";
    jest.spyOn(Animated, "loop").mockReturnValue(run);
  });
  afterEach(() => {
    act(() => renderer?.unmount());
    AppState.currentState = initialState;
    jest.clearAllMocks();
    jest.restoreAllMocks();
  });

  it("limite la pulsation du guet, la préserve au rafraîchissement puis l'arrête sans lieu", () => {
    const indicator = () => <GuetIndicator place={{ id: "1", name: "Spawt" }} />;
    act(() => { renderer = TestRenderer.create(indicator()); });
    expect(Animated.loop).toHaveBeenCalledWith(expect.anything(), { iterations: 3 });
    act(() => renderer.update(indicator()));
    expect(run.start).toHaveBeenCalledTimes(1);
    act(() => renderer.update(<GuetIndicator place={null} />));
    expect(run.stop).toHaveBeenCalledTimes(1);
  });

  it("arrête le gabarit dès le passage en arrière-plan et retire son écouteur", () => {
    const remove = jest.fn();
    const listen = jest.spyOn(AppState, "addEventListener").mockReturnValue({ remove });
    act(() => { renderer = TestRenderer.create(<FeedSkeleton />); });
    expect(run.start).toHaveBeenCalledTimes(1);
    const listener = listen.mock.calls.find(([type]) => type === "change")?.[1];
    expect(listener).toBeDefined();
    act(() => { listener?.("background"); });
    expect(run.stop).toHaveBeenCalledTimes(1);
    act(() => renderer.unmount());
    expect(remove).toHaveBeenCalledTimes(1);
  });

  it("conserve les étoiles immobiles au montage et annule l'animation en cas de préférence réduite", () => {
    const timing = jest.spyOn(Animated, "timing").mockReturnValue(run);
    act(() => { renderer = TestRenderer.create(<Stars value={3.5} />); });
    act(() => renderer.update(<Stars value={3.6} />));
    expect(timing).not.toHaveBeenCalled();
    act(() => renderer.update(<Stars value={4.5} />));
    expect(timing).toHaveBeenCalledTimes(1);
    expect(timing.mock.calls[0]?.[1]).toMatchObject({ toValue: 4.5, isInteraction: false });
    mockReduced = true;
    act(() => renderer.update(<Stars value={4.5} />));
    expect(run.stop).toHaveBeenCalledTimes(1);
    act(() => renderer.update(<Stars value={1} />));
    expect(timing).toHaveBeenCalledTimes(1);
  });

  it("rend le logo final une seule fois, sans aucun mouvement récurrent en mode réduit", () => {
    mockReduced = true;
    const done = jest.fn();
    const timing = jest.spyOn(Animated, "timing");
    const content = (delayMs: number) => <>
      <AnimatedLogoMark delayMs={delayMs} onDone={done} />
      <FeedSkeleton />
      <GuetIndicator place={{ id: "1", name: "Spawt" }} />
    </>;
    act(() => { renderer = TestRenderer.create(content(120)); });
    act(() => renderer.update(content(0)));
    expect(done).toHaveBeenCalledTimes(1);
    expect(timing).not.toHaveBeenCalled();
    expect(Animated.loop).not.toHaveBeenCalled();
  });
});
