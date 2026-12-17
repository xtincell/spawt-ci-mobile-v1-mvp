// Écran d'avis de la bêta 1 (drapeau `beta-avis-structure`), d'après la maquette validée
// le 09/12/2026 (captures spawter-avis-393, avis-photo-393, avis-nouveau-393).
// La triple note reste obligatoire, comme dans la 63. Tout le reste est facultatif et
// tient dans des tuiles : picto, un mot, la valeur quand elle est donnée, contour pointillé
// tant qu'elle manque. Une tuile se déplie en place ; une seule à la fois.
// Un seul geste doré : « Publier mon avis ». Rien de facultatif ne le bloque.

import { useEffect, useMemo, useRef, useState, type Dispatch, type ReactNode, type SetStateAction } from "react";
import {
  AccessibilityInfo, ActivityIndicator, Animated, Easing, Image, KeyboardAvoidingView, Platform, Pressable,
  ScrollView, Text, TextInput, View, useWindowDimensions, type ImageSourcePropType,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useTranslation } from "react-i18next";
import { useTheme } from "../../theme/ThemeProvider";
import { Ico, type IconName } from "../primitives/Ico";
import { Chip } from "../primitives/Chip";
import { REVIEW_TAGS } from "../../types/spawt";
import { ambianceLabelKey } from "../../lib/ambiances";
import { AmbiancePicker } from "./AmbiancePicker";
import { globalReviewRating, readReviewRatings, type StarRating } from "../../lib/review-ratings";
import type { ReviewDraft } from "../../lib/review-drafts";
import { placeDishes, normalizedMenuText, type CatalogDish } from "../../lib/place-menu-catalog";
import { useMenuItems } from "../../lib/use-menu-items";
import { menuDishPhoto } from "../place/place-menu-photos";
import {
  PHRASE_MAX, PRICE_PAID_MAX_XOF, PRICE_PAID_MIN_XOF, dishFromMenu, dishOffMenu, formatXof, isPricePaidValid,
  isTypedDishNew, parsePricePaid, parseServiceMinutes, searchMenuDishes, toggleAmbiance, visitDay, type ReviewDish,
} from "../../lib/review-structured";

const CRITERIA = [
  { key: "note_cuisine", icon: "fork" },
  { key: "note_cadre", icon: "lamp" },
  { key: "note_service", icon: "cloche" },
] as const;
type TileKey = "dish" | "price" | "phrase" | "ambiance" | "photos" | "tags";
const TILE_ICONS: Record<TileKey, IconName> = { dish: "bowl", price: "bill", phrase: "pencil", ambiance: "users", photos: "camera", tags: "spark" };

export interface StructuredReviewProps {
  placeId: string;
  placeName: string;
  /** Début de la visite, seulement si elle est vérifiée. */
  verifiedAt: string | null;
  draft: ReviewDraft;
  setDraft: Dispatch<SetStateAction<ReviewDraft>>;
  ready: boolean;
  submitting: boolean;
  addingPhoto: boolean;
  error: string | null;
  canPublish: boolean;
  /** Drapeau `beta-ambiances`. */
  showAmbiances: boolean;
  showServiceWait?: boolean;
  onAddPhoto: () => void;
  onSubmit: () => void;
  onClose: () => void;
}

