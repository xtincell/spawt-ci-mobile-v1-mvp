import { useEffect, useRef, useState } from "react";
import { Text, View } from "react-native";
import { MotionPressable } from "../motion";
import { useTranslation } from "react-i18next";
import { useTheme } from "../theme/ThemeProvider";
import { Ico, type IconName } from "./primitives/Ico";
import { CatMark } from "./brand/CatMark";
import { GoutSheet } from "./GoutSheet";
import { useFlag } from "../store/feature-flags";
import { portalSelection } from "../data/portal-selection";
import { getExploreCollection, listExploreCollections, type ExploreCollectionSummary, type PlaceWithAdn } from "../lib/data-source";
import type { MapCriteria } from "../lib/spots-map";
import { DataLoadNotice } from "./DataLoadNotice";

export function MapChip({ label, icon, active, testID, onPress }: {
  label: string; icon: IconName; active?: boolean; testID: string; onPress: () => void;
}) {
  const { colors, radius, typography: { preset } } = useTheme();
  const color = active ? colors.text.inverse : colors.brand.deep;
  return <MotionPressable testID={testID} accessibilityRole="button" accessibilityLabel={label}
    accessibilityState={{ selected: Boolean(active) }} onPress={onPress}
    style={({ pressed }) => ({ minHeight: 44, justifyContent: "center", opacity: pressed ? 0.65 : 1 })}>
    <View style={{ paddingHorizontal: 11, paddingVertical: 8, flexDirection: "row", gap: 5, alignItems: "center",
      borderRadius: radius.full, borderColor: active ? colors.brand.deep : colors.border.hairline, borderWidth: 1,
      backgroundColor: active ? colors.brand.deep : colors.surface.raised }}>
      <Ico name={icon} size={15} color={color} />
      <Text style={{ ...preset.small, fontFamily: "Gotham-Medium", color }}>{label}</Text>
    </View>
  </MotionPressable>;
}

export function ZonePicker({ city, active, counts, gps, onClose, choose, locate }: {
  city: string; active: string | null; counts: Map<string, number>; gps: boolean;
  onClose: () => void; choose: (zone: string | null) => void; locate: () => void;
}) {
  const { colors, radius, typography: { preset } } = useTheme();
  const { t } = useTranslation();
  return <GoutSheet visible testID="carte-zones" onClose={onClose}>
    <View style={{ flexDirection: "row", gap: 12, alignItems: "center", paddingRight: 22 }}>
      <CatMark pose="carte" size={64} />
      <View style={{ flex: 1 }}>
        <Text accessibilityRole="header" style={{ ...preset.h1, color: colors.brand.deep }}>{t("cartePlus.where")}</Text>
        {!gps && <Text style={{ ...preset.small, color: colors.text.secondary }}>{t("cartePlus.noGPS")}</Text>}
      </View>
    </View>
    {gps && <MapChip testID="carte-locate" icon="compass" label={t("cartePlus.locateMe")} onPress={locate} />}
    <View style={{ gap: 4 }}>
      {[null, ...Array.from(counts.keys()).sort((a, b) => a.localeCompare(b, "fr"))].map(zone => {
        const chosen = active === zone;
        return <MotionPressable key={zone ?? "all"} testID={"carte-zone-" + (zone ?? "all")}
          accessibilityRole="button" accessibilityState={{ selected: chosen }} onPress={() => choose(zone)}
          style={({ pressed }) => ({ flexDirection: "row", minHeight: 50, alignItems: "center", gap: 10,
            backgroundColor: chosen || pressed ? colors.surface.paper : colors.surface.raised,
            borderRadius: radius.base, paddingHorizontal: 12 })}>
          <Ico name={zone ? "pin" : "map"} color={colors.brand.deep} />
          <Text style={{ ...preset.body, flex: 1, color: colors.brand.deep, fontFamily: "Gotham-Medium" }}>{zone ?? city}</Text>
          {zone && <Text style={{ ...preset.small, color: colors.text.secondary }}>{counts.get(zone)}</Text>}
          <Ico name={chosen ? "check" : "chevron-right"} color={colors.brand.accent} size={17} />
        </MotionPressable>;
      })}
    </View>
  </GoutSheet>;
}

export function EditorialPicker({ places, criteria, onChange, onClose }: {
  places: PlaceWithAdn[]; criteria: MapCriteria; onChange: (next: MapCriteria) => void; onClose: () => void;
}) {
  const { t } = useTranslation();
  const { colors, typography: { preset } } = useTheme();
  const enabled = useFlag("mode-explore");
  const [collections, setCollections] = useState<ExploreCollectionSummary[]>([]);
  const [loading, setLoading] = useState(enabled);
  const [failure, setFailure] = useState(false);
  const [retry, setRetry] = useState(0);
  const token = useRef(0);
  const signals = Array.from(new Set(places.flatMap(p => p.signals ?? [])));
  const picked = criteria.collection;
  useEffect(() => {
    if (!enabled) return;
    const current = ++token.current;
    setLoading(true);
    setFailure(false);
    void listExploreCollections({ throwOnError: true }).then(list => {
      if (current === token.current) setCollections(list);
    }).catch(() => { if (current === token.current) setFailure(true); })
      .finally(() => { if (current === token.current) setLoading(false); });
    return () => { token.current++; };
  }, [enabled, retry]);

  const select = (name: string, ids: string[]) =>
    onChange({ ...criteria, collection: picked?.name === name ? null : { name, ids: new Set(ids) } });
  const load = async (slug: string, name: string) => {
    if (name === picked?.name) return select(name, []);
    const current = ++token.current;
    setLoading(true);
    try {
      const detail = await getExploreCollection(slug, { throwOnError: true });
      if (!detail) throw new Error("collection_unavailable");
      if (token.current === current) select(name, detail.items.map(row => row.place.id));
    } catch { if (token.current === current) setFailure(true); }
    finally { if (token.current === current) setLoading(false); }
  };
  const portalName = t("place.portal_selection");
  return <GoutSheet visible onClose={onClose} testID="carte-editorial">
    <Text style={{ ...preset.h1, color: colors.brand.deep }}>{t("cartePlus.collections")}</Text>
    <DataLoadNotice loading={loading} failed={failure} onRetry={() => setRetry(n => n + 1)} />
    <View style={{ gap: 5 }}>
      {portalSelection.some(item => places.some(p => p.id === item.id)) &&
        <MapChip testID="carte-portal" icon="doc" label={portalName} active={picked?.name === portalName}
          onPress={() => select(portalName, portalSelection.map(p => p.id))} />}
      {collections.filter(c => t(c.title_key) !== portalName).map(c => {
        const name = t(c.title_key, { defaultValue: c.slug.replace(/-/g, " ") });
        return <MapChip key={c.id} testID={"carte-collection-" + c.id} icon="doc" label={name}
          active={name === picked?.name} onPress={() => void load(c.slug, name)} />;
      })}
    </View>
    <Text style={{ ...preset.h2, color: colors.brand.deep }}>{t("place.recognitions")}</Text>
    {signals.length ? signals.map(signal => <MapChip key={signal} icon="ribbon" testID={"carte-signal-" + signal}
      label={t("place.signal_" + signal)} active={criteria.signal === signal}
      onPress={() => onChange({ ...criteria, signal: criteria.signal === signal ? null : signal })} />)
      : <Text style={{ ...preset.body, color: colors.text.secondary }}>{t("cartePlus.noAwards")}</Text>}
  </GoutSheet>;
}
