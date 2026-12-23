import { editorialColors } from "../../theme/tokens";
import { MotionPressable } from "../../motion";
import { Pressable, Text, TextInput, View, useWindowDimensions } from "react-native";
import { useTranslation } from "react-i18next";
import { useTheme } from "../../theme/ThemeProvider";
import { Ico } from "../primitives/Ico";
import { globalReviewRating, type StarRating } from "../../lib/review-ratings";
import { bindProducts, type ProductDraft } from "../../lib/review-products";
import { formatXof, isPricePaidValid, parsePricePaid } from "../../lib/review-structured";
import { placeDishes, normalizedMenuText } from "../../lib/place-menu-catalog";
import { useMenuItems } from "../../lib/use-menu-items";
import { menuDishPhoto } from "../place/place-menu-photos";
import { ProductArt, VisitProducts, VisitScores } from "./VisitProducts";
import { dishVisual } from "../../lib/dish-visual";
import { ambianceLabelKey } from "../../lib/ambiances";
import type { StructuredReviewProps } from "./StructuredReview";

type Props = Pick<StructuredReviewProps, "review" | "draft" | "setDraft" | "placeId" | "ready" | "submitting" | "addingPhoto" | "onAddPhoto">;
const score = (value: number) => String(Number(value.toFixed(2))).replace(".", ",");

function Grade({ label, name, value, onRate, disabled, testID }: {
  label: string; name: string; value: StarRating | null; onRate: (value: StarRating) => void; disabled: boolean; testID: string;
}) {
  const { t } = useTranslation();
  const { colors, typography: { preset } } = useTheme();
  const { width, fontScale } = useWindowDimensions();
  const narrow = width < 368 || fontScale > 1.1;
  return <View style={{ flexDirection: narrow ? "column" : "row", alignItems: narrow ? "stretch" : "center" }}>
    <Text style={{ ...preset.body, fontFamily: "Gotham-Bold", color: colors.text.primary, flexShrink: 1 }}>{label}</Text>
    <View accessibilityRole="radiogroup" accessibilityLabel={name}
      style={{ flexDirection: "row", flex: narrow ? undefined : 1, justifyContent: narrow ? "space-between" : "flex-end" }}>
      {([1, 2, 3, 4, 5] as const).map(n => <MotionPressable scaleTo={0.91} key={n} testID={`review-${testID}-${n}`} disabled={disabled}
        accessibilityRole="radio" accessibilityState={{ checked: n === value, disabled }}
        accessibilityLabel={t("review.rate_label", { criterion: name, count: n })} onPress={() => onRate(n)}
        style={({ pressed }) => ({ width: 44, minHeight: 48, alignItems: "center", justifyContent: "center",
          opacity: pressed ? .8 : 1 })}>
        <Ico name="star" size={24} color={value && n <= value ? colors.text.score : colors.text.tertiary} filled={!!value && n <= value} />
      </MotionPressable>)}
    </View>
  </View>;
}

function updateProduct({ review, setDraft }: Props, key: string, change: Partial<ProductDraft>) {
  setDraft(d => ({ ...d, products: bindProducts(review.products.map(p => p.dish), d).map(p => p.key === key ? { ...p, ...change } : p) }));
}

