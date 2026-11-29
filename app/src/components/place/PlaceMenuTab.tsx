import { useEffect, useState } from "react";
import { Modal, Pressable, ScrollView, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useLocalSearchParams } from "expo-router";
import { useTranslation } from "react-i18next";
import { useTheme } from "../../theme/ThemeProvider";
import { EmptyState } from "../EmptyState";
import { Ico } from "../primitives/Ico";
import { resolveMenuUrls } from "../../lib/place-contributions";
import { useMenuItems } from "../../lib/use-menu-items";
import { readMenuDocuments, type MenuDocument } from "../../lib/place-menu-documents";
import { useContentRevision } from "../../lib/content-sync";
import { type MenuItem } from "../../lib/outings";
import { MenuItemCard } from "../MenuItemCard";
import { DataLoadNotice } from "../DataLoadNotice";
import { MenuDocuments, type ReadableMenu } from "./MenuDocumentViewer";

interface Props { urls: readonly string[]; placeId?: string }
type Source = { source_label?: string | null | undefined; observed_on?: string | null | undefined };

function groupBy<T>(rows: readonly T[], keyOf: (row: T) => string) {
  const groups = new Map<string, T[]>();
  for (const row of rows) {
    const key = keyOf(row);
    const list = groups.get(key);
    if (list) list.push(row);
    else groups.set(key, [row]);
  }
  return groups;
}

function Information({ rows, close }: { rows: Source[]; close: () => void }) {
  const { t } = useTranslation();
  const { colors, spacing, typography: { preset } } = useTheme();
  const sources = groupBy(rows.filter(row => row.source_label?.trim() || row.observed_on), row => row.source_label?.trim() || t("menu_detail.menu_snapshot"));
  return <Modal visible animationType="slide" onRequestClose={close}>
    <SafeAreaView testID="menu-information-sheet" style={{ flex: 1, backgroundColor: colors.surface.base }}>
      <ScrollView contentContainerStyle={{ padding: spacing.lg, gap: spacing.base }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.sm }}>
          <Text accessibilityRole="header" style={{ ...preset.h2, flex: 1, color: colors.text.primary }}>{t("menu_detail.info")}</Text>
          <Pressable accessibilityRole="button" accessibilityLabel={t("menu_detail.close")} onPress={close}
            style={{ minWidth: 44, minHeight: 44, alignItems: "center", justifyContent: "center" }}><Ico name="close" /></Pressable>
        </View>
        {sources.size === 0 && <Text style={{ ...preset.body, color: colors.text.secondary }}>{t("menu_detail.no_metadata")}</Text>}
        {[...sources].map(([label, records]) => {
          const dates = [...new Set(records.map(r => r.observed_on).filter((d): d is string => typeof d === "string" && /^\d{4}-\d{2}-\d{2}$/.test(d)))].sort().reverse();
          return <View key={label} style={{ gap: spacing.xs }}>
            <Text style={{ ...preset.h3, color: colors.text.primary }}>{label}</Text>
            {dates.map(d => <Text key={d} style={{ ...preset.body, color: colors.text.secondary }}>{t("outings.observed", { date: d.split("-").reverse().join("/") })}</Text>)}
          </View>;
        })}
      </ScrollView>
    </SafeAreaView>
  </Modal>;
}

