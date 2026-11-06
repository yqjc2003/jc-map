/**
 * 限飞区图层（MapLibre）
 *
 * 把大疆 FlySafe 返回的限飞区记录转成 GeoJSON 多边形并画到地图上：
 * - 面（fill）：按等级着色，低透明度填充
 * - 边（line）：同色描边
 * - 检索框（dashed line）：标出本次实际检索的范围
 *
 * 上游的几何有三种形态：
 *   shape=0 圆形      → 用 lat / lng / radius（米）换算成圆周多边形
 *   shape=1 多边形    → 用 polygon_points（[[ring]]，ring 为 [lng, lat]）
 *   shape=2 复合区    → 真实几何在 sub_areas[] 里，逐个子区按上面的规则展开
 */

import type { Map as MapLibreMap } from "maplibre-gl";
import {
  NFZ_LEVEL_FILL_OPACITY,
  nfzLevelInfo,
  nfzTypeLabel,
  type NfzArea,
} from "@/lib/nfz/types";

/** 限飞区图层 id */
export const NFZ_LAYER_IDS = {
  fill: "jc-nfz-fill",
  outline: "jc-nfz-outline",
  searchBox: "jc-nfz-search-box",
} as const;

/** 限飞区 source id */
export const NFZ_SOURCE_IDS = {
  areas: "jc-nfz-areas-src",
  searchBox: "jc-nfz-search-box-src",
} as const;

/** 空 GeoJSON 集合 */
const EMPTY = {
  type: "FeatureCollection",
  features: [],
} as const;

/** GeoJSON 多边形要素 */
interface NfzPolygonFeature {
  type: "Feature";
  geometry: { type: "Polygon"; coordinates: number[][][] };
  properties: Record<string, unknown>;
}

/** 圆周取点数 */
const CIRCLE_STEPS = 72;

/**
 * 圆形 → 多边形顶点
 *
 * 上游用「圆心 + 半径（米）」描述圆形，这里换算成经纬度偏移。
 * 经度方向的实际长度随纬度变化，用 cos(lat) 修正。
 */
function circleToPolygon(
  lat: number,
  lng: number,
  radiusMeters: number
): number[][] {
  const mPerDegLat = 111_320;
  const mPerDegLng = 111_320 * Math.max(0.01, Math.cos((lat * Math.PI) / 180));

  const ring: number[][] = [];
  for (let i = 0; i <= CIRCLE_STEPS; i++) {
    const angle = (i / CIRCLE_STEPS) * Math.PI * 2;
    const dLat = (radiusMeters * Math.cos(angle)) / mPerDegLat;
    const dLng = (radiusMeters * Math.sin(angle)) / mPerDegLng;
    ring.push([lng + dLng, lat + dLat]);
  }
  return ring;
}

/**
 * 多边形顶点规范化
 *
 * - 保证首尾点相同（GeoJSON 要求环闭合）
 * - 顶点不足 3 个的环直接丢弃
 */
function normalizeRings(raw: number[][][] | null): number[][][] {
  if (!Array.isArray(raw) || raw.length === 0) return [];

  const rings: number[][][] = [];
  for (const ring of raw) {
    if (!Array.isArray(ring) || ring.length < 3) continue;

    const points = ring
      .filter(
        (p) =>
          Array.isArray(p) &&
          p.length >= 2 &&
          Number.isFinite(p[0]) &&
          Number.isFinite(p[1])
      )
      .map((p) => [p[0], p[1]]);

    if (points.length < 3) continue;

    const first = points[0];
    const last = points[points.length - 1];
    if (first[0] !== last[0] || first[1] !== last[1]) {
      points.push([first[0], first[1]]);
    }

    rings.push(points);
  }

  return rings;
}

/**
 * 取一条限飞区记录的所有几何环
 *
 * shape=2 的复合区几何全在 sub_areas 里，逐个子区展开。
 */
function areaRings(area: NfzArea): number[][][] {
  if (area.shape === 1) {
    return normalizeRings(area.polygon_points);
  }

  if (area.shape === 0) {
    if (!Number.isFinite(area.radius) || area.radius <= 0) return [];
    return [circleToPolygon(area.lat, area.lng, area.radius)];
  }

  // shape=2：复合区
  const rings: number[][][] = [];
  for (const sub of area.sub_areas ?? []) {
    if (sub.shape === 1) {
      rings.push(...normalizeRings(sub.polygon_points));
    } else if (sub.shape === 0 && sub.radius > 0) {
      rings.push(circleToPolygon(sub.lat, sub.lng, sub.radius));
    }
  }
  return rings;
}

/**
 * 构造限飞区要素集合
 *
 * 一个记录可能展开成多个多边形（复合区），
 * 但共用同一组属性，列表和气泡都按 area_id 关联。
 */
