// La carte du fil de la Bande (bêta 2, drapeau `beta-social`), maquette `bande-fil`.
//
// Un conteneur, jamais un bouton dans une surface touchable. Trois parties :
//   - la tête : visage, « Prénom a spawté Lieu », stade et date → la page du Spawter ; la note à droite
//     (ou le cœur rouge d'un coup de cœur) ;
//   - la photo ouvre le produit associé ou le lieu. Les mots et la note ouvrent l'avis ;
//   - les gestes, libellés, sous la zone : « Utile » (un avis, pas le sien) et « Enregistrer ».
// Les produits partagés gardent chacun leur photo et leur prix. La visite n'a qu'un cadre et un service.

import { MotionPressable } from "../../motion";
import type { ReactNode } from "react";
import { Image, Text, View } from "react-native";
import { useRouter } from "expo-router";
import { useTranslation } from "react-i18next";
import { useTheme } from "../../theme/ThemeProvider";
import { Ico } from "../primitives/Ico";
import { PublicVisitProducts, VisitScores } from "../review/VisitProducts";
import { SpawterAvatar } from "../SpawterAvatar";
import { BandeIco } from "./BandeIco";
import { BandeNote, PressVeil } from "./BandeParts";
import { formatBandeDate, formatNote, tripleNote, type DateWords } from "../../lib/bande-social";
import type { MeuteActivityItem } from "../../lib/data-source";

export function stadeLabel(t: (key: string, o: { defaultValue: string }) => string, stade: string | null | undefined): string {
  return stade ? t(`stade.${stade}`, { defaultValue: stade.charAt(0).toUpperCase() + stade.slice(1) }) : "";
}