export function ProductRatings(props: Props) {
  const { review, draft, setDraft, placeId } = props;
  const { t } = useTranslation();
  const { colors, spacing, radius, typography: { preset } } = useTheme();
  const menu = useMenuItems(placeId);
  const dishes = placeDishes(placeId, menu.failed || menu.loading ? [] : menu.items);
  const disabled = !props.ready || props.submitting || props.addingPhoto;
  const label = t(review.shared.length > 1 ? "reviewProducts.taste" : "review.note_cuisine");
  return <View style={{ gap: spacing.sm }}>
    <Text style={{ ...preset.body, color: colors.text.secondary, marginBottom: spacing.xs }}>{t("reviewProducts.hint")}</Text>
    {review.shared.length > 1 ? <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center",
      padding: spacing.md, backgroundColor: colors.surface.inverse, borderTopLeftRadius: radius.md, borderTopRightRadius: radius.md }}>
      <Text style={{ ...preset.h3, color: colors.text.inverse }}>{t("review.note_cuisine")}</Text>
      <Text testID="review-cuisine" style={{ ...preset.h3, color: colors.brand.honey }}>{review.cuisine ? score(review.cuisine) + " / 5" : "—"}</Text>
    </View> : null}
    {review.products.map(({ key, dish, shared, rating }, i) => {
      const candidates = dish.offMenu ? [] : dishes.filter(d => dish.id ? d.published?.id === dish.id && d.name===dish.name :
        !d.published && normalizedMenuText(d.name)===normalizedMenuText(dish.name));
      const match=candidates.length===1?candidates[0]:undefined;
      const visual = match && dishVisual(placeId, match);
      const source = !visual && match && menuDishPhoto(placeId, match);
      const amount = dish.price ?? match?.price;
      const uri = review.photos.find(path => draft.photoTargets?.[path] === key);
      return <View key={key} style={{ borderRadius: radius.md, overflow: "hidden", backgroundColor: colors.surface.subtle }}>
        <Pressable accessibilityRole="checkbox" testID={`review-share-${i}`} accessibilityState={{ checked: shared, disabled }} disabled={disabled}
          accessibilityLabel={t("reviewProducts.share", { name: dish.name })} onPress={() => updateProduct(props, key, { shared: !shared })}
          style={({ pressed }) => ({ opacity: pressed ? .86 : 1 })}>
          <ProductArt height={shared ? 112 : 78} visual={visual ?? (source ? { source, illustration: false } : undefined)} uri={uri}
            badge={<View style={{ flexDirection: "row", alignItems: "center", gap: spacing.xs, borderRadius: radius.full,
              padding: 6, backgroundColor: shared ? editorialColors.badgeSun : editorialColors.cardBackground }}>
              {!shared ? <Text style={{ ...preset.small, color: editorialColors.pine }}>{t("reviewProducts.private")}</Text> : null}
              <Ico name={shared ? "check" : "plus"} size={16} color={editorialColors.pine} />
            </View>}>
            <Text style={{ ...preset.h3, color: editorialColors.white }}>{dish.name}</Text>
            {amount != null && amount >= 0 && Number.isFinite(amount) ? <Text style={{ ...preset.small, fontFamily: "Gotham-Medium", color: editorialColors.lemon }}>
              {t("betaAvis.dish_menu_price", { price: formatXof(amount) })}
            </Text> : null}
          </ProductArt>
        </Pressable>
        {shared ? <View style={{ paddingHorizontal: spacing.md, paddingVertical: spacing.xs }}>
          <Grade testID={`taste-${i}`} value={rating} label={label} name={label + " · " + dish.name} disabled={disabled}
            onRate={n => updateProduct(props, key, { rating: n })} />
        </View> : null}
      </View>;
    })}
    {review.shared.length ? <View testID="review-visit-context" style={{ paddingHorizontal: spacing.md, paddingVertical: spacing.xs,
      borderRadius: radius.md, backgroundColor: colors.surface.editorial }}>
      {(["note_cadre", "note_service"] as const).map(key => <View key={key}
        style={{ borderBottomWidth: key === "note_cadre" ? 1 : 0, borderColor: colors.border.subtle }}>
        <Grade label={t(`review.${key}`)} name={t(`review.${key}`)} value={draft[key]} testID={key} disabled={disabled}
          onRate={n => setDraft(prev => ({ ...prev, [key]: n }))} />
      </View>)}
    </View> : null}
  </View>;
}