export function StructuredReview(props: StructuredReviewProps) {
  const { placeId, placeName, verifiedAt, draft, setDraft, ready, submitting, addingPhoto, error, canPublish, showAmbiances } = props;
  const { t } = useTranslation();
  const { colors, spacing, radius, typography: { preset } } = useTheme();
  const { width } = useWindowDimensions();
  const [open, setOpen] = useState<TileKey | null>(null);
  const [reduceMotion, setReduceMotion] = useState(false);
  const menu = useMenuItems(placeId);
  const dishes = useMemo(() => placeDishes(placeId, menu.items), [placeId, menu.items]);
  const ratings = readReviewRatings(draft);
  const locked = !ready || submitting;

  useEffect(() => {
    let active = true;
    void AccessibilityInfo.isReduceMotionEnabled?.().then(value => { if (active) setReduceMotion(value); }).catch(() => undefined);
    return () => { active = false; };
  }, []);

  const contentWidth = width - 2 * spacing.base;
  const columns = width < 360 ? 3 : 4;
  const tileWidth = Math.floor((contentWidth - spacing.sm * (columns - 1)) / columns);
  const tiles: TileKey[] = ["dish", "price", "phrase", ...(showAmbiances ? ["ambiance" as const] : []), "photos", "tags"];
  const ambiances = draft.ambiances ?? [];
  const price = parsePricePaid(draft.pricePaid ?? "");

  const tileValue = (key: TileKey): string | null => {
    switch (key) {
      case "dish": return draft.dish?.name ?? null;
      case "price": return isPricePaidValid(price) ? t("betaAvis.price_value", { price: formatXof(price) }) : null;
      case "phrase": return draft.text.trim() || null;
      case "ambiance": {
        const first = ambiances[0];
        if (!first) return null;
        return ambiances.length > 1 ? t("betaAvis.ambiance_more", { label: t(ambianceLabelKey(first)), count: ambiances.length - 1 })
          : t(ambianceLabelKey(first));
      }
      case "photos": return draft.photoUris.length ? t("betaAvis.photos_count", { count: draft.photoUris.length }) : null;
      case "tags": return draft.tags.length ? t("betaAvis.tags_count", { count: draft.tags.length }) : null;
    }
  };

  const day = verifiedAt ? visitDay(verifiedAt) : null;
  const when = !day ? "" : day.kind === "today" ? t("betaAvis.today") : day.kind === "yesterday" ? t("betaAvis.yesterday")
    : t("betaAvis.on_date", { date: day.date.toLocaleDateString("fr-FR", { day: "numeric", month: "short" }) });

  const panel = (key: TileKey): ReactNode => {
    switch (key) {
      case "dish": return <DishPanel placeName={placeName} dishes={dishes} loading={menu.loading} dish={draft.dish ?? null}
        photo={(d) => menuDishPhoto(placeId, d)} disabled={locked} onChange={dish => setDraft(prev => ({ ...prev, dish }))} />;
      case "price": return <PricePanel value={draft.pricePaid ?? ""} disabled={locked}
        onChange={pricePaid => setDraft(prev => ({ ...prev, pricePaid }))} />;
      case "phrase": return <PhrasePanel value={draft.text} disabled={locked} onChange={text => setDraft(prev => ({ ...prev, text }))} />;
      // Largeur intérieure du panneau : sa marge de 16 et son filet de 1 de chaque côté.
      case "ambiance": return <AmbiancePicker width={contentWidth - 2 * spacing.base - 2} value={ambiances} disabled={locked}
        onToggle={code => setDraft(prev => ({ ...prev, ambiances: toggleAmbiance(prev.ambiances ?? [], code) }))} />;
      case "photos": return <PhotosPanel uris={draft.photoUris} disabled={locked} adding={addingPhoto} onAdd={props.onAddPhoto}
        onRemove={idx => setDraft(prev => ({ ...prev, photoUris: prev.photoUris.filter((_, i) => i !== idx) }))} />;
      case "tags": return <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.sm }}>
        {REVIEW_TAGS.map(tag => {
          const selected = draft.tags.includes(tag);
          return <Chip key={tag} label={t(`review.tags.${tag}`)} selected={selected} variant={selected ? "dark" : "outline"}
            onPress={() => { if (!locked) setDraft(prev => ({ ...prev, tags: prev.tags.includes(tag) ? prev.tags.filter(x => x !== tag) : [...prev.tags, tag] })); }} />;
        })}
      </View>;
    }
  };

  return (
    <SafeAreaView edges={["top", "bottom"]} style={{ flex: 1, backgroundColor: colors.surface.base }}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : "height"}>
        <ScrollView testID="review-structured" style={{ flex: 1 }} keyboardShouldPersistTaps="handled"
          contentContainerStyle={{ padding: spacing.base, paddingBottom: spacing.xl, gap: spacing.base }}>
          <View style={{ flexDirection: "row", alignItems: "flex-start", gap: spacing.md }}>
            <View style={{ flex: 1, gap: spacing.xs }}>
              <Text testID="review-place-name" accessibilityRole="header" style={{ ...preset.h1, color: colors.brand.deep }}>
                {placeName ? t("review.title", { place_name: placeName }) : t("review.title_fallback")}
              </Text>
              {when ? <View testID="review-verified" style={{ flexDirection: "row", alignItems: "center", gap: spacing.xs }}>
                <Ico name="check" size={16} color={colors.brand.accent} />
                <Text style={{ ...preset.small, fontFamily: "Gotham-Bold", color: colors.brand.accent }}>{t("betaAvis.seal", { when })}</Text>
              </View> : <Text style={{ ...preset.body, color: colors.text.secondary }}>{t("review.subtitle")}</Text>}
            </View>
            <Pressable testID="review-close" onPress={props.onClose} disabled={submitting} accessibilityRole="button" accessibilityLabel={t("review.cta_later")}
              style={({ pressed }) => ({ width: 48, height: 48, borderRadius: radius.full, borderWidth: 1, borderColor: colors.border.hairline,
                alignItems: "center", justifyContent: "center", backgroundColor: colors.surface.base, transform: [{ scale: pressed ? 0.92 : 1 }] })}>
              <Ico name="close" size={20} color={colors.text.primary} />
            </Pressable>
          </View>

          {props.showServiceWait ? <View style={{ gap: spacing.xs }}>
            <Text style={{ ...preset.body, color: colors.brand.deep }}>{t("betaHome.review.label")}</Text>
            <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.sm }}>
              <TextInput testID="review-service-wait" value={draft.serviceMinutes ?? ""} editable={!locked} maxLength={3}
                keyboardType="number-pad" inputMode="numeric" accessibilityLabel={t("betaHome.review.label")}
                onChangeText={value => setDraft(prev => ({ ...prev, serviceMinutes: value.replace(/\D/g, "") }))}
                style={{ ...preset.body, minHeight: 44, minWidth: 84, paddingHorizontal: spacing.sm, color: colors.text.primary,
                  borderWidth: 1, borderRadius: radius.md, borderColor: colors.border.strong }} />
              <Text style={{ ...preset.small, color: colors.text.secondary }}>{t("betaHome.review.unit")}</Text>
            </View>
            <Text style={{ ...preset.small, color: colors.text.secondary }}>
              {t(draft.serviceMinutes && parseServiceMinutes(draft.serviceMinutes) === null ? "betaHome.review.bounds" : "betaHome.review.help")}
            </Text>
          </View> : null}
          {!ready && !error ? <ActivityIndicator accessibilityLabel={t("common.loading")} /> : null}

          <View style={{ backgroundColor: colors.surface.paper, borderWidth: 1, borderColor: colors.border.hairline, borderRadius: radius.lg, padding: spacing.base }}>
            <Text accessibilityRole="header" style={{ ...preset.h2, color: colors.brand.deep }}>{t("betaAvis.note_title")}</Text>
            <Text style={{ ...preset.small, color: colors.text.secondary, marginBottom: spacing.sm }}>{t("betaAvis.note_hint")}</Text>
            {CRITERIA.map(({ key, icon }) => {
              const value = draft[key];
              // Cinq étoiles de 44 et le nom du critère tiennent sur une ligne à partir de 386 :
              // en dessous, les étoiles passent sous le nom (maquette à 320).
              const narrow = width < 386;
              return <View key={key} style={{ borderTopWidth: 1, borderTopColor: colors.border.hairline, paddingVertical: spacing.xs,
                flexDirection: narrow ? "column" : "row", alignItems: narrow ? "stretch" : "center", gap: spacing.xs }}>
                <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.md, flex: narrow ? undefined : 1, minHeight: 44 }}>
                  <Ico name={icon} size={24} color={colors.brand.deep} />
                  <View style={{ flexShrink: 1 }}>
                    <Text style={{ ...preset.body, fontFamily: "Gotham-Bold", color: colors.text.primary }}>{t(`review.${key}`)}</Text>
                    <Text testID={`review-word-${key}`} style={{ ...preset.small, fontFamily: "Gotham-Bold", color: colors.text.score }}>
                      {value ? t(`betaAvis.words.${value}`) : t("betaAvis.to_rate")}
                    </Text>
                  </View>
                </View>
                <View accessibilityRole="radiogroup" accessibilityLabel={t(`review.${key}`)} style={{ flexDirection: "row", justifyContent: narrow ? "space-between" : "flex-end" }}>
                  {([1, 2, 3, 4, 5] as StarRating[]).map(n => (
                    <Pressable key={n} testID={`review-${key}-${n}`} disabled={locked} accessibilityRole="radio"
                      accessibilityState={{ checked: value === n, disabled: locked }}
                      accessibilityLabel={t("review.rate_label", { criterion: t(`review.${key}`), count: n })}
                      onPress={() => setDraft(prev => ({ ...prev, [key]: n }))}
                      style={{ minWidth: 44, minHeight: 48, alignItems: "center", justifyContent: "center" }}>
                      <Ico name="star" size={32} color={colors.text.score} filled={value !== null && n <= value} />
                    </Pressable>
                  ))}
                </View>
              </View>;
            })}
            {ratings ? <Text testID="review-global-rating" style={{ ...preset.small, color: colors.text.secondary, marginTop: spacing.xs }}>
              {t("review.global_rating", { rating: globalReviewRating(ratings).toFixed(1).replace(".", ",") })}
            </Text> : null}
          </View>

          <View style={{ gap: spacing.sm }}>
            <Text accessibilityRole="header" style={{ ...preset.body, fontFamily: "Gotham-Bold", fontSize: 16, lineHeight: 20, color: colors.text.primary }}>
              {t("betaAvis.optional")}
            </Text>
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.sm }}>
              {tiles.map(key => key === open
                ? <OpenPanel key={key} icon={TILE_ICONS[key]} label={t(`betaAvis.tile.${key}`)} width={contentWidth}
                    duration={reduceMotion ? 120 : 220} onFold={() => setOpen(null)} testID={`review-panel-${key}`}>{panel(key)}</OpenPanel>
                : <Tile key={key} testID={`review-tile-${key}`} icon={TILE_ICONS[key]} label={t(`betaAvis.tile.${key}`)} value={tileValue(key)}
                    width={tileWidth} onPress={() => setOpen(key)} />)}
            </View>
          </View>

          {error ? <Text accessibilityRole="alert" testID="review-error" style={{ ...preset.body, color: colors.text.primary }}>{error}</Text> : null}
        </ScrollView>
        <View style={{ paddingHorizontal: spacing.base, paddingVertical: spacing.sm, borderTopWidth: 1, borderTopColor: colors.border.subtle }}>
          <Pressable testID="review-submit" disabled={!canPublish} onPress={props.onSubmit} accessibilityRole="button"
            accessibilityState={{ disabled: !canPublish, busy: submitting }} accessibilityLabel={t("review.cta_save")}
            style={({ pressed }) => ({ minHeight: 48, paddingHorizontal: spacing.base, borderRadius: radius.full, alignItems: "center", justifyContent: "center",
              backgroundColor: canPublish ? colors.brand.honey : colors.surface.subtle, transform: [{ scale: pressed ? 0.98 : 1 }] })}>
            {submitting ? <ActivityIndicator color={colors.text.onBrand} />
              : <Text style={{ ...preset.body, fontFamily: "Gotham-Bold", fontSize: 16, lineHeight: 20, color: canPublish ? colors.text.onBrand : colors.text.secondary }}>
                {t("review.cta_save")}
              </Text>}
          </Pressable>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

