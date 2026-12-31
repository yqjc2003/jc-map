import type { FeatureCollection, Geometry, Position } from "geojson";
import type { GisEntry } from "./gis-text";

export interface RaisedPoint {
  lng: number;
  lat: number;
  height: number;
  color: string;
}

// 拆开混合几何，避免同一个悬空点被 MapLibre 再贴地画一次。
export function gisLayerData(entries: GisEntry[], globe: boolean) {
  const ground: FeatureCollection = { type: "FeatureCollection", features: [] };
  const raised: RaisedPoint[] = [];
  for (const { data, color } of entries) {
    for (const feature of data.features) {
      const properties = { ...feature.properties, color };
      function onGround(geometry: Geometry) {
        ground.features.push({ ...feature, geometry, properties });
      }
      function point(coordinates: Position) {
        const [lng, lat, height] = coordinates;
        if (height > 0) raised.push({ lng, lat, height, color });
        else onGround({ type: "Point", coordinates });
      }
      function add(geometry: Geometry) {
        if (!globe) return onGround(geometry);
        switch (geometry.type) {
          case "GeometryCollection": return geometry.geometries.forEach(add);
          case "MultiPoint": return geometry.coordinates.forEach(point);
          case "Point": return point(geometry.coordinates);
          default: onGround(geometry);
        }
      }
      add(feature.geometry);
    }
  }
  return { ground, raised };
}
