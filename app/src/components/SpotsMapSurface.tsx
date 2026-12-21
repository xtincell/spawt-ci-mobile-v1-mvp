import { requireOptionalNativeModule } from "expo";
import { useEffect, useRef, useState } from "react";
import { ActivityIndicator, Platform, StyleSheet, View } from "react-native";
import { useTranslation } from "react-i18next";
import type { CameraRef } from "@maplibre/maplibre-react-native";
import { useTheme } from "../theme/ThemeProvider";
import { MAP_STYLE_URL, SPOT_GROUPS, mapLayers, type SurfaceProps } from "./SpotsMapLayers";

type MapLibreModule = typeof import("@maplibre/maplibre-react-native");

export function SpotsMapSurface({ initial, target, points, selectedId, reduced, onSelect, onGroup, onMove, onFailure, libraryRef }: SurfaceProps) {
  const { colors } = useTheme();
  const { t } = useTranslation();
  const [library, setLibrary] = useState<MapLibreModule | null>(libraryRef.current);
  const [styleReady, setReady] = useState(false);
  const camera = useRef<CameraRef>(null);
  const applied = useRef(target);
  const start = useRef(initial);
  const { pins, labels } = mapLayers(colors, selectedId);

  useEffect(() => {
    if (libraryRef.current) return;
    let active = true;
    async function load() {
      try {
        if (Platform.OS === "web") return onFailure("module");
        if (Platform.OS === "android") {
          const check = requireOptionalNativeModule<{ canRenderAsync(): Promise<boolean> }>("SpawtMapCapabilities");
          if (!await check?.canRenderAsync()) {
            if (active) onFailure("module");
            return;
          }
        }
        if (!active) return;
        const map = await import("@maplibre/maplibre-react-native");
        if (active) {
          libraryRef.current = map;
          setLibrary(map);
        }
      } catch { if (active) onFailure("module"); }
    }
    void load();
    return () => { active = false; };
  }, [onFailure, libraryRef]);

  useEffect(() => {
    if (styleReady) return;
    const timer = setTimeout(() => onFailure("style"), 18000);
    return () => clearTimeout(timer);
  }, [styleReady, onFailure]);

  useEffect(() => {
    if (!styleReady || !target || target === applied.current || !camera.current) return;
    applied.current = target;
    camera.current.easeTo({ ...target, duration: reduced ? 0 : 340 });
  }, [styleReady, target, reduced]);

  const spinner = <View pointerEvents="none" style={[StyleSheet.absoluteFill, { alignItems: "center", justifyContent: "center" }]}>
    <ActivityIndicator accessibilityLabel={t("carte.loading")} color={colors.brand.accent} />
  </View>;
  if (!library) return spinner;
  const { Map: NativeMap, Camera, GeoJSONSource, Layer } = library;
  return <>
    <NativeMap style={StyleSheet.absoluteFill} androidView="texture" mapStyle={MAP_STYLE_URL}
      touchRotate={false} touchPitch={false} tintColor={colors.brand.accent} testID="carte-mapview"
      onDidFinishLoadingStyle={() => setReady(true)}
      onDidFailLoadingMap={() => onFailure("style")}
      onRegionDidChange={({ nativeEvent: { center, zoom, bounds, userInteraction } }) => {
        if (center && bounds && Number.isFinite(zoom)) onMove({ center, zoom }, bounds, userInteraction);
      }}>
      <Camera ref={camera} initialViewState={start.current} />
      {styleReady && <GeoJSONSource id="spawt-places" data={points} {...SPOT_GROUPS}
        onPress={({ nativeEvent }) => {
          const feature = nativeEvent.features[0];
          if (feature?.properties?.point_count && feature.geometry?.type === "Point") {
            const [lng, lat] = feature.geometry.coordinates;
            if (lng !== undefined && lat !== undefined) onGroup([lng, lat]);
            return;
          }
          const id = feature?.properties?.placeId;
          if (typeof id === "string" && points.features.some(p => p.properties.placeId === id)) onSelect(id);
        }}>
        <Layer {...pins} />
        <Layer {...labels} />
      </GeoJSONSource>}
    </NativeMap>
    {!styleReady && spinner}
  </>;
}
