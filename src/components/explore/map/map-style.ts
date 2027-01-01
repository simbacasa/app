import type { ExpressionSpecification, LayerSpecification, StyleSpecification } from "maplibre-gl";

/** OpenFreeMap's free map data, drawn in our own colours. */
const tiles = "https://tiles.openfreemap.org/planet";
const ink = "#014e4c";

const growing = (width: number): ExpressionSpecification =>
  ["interpolate", ["exponential", 1.5], ["zoom"], 8, width / 5, 12, width, 16, width * 5];

const road = (id: string, classes: string[], color: string, width: number, minzoom: number): LayerSpecification => ({
  id, type: "line", source: "map", "source-layer": "transportation", minzoom,
  filter: ["in", ["get", "class"], ["literal", classes]],
  layout: { "line-cap": "round", "line-join": "round" },
  paint: { "line-color": color, "line-width": growing(width) },
});

const words = (id: string, source: string, minzoom: number, size: number, extra: Partial<Extract<LayerSpecification, { type: "symbol" }>> = {}): LayerSpecification => ({
  id, type: "symbol", source: "map", "source-layer": source, minzoom, ...extra,
  layout: { "text-field": ["coalesce", ["get", "name:latin"], ["get", "name"]], "text-font": ["Noto Sans Regular"], "text-size": size,
    "text-max-width": 7, "text-padding": 12, ...extra.layout },
  paint: { "text-color": ink, "text-opacity": .62, "text-halo-color": "#f4ead6", "text-halo-width": 1.4, ...extra.paint },
} as LayerSpecification);

export const mapStyle: StyleSpecification = {
  version: 8,
  glyphs: "https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf",
  sources: {
    map: { type: "vector", url: tiles },
    around: { type: "geojson", tolerance: 0, data: { type: "FeatureCollection", features: [] } },
  },
  layers: [
    { id: "ground", type: "background", paint: { "background-color": "#f0e6d1" } },
    { id: "green", type: "fill", source: "map", "source-layer": "landcover",
      filter: ["in", ["get", "class"], ["literal", ["wood", "grass"]]], paint: { "fill-color": "#c9d9b4", "fill-opacity": .6 } },
    { id: "park", type: "fill", source: "map", "source-layer": "park", paint: { "fill-color": "#c9d9b4", "fill-opacity": .35 } },
    { id: "water", type: "fill", source: "map", "source-layer": "water", paint: { "fill-color": "#a5d0d8" } },
    { id: "river", type: "line", source: "map", "source-layer": "waterway", minzoom: 10, paint: { "line-color": "#a5d0d8", "line-width": growing(1.2) } },
    road("streets", ["minor", "service", "tertiary"], "#fffaf0", 1, 12),
    road("roads", ["secondary", "primary"], "#fffaf0", 2, 9),
    road("motorways", ["motorway", "trunk"], "#e9cf9c", 2.4, 7),
    { id: "houses", type: "fill", source: "map", "source-layer": "building", minzoom: 14.5, paint: { "fill-color": "#e2d3b6" } },
    { id: "around", type: "fill", source: "around", paint: {
      "fill-color": ["match", ["get", "kind"], "homes", "#fdb94a", "#6fb3a6"], "fill-opacity": ["interpolate", ["linear"], ["zoom"], 13, 0.34, 15, 0.2] } },
    { id: "around-edge", type: "line", source: "around", paint: { "line-color": ["match", ["get", "kind"], "homes", "#fdb94a", "#6fb3a6"], "line-width": 18, "line-blur": 18, "line-opacity": .4 } },
    words("street-names", "transportation_name", 14, 11, { layout: { "symbol-placement": "line" } }),
    words("districts", "place", 12, 12, { filter: ["in", ["get", "class"], ["literal", ["suburb", "quarter", "neighbourhood"]]] }),
    words("towns", "place", 8, 13, { filter: ["in", ["get", "class"], ["literal", ["town", "village"]]] }),
    words("cities", "place", 4, 15, { maxzoom: 9.75, filter: ["==", ["get", "class"], "city"] }),
  ],
};

/** A circle of that many metres on the ground. */
export function circle({ lat, lng }: { lat: number; lng: number }, metres: number): [number, number][] {
  const corners = 96;
  return Array.from({ length: corners + 1 }, (_, corner) => {
    const turn = 2 * Math.PI * (corner % corners) / corners;
    return [lng + Math.cos(turn) * metres / (111_320 * Math.cos(lat * Math.PI / 180)), lat + Math.sin(turn) * metres / 110_540];
  });
}