function legacyImages(urls: readonly string[]) {
  return urls.filter(url => /^storage:\/\//i.test(url) || /^https?:\/\/.+\.(?:png|jpe?g|webp|gif|avif)(?:[?#].*)?$/i.test(url));
}

function useMenuMedia(urls: readonly string[], placeId?: string) {
  const { t } = useTranslation();
  const revision = useContentRevision();
  const [documents, setDocuments] = useState<MenuDocument[]>([]);
  const [storageUrls, setStorageUrls] = useState<string[]>([]);
  const [loading, setLoading] = useState(Boolean(placeId));
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const imageUrls = legacyImages(urls);
  const refs = JSON.stringify(imageUrls.filter(url => url.startsWith("storage://")));
  useEffect(() => {
    let active = true;
    const refsToResolve = JSON.parse(refs) as string[];
    setFailed(false); setLoading(Boolean(placeId || refsToResolve.length));
    const docs = placeId ? readMenuDocuments(placeId).then(value => { if (active) setDocuments(value); }) : Promise.resolve();
    const images = refsToResolve.length
      ? resolveMenuUrls(refsToResolve).then(value => { if (active) setStorageUrls(value); }) : Promise.resolve();
    void Promise.allSettled([docs, images]).then(outcomes => {
      if (active) { setFailed(outcomes.some(result => result.status === "rejected")); setLoading(false); }
    });
    return () => { active = false; };
  }, [placeId, refs, revision, attempt]);
  const files: ReadableMenu[] = [...documents];
  const known = new Set(documents.flatMap(d => d.pages.map(p => p.image_url)));
  const photos = [...new Set([...imageUrls.filter(url => !url.startsWith("storage://")), ...(refs !== "[]" ? storageUrls : [])])];
  photos.filter(url => !known.has(url)).forEach((url, index) => files.push({
    id: "photo-" + index, title: t("menu_detail.photo_name", { number: index + 1 }), pages: [{ image_url: url }],
  }));
  return { documents, files, failed, loading, retry: () => setAttempt(n => n + 1) };
}

function EmptyMenu() {
  const { t } = useTranslation();
  return <EmptyState icon="fork" title={t("place.menu_empty_title")} body={t("place.menu_empty_body")} />;
}

const formatOrder = ["brunch", "a la carte", "boissons"];
function formatPriority(label: string) {
  const index = formatOrder.indexOf(label.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase());
  return index < 0 ? formatOrder.length : index;
}

function StructuredMenu({ urls, placeId }: { urls: readonly string[]; placeId: string }) {
  const { t } = useTranslation();
  const { colors, spacing, radius, typography: { preset } } = useTheme();
  const menu = useMenuItems(placeId);
  const media = useMenuMedia(urls, placeId);
  const params = useLocalSearchParams<{ dish?: string }>();
  const [chosen, choose] = useState<string | null>(null);
  const [showInfo, setShowInfo] = useState(false);
  const [focused, setFocused] = useState(true);
  const sorted = [...menu.items].sort((a, b) =>
    (a.menu_position ?? Infinity) - (b.menu_position ?? Infinity) || a.name.localeCompare(b.name, "fr"));
  const formatOf = (item: MenuItem) => item.menu_label?.trim() || "";
  const formats = groupBy(sorted, formatOf);
  const names = [...formats.keys()].sort((a, b) => formatPriority(a) - formatPriority(b) || a.localeCompare(b, "fr"));
  const linked = menu.items.find(item => item.id === params.dish);
  const active = chosen !== null && formats.has(chosen) ? chosen : linked ? formatOf(linked) : (names[0] ?? "");
  const section = groupBy(formats.get(active) ?? [], item => item.menu_section?.trim() || "");
  const hasData = Boolean(menu.items.length || media.files.length);
  const showLinked = Boolean(linked && focused && formatOf(linked) === active);
  const retry = () => { menu.reload(); media.retry(); };

  return <View testID="place-native-menu" style={{ gap: spacing.base }}>
    {hasData && <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.sm }}>
      <Text accessibilityRole="header" style={{ ...preset.h2, flex: 1, color: colors.text.primary }}>{t("menu_detail.title")}</Text>
      <Pressable testID="menu-information" accessibilityRole="button" accessibilityLabel={t("menu_detail.info")} onPress={() => setShowInfo(true)}
        style={{ width: 44, height: 44, alignItems: "center", justifyContent: "center" }}>
        <Text style={{ ...preset.h2, fontFamily: undefined, color: colors.brand.accent }}>ⓘ</Text>
      </Pressable>
    </View>}
    <DataLoadNotice loading={!hasData && (menu.loading || media.loading)} failed={menu.failed || media.failed} onRetry={retry} />
    {names.length > 1 ? <ScrollView horizontal showsHorizontalScrollIndicator={false} accessibilityLabel={t("menu_detail.choose_format")}
      contentContainerStyle={{ gap: spacing.xs }}>
      {names.map(name => <Pressable key={name} accessibilityRole="tab" accessibilityState={{ selected: active === name }}
        testID={`menu-format-${name}`} onPress={() => { choose(name); setFocused(false); }}
        style={{ minHeight: 44, justifyContent: "center", paddingHorizontal: spacing.base, borderRadius: radius.full,
          backgroundColor: active === name ? colors.brand.accent : colors.surface.editorial }}>
        <Text style={{ ...preset.small, color: active === name ? colors.text.inverse : colors.text.primary }}>{name || t("menu_detail.other")}</Text>
      </Pressable>)}
    </ScrollView> : names[0] ? <Text accessibilityRole="header" style={{ ...preset.h3, color: colors.text.secondary }}>{names[0]}</Text> : null}
    {showLinked && linked ? <View style={{gap: spacing.sm}}>
      <MenuItemCard item={linked} inPlaceMenu initiallyExpanded />
      <Pressable accessibilityRole="button" onPress={() => setFocused(false)} style={{ minHeight: 44, justifyContent: "center" }}>
        <Text style={{...preset.small, color: colors.brand.accent}}>{t("menu_detail.see_all")}</Text>
      </Pressable>
    </View> : [...section].map(([title, items]) => <View key={title}>
      {title && <Text accessibilityRole="header" style={{ ...preset.h3, color: colors.brand.accent, paddingTop: spacing.sm }}>{title}</Text>}
      {items.map(item => <MenuItemCard key={item.id} item={item} inPlaceMenu />)}
    </View>)}
    <MenuDocuments documents={media.files} />
    {!hasData && !media.loading && !menu.loading && !media.failed && !menu.failed && <EmptyMenu />}
    {showInfo && <Information rows={[...menu.items, ...media.documents]} close={() => setShowInfo(false)} />}
  </View>;
}

function PhotosOnly({ urls }: { urls: readonly string[] }) {
  const media = useMenuMedia(urls);
  return <View>
    <DataLoadNotice loading={!media.files.length && media.loading} failed={media.failed} onRetry={media.retry} />
    {media.files.length ? <MenuDocuments documents={media.files} /> : !media.loading && !media.failed && <EmptyMenu />}
  </View>;
}

export function PlaceMenuTab({ urls, placeId }: Props) {
  return placeId ? <StructuredMenu key={placeId} placeId={placeId} urls={urls} /> : <PhotosOnly urls={urls} />;
}
