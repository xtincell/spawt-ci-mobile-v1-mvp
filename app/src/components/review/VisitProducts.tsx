import { MotionPressable } from "../../motion";
import { editorialColors } from "../../theme/tokens";
import { useState, type ReactNode } from "react";
import { Image, StyleSheet, Text, View, useWindowDimensions } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { useTranslation } from "react-i18next";
import { useTheme } from "../../theme/ThemeProvider";
import { Ico } from "../primitives/Ico";
import { dishVisual, visualDish, type DishVisual } from "../../lib/dish-visual";
import { useMenuItems } from "../../lib/use-menu-items";
import { formatXof } from "../../lib/review-structured";
import { isStarRating } from "../../lib/review-ratings";
import type { MenuItem } from "../../lib/outings";
import type { ReviewProduct } from "../../types/spawt";

type VisitProps = {
  placeId: string;
  products: readonly ReviewProduct[];
  photos: readonly string[];
  onDish?: (id: string) => void;
  scope: "place" | "bande" | "feed" | "preview";
};
type PlateProps = VisitProps & { menu: readonly MenuItem[] };

// Les indices sont déjà relatifs aux URL signées. Une photo sans propriétaire
// unique reste sur la visite et ne sert jamais de preuve pour un plat.
function allocate(products: VisitProps["products"], photos: VisitProps["photos"]) {
  const pictures: string[][] = products.map(() => []);
  const general: string[] = [];
  photos.forEach((uri, index) => {
    if (!uri?.trim()) return;
    const owners = products.flatMap((p, i) => p.photo_indexes?.includes(index) ? [i] : []);
    if (owners.length === 1) pictures[owners[0]!]!.push(uri);
    else general.push(uri);
  });
  return { pictures, general };
}

function Thumbnail({ uri }: { uri: string }) {
  const { t } = useTranslation();
  const { radius } = useTheme();
  const [failed, setFailed] = useState(false);
  return failed ? null : <Image source={{ uri }} onError={() => setFailed(true)} accessibilityLabel={t("place.review_photo_alt")}
    style={{ width: 62, height: 62, borderRadius: radius.md }} />;
}
function Thumbnails({ urls }: { urls: string[] }) {
  const { spacing } = useTheme();
  return urls.length ? <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.xs }}>
    {urls.map((uri, i) => <Thumbnail key={uri + i} uri={uri} />)}
  </View> : null;
}

// Photo du visiteur, puis visuel publié du même produit, puis illustration
// explicite. En cas de refus ou de lien expiré, la légende reste accessible.
export function ProductArt({ visual, uri, children, badge, height, testID }: {
  visual: DishVisual | undefined; uri?: string | undefined; children: ReactNode; badge?: ReactNode;
  height: number; testID?: string;
}) {
  const { t } = useTranslation();
  const { colors, spacing, radius, typography: { preset } } = useTheme();
  const [failed, setFailed] = useState<string[]>([]);
  const sources = [
    ...(uri ? [{ source: { uri }, illustration: false }] : []),
    ...(visual ? [visual] : []),
    ...(visual?.fallback ? [{ source: visual.fallback, illustration: true }] : []),
  ];
  const image = sources.find(v => !failed.includes(JSON.stringify(v.source)));
  return <View testID={testID} style={{ minHeight: height, overflow: "hidden", borderRadius: radius.md,
    backgroundColor: editorialColors.ratingForest, justifyContent: "space-between", padding: spacing.sm, gap: spacing.sm }}>
    {image ? <Image key={JSON.stringify(image.source)} accessible={false} source={image.source}
      onError={() => setFailed(previous => [...previous, JSON.stringify(image.source)])}
      resizeMode="cover" style={{ ...StyleSheet.absoluteFillObject, width: "100%", height: "100%" }} /> :
      <View style={{ ...StyleSheet.absoluteFillObject, alignItems: "center", justifyContent: "center", opacity: .26 }}>
        <Ico name="fork" size={40} color={editorialColors.white} />
      </View>}
    <LinearGradient pointerEvents="none" colors={["rgba(4,24,15,0.13)", "rgba(4,24,15,0.15)", "rgba(1,18,11,0.95)"]}
      locations={[0, .28, 1]} style={StyleSheet.absoluteFill} />
    <View style={{ flexDirection: "row", justifyContent: "flex-end", alignItems: "center", gap: spacing.xs }}>{badge}</View>
    <View style={{ gap: 3 }}>
      {image?.illustration ? <Text style={{ ...preset.caption, fontFamily: "Gotham-Medium", letterSpacing: 0, color: editorialColors.white,
        alignSelf: "flex-start", paddingHorizontal: spacing.xs, backgroundColor: colors.overlay.scrim, borderRadius: 4 }}>{t("dico.illustration")}</Text> : null}
      {children}
    </View>
  </View>;
}