export function buildNfzAreaCollection(areas: NfzArea[]): {
  type: "FeatureCollection";
  features: NfzPolygonFeature[];
} {
  const features: NfzPolygonFeature[] = [];

  for (const area of areas) {
    const rings = areaRings(area);
    if (rings.length === 0) continue;

    const info = nfzLevelInfo(area.level);

    features.push({
      type: "Feature",
      geometry: { type: "Polygon", coordinates: rings },
      properties: {
        areaId: area.area_id,
        name: area.name,
        level: area.level,
        levelLabel: info.label,
        color: area.color || info.color,
        fillOpacity: NFZ_LEVEL_FILL_OPACITY[area.level] ?? 0.16,
        type: area.type,
        typeLabel: nfzTypeLabel(area.type),
        height: area.height,
        beginAt: area.begin_at,
        endAt: area.end_at,
        description: area.description,
        address: area.address,
        city: area.city,
        radius: area.radius,
        url: area.url,
        centerLng: area.lng,
        centerLat: area.lat,
        shape: area.shape,
      },
    });
  }

  return { type: "FeatureCollection", features };
}

/**
 * 构造检索范围框
 *
 * 用一个多边形画出本次实际检索的矩形，让用户知道查的是哪一片。
 */
export function buildNfzSearchBoxCollection(bounds: {
  west: number;
  south: number;
  east: number;
  north: number;
}): {
  type: "FeatureCollection";
  features: {
    type: "Feature";
    geometry: { type: "Polygon"; coordinates: number[][][] };
    properties: Record<string, unknown>;
  }[];
} {
  const { west, south, east, north } = bounds;

  return {
    type: "FeatureCollection",
    features: [
      {
        type: "Feature",
        geometry: {
          type: "Polygon",
          coordinates: [
            [
              [west, south],
              [east, south],
              [east, north],
              [west, north],
              [west, south],
            ],
          ],
        },
        properties: {},
      },
    ],
  };
}

/**
 * 确保限飞区图层已创建（幂等）
 */
export function ensureNfzLayers(map: MapLibreMap): void {
  if (!map.getSource(NFZ_SOURCE_IDS.areas)) {
    map.addSource(NFZ_SOURCE_IDS.areas, {
      type: "geojson",
      data: EMPTY as never,
    });
  }
  if (!map.getSource(NFZ_SOURCE_IDS.searchBox)) {
    map.addSource(NFZ_SOURCE_IDS.searchBox, {
      type: "geojson",
      data: EMPTY as never,
    });
  }

  if (!map.getLayer(NFZ_LAYER_IDS.fill)) {
    map.addLayer({
      id: NFZ_LAYER_IDS.fill,
      type: "fill",
      source: NFZ_SOURCE_IDS.areas,
      paint: {
        "fill-color": ["get", "color"] as never,
        "fill-opacity": ["get", "fillOpacity"] as never,
      },
    });
  }

  if (!map.getLayer(NFZ_LAYER_IDS.outline)) {
    map.addLayer({
      id: NFZ_LAYER_IDS.outline,
      type: "line",
      source: NFZ_SOURCE_IDS.areas,
      layout: { "line-cap": "round", "line-join": "round" },
      paint: {
        "line-color": ["get", "color"] as never,
        "line-width": 1.5,
        "line-opacity": 0.9,
      },
    });
  }

  if (!map.getLayer(NFZ_LAYER_IDS.searchBox)) {
    map.addLayer({
      id: NFZ_LAYER_IDS.searchBox,
      type: "line",
      source: NFZ_SOURCE_IDS.searchBox,
      layout: { "line-cap": "butt", "line-join": "miter" },
      paint: {
        "line-color": "#e2e8f0",
        "line-width": 1,
        "line-opacity": 0.55,
        "line-dasharray": [3, 2],
      },
    });
  }
}

/** 写入限飞区数据 */
export function setNfzData(map: MapLibreMap, areas: NfzArea[]): void {
  const source = map.getSource(NFZ_SOURCE_IDS.areas) as
    | { setData: (data: unknown) => void }
    | undefined;
  if (source) {
    source.setData(buildNfzAreaCollection(areas));
  }
}

/** 写入 / 清除检索范围框 */
export function setNfzSearchBox(
  map: MapLibreMap,
  bounds: { west: number; south: number; east: number; north: number } | null
): void {
  const source = map.getSource(NFZ_SOURCE_IDS.searchBox) as
    | { setData: (data: unknown) => void }
    | undefined;
  if (!source) return;

  source.setData(
    bounds ? buildNfzSearchBoxCollection(bounds) : (EMPTY as never)
  );
}

/** 清空限飞区数据 */
export function clearNfzData(map: MapLibreMap): void {
  setNfzData(map, []);
  setNfzSearchBox(map, null);
}

/** 限飞区图层显示 / 隐藏 */
export function setNfzVisible(map: MapLibreMap, visible: boolean): void {
  const value = visible ? "visible" : "none";
  for (const layerId of Object.values(NFZ_LAYER_IDS)) {
    if (map.getLayer(layerId)) {
      map.setLayoutProperty(layerId, "visibility", value);
    }
  }
}
