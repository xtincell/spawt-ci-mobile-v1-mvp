// Lecture à la demande de l'état en base. Aucune copie locale du Palais, aucun
// rapprochement par nom et aucune déduction à partir du lieu ou d'une photo.
import { z } from "zod";
import { PALAIS_AXES } from "../types/palais";
import { ADN_AXES } from "../types/place";

export const ADN_TRACE_AXES = {
  dish: ["origin", "price_xof", "presentation", "notoriety", "anchoring"],
  place: ADN_AXES,
  event: ["kind", "occasion", "ambiance", "audience", "starts_at", "conditions",
    "adult_xof", "child_xof", "price_label", "status", "source"],
  spawter: PALAIS_AXES,
} as const;

export type AdnKind = keyof typeof ADN_TRACE_AXES;
type TraceAxis = (typeof ADN_TRACE_AXES)[AdnKind][number];
const provenance = z.enum(["menu", "editorial", "event", "reviews", "cuisine", "price", "traffic", "palais"]);
export type AdnTraceSource = z.infer<typeof provenance>;

export interface AdnTrait {
  axis: TraceAxis;
  value: string | number | null;
  source: AdnTraceSource | null;
  sourceLabel: string | null;
  observedAt: string | null;
  count: number | null;
}

export interface AdnTrace {
  kind: AdnKind;
  id: string;
  traits: AdnTrait[];
  confidence: number | null;
}

const uuid = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;
const factSchema = z.object({
  value: z.union([z.string().trim().min(1), z.number()]),
  source: provenance,
  sourceLabel: z.string().trim().min(1).nullish(),
  observedAt: z.union([z.iso.date(), z.iso.datetime({ offset: true })]).nullish(),
  count: z.number().int().min(5).nullish(),
});
const envelope = z.object({
  id: z.string().regex(uuid),
  kind: z.string(),
  traits: z.record(z.string(), z.unknown()),
  confidence: z.number().min(0).max(1).nullish(),
});

function isKnown(kind: AdnKind, axis: TraceAxis, fact: z.infer<typeof factSchema>): boolean {
  const { source, value, count, sourceLabel, observedAt } = fact;
  if ((source === "reviews") !== (count != null)) return false;
  if (kind === "place" || kind === "spawter") {
    if (typeof value !== "number" || Math.abs(value) > 1) return false;
    if (kind === "spawter") return source === "palais" && value !== 0;
    if (Math.abs(value) < 0.1) return false;
    return source === "editorial" || (source === "reviews" && axis !== "local_international") ||
      (source === "cuisine" && axis === "local_international") ||
      (source === "price" && axis === "budget_premium") ||
      (source === "traffic" && (axis === "populaire_prive" || axis === "informel_etabli"));
  }
  if (axis === "price_xof" || axis === "adult_xof" || axis === "child_xof") {
    return source === (kind === "dish" ? "menu" : "event") &&
      typeof value === "number" && Number.isSafeInteger(value) && value >= 0;
  }
  if (typeof value !== "string") return false;
  if (kind === "dish" && axis==="anchoring" && source==="menu") return true;
  if (kind === "dish" || ["occasion", "ambiance", "audience", "conditions"].includes(axis)) {
    return source === "editorial" && !!sourceLabel && !!observedAt;
  }
  return source === "event" && (axis !== "starts_at" || z.iso.datetime({ offset: true }).safeParse(value).success);
}

// Une réponse absente ou destinée à un autre objet invalide toute la lecture.
// Un trait absent ou incohérent reste « à découvrir » sans effacer les autres.
export function parseAdnTrace(kind: AdnKind, id: string, raw: unknown): AdnTrace | null {
  const parsed = envelope.safeParse(raw);
  if (!parsed.success || parsed.data.kind !== kind || parsed.data.id.toLowerCase() !== id.toLowerCase()) return null;
  const data = parsed.data;
  const traits = ADN_TRACE_AXES[kind].map((axis): AdnTrait => {
    const fact = factSchema.safeParse(data.traits[axis]);
    if (!fact.success || !isKnown(kind, axis, fact.data)) {
      return { axis, value: null, source: null, sourceLabel: null, observedAt: null, count: null };
    }
    const { value, source, sourceLabel, observedAt, count } = fact.data;
    return { axis, value, source, sourceLabel: sourceLabel ?? null, observedAt: observedAt ?? null, count: count ?? null };
  });
  return { kind, id, traits, confidence: kind === "spawter" ? data.confidence ?? null : null };
}

export async function getAdnTrace(kind: AdnKind, id: string): Promise<AdnTrace | null> {
  if (!uuid.test(id)) return null;
  try {
    const { isSupabaseConfigured } = await import("./data-source");
    if (!isSupabaseConfigured) return null;
    const { supabase } = await import("./supabase");
    const { withReadTimeout } = await import("./data-read-error");
    const { data, error } = await withReadTimeout("adn_trace",signal=>{
      const request=supabase.rpc("adn_trace", { p_kind: kind, p_id: id });
      return typeof request.abortSignal==="function"?request.abortSignal(signal):request;
    });
    return error ? null : parseAdnTrace(kind, id, data);
  } catch {
    return null;
  }
}
