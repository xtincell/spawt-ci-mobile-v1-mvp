// Duels et top (bêta 2) : sans la migration 0105, tout reste sur le téléphone ; avec elle, ça part.

import AsyncStorage from "@react-native-async-storage/async-storage";
import { addDuels, isMissingTableError, loadDuels, loadTop, saveTop, syncProgression } from "../palais-duels-store";
import type { DuelRecord } from "../palais-duel";

const OWNER = "spawter-1";
const duel = (id: string): DuelRecord => ({
  id, spawt_id: null, place_a: "11111111-1111-4111-8111-111111111111", place_b: "22222222-2222-4222-8222-222222222222",
  winner: "11111111-1111-4111-8111-111111111111", category: "lourd", genre: "asiatique", verified: true, weight: 0.01, created_at: "2026-12-10T10:00:00Z",
});
const ID1 = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const ID2 = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";

type Call = { table: string; op: string; args: unknown[] };
function fakeDb(errors: Partial<Record<string, { code?: string; message?: string }>> = {}, rows: unknown[] = []) {
  const calls: Call[] = [];
  const result = (table: string, op: string) => ({ error: errors[`${table}.${op}`] ?? null, data: rows });
  const db = {
    from: (table: string) => ({
      upsert: (...args: unknown[]) => { calls.push({ table, op: "upsert", args }); return Promise.resolve(result(table, "upsert")); },
      delete: () => {
        const chain = {
          eq: (...args: unknown[]) => {
            const p = Promise.resolve(result(table, "delete"));
            return Object.assign(p, { not: (...more: unknown[]) => { calls.push({ table, op: "delete", args: [...args, ...more] }); return p; } });
          },
        };
        return chain;
      },
      select: () => ({ eq: () => ({ order: () => { calls.push({ table, op: "select", args: [] }); return Promise.resolve(result(table, "select")); } }) }),
    }),
  };
  return { db: db as never, calls };
}

beforeEach(async () => { await AsyncStorage.clear(); });

it("reconnaît une table absente (0105 pas appliquée)", () => {
  expect(isMissingTableError({ code: "42P01" })).toBe(true);
  expect(isMissingTableError({ code: "PGRST205" })).toBe(true);
  expect(isMissingTableError({ message: "Could not find the table 'public.palais_duels' in the schema cache" })).toBe(true);
  expect(isMissingTableError({ code: "23514" })).toBe(false);
  expect(isMissingTableError(null)).toBe(false);
});

it("sans la migration : les duels et le top restent en brouillon sur le téléphone", async () => {
  await addDuels(OWNER, [duel(ID1)]);
  await saveTop(OWNER, [{ place_id: "p1", category: "lourd" }, { place_id: "p2", category: "ca_va" }]);
  const { db } = fakeDb({ "palais_duels.upsert": { code: "PGRST205" } });
  expect(await syncProgression(OWNER, db)).toBe("missing");
  expect((await loadDuels(OWNER)).map((d) => d.synced)).toEqual([false]);
  expect((await loadTop(OWNER)).synced).toBe(false);
});

it("avec la migration : chaque duel part une fois, puis le top entier, les lignes retirées effacées", async () => {
  await addDuels(OWNER, [duel(ID1), duel(ID2), duel("pas-un-uuid")]);
  await saveTop(OWNER, [{ place_id: "p1", category: "lourd" }, { place_id: "p2", category: "ca_va" }]);
  const { db, calls } = fakeDb();
  expect(await syncProgression(OWNER, db)).toBe("synced");
  const upsertDuels = calls.find((c) => c.table === "palais_duels")!;
  expect((upsertDuels.args[0] as { id: string }[]).map((r) => r.id)).toEqual([ID1, ID2]);
  expect(upsertDuels.args[1]).toEqual({ onConflict: "id", ignoreDuplicates: true });
  const upsertTop = calls.find((c) => c.table === "spawter_place_rank" && c.op === "upsert")!;
  expect((upsertTop.args[0] as { place_id: string; position: number; spawter_id: string }[]).map((r) => [r.place_id, r.position, r.spawter_id]))
    .toEqual([["p1", 1, OWNER], ["p2", 2, OWNER]]);
  expect(calls.find((c) => c.op === "delete")!.args).toEqual(["spawter_id", OWNER, "place_id", "in", "(p1,p2)"]);
  expect((await loadTop(OWNER)).synced).toBe(true);
  const stored = await loadDuels(OWNER);
  expect(stored.filter((d) => d.synced).map((d) => d.id)).toEqual([ID1, ID2]);
  // Rien ne repart au second passage.
  const second = fakeDb();
  expect(await syncProgression(OWNER, second.db)).toBe("synced");
  expect(second.calls.filter((c) => c.op !== "select")).toHaveLength(0);
});

it("un refus du réseau garde tout pour la prochaine fois", async () => {
  await addDuels(OWNER, [duel(ID1)]);
  const { db } = fakeDb({ "palais_duels.upsert": { code: "08006", message: "network" } });
  expect(await syncProgression(OWNER, db)).toBe("pending");
  expect((await loadDuels(OWNER))[0]!.synced).toBe(false);
});

it("sans top local, relit celui du serveur (autre téléphone)", async () => {
  const { db } = fakeDb({}, [{ place_id: "p2", category: "ca_va", position: 2 }, { place_id: "p1", category: "lourd", position: 1 }]);
  expect(await syncProgression(OWNER, db)).toBe("synced");
  const top = await loadTop(OWNER);
  expect(top.entries.map((e) => e.place_id)).toEqual(["p1", "p2"]);
  expect(top.synced).toBe(true);
});

it("chaque compte a son top", async () => {
  await saveTop(OWNER, [{ place_id: "p1", category: "lourd" }]);
  expect((await loadTop("autre")).entries).toEqual([]);
  expect(await syncProgression(OWNER, null)).toBe("idle");
});
