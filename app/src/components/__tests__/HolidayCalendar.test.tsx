// @ts-ignore — react-test-renderer ships JS only.
import TestRenderer from "react-test-renderer";
import { HolidayButton, HolidayHomeTile } from "../HolidayCalendar";
import { holidayEventSchema } from "../../lib/holiday-season";
import { ThemeProvider } from "../../theme/ThemeProvider";

jest.mock("react-i18next", () => ({
  useTranslation: () => ({
    t: (key: string, params?: { day?: string }) => params?.day ? key + " " + params.day : key,
  }),
}));

it("change de période sur l’accueil, puis ouvre le jour choisi dans le calendrier", async () => {
  jest.useFakeTimers();
  jest.setSystemTime(new Date("2026-12-16T10:00:00Z"));
  const openCalendar = jest.fn();
  const openEvent = jest.fn();
  const event = holidayEventSchema.parse({
    id: "00000000-0000-4000-8000-000000000001",
    place_id: "00000000-0000-4000-8000-000000000002",
    title: "Sortie fictive",
    starts_at: "2026-12-24T20:00:00Z",
    image_url: "https://example.org/fetes.jpg",
    verified_at: "2026-12-16T08:00:00Z",
    source: "Source fictive",
    kind: "table",
    status: "confirmed",
    places: { name: "Lieu fictif" },
  });
  let rendered!: ReturnType<typeof TestRenderer.create>;
  try {
    await TestRenderer.act(async () => {
      rendered = TestRenderer.create(
        <ThemeProvider><HolidayHomeTile events={[event]} allowFeatured onCalendar={openCalendar} onEvent={openEvent} /></ThemeProvider>,
      );
    });
    const christmas = rendered.root.findAllByType(HolidayButton).filter((node: { props: { children?: string; onPress?: unknown } }) =>
      node.props.children === "holidays.period.christmas" && typeof node.props.onPress === "function",
    )[0];
    if (!christmas) throw new Error("Période Noël absente");
    await TestRenderer.act(async () => { christmas.props.onPress(); });
    expect(openCalendar).not.toHaveBeenCalled();
    const day = rendered.root.findAll((node: { props: { accessibilityLabel?: string; onPress?: unknown } }) =>
      Boolean(node.props.accessibilityLabel?.includes("24 décembre")) && typeof node.props.onPress === "function",
    )[0];
    if (!day) throw new Error("Le 24 décembre est absent");
    await TestRenderer.act(async () => { day.props.onPress(); });
    expect(openCalendar).toHaveBeenCalledWith("2026-12-24");
  } finally {
    if (rendered) TestRenderer.act(() => rendered.unmount());
    jest.useRealTimers();
  }
});