function Plate({ product, entry, pictures, index, duo, scope, onDish }: {
  product: ReviewProduct; entry: MenuItem | undefined; pictures: string[]; index: number; duo: boolean;
  scope: VisitProps["scope"]; onDish: VisitProps["onDish"];
}) {
  const { t } = useTranslation();
  const { spacing, colors, radius, typography: { preset } } = useTheme();
  const { width, fontScale } = useWindowDimensions();
  const row = !duo && width >= 320 && fontScale <= 1.15 && !!product.comment;
  const detail = scope === "bande";
  const link = scope === "place" ? entry?.id : product.id;
  const canOpen = Boolean(link && onDish);
  const visual = entry ? dishVisual(entry.place_id, visualDish(entry)) : undefined;
  const paid = product.price_paid_xof;
  const amount = typeof paid === "number" && Number.isFinite(paid) && paid >= 0
    ? scope === "place" ? t("reviewProducts.price") + " · " + t("outings.price", { price: formatXof(paid) })
      : t("reviewProducts.paidAmount", { price: formatXof(paid) })
    : entry?.price_xof != null && Number.isFinite(entry.price_xof) && entry.price_xof >= 0
      ? t("betaAvis.dish_menu_price", { price: formatXof(entry.price_xof) }) : null;
  const rating = isStarRating(product.rating) ? <View style={{ backgroundColor: editorialColors.cream, paddingVertical: 3,
    borderRadius: radius.full, gap: 3, alignSelf: "flex-start", paddingHorizontal: 7, flexDirection: "row", alignItems: "center", flexWrap: "wrap" }}>
    <Ico name="star" size={14} color={editorialColors.ratingStar} filled />
    {detail ? <Text style={{ ...preset.small, color: editorialColors.deep }}>{t("reviewProducts.taste")}</Text> : null}
    <Text accessibilityLabel={t("review.rate_label", { criterion: t("reviewProducts.taste"), count: product.rating })}
      style={{ ...preset.small, color: editorialColors.deep, fontFamily: "Gotham-Bold" }}>{detail ? t("betaSocial.avis.out_of_5", { n: product.rating }) : product.rating + "/5"}</Text>
  </View> : null;
  const art = <ProductArt visual={visual} uri={pictures[0]} height={duo ? 174 : row ? 126 : 168} badge={!row ? rating : null}>
    <View style={{ flexDirection: "row", alignItems: "center" }}>
      <Text style={{ ...preset.body, fontFamily: "Gotham-Bold", color: editorialColors.white, fontSize: 14, lineHeight: 18, flexShrink: 1 }}>{product.name}</Text>
      {canOpen ? <Ico name="chevron-right" size={14} color={editorialColors.white} /> : null}
    </View>
    {amount ? <Text style={{ ...preset.small, color: editorialColors.lemon, fontFamily: "Gotham-Medium" }}>{amount}</Text> : null}
  </ProductArt>;
  const testID = scope === "place" ? "product-opinion-" : scope + "-product-";
  const dishID = scope === "place" ? "opinion-dish-" : scope + "-dish-";
  return <View testID={testID + index} style={{ ...(duo ? { flex: 1, minWidth: 0 } : {}),
    flexDirection: row ? "row" : "column", alignItems: row ? "center" : "stretch", gap: spacing.sm }}>
    <View style={row ? { flex: 1.1, minWidth: 0 } : {}}>
      {canOpen ? <MotionPressable accessibilityRole="button" accessibilityLabel={product.name}
        testID={dishID + index} onPress={() => onDish?.(link!)}
        style={({ pressed }) => ({ opacity: pressed ? .86 : 1 })}>{art}</MotionPressable> : art}
    </View>
    {product.comment || pictures.length > 1 ? <View style={{ gap: spacing.xs, ...(row ? { flex: 1 } : {}) }}>
      {row ? rating : null}
      {product.comment ? <Text style={{ ...preset.small, color: colors.text.primary, lineHeight: 18 }}>
        {detail ? t("betaSocial.quote", { text: product.comment }) : product.comment}
      </Text> : null}
      <Thumbnails urls={pictures.slice(1)} />
    </View> : null}
  </View>;
}

