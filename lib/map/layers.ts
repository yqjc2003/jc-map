/**
 * 地图业务图层工具
 *
 * 用 GeoJSON source + 样式图层来绘制天地图服务返回的数据：
 * 搜索结果点位、驾车/公交路线、行政区划轮廓。
 *
 * 全部使用 circle / line / fill 图层，不使用 symbol 文字图层，
 * 这样无需额外部署 glyphs 字体服务。
 */

import type { Map as MapLibreMap } from "maplibre-gl";
import { wktToFeatureCollection } from "./wkt";

/** 业务图层 id */
export const GEO_LAYER_IDS = {
  points: "jc-geo-points",
  pointsHalo: "jc-geo-points-halo",
  route: "jc-geo-route",
  routeCasing: "jc-geo-route-casing",
  boundary: "jc-geo-boundary",
  boundaryFill: "jc-geo-boundary-fill",
} as const;

/** 业务 source id */
export const GEO_SOURCE_IDS = {
  points: "jc-geo-points-src",
  route: "jc-geo-route-src",
  boundary: "jc-geo-boundary-src",
} as const;

/** 空 GeoJSON 集合 */
export const EMPTY_FEATURE_COLLECTION = {
  type: "FeatureCollection",
  features: [],
} as const;

/**
 * 确保业务图层已创建（幂等）
 *
 * 必须先建 source 再建 layer：MapLibre 在 layer 引用了不存在的 source 时会抛错。
 */
export function ensureGeoLayers(map: MapLibreMap): void {
  // 1. 先补齐 source
  for (const sourceId of Object.values(GEO_SOURCE_IDS)) {
    if (!map.getSource(sourceId)) {
      map.addSource(sourceId, {
        type: "geojson",
        data: EMPTY_FEATURE_COLLECTION as never,
      });
    }
  }

  // 2. 再补齐图层
  if (!map.getLayer(GEO_LAYER_IDS.pointsHalo)) {
    map.addLayer({
      id: GEO_LAYER_IDS.pointsHalo,
      type: "circle",
      source: GEO_SOURCE_IDS.points,
      paint: {
        "circle-radius": 10,
        "circle-color": "rgba(59, 130, 246, 0.25)",
      },
    });
  }

  if (!map.getLayer(GEO_LAYER_IDS.points)) {
    map.addLayer({
      id: GEO_LAYER_IDS.points,
      type: "circle",
      source: GEO_SOURCE_IDS.points,
      paint: {
        "circle-radius": 5,
        "circle-color": "#3b82f6",
        "circle-stroke-color": "#ffffff",
        "circle-stroke-width": 1.5,
      },
    });
  }

  if (!map.getLayer(GEO_LAYER_IDS.routeCasing)) {
    map.addLayer({
      id: GEO_LAYER_IDS.routeCasing,
      type: "line",
      source: GEO_SOURCE_IDS.route,
      layout: { "line-cap": "round", "line-join": "round" },
      paint: {
        "line-color": "#0a0e17",
        "line-width": 8,
        "line-opacity": 0.6,
      },
    });
  }

  if (!map.getLayer(GEO_LAYER_IDS.route)) {
    map.addLayer({
      id: GEO_LAYER_IDS.route,
      type: "line",
      source: GEO_SOURCE_IDS.route,
      layout: { "line-cap": "round", "line-join": "round" },
      paint: {
        "line-color": "#f59e0b",
        "line-width": 4,
      },
    });
  }

  if (!map.getLayer(GEO_LAYER_IDS.boundaryFill)) {
    map.addLayer({
      id: GEO_LAYER_IDS.boundaryFill,
      type: "fill",
      source: GEO_SOURCE_IDS.boundary,
      paint: {
        "fill-color": "#3b82f6",
        "fill-opacity": 0.12,
      },
    });
  }

  if (!map.getLayer(GEO_LAYER_IDS.boundary)) {
    map.addLayer({
      id: GEO_LAYER_IDS.boundary,
      type: "line",
      source: GEO_SOURCE_IDS.boundary,
      layout: { "line-join": "round" },
      paint: {
        "line-color": "#60a5fa",
        "line-width": 2,
      },
    });
  }
}

/**
 * 写入 GeoJSON 数据（source 不存在则创建）
 */
export function setGeoData(
  map: MapLibreMap,
  sourceId: string,
  data: unknown
): void {
  const source = map.getSource(sourceId) as
    | { setData: (data: unknown) => void }
    | undefined;

  if (source) {
    source.setData(data);
    return;
  }

  map.addSource(sourceId, {
    type: "geojson",
    data: data as never,
  });
}

/** 清空所有业务图层数据 */
export function clearGeoData(map: MapLibreMap): void {
  setGeoData(map, GEO_SOURCE_IDS.points, EMPTY_FEATURE_COLLECTION);
  setGeoData(map, GEO_SOURCE_IDS.route, EMPTY_FEATURE_COLLECTION);
  setGeoData(map, GEO_SOURCE_IDS.boundary, EMPTY_FEATURE_COLLECTION);
}

/** 构造点位 FeatureCollection */
export function buildPointCollection(
  points: { lon: number; lat: number; name?: string }[]
) {
  return {
    type: "FeatureCollection",
    features: points.map((point) => ({
      type: "Feature",
      geometry: { type: "Point", coordinates: [point.lon, point.lat] },
      properties: { name: point.name ?? "" },
    })),
  };
}

/** 构造线要素 FeatureCollection */
export function buildLineCollection(
  lines: { coordinates: [number, number][]; color?: string }[]
) {
  return {
    type: "FeatureCollection",
    features: lines.map((line) => ({
      type: "Feature",
      geometry: { type: "LineString", coordinates: line.coordinates },
      properties: { color: line.color ?? "#f59e0b" },
    })),
  };
}

/**
 * 解析行政区划服务返回的轮廓
 *
 * 天地图 v2 行政区划接口的 boundary 字段是 **WKT** 格式
 * （如 `MULTIPOLYGON(((lng lat,lng lat,...)))`），
 * 但部分版本 / 第三方封装返回的是 GeoJSON 字符串。
 * 这里两种都兼容，WKT 走 lib/map/wkt.ts 转换。
 */
export function parseBoundaryGeoJSON(boundary?: string): unknown {
  if (!boundary) return null;

  const text = boundary.trim();

  // 1. 先按 GeoJSON 试
  if (text.startsWith("{")) {
    try {
      const parsed = JSON.parse(text);
      if (parsed?.type === "FeatureCollection") return parsed;
      if (parsed?.type === "Feature") {
        return { type: "FeatureCollection", features: [parsed] };
      }
      if (parsed?.type === "Polygon" || parsed?.type === "MultiPolygon") {
        return {
          type: "FeatureCollection",
          features: [{ type: "Feature", geometry: parsed, properties: {} }],
        };
      }
      return null;
    } catch {
      return null;
    }
  }

  // 2. 再按 WKT 试
  return wktToFeatureCollection(text);
}
