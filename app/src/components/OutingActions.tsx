import { MotionPressable } from "../motion";
import { useRef, useState } from "react";
import { Alert, Text, View } from "react-native";
import { useRouter } from "expo-router";
import { useTranslation } from "react-i18next";
import { useTheme } from "../theme/ThemeProvider";
import { useSpawterStore } from "../store/spawter-store";
import { useOutingsStore } from "../store/outings-store";
import { DishRatingButton } from "./DishRatingButton";
import { Ico } from "./primitives/Ico";
import type { MenuItem } from "../lib/outings";
import { mokaSays } from "../lib/moka-says";

/**
 * `onHomeCard` : le favori seul, en pastille ronde à poser sur la photo d'une carte de lieu.
 * `name` : le nom du lieu, pour que Moka confirme le geste ; un plat porte déjà le sien.
 */
export function OutingActions({ placeId, dish, full = false, hideBookmark = false, onHomeCard = false, homeCardSize = 44, name }: { placeId: string; dish?: MenuItem; full?: boolean; hideBookmark?:boolean; onHomeCard?: boolean;
  /** Diamètre du favori rond de la carte : 48 à côté de « Voir la fiche », pour la même hauteur. */
  homeCardSize?: number; name?: string | undefined }) {
  const theme = useTheme(); const { t } = useTranslation(); const router = useRouter();
  const owner = useSpawterStore(s => s.spawter?.id);
  const placeSaved = useSpawterStore(s => s.savedPlaceIds.has(placeId));
  const pendingPlace = useOutingsStore(s => s.owner === owner ? s.pendingPlaces[placeId] : undefined);
  const listed = useOutingsStore(s => s.owner === owner && s.snapshot.items.some(i => i.place_id === placeId));
  const dishSaved = useOutingsStore(s => s.owner === owner && s.snapshot.dishes.some(d => d.id === dish?.id));
  const inFlight = useRef(false);
  const [busy, setBusy] = useState(false);
  const saved = dish ? dishSaved : (pendingPlace ?? (placeSaved || listed));
  const label = dish ? (saved ? "outings.dish_saved" : "outings.save_dish") : (saved ? "outings.place_saved" : "outings.save_place");
  const removeLabel = dish ? "outings.remove_dish" : "outings.remove_place";
  const perform = useOutingsStore(s => s.perform);
  const run = async (fn: () => Promise<unknown>) => {
    if (inFlight.current) return; inFlight.current = true; setBusy(true);
    try { await fn(); } catch { Alert.alert(t("outings.failed")); } finally { inFlight.current = false; setBusy(false); }
  };
  const button = { minHeight: 44, paddingHorizontal: theme.spacing.sm, paddingVertical: theme.spacing.sm, justifyContent: "center" as const };
  const toggle = () => void run(async () => {
    const adding = !saved;
    await (dish ? perform(saved ? "unsave" : "save", { menu_item_id: dish.id }, dish) : listed || pendingPlace !== undefined ? perform(saved ? "unsave" : "save", { place_id: placeId }) : useSpawterStore.getState().toggleSaved(placeId));
    // Moka confirme, dans un sens comme dans l'autre ; un échec est déjà signalé par `run`.
    const told = dish?.name ?? name;
    if (told) mokaSays(t(dish ? (adding ? "moka.dish_saved" : "moka.dish_unsaved") : (adding ? "moka.saved" : "moka.unsaved"), { name: told }), adding ? (dish ? "regale" : "recommande") : "curieux");
  });
  if (onHomeCard) return <MotionPressable testID={`save-intent-${placeId}`} accessibilityRole="button" disabled={busy}
    accessibilityLabel={t(saved ? "home.card_unsave" : "home.card_save", { name: name ?? "" })} accessibilityState={{ selected: saved, disabled: busy }}
    onPress={toggle} hitSlop={{ top: 4, bottom: 4, left: 4, right: 4 }}
    style={{ width: homeCardSize, height: homeCardSize, borderRadius: theme.radius.full, alignItems: "center", justifyContent: "center",
      backgroundColor: saved ? theme.colors.brand.honey : theme.colors.surface.editorial, ...theme.elevation.sm }}>
    <Ico name="bookmark" size={22} filled={saved} color={saved ? theme.colors.text.onBrand : theme.colors.brand.deep} />
  </MotionPressable>;
  return <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: theme.spacing.xs }}>
    {!hideBookmark && <MotionPressable testID={`save-intent-${dish?.id ?? placeId}`} accessibilityRole="button" accessibilityLabel={t(saved ? removeLabel : label)} accessibilityState={{ selected: saved, disabled: busy }} disabled={busy}
      onPress={toggle}
      style={{ ...button, flexDirection: "row", alignItems: "center", gap: theme.spacing.xs, borderRadius: theme.radius.md,
        backgroundColor: saved ? theme.colors.surface.subtle : theme.colors.brand.primary }}>
      <Text style={{ ...theme.typography.preset.small, color: theme.colors.text.onBrand }}>{t(label)}</Text>
    </MotionPressable>}
    <MotionPressable accessibilityRole="button" style={button} onPress={() => router.push({ pathname: "/saved", params: dish ? { addDish: dish.id } : { addPlace: placeId } } as never)}>
      <Text style={{ ...theme.typography.preset.small, color: theme.colors.brand.accent }}>{t("outings.classify")}</Text>
    </MotionPressable>
    {dish && <DishRatingButton key={(owner ?? "") + dish.id} owner={owner} dishId={dish.id} placeId={dish.place_id} placeName={dish.place_name} name={dish.name} published={dish.is_published} />}
    {full ? <MotionPressable accessibilityRole="button" style={button} disabled={busy} onPress={() => void run(async () => {
      await perform("choose", { place_id: placeId });
      const state = useOutingsStore.getState();
      Alert.alert(t(state.pending ? "outings.pending" : state.rejected ? "outings.rejected" : "outings.chosen"));
    })}><Text style={{ ...theme.typography.preset.small, color: theme.colors.brand.accent }}>{t("outings.choose")}</Text></MotionPressable> : null}
  </View>;
}