function Tile({ icon, label, value, width, onPress, testID }: { icon: IconName; label: string; value: string | null; width: number; onPress: () => void; testID: string }) {
  const { t } = useTranslation();
  const { colors, spacing, radius, typography: { preset } } = useTheme();
  return <Pressable testID={testID} onPress={onPress} accessibilityRole="button" accessibilityState={{ expanded: false }}
    accessibilityLabel={value ? t("betaAvis.tile_filled_a11y", { label, value }) : t("betaAvis.tile_empty_a11y", { label })}
    style={({ pressed }) => ({ width, minHeight: 88, paddingVertical: spacing.sm, paddingHorizontal: spacing.xs, borderRadius: radius.md,
      alignItems: "center", justifyContent: "center", gap: spacing.xs, borderWidth: 1,
      borderStyle: value ? "solid" : "dashed", borderColor: value ? colors.border.hairline : colors.brand.deep,
      backgroundColor: value ? colors.surface.paper : colors.surface.base, transform: [{ scale: pressed ? 0.98 : 1 }] })}>
    <Ico name={icon} size={24} color={colors.brand.deep} />
    <Text numberOfLines={1} style={{ ...preset.small, color: colors.text.secondary, textAlign: "center" }}>{label}</Text>
    {value ? <Text numberOfLines={2} style={{ ...preset.small, fontFamily: "Gotham-Bold", color: colors.brand.deep, textAlign: "center" }}>{value}</Text> : null}
  </Pressable>;
}