export function ProductDetails(props: Props) {
  const { review, ready, submitting, addingPhoto, onAddPhoto, draft } = props;
  const locked = !ready || submitting || addingPhoto;
  const { width, fontScale } = useWindowDimensions();
  const narrow = width < 365 || fontScale > 1.1;
  const { t } = useTranslation();
  const { colors, spacing, radius, typography: { preset } } = useTheme();
  const input = { ...preset.body, color: colors.text.primary, borderColor: colors.border.strong, minHeight: 48,
    padding: spacing.sm, borderWidth: 1, borderRadius: radius.md };
  return <View style={{ gap: spacing.md }}>
    {review.shared.map(({ key, dish, comment, pricePaid }, i) => <View key={key} style={{ gap: spacing.sm }}>
      <Text style={{ ...preset.body, fontFamily: "Gotham-Bold", color: colors.text.primary }}>{dish.name}</Text>
      <View style={{ flexDirection: narrow ? "column" : "row", alignItems: narrow ? "stretch" : "center", gap: spacing.sm }}>
        <TextInput multiline testID={`review-comment-${i}`} value={comment} maxLength={420} editable={ready && !submitting}
          accessibilityLabel={t("reviewProducts.about", { name: dish.name })} placeholder={t("reviewProducts.comment")}
          placeholderTextColor={colors.text.secondary} style={{ ...input, ...(narrow ? {} : { flex: 1 }) }}
          onChangeText={text => updateProduct(props, key, { comment: text })} />
        <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.xs }}>
        <TextInput testID={`review-paid-${i}`} value={pricePaid} keyboardType="number-pad" inputMode="numeric" maxLength={7} editable={ready && !submitting}
          accessibilityLabel={t("reviewProducts.paid", { name: dish.name })} placeholder={t("reviewProducts.price")}
          placeholderTextColor={colors.text.secondary} style={{ ...input, width: 95 }}
          onChangeText={text => updateProduct(props, key, { pricePaid: text.replace(/\D/g, "") })} />
        <Text style={{ ...preset.small, color: colors.text.secondary }}>{t("betaAvis.price_unit")}</Text>
        </View>
      </View>
      <View>
        <Pressable testID={`review-photo-product-${i}`} accessibilityRole="button" accessibilityLabel={t("reviewProducts.photos") + " · " + dish.name}
          disabled={locked || draft.photoUris.length >= 3} onPress={() => onAddPhoto(key)}
          style={{ flexDirection: "row", gap: spacing.sm, alignItems: "center", minHeight: 44, opacity: draft.photoUris.length >= 3 ? .5 : 1 }}>
          <Ico name="camera" color={colors.brand.deep} />
          <Text style={{ ...preset.small, color: colors.brand.deep, fontFamily: "Gotham-Bold" }}>{t("reviewProducts.photos")}</Text>
        </Pressable>
      </View>
    </View>)}
  </View>;
}

export function ReviewPreview({ review, draft, showPrice, showAmbiances, placeId }: StructuredReviewProps) {
  const menu = useMenuItems(placeId);
  const { t } = useTranslation();
  const { colors, spacing, radius, typography: { preset } } = useTheme();
  const { ratings } = review;
  if (!ratings) return null;
  const price = showPrice ? parsePricePaid(draft.pricePaid ?? "") : null;
  const extras = [...draft.tags.map(tag => t(`review.tags.${tag}`)), ...(showAmbiances ? (draft.ambiances ?? []).map(code => t(ambianceLabelKey(code))) : [])];
  return <View testID="review-preview" style={{ gap: spacing.md }}>
    <View style={{ backgroundColor: colors.surface.subtle, borderRadius: radius.lg, overflow: "hidden" }}>
      <View style={{ backgroundColor: colors.surface.inverse, padding: spacing.md, flexDirection: "row", alignItems: "center", gap: spacing.sm }}>
        <Text style={{ ...preset.body, color: colors.text.inverse, flex: 1 }}>{t("reviewProducts.meal")}</Text>
        <Text testID="review-global-rating" style={{ ...preset.h2, color: colors.brand.honey }}>{globalReviewRating(ratings).toFixed(1).replace(".", ",") + " / 5"}</Text>
      </View>
      <View style={{ padding: spacing.sm, gap: spacing.sm }}>
        <VisitProducts scope="preview" products={review.reviewProducts} photos={review.photos} menu={menu.failed || menu.loading ? [] : menu.items} placeId={placeId} />
        <VisitScores visit={ratings} includeKitchen literal />
      </View>
    </View>
    <Text style={{ ...preset.small, color: colors.text.secondary }}>{t("reviewProducts.how")}</Text>
    {draft.text.trim() ? <Text style={{ ...preset.body, color: colors.text.primary }}>{draft.text.trim()}</Text> : null}
    {review.minutes ? <Text style={{ ...preset.small, color: colors.text.secondary }}>{t("reviewProducts.wait", { minutes: review.minutes })}</Text> : null}
    {isPricePaidValid(price) ? <Text style={{ ...preset.small, color: colors.text.secondary }}>{t("reviewProducts.person", { price: formatXof(price) })}</Text> : null}
    {extras.length ? <Text style={{ ...preset.small, color: colors.text.secondary }}>{extras.join(" · ")}</Text> : null}
  </View>;
}
