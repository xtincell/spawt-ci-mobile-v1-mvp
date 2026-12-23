import { withReadTimeout } from "./data-read-error";
import { supabase } from "./supabase";

const validScore = (value: unknown): value is number =>
  typeof value === "number" && Number.isInteger(value) && value >= 1 && value <= 5;

async function userToken(owner: string) {
  const { data: { session } } = await supabase.auth.getSession();
  if (!session || session.user.id !== owner) throw new Error("rating_session_changed");
  return session.access_token;
}

export async function readMenuItemRating(owner: string, dish: string): Promise<number | null> {
  const token = await userToken(owner);
  const { data, error } = await withReadTimeout("menu_item_ratings", signal =>
    supabase.rpc("my_menu_item_ratings").setHeader("Authorization", "Bearer " + token).abortSignal(signal));
  if (error || !Array.isArray(data)) throw new Error("rating_read_failed");
  const row = data.find((item: { menu_item_id: string }) => item.menu_item_id === dish);
  if (!row) return null;
  if (!validScore(row.rating)) throw new Error("rating_value_invalid");
  return row.rating;
}

/** Même périmètre que set_menu_item_rating (0112). Ne charge pas le journal privé. */
export async function hasTastedMenuItem(owner: string, place: string, dish: string): Promise<boolean> {
  const token = await userToken(owner);
  const { data, error } = await withReadTimeout("menu_item_tasted", signal =>
    supabase.from("spawt_checkin").select("id")
      .eq("spawter_id", owner).eq("place_id", place)
      .eq("is_seed", false).eq("is_cancelled", false).is("deleted_at", null)
      .not("checked_in_at", "is", null).neq("check_in_type", "passive")
      // Le SDK encode sinon un tableau JS en tableau SQL, pas en JSONB.
      .contains("consumed_products", JSON.stringify([{ id: dish }]))
      .limit(1).setHeader("Authorization", "Bearer " + token).abortSignal(signal).maybeSingle());
  if (error) throw new Error("tasting_read_failed");
  return !!data?.id;
}

export async function writeMenuItemRating(owner: string, dish: string, value: number | null): Promise<void> {
  if (value !== null && !validScore(value)) throw new Error("rating_value_invalid");
  const token = await userToken(owner);
  const { data, error } = await withReadTimeout("menu_item_rating_write", signal =>
    supabase.rpc("set_menu_item_rating", { p_menu_item_id: dish, p_rating: value })
      .setHeader("Authorization", "Bearer " + token).abortSignal(signal));
  if (error?.message === "product_not_tasted") throw new Error("product_not_tasted");
  if (error || data !== value) throw new Error("rating_unconfirmed");
}