function OpenPanel({ icon, label, width, duration, onFold, children, testID }: {
  icon: IconName; label: string; width: number; duration: number; onFold: () => void; children: ReactNode; testID: string;
}) {
  const { t } = useTranslation();
  const { colors, spacing, radius, typography: { preset } } = useTheme();
  const opacity = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(opacity, { toValue: 1, duration, easing: Easing.bezier(0.4, 0.2, 0.2, 1), useNativeDriver: true }).start();
  }, [opacity, duration]);
  return <Animated.View testID={testID} style={{ width, opacity, borderWidth: 1, borderColor: colors.border.hairline, borderRadius: radius.lg,
    backgroundColor: colors.surface.base, padding: spacing.base, gap: spacing.md }}>
    <Pressable onPress={onFold} accessibilityRole="button" accessibilityState={{ expanded: true }} accessibilityLabel={t("betaAvis.fold", { label })}
      style={{ minHeight: 44, flexDirection: "row", alignItems: "center", gap: spacing.sm }}>
      <Ico name={icon} size={24} color={colors.brand.deep} />
      <Text style={{ ...preset.body, fontFamily: "Gotham-Bold", flex: 1, color: colors.text.primary }}>{label}</Text>
      <Text style={{ ...preset.small, color: colors.text.secondary }}>{t("betaAvis.optional_short")}</Text>
      <Ico name="chevron-up" size={20} color={colors.brand.deep} />
    </Pressable>
    {children}
  </Animated.View>;
}

