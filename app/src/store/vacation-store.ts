import AsyncStorage from "@react-native-async-storage/async-storage";
import { randomUUID } from "expo-crypto";
import { useEffect } from "react";
import { AppState } from "react-native";
import { create } from "zustand";
import { z } from "zod";
import { dataSourceMode } from "../lib/data-source";
import { withReadTimeout } from "../lib/data-read-error";
import { supabase } from "../lib/supabase";
import { newVacation, vacationSchema, type Vacation } from "../lib/vacation";

const key = (owner: string) => "@spawt/vacances/v1/" + owner;
const remoteSchema = z.object({ revision: z.uuid(), plan: vacationSchema });
type Remote = z.infer<typeof remoteSchema>;
const cacheSchema = z.object({ plan: vacationSchema, base: z.uuid().nullable(), pending: z.uuid().nullable() });
type Cache = z.infer<typeof cacheSchema>;
interface State {
  owner: string | null;
  cache: Cache | null;
  status: "loading" | "syncing" | "synced" | "local" | "conflict" | "session" | "cloudOnly";
  conflict: Remote | null;
}

async function read(owner: string) {
  const { data, error } = await withReadTimeout("vacation_plans", signal =>
    supabase.from("vacation_plans").select("revision,plan").eq("spawter_id", owner).abortSignal(signal).maybeSingle());
  if (error) throw error;
  return remoteSchema.nullable().parse(data);
}

async function write(owner: string, revision: string, cache: Cache) {
  const payload = { revision, plan: cache.plan };
  const table = supabase.from("vacation_plans");
  const query = cache.base === null ? table.insert({ ...payload, spawter_id: owner }) :
    table.update(payload).eq("spawter_id", owner).eq("revision", cache.base);
  const { data, error } = await withReadTimeout("vacation_save", signal =>
    query.select("revision").abortSignal(signal).maybeSingle());
  if (error || data?.revision !== revision) throw new Error("vacation_save_failed");
}

export function createVacationStore() {
  const useStore = create<State>(() => ({ owner: null, cache: null, status: "loading", conflict: null }));
  const { setState: set, getState: state } = useStore;
  let generation = 0;
  let writing = Promise.resolve(true);
  let syncing = false;
  let retryRequested = false;
  const persist = (owner: string, cache: Cache) => {
    // Sérialiser uniquement le disque. L’interface reste disponible pendant un appel réseau.
    writing = writing.then(async () => {
      try { await AsyncStorage.setItem(key(owner), JSON.stringify(cache)); return true; }
      catch { return false; }
    });
    return writing;
  };
  async function sync(owner: string) {
    const initial = state();
    if (initial.owner !== owner || !initial.cache || initial.conflict) return;
    if (syncing) { retryRequested = true; return; }
    syncing = true;
    const turn = generation;
    set({ status: "syncing" });
    try {
      if (initial.status === "session" || initial.status === "cloudOnly") {
        await persist(owner, initial.cache);
        if (turn !== generation) return;
      }
      if (dataSourceMode !== "supabase") throw new Error("local");
      const cloud = await read(owner);
      if (turn !== generation) return;
      const cache = state().cache!;
      if (cloud && cloud.revision !== cache.base && cache.pending && cloud.revision !== cache.pending) {
        set({ conflict: cloud, status: "conflict" });
        return;
      }
      // Retrouver une écriture dont la réponse a été perdue sans la rejouer.
      if (cloud && (!cache.pending || cloud.revision === cache.pending)) {
        set({ cache: { plan: cloud.plan, base: cloud.revision, pending: null } });
      } else if (cache.pending) {
        await write(owner, cache.pending, cache);
        if (turn !== generation) return;
        const latest = state().cache!;
        set({ cache: { ...latest, base: cache.pending, pending: cache.pending === latest.pending ? null : latest.pending } });
      } else if (!cloud && cache.base) {
        throw new Error("vacation_missing");
      }
      const saved = await persist(owner, state().cache!);
      if (turn === generation) {
        if (state().cache?.pending) retryRequested = true;
        else set({ status: saved ? "synced" : "cloudOnly" });
      }
    } catch {
      const saved = await writing;
      if (turn === generation) set({ status: saved ? "local" : "session" });
    } finally {
      if (turn === generation) {
        syncing = false;
        if (retryRequested) { retryRequested = false; void sync(owner); }
      }
    }
  }

  async function open(owner: string) {
    if (state().owner === owner) return sync(owner);
    const turn = ++generation;
    syncing = retryRequested = false;
    set({ owner, cache: null, status: "loading", conflict: null });
    let cached: Cache | null = null;
    let readable = true;
    try {
      await writing;
      const raw = await AsyncStorage.getItem(key(owner));
      if (raw) cached = cacheSchema.parse(JSON.parse(raw));
    } catch {
      readable = false;
    }
    if (turn !== generation) return;
    const cache = cached ?? { plan: newVacation(), base: null, pending: null };
    set({ cache });
    if (!cached && readable) await persist(owner, cache);
    // Ne pas écraser une copie illisible avec un document vide.
    if (!readable) writing = Promise.resolve(false);
    if (turn === generation) await sync(owner);
  }

  async function save(owner: string, plan: Vacation) {
    const current = state();
    if (current.owner !== owner || !current.cache) return;
    const cache = { ...current.cache, plan: vacationSchema.parse(plan), pending: randomUUID() };
    set({ cache, status: current.conflict ? "conflict" : "syncing" });
    const saved = await persist(owner, cache);
    if (state().owner !== owner || state().cache?.pending !== cache.pending) return;
    if (current.conflict) return;
    if (!saved && dataSourceMode !== "supabase") { set({ status: "session" }); return; }
    await sync(owner);
  }

  async function resolve(owner: string, useCloud: boolean) {
    const { owner: active, cache, conflict } = state();
    if (active !== owner || !cache || !conflict) return;
    const next = { plan: useCloud ? conflict.plan : cache.plan,
      base: conflict.revision, pending: useCloud ? null : randomUUID() };
    set({ conflict: null, cache: next });
    await persist(owner, next);
    await sync(owner);
  }
  return { useStore, open, sync, save, resolve };
}

const store = createVacationStore();

export function useVacation(owner: string) {
  const current = store.useStore();
  useEffect(() => {
    if (!owner) return;
    void store.open(owner);
    const subscription = AppState.addEventListener("change", state => {
      if (state === "active") void store.sync(owner);
    });
    return () => subscription.remove();
  }, [owner]);
  return {
    plan: current.owner === owner ? current.cache?.plan : null,
    status: current.status,
    retry: () => void store.sync(owner),
    save: (plan: Vacation) => void store.save(owner, plan),
    resolve: (useCloud: boolean) => void store.resolve(owner, useCloud),
  };
}
