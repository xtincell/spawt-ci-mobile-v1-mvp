import type { FeatureCollection, Point } from "geojson";
import type { LayerProps } from "@maplibre/maplibre-react-native";
import type { RefObject } from "react";
import type { MapBounds, MapFrame } from "../lib/spots-map";
import type { Theme } from "../theme/ThemeProvider";

export const MAP_STYLE_URL = "https://tiles.openfreemap.org/styles/positron";
export const SPOT_GROUPS = { cluster: true, clusterMaxZoom: 12, clusterRadius: 32 };
export type PlacePoints = FeatureCollection<Point, {
  placeId: string; name: string; explored: boolean; saved: boolean; rating: string;
}>;
export interface SurfaceProps {
  libraryRef: RefObject<typeof import("@maplibre/maplibre-react-native") | null>;
  initial: MapFrame;
  target: MapFrame | null;
  points: PlacePoints;
  selectedId: string | undefined;
  reduced: boolean;
  onSelect: (id: string) => void;
  onGroup: (center: [number, number]) => void;
  onMove: (frame: MapFrame, bounds: MapBounds, userInteraction: boolean) => void;
  onFailure: (reason: "style" | "module") => void;
}

/** One source and two layers across native and WebGL. A pin without a public rating carries no number. */
export function mapLayers(colors: Theme["colors"], selected?: string) {
  const active = ["==", ["get", "placeId"], selected ?? ""] as ["==", ["get", string], string];
  const group: ["has", string] = ["has", "point_count"];
  const pins: LayerProps = {
    id: "spawt-pins",
    type: "circle",
    paint: {
      "circle-radius": ["interpolate", ["linear"], ["zoom"],
        10, ["case", group, 15, active, 10, 5], 13, ["case", group, 16, active, 13, 8], 16, ["case", active, 16, 10]],
      "circle-stroke-width": ["case", group, 2, active, 3, ["get", "saved"], 3, 2],
      "circle-stroke-color": ["case", group, colors.surface.base, active, colors.brand.deep, ["get", "saved"], colors.brand.honey, colors.surface.base],
      "circle-color": ["case", group, colors.brand.deep, active, colors.brand.honey, ["get", "explored"], colors.text.score, colors.brand.deep],
    },
  };
  const labels: LayerProps = {
    id: "spawt-names",
    type: "symbol",
    layout: {
      "text-field": ["case", group, ["to-string", ["get", "point_count"]], ["concat", ["get", "name"], ["get", "rating"]]],
      "text-font": ["Noto Sans Regular"],
      "text-size": 12,
      "text-anchor": ["case", group, "center", "top"],
      "text-offset": ["case", group, ["literal", [0, 0]], ["literal", [0, 1.1]]],
      "text-max-width": 10,
      "symbol-sort-key": ["case", group, -1, active, 0, ["get", "saved"], 1, 2],
    },
    paint: { "text-color": ["case", group, colors.text.inverse, colors.brand.deep],
      "text-halo-color": ["case", group, colors.brand.deep, colors.surface.base], "text-halo-width": 1.8 },
  };
  return { pins, labels };
}