function DishPhoto({ source }: { source: ImageSourcePropType | undefined }) {
  const { colors, radius } = useTheme();
  const [failed, setFailed] = useState(false);
  return <View style={{ width: 56, height: 56, borderRadius: radius.md, overflow: "hidden", backgroundColor: colors.surface.paper,
    alignItems: "center", justifyContent: "center" }}>
    {source && !failed ? <Image accessible={false} source={source} resizeMode="cover" onError={() => setFailed(true)}
      style={{ position: "absolute", top: 0, left: 0, width: "100%", height: "100%" }} />
      : <Ico name="bowl" size={24} color={colors.brand.deep} />}
  </View>;
}

function DishPanel({ placeName, dishes, loading, dish, photo, disabled, onChange }: {
  placeName: string; dishes: CatalogDish[]; loading: boolean; dish: ReviewDish | null;
  photo: (dish: CatalogDish) => ImageSourcePropType | undefined; disabled: boolean; onChange: (dish: ReviewDish | null) => void;
}) {
  const { t } = useTranslation();
  const { colors, spacing, radius, typography: { preset } } = useTheme();
  const [query, setQuery] = useState("");
  if (dish) {
    const fromMenu = dishes.find(d => (dish.id && d.published?.id === dish.id) || normalizedMenuText(d.name) === normalizedMenuText(dish.name));
    const line = dish.offMenu ? t("betaAvis.dish_off_menu")
      : dish.price !== null ? t("betaAvis.dish_menu_price", { price: formatXof(dish.price) }) : t("betaAvis.dish_on_menu");
    return <View testID="review-dish-chosen" style={{ flexDirection: "row", alignItems: "center", gap: spacing.md, padding: spacing.sm,
      borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border.hairline, backgroundColor: colors.surface.paper }}>
      <DishPhoto source={!dish.offMenu && fromMenu ? photo(fromMenu) : undefined} />
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text numberOfLines={2} style={{ ...preset.body, fontFamily: "Gotham-Bold", color: colors.text.primary }}>{dish.name}</Text>
        <Text style={{ ...preset.small, color: colors.text.secondary }}>{line}</Text>
      </View>
      <Pressable testID="review-dish-remove" disabled={disabled} onPress={() => { onChange(null); setQuery(""); }} accessibilityRole="button"
        accessibilityLabel={t("betaAvis.dish_remove")}
        style={({ pressed }) => ({ width: 48, height: 48, borderRadius: radius.full, borderWidth: 1, borderColor: colors.border.hairline,
          backgroundColor: colors.surface.base, alignItems: "center", justifyContent: "center", transform: [{ scale: pressed ? 0.92 : 1 }] })}>
        <Ico name="trash" size={20} color={colors.state.closed} />
      </Pressable>
    </View>;
  }
  const results = searchMenuDishes(dishes, query);
  const typed = query.trim();
  const keepTyped = isTypedDishNew(dishes, typed) ? dishOffMenu(typed) : null;
  return <View style={{ gap: spacing.sm }}>
    <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.sm, minHeight: 48, paddingHorizontal: spacing.md,
      borderWidth: 1, borderColor: colors.border.strong, borderRadius: radius.md }}>
      <Ico name="search" size={20} color={colors.text.primary} />
      <TextInput testID="review-dish-search" value={query} onChangeText={setQuery} editable={!disabled} maxLength={80}
        returnKeyType="done" onSubmitEditing={() => { if (keepTyped && !results.length) onChange(keepTyped); }}
        placeholder={dishes.length ? (placeName ? t("betaAvis.dish_search", { place: placeName }) : t("betaAvis.dish_search_fallback")) : t("betaAvis.dish_name_only")}
        placeholderTextColor={colors.text.secondary} accessibilityLabel={t("betaAvis.tile.dish")}
        style={{ ...preset.body, flex: 1, color: colors.text.primary, paddingVertical: spacing.sm }} />
    </View>
    {loading && !dishes.length ? <ActivityIndicator accessibilityLabel={t("common.loading")} /> : null}
    {results.map(entry => (
      <Pressable key={entry.key} testID={`review-dish-option-${entry.key}`} disabled={disabled} onPress={() => onChange(dishFromMenu(entry))}
        accessibilityRole="button" accessibilityLabel={t("betaAvis.dish_choose", { name: entry.name })}
        style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: spacing.md, minHeight: 56, paddingVertical: spacing.xs,
          borderBottomWidth: 1, borderBottomColor: colors.border.hairline, backgroundColor: pressed ? colors.surface.subtle : "transparent" })}>
        <DishPhoto source={photo(entry)} />
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text numberOfLines={2} style={{ ...preset.body, fontFamily: "Gotham-Bold", color: colors.text.primary }}>{entry.name}</Text>
          {entry.price !== null ? <Text style={{ ...preset.small, color: colors.text.secondary }}>
            {t("betaAvis.dish_menu_price", { price: formatXof(entry.price) })}
          </Text> : null}
        </View>
        <Ico name="plus" size={20} color={colors.brand.deep} />
      </Pressable>
    ))}
    {keepTyped ? <Pressable testID="review-dish-keep-typed" disabled={disabled} onPress={() => onChange(keepTyped)} accessibilityRole="button"
      style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: spacing.sm, minHeight: 48, paddingHorizontal: spacing.md,
        borderWidth: 1, borderStyle: "dashed", borderColor: colors.brand.deep, borderRadius: radius.md,
        backgroundColor: pressed ? colors.surface.subtle : colors.surface.base })}>
      <Ico name="plus" size={20} color={colors.brand.deep} />
      <Text style={{ ...preset.body, fontFamily: "Gotham-Bold", flex: 1, color: colors.brand.deep }}>{t("betaAvis.dish_keep_typed", { name: keepTyped.name })}</Text>
    </Pressable> : null}
  </View>;
}