export function BandeFilCard({ item, words, own, saved, onSave, useful }: {
  item: MeuteActivityItem;
  words: DateWords;
  own: boolean;
  saved: boolean;
  onSave: () => void;
  useful: { available: boolean; on: boolean; onToggle: () => void };
}) {
  const theme = useTheme();
  const { colors, spacing, radius, typography: { preset } } = theme;
  const router = useRouter();
  const { t } = useTranslation();
  const review = item.kind === "review";
  const name = item.spawter_display_name;
  const note = review ? formatNote(item.note_globale ?? item.note_etoiles) : null;
  const triple = review ? tripleNote(item) : null;
  const products = review ? item.review_products ?? [] : [];
  const photo = review ? item.photos?.[0] ?? null : item.place_cover_photo_url ?? null;
  const date = formatBandeDate(item.created_at, words);
  const stade = stadeLabel(t, item.spawter_stade);
  const meta = [stade, date].filter(Boolean).join(" · ");
  const showUseful = review && useful.available && !own;
  const openSpawter = () => item.spawter_id && router.push({ pathname: "/bande/spawter/[id]", params: { id: item.spawter_id } });
  const openZone = () => (review
    ? router.push({ pathname: "/bande/avis/[id]", params: { id: item.id } })
    : router.push(`/place/${item.place_id}`));

  const geste = (key: string, label: string, aria: string, icon: ReactNode, onPress: () => void, pressedState: boolean, first: boolean) => (
    <MotionPressable
      key={key}
      testID={`bande-${key}-${item.id}`}
      accessibilityRole="button"
      accessibilityLabel={aria}
      accessibilityState={{ selected: pressedState }}
      onPress={onPress}
      style={({ pressed }) => ({
        flex: 1, minHeight: 48, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: spacing.xs,
        borderLeftWidth: first ? 0 : 1, borderLeftColor: colors.border.hairline,
        backgroundColor: pressedState && key === "useful" ? colors.surface.subtle : "transparent",
        opacity: pressed ? 0.88 : 1,
      })}
    >
      {icon}
      <Text style={{ ...preset.body, fontFamily: "Gotham-Bold", color: colors.text.primary }}>{label}</Text>
    </MotionPressable>
  );

  return (
    <View
      testID={`bande-card-${item.kind}-${item.id}`}
      style={{ marginBottom: spacing.base, borderWidth: 1, borderColor: colors.border.hairline, borderRadius: radius.lg, overflow: "hidden", backgroundColor: colors.surface.raised }}
    >
      <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.sm, paddingVertical: spacing.sm, paddingLeft: spacing.sm, paddingRight: spacing.md }}>
        <MotionPressable scaleTo={0.988}
          testID={`bande-who-${item.id}`}
          accessibilityRole="button"
          accessibilityLabel={t("betaSocial.fil.who_aria", { name, stade: stade || t("betaSocial.fil.spawter") })}
          disabled={!item.spawter_id}
          onPress={openSpawter}
          style={{ flex: 1, minHeight: 48, flexDirection: "row", alignItems: "center", gap: spacing.md, padding: spacing.xs, borderRadius: radius.md }}
        >
          {({ pressed }) => <>
            <SpawterAvatar url={item.spawter_avatar_url} size={44} />
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text style={{ ...preset.body, color: colors.text.primary }}>
                <Text style={{ fontFamily: "Gotham-Bold", color: colors.text.score }}>{name}</Text>
                {review ? t("betaSocial.fil.spawted") : t("betaSocial.fil.coup")}
                <Text style={{ fontFamily: "Gotham-Bold" }}>{item.place_name}</Text>
              </Text>
              {meta ? <Text style={{ ...preset.small, color: colors.text.secondary }}>{meta}</Text> : null}
            </View>
            <PressVeil pressed={pressed} radius={radius.md} />
          </>}
        </MotionPressable>
        {review && note ? <BandeNote value={note} label={t("betaSocial.fil.note_aria", { note })} /> : null}
        {!review ? <View accessible accessibilityLabel={t("betaSocial.fil.coup_aria")}><Ico name="heart" size={20} color={colors.state.danger} filled /></View> : null}
      </View>

      {products.length ? <View style={{ marginHorizontal: spacing.md, marginBottom: spacing.sm, gap: spacing.sm }}>
        <PublicVisitProducts placeId={item.place_id} scope="feed" products={products} photos={item.photos ?? []}
          onDish={dishId => router.push({ pathname: "/place/[id]", params: { id: item.place_id, dishId } })} />
        <VisitScores visit={item} />
      </View> : photo ? <MotionPressable
        testID={`bande-photo-${item.id}`}
        accessibilityRole="button"
        accessibilityLabel={t("betaSocial.fil.fiche_aria", { place: item.place_name })}
        onPress={() => review && item.photo_dish_id
          ? router.push({ pathname: "/place/[id]", params: { id: item.place_id, dishId: item.photo_dish_id } })
          : router.push(`/place/${item.place_id}`)}
        style={({ pressed }) => ({ marginHorizontal: spacing.md, marginBottom: spacing.sm, opacity: pressed ? 0.8 : 1 })}
      >
        <Image accessible={false} source={{ uri: photo }} resizeMode="cover" style={{ width: "100%", height: 200, borderRadius: radius.md, backgroundColor: colors.surface.subtle }} />
      </MotionPressable> : null}
      <MotionPressable scaleTo={0.988}
        testID={`bande-zone-${item.id}`}
        accessibilityRole="button"
        accessibilityLabel={review ? t("betaSocial.fil.read_aria", { name, place: item.place_name }) : t("betaSocial.fil.fiche_aria", { place: item.place_name })}
        onPress={openZone}
        style={{ gap: spacing.sm, paddingHorizontal: spacing.md, paddingBottom: spacing.md }}
      >
        {({ pressed }) => <>
          {review && item.texte_avis ? (
            <Text numberOfLines={2} style={{ ...preset.body, color: colors.text.primary }}>{t("betaSocial.quote", { text: item.texte_avis.trim() })}</Text>
          ) : null}
          {!products.length && triple ? <Text style={{ ...preset.small, color: colors.text.secondary }}>{t("betaSocial.triple", { cuisine: triple[0], cadre: triple[1], service: triple[2] })}</Text> : null}
          {review && item.tags?.length ? (
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.sm }}>
              {item.tags.slice(0, 3).map((tag) => (
                <View key={tag} style={{ paddingHorizontal: spacing.md, paddingVertical: spacing.xs, borderRadius: radius.full, backgroundColor: colors.surface.subtle }}>
                  <Text style={{ ...preset.small, fontFamily: "Gotham-Medium", color: colors.text.primary }}>{t(`review.tags.${tag}`, { defaultValue: tag })}</Text>
                </View>
              ))}
            </View>
          ) : null}
          <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.xs }}>
            <Text style={{ ...preset.body, fontFamily: "Gotham-Bold", color: colors.brand.deep }}>{review ? t("betaSocial.fil.read") : t("betaSocial.fil.see_fiche")}</Text>
            <Ico name="chevron-right" size={16} color={colors.brand.deep} />
          </View>
          <PressVeil pressed={pressed} />
        </>}
      </MotionPressable>

      <View style={{ flexDirection: "row", borderTopWidth: 1, borderTopColor: colors.border.hairline }}>
        {showUseful ? geste("useful", t("betaSocial.useful"), t("betaSocial.useful_aria", { name }),
          <BandeIco name="ampoule" size={20} color={useful.on ? colors.brand.accent : colors.brand.deep} filled={useful.on} />,
          useful.onToggle, useful.on, true) : null}
        {geste("save", saved ? t("betaSocial.saved") : t("betaSocial.save"), t("betaSocial.save_aria", { place: item.place_name }),
          <Ico name="bookmark" size={20} color={saved ? colors.brand.accent : colors.text.primary} filled={saved} />,
          onSave, saved, !showUseful)}
      </View>
    </View>
  );
}
