import { AppState, type AppStateStatus } from "react-native";
import { CHANGE_REFRESH_MS, SCHEDULE_REFRESH_MS, startContentSync, subscribePublishedContent } from "../content-sync";

let clock = 0;
const now = () => clock;
beforeEach(() => { clock = 0; jest.useFakeTimers(); Object.defineProperty(AppState,"currentState",{ configurable:true, value:"active" }); });
afterEach(() => { jest.useRealTimers(); jest.restoreAllMocks(); });
const tick = async () => { await Promise.resolve(); await Promise.resolve(); await Promise.resolve(); };
const wait = async (ms: number) => { clock += ms; jest.advanceTimersByTime(ms); await tick(); };

it("ignores the server minute: the clock alone never reloads content before a quarter of an hour", async () => {
  let minute = 100;
  const read = jest.fn(() => Promise.resolve(`1:${minute++}`));
  const changed = jest.fn(); const off = subscribePublishedContent(changed);
  const stop = startContentSync(read, now); await tick();
  expect(changed).not.toHaveBeenCalled();
  for (let i = 0; i < 20; i += 1) await wait(30_000);
  expect(changed).not.toHaveBeenCalled();
  for (let i = 0; i < 10; i += 1) await wait(30_000);
  expect(changed).toHaveBeenCalledTimes(1);
  stop(); off();
});

it("reloads after a publication, at most once every two minutes, retries after outage, pauses in background", async () => {
  const read = jest.fn().mockResolvedValue("1:100");
  const changed = jest.fn(); const off = subscribePublishedContent(changed);
  const stop = startContentSync(read, now); await tick();
  read.mockResolvedValue("2:101"); await wait(30_000);
  expect(changed).not.toHaveBeenCalled();
  await wait(30_000); await wait(30_000); await wait(30_000);
  expect(changed).toHaveBeenCalledTimes(1);
  read.mockRejectedValueOnce(new Error("offline")); await wait(30_000);
  expect(changed).toHaveBeenCalledTimes(1);
  Object.defineProperty(AppState,"currentState",{ configurable:true, value:"background" });
  const calls = read.mock.calls.length;
  await wait(CHANGE_REFRESH_MS * 3);
  expect(read).toHaveBeenCalledTimes(calls);
  stop(); off();
});

it("foreground after a long absence refreshes even when server status cannot be read", async () => {
  let change!: (state: AppStateStatus) => void; const remove = jest.fn();
  jest.spyOn(AppState,"addEventListener").mockImplementation((_, listener) => { change = listener; return { remove }; });
  const changed = jest.fn(); const off = subscribePublishedContent(changed);
  const stop = startContentSync(jest.fn().mockRejectedValue(new Error("offline")), now); await tick();
  change("active"); expect(changed).not.toHaveBeenCalled();
  clock += SCHEDULE_REFRESH_MS;
  change("active"); expect(changed).toHaveBeenCalledTimes(1);
  stop(); off(); expect(remove).toHaveBeenCalled();
});