function PricePanel({ value, disabled, onChange }: { value: string; disabled: boolean; onChange: (value: string) => void }) {
  const { t } = useTranslation();
  const { colors, spacing, radius, typography: { preset } } = useTheme();
  const price = parsePricePaid(value);
  const outOfBounds = price !== null && !isPricePaidValid(price);
  return <View style={{ gap: spacing.xs }}>
    <Text style={{ ...preset.small, fontFamily: "Gotham-Bold", color: colors.brand.deep }}>{t("betaAvis.price_label")}</Text>
    <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.sm, minHeight: 48, paddingHorizontal: spacing.md,
      borderWidth: 1, borderColor: outOfBounds ? colors.state.danger : colors.border.strong, borderRadius: radius.md }}>
      <TextInput testID="review-price" value={value} editable={!disabled} keyboardType="number-pad" inputMode="numeric" maxLength={7}
        onChangeText={text => onChange(text.replace(/\D/g, "").slice(0, 7))} accessibilityLabel={t("betaAvis.price_label")}
        style={{ ...preset.body, flex: 1, color: colors.text.primary, paddingVertical: spacing.sm }} />
      <Text style={{ ...preset.body, color: colors.text.secondary }}>{t("betaAvis.price_unit")}</Text>
    </View>
    {outOfBounds
      ? <Text testID="review-price-bounds" accessibilityRole="alert" style={{ ...preset.small, color: colors.state.danger }}>
        {t("betaAvis.price_out_of_bounds", { min: formatXof(PRICE_PAID_MIN_XOF), max: formatXof(PRICE_PAID_MAX_XOF) })}
      </Text>
      : <Text style={{ ...preset.small, color: colors.text.secondary }}>{t("betaAvis.price_help")}</Text>}
  </View>;
}

