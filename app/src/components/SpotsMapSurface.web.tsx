import { useEffect, useRef, useState } from "react";
import { ActivityIndicator, StyleSheet, View } from "react-native";
import { useTranslation } from "react-i18next";
import type { MapFrame } from "../lib/spots-map";
import { useTheme } from "../theme/ThemeProvider";
import { MAP_STYLE_URL, SPOT_GROUPS, mapLayers, type SurfaceProps, type PlacePoints } from "./SpotsMapLayers";

// A web host can supply MapLibre GL JS and its CSS. No external script is fetched by the app.
type WebMap = {
  on: (type: string, fn: (event: { originalEvent?: unknown; point?: unknown }) => void) => void;
  getCenter: () => { lng: number; lat: number };
  getZoom: () => number;
  getBounds: () => { getWest: () => number; getEast: () => number; getSouth: () => number; getNorth: () => number };
  addSource: (id: string, source: { type: "geojson"; data: PlacePoints }) => void;
  addLayer: (layer: unknown) => void;
  getSource: (id: string) => { setData: (data: PlacePoints) => void } | undefined;
  queryRenderedFeatures: (point: unknown, options: { layers: string[] }) => {
    properties: { placeId?: string; point_count?: number }; geometry: { coordinates: [number, number] };
  }[];
  setPaintProperty: (id: string, key: string, value: unknown) => void;
  setLayoutProperty: (id: string, key: string, value: unknown) => void;
  easeTo: (target: MapFrame & { duration: number }) => void;
  remove: () => void;
};
type GLHost = { maplibregl?: { Map: new (options: object) => WebMap } };
const SOURCE = "spawt-places";

export function SpotsMapSurface(props: SurfaceProps) {
  const { colors } = useTheme();
  const { t } = useTranslation();
  const node = useRef<View>(null);
  const current = useRef(props);
  current.current = props;
  const [ready, setReady] = useState<WebMap | null>(null);
  const applied = useRef(props.target);
  useEffect(() => {
    const gl = (globalThis as GLHost).maplibregl;
    if (!gl || !node.current) return current.current.onFailure("module");
    let map: WebMap;
    try {
      map = new gl.Map({ container: node.current, style: MAP_STYLE_URL, ...current.current.initial,
        dragRotate: false, touchPitch: false, pitchWithRotate: false, maxPitch: 0, attributionControl: { compact: true } });
    } catch { return current.current.onFailure("module"); }
    const timer = setTimeout(() => current.current.onFailure("style"), 24000);
    map.on("load", () => clearTimeout(timer));
    // The vector style arrives before the base tiles on a slow connection.
    // Register the places immediately so the controls don't wait on every label.
    map.on("style.load", () => {
      const layers = mapLayers(colors, current.current.selectedId);
      map.addSource(SOURCE, { type: "geojson", data: current.current.points, ...SPOT_GROUPS });
      map.addLayer({ ...layers.pins, source: SOURCE });
      map.addLayer({ ...layers.labels, source: SOURCE });
      setReady(map);
      map.on("click", ({ point }) => {
        const matches = map.queryRenderedFeatures(point, { layers: [layers.pins.id!, layers.labels.id!] });
        if (matches[0]?.properties.point_count) return current.current.onGroup(matches[0].geometry.coordinates);
        const id = matches[0]?.properties.placeId;
        if (id) current.current.onSelect(id);
      });
    });
    map.on("moveend", ({ originalEvent }) => {
      const { lng, lat } = map.getCenter();
      const view = map.getBounds();
      current.current.onMove({ center: [lng, lat], zoom: map.getZoom() },
        [view.getWest(), view.getSouth(), view.getEast(), view.getNorth()], Boolean(originalEvent));
    });
    return () => { clearTimeout(timer); map.remove(); };
  }, [colors]);

  useEffect(() => { ready?.getSource(SOURCE)?.setData(props.points); }, [ready, props.points]);
  useEffect(() => {
    if (!ready) return;
    const { pins, labels } = mapLayers(colors, props.selectedId);
    for (const [key, value] of Object.entries(pins.paint ?? {})) ready.setPaintProperty(pins.id!, key, value);
    ready.setLayoutProperty(labels.id!, "symbol-sort-key", labels.layout?.["symbol-sort-key"]);
  }, [ready, props.selectedId, colors]);
  useEffect(() => {
    if (!ready || !props.target || props.target === applied.current) return;
    applied.current = props.target;
    ready.easeTo({ ...props.target, duration: props.reduced ? 0 : 340 });
  }, [ready, props.target, props.reduced]);

  return <>
    <View ref={node} style={{ flex: 1 }} testID="carte-mapview" />
    {!ready && <View pointerEvents="none" style={[StyleSheet.absoluteFill, { justifyContent: "center" }]}>
      <ActivityIndicator accessibilityLabel={t("carte.loading")} color={colors.brand.accent} />
    </View>}
  </>;
}