export function VisitProducts({ products, photos, scope, placeId, menu, onDish }: PlateProps) {
  const { spacing } = useTheme();
  const { width, fontScale } = useWindowDimensions();
  const { pictures, general } = allocate(products, photos);
  const duo = products.length === 2 && width >= 320 && fontScale <= 1.15
    && products.every(p => p.name.length <= 30 && (p.comment?.length ?? 0) <= 72 && !p.comment?.includes("\n"));
  return <View style={{ gap: spacing.sm }}>
    {products.length ? <View testID={duo ? "review-duo" : "review-lines"} style={{ flexDirection: duo ? "row" : "column", gap: spacing.sm }}>
      {products.map((product, i) => {
        const matches = product.id ? menu.filter(m => m.id === product.id && m.place_id === placeId && m.is_published && m.name === product.name) : [];
        return <Plate key={JSON.stringify([product.id, product.name, i])} product={product}
          entry={matches.length === 1 ? matches[0] : undefined} pictures={pictures[i]!} index={i} duo={duo} scope={scope} onDish={onDish} />;
      })}
    </View> : null}
    <Thumbnails urls={general} />
  </View>;
}

// Le fil partage le catalogue mis en cache pour une révision du contenu.
// La vue d'un seul témoignage ne lit que la carte de l'établissement concerné.
export function PublicVisitProducts(props: VisitProps) {
  const menu = useMenuItems(props.scope === "feed" ? undefined : props.placeId);
  return <VisitProducts {...props} menu={menu.loading || menu.failed ? [] : menu.items} />;
}

export function VisitScores({ visit, includeKitchen = false, literal = false }: {
  visit: {note_cuisine?: number | null; note_cadre?: number | null; note_service?: number | null};
  includeKitchen?: boolean; literal?: boolean;
}) {
  const { t } = useTranslation();
  const { colors, spacing, radius, typography: { preset } } = useTheme();
  const data = [
    ...(includeKitchen ? [["cuisine", visit.note_cuisine, "fork"] as const] : []),
    ["cadre", visit.note_cadre, "home"] as const,
    ["service", visit.note_service, "serving"] as const,
  ].filter(([, n]) => typeof n === "number" && n >= 1 && n <= 5);
  if (!data.length) return null;
  return <View testID="visit-scores" style={{ flexDirection: "row", flexWrap: "wrap", backgroundColor: colors.surface.editorial,
    borderRadius: radius.md, paddingVertical: spacing.md, rowGap: spacing.sm, justifyContent: "center" }}>
    {data.map(([key, n, icon], index) => <View key={key} style={{ flexDirection: "row", flexWrap: "wrap", flexGrow: 1,
      paddingHorizontal: spacing.xs, gap: 4, borderLeftWidth: index ? 1 : 0, borderColor: colors.border.strong,
      alignItems: "center", justifyContent: "center" }}>
      <Ico name={icon} size={15} color={colors.brand.deep} />
      <Text style={{ ...preset.small, color: colors.brand.deep }}>{t(`betaSocial.${key}`)}</Text>
      <Text style={{ ...preset.small, fontFamily: "Gotham-Bold", color: colors.brand.deep }}>
        {literal ? String(Math.round(n! * 10) / 10).replace(".", ",") + "/5" :
          t("betaSocial.avis.out_of_5", { n: Number.isInteger(n) ? n : String(Math.round(n! * 10) / 10).replace(".", ",") })}
      </Text>
    </View>)}
  </View>;
}
