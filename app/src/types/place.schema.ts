// Schémas Zod pour Place / PlaceAdn — Story 3.3a.
// Validation runtime à la frontière `data-source.supabase.ts`.
// Cohérent architecture §Data Architecture : Zod parse à l'entrée, type sûr à l'intérieur.

import { z } from "zod";

const ADN_AXIS = z.number().min(-1).max(1);

export const PlaceLocationSchema = z.object({
  lat: z.number().min(-90).max(90).nullable(),
  lng: z.number().min(-180).max(180).nullable(),
  descriptive_address: z.string(),
  neighborhood: z.string(),
  city: z.string(),
});

export const PriceRangeSchema = z.object({
  // Le niveau 4 (la liasse) existe en base depuis le 03/12/2026 : sans lui, un lieu à 4 serait écarté.
  tier: z.union([z.literal(1), z.literal(2), z.literal(3), z.literal(4)]).nullable(),
  avg_ticket_xof: z.number().int().nullable().optional(),
});

// Regex stricte HH:mm (00-23 / 00-59). L'ancien pattern `[0-2]\d` acceptait
// 25:59 et 29:00 — bug invisible jusqu'à ce qu'une row admin malformée passe.
const HHMM = /^(?:[01]\d|2[0-3]):[0-5]\d$/;

export const OpeningSlotSchema = z.object({
  open: z.string().regex(HHMM),
  close: z.string().regex(HHMM),
});

// R22 (build 8) — `z.record(z.enum(...))` est EXHAUSTIF en Zod 4 : une row
// dont le JSONB `hours` n'a pas les 7 jours échouait la parse → lieu droppé →
// « lieu introuvable » sur inventaire partiel. `partialRecord` rend chaque
// jour optionnel ; l'UI (OpeningHours) affiche déjà « Fermé » pour un jour
// absent.
export const HoursSchema = z.partialRecord(
  z.enum(["mon", "tue", "wed", "thu", "fri", "sat", "sun"]),
  z.array(OpeningSlotSchema),
);

export const EditorialProfileSchema = z.object({
  identity: z.string(), specialties: z.string().nullable().optional(),
  occasions: z.string().nullable().optional(), budget_context: z.string().nullable().optional(),
  service_context: z.string().nullable().optional(), access_context: z.string().nullable().optional(),
  verified_on: z.string(), sections: z.array(z.object({ title: z.string(), body: z.string() })).default([]),
});
export const PlaceSchema = z.object({
  editorial_profile: EditorialProfileSchema.nullable().optional().catch(null),
  id: z.string().regex(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i),
  name: z.string().min(1),
  cuisine: z.array(z.string()),
  location: PlaceLocationSchema,
  price: PriceRangeSchema,
  hours: HoursSchema,
  phone: z.string().nullable(),
  whatsapp: z.string().nullable(),
  // `cover_photo_url` peut arriver `null` ou `""` (DB ne distingue pas
  // toujours). On normalise `""` → null à la parse pour que les consumers
  // (`Image source={{ uri: cover ?? undefined }}`) ne tentent pas de charger
  // une URI vide, ce qui déclencherait un onError loop sur certains Android.
  cover_photo_url: z
    .string()
    .nullable()
    .transform((v) => (v === null || v.length === 0 ? null : v)),
  logo_url: z.string().url().nullish().catch(null),
  signage_url: z.string().url().nullish().catch(null),
  gallery_urls: z.array(z.string()),
  // `.default([])` : résilience à la frontière — une row live antérieure à la
  // migration 0030 (colonne absente → undefined) ne doit pas faire dropper le
  // lieu entier ; elle parse avec un menu vide (onglet Menu en état vide).
  menu_urls: z.array(z.string()).default([]),
  signals: z.array(z.string()),
  is_published: z.boolean(),
  created_at: z.string(),
  updated_at: z.string(),
  last_spawt_at: z.string().datetime({ offset: true }).nullable().default(null).catch(null),
});

export const PlaceAdnSchema = z.object({
  place_id: z.string().regex(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i),
  axe_local_international: ADN_AXIS,
  axe_informel_etabli: ADN_AXIS,
  axe_budget_premium: ADN_AXIS,
  axe_populaire_prive: ADN_AXIS,
  axe_decontracte_habille: ADN_AXIS,
  confidence_score: z.number().min(0).max(1),
  total_reviews: z.number().int().min(0),
  // .default(0) : une base antérieure à 0057 ne renvoie pas la colonne — on
  // dégrade vers « ADN en construction » plutôt que de faire échouer le parse.
  sample_size: z.number().int().min(0).default(0),
  adn_revealed: z.boolean().default(false),
  weighted_rating: z.number().min(0).max(5),
  updated_at: z.string(),
  // Saisie de l'équipe (ADN éditorial, 0 = rien saisi), déjà renvoyée par `place_adn(*)`.
  // Bêta (`beta-gout`) : elle dit la source d'un axe (« vu par l'équipe »). Jamais bloquante :
  // une valeur absente ou hors bornes devient « inconnue », le lieu n'est jamais écarté.
  base_axe_local_international: z.number().optional().catch(undefined),
  base_axe_informel_etabli: z.number().optional().catch(undefined),
  base_axe_budget_premium: z.number().optional().catch(undefined),
  base_axe_populaire_prive: z.number().optional().catch(undefined),
  base_axe_decontracte_habille: z.number().optional().catch(undefined),
});

export const PlaceWithAdnSchema = PlaceSchema.extend({
  adn: PlaceAdnSchema,
  rating_display: z.number(),
  total_spawts: z.number().int().min(0),
});

export type PlaceParsed = z.infer<typeof PlaceSchema>;
export type PlaceAdnParsed = z.infer<typeof PlaceAdnSchema>;
export type PlaceWithAdnParsed = z.infer<typeof PlaceWithAdnSchema>;