function PhrasePanel({ value, disabled, onChange }: { value: string; disabled: boolean; onChange: (value: string) => void }) {
  const { t } = useTranslation();
  const { colors, spacing, radius, typography: { preset } } = useTheme();
  // Un ancien brouillon plus long que la phrase n'est jamais tronqué à l'affichage.
  const max = Math.max(PHRASE_MAX, value.length);
  return <View style={{ gap: spacing.xs }}>
    <TextInput testID="review-text" multiline value={value} editable={!disabled} maxLength={max} onChangeText={onChange}
      placeholder={t("review.text_placeholder")} placeholderTextColor={colors.text.secondary} accessibilityLabel={t("betaAvis.tile.phrase")}
      style={{ ...preset.body, color: colors.text.primary, minHeight: 48, padding: spacing.md, borderWidth: 1, borderColor: colors.border.strong,
        borderRadius: radius.md, textAlignVertical: "top" }} />
    <Text style={{ ...preset.small, color: colors.text.secondary, textAlign: "right" }}>{t("betaAvis.phrase_count", { count: value.length, max })}</Text>
  </View>;
}

function PhotosPanel({ uris, disabled, adding, onAdd, onRemove }: { uris: string[]; disabled: boolean; adding: boolean; onAdd: () => void; onRemove: (idx: number) => void }) {
  const { t } = useTranslation();
  const { colors, spacing, radius, typography: { preset } } = useTheme();
  return <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.sm }}>
    {uris.map((uri, idx) => (
      <View key={uri} style={{ width: 80 }}>
        <Image testID={`review-photo-${idx}`} source={{ uri }} style={{ width: 80, height: 80, borderRadius: radius.md }} accessibilityLabel={t("place.review_photo_alt")} />
        <Pressable disabled={disabled} accessibilityRole="button" accessibilityLabel={t("review.photo_remove")} onPress={() => onRemove(idx)}
          style={{ minHeight: 44, justifyContent: "center" }}>
          <Text style={{ ...preset.small, color: colors.text.secondary }}>{t("review.photo_remove")}</Text>
        </Pressable>
      </View>
    ))}
    {uris.length < 3 ? <Pressable testID="review-photo-add" disabled={disabled || adding} onPress={onAdd} accessibilityRole="button" accessibilityLabel={t("review.photo_add")}
      style={{ width: 80, minHeight: 80, borderWidth: 1, borderStyle: "dashed", borderColor: colors.brand.deep, borderRadius: radius.md, alignItems: "center", justifyContent: "center" }}>
      {adding ? <ActivityIndicator /> : <Ico name="camera" size={24} color={colors.brand.deep} />}
    </Pressable> : null}
  </View>;
}
