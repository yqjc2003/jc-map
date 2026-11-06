/**
 * 台风路径图层（MapLibre）
 *
 * 用 GeoJSON source + 线/点图层绘制 NMC 台风路径：
 * - 路径线：按观测时的强度等级着色（每个台风一条 LineString，
 *   整条线取该台风达到过的最高等级颜色；逐点着色需要额外的
 *   多段线拆分，代价与收益不成比例）
 * - 观测点：每个路径点画一个圆点，颜色按当时的强度等级
 * - 当前位置：最后一个路径点单独加大高亮
 */

import type { Map as MapLibreMap } from "maplibre-gl";
import { LEVEL_INFO, type TyphoonRecord, type TyphoonTrackPoint } from "@/lib/nmc/types";

/** 台风图层 id */
export const TYPHOON_LAYER_IDS = {
  trackHalo: "jc-typhoon-track-halo",
  track: "jc-typhoon-track",
  points: "jc-typhoon-points",
  current: "jc-typhoon-current",
} as const;

/** 台风 source id */
export const TYPHOON_SOURCE_IDS = {
  track: "jc-typhoon-track-src",
  points: "jc-typhoon-points-src",
} as const;

/** 空 GeoJSON 集合 */
const EMPTY = {
  type: "FeatureCollection",
  features: [],
} as const;

/**
 * 取一组路径点中出现过的最高强度等级
 */
export function peakLevel(
  points: TyphoonTrackPoint[]
): keyof typeof LEVEL_INFO {
  const order: (keyof typeof LEVEL_INFO)[] = [
    "tropical_depression",
    "tropical_storm",
    "severe_tropical_storm",
    "typhoon",
    "severe_typhoon",
    "super_typhoon",
  ];
  let peak = order[0];
  for (const point of points) {
    if (order.indexOf(point.level) > order.indexOf(peak)) {
      peak = point.level;
    }
  }
  return peak;
}

/**
 * 构造台风路径线要素集合
 *
 * 按「逐段着色」处理：每两个相邻观测点生成一条 LineString，
 * 颜色取前一个观测点当时的强度等级，
 * 这样路径上能看到台风的加强 / 减弱过程。
 */
export function buildTyphoonTrackCollection(records: TyphoonRecord[]) {
  const features: {
    type: "Feature";
    geometry: { type: "LineString"; coordinates: [number, number][] };
    properties: Record<string, unknown>;
  }[] = [];

  for (const record of records) {
    const points = record.track;
    for (let i = 0; i < points.length - 1; i++) {
      const from = points[i];
      const to = points[i + 1];
      features.push({
        type: "Feature",
        geometry: {
          type: "LineString",
          coordinates: [
            [from.lon, from.lat],
            [to.lon, to.lat],
          ],
        },
        properties: {
          name: record.name,
          id: record.id,
          color: LEVEL_INFO[from.level].color,
          level: LEVEL_INFO[from.level].label,
          active: record.active,
        },
      });
    }
  }

  return { type: "FeatureCollection", features };
}

/**
 * 构造台风观测点要素集合
 *
 * 最后一个点标记为 current，用另一层画成高亮。
 */
export function buildTyphoonPointsCollection(records: TyphoonRecord[]) {
  const features: {
    type: "Feature";
    geometry: { type: "Point"; coordinates: [number, number] };
    properties: Record<string, unknown>;
  }[] = [];

  for (const record of records) {
    record.track.forEach((point, index) => {
      const isLast = index === record.track.length - 1;
      features.push({
        type: "Feature",
        geometry: { type: "Point", coordinates: [point.lon, point.lat] },
        properties: {
          name: record.name,
          id: record.id,
          color: LEVEL_INFO[point.level].color,
          level: LEVEL_INFO[point.level].label,
          time: point.time,
          pressure: point.pressure,
          windSpeed: point.windSpeed,
          current: isLast,
          active: record.active,
        },
      });
    });
  }

  return { type: "FeatureCollection", features };
}

/**
 * 确保台风图层已创建（幂等）
 */
export function ensureTyphoonLayers(map: MapLibreMap): void {
  if (!map.getSource(TYPHOON_SOURCE_IDS.track)) {
    map.addSource(TYPHOON_SOURCE_IDS.track, {
      type: "geojson",
      data: EMPTY as never,
    });
  }
  if (!map.getSource(TYPHOON_SOURCE_IDS.points)) {
    map.addSource(TYPHOON_SOURCE_IDS.points, {
      type: "geojson",
      data: EMPTY as never,
    });
  }

  if (!map.getLayer(TYPHOON_LAYER_IDS.trackHalo)) {
    map.addLayer({
      id: TYPHOON_LAYER_IDS.trackHalo,
      type: "line",
      source: TYPHOON_SOURCE_IDS.track,
      layout: { "line-cap": "round", "line-join": "round" },
      paint: {
        "line-color": "#0a0e17",
        "line-width": 7,
        "line-opacity": 0.55,
      },
    });
  }

  if (!map.getLayer(TYPHOON_LAYER_IDS.track)) {
    map.addLayer({
      id: TYPHOON_LAYER_IDS.track,
      type: "line",
      source: TYPHOON_SOURCE_IDS.track,
      layout: { "line-cap": "round", "line-join": "round" },
      paint: {
        "line-color": ["get", "color"] as never,
        "line-width": 3,
        "line-opacity": 0.95,
      },
    });
  }

  if (!map.getLayer(TYPHOON_LAYER_IDS.points)) {
    map.addLayer({
      id: TYPHOON_LAYER_IDS.points,
      type: "circle",
      source: TYPHOON_SOURCE_IDS.points,
      filter: ["!=", ["get", "current"], true] as never,
      paint: {
        "circle-radius": 3,
        "circle-color": ["get", "color"] as never,
        "circle-stroke-color": "rgba(10, 14, 23, 0.8)",
        "circle-stroke-width": 1,
      },
    });
  }

  if (!map.getLayer(TYPHOON_LAYER_IDS.current)) {
    map.addLayer({
      id: TYPHOON_LAYER_IDS.current,
      type: "circle",
      source: TYPHOON_SOURCE_IDS.points,
      filter: ["==", ["get", "current"], true] as never,
      paint: {
        "circle-radius": 8,
        "circle-color": ["get", "color"] as never,
        "circle-stroke-color": "#ffffff",
        "circle-stroke-width": 2,
        "circle-opacity": 0.95,
      },
    });
  }
}

/** 写入台风数据 */
export function setTyphoonData(
  map: MapLibreMap,
  records: TyphoonRecord[]
): void {
  const track = map.getSource(TYPHOON_SOURCE_IDS.track) as
    | { setData: (data: unknown) => void }
    | undefined;
  if (track) {
    track.setData(buildTyphoonTrackCollection(records));
  }

  const points = map.getSource(TYPHOON_SOURCE_IDS.points) as
    | { setData: (data: unknown) => void }
    | undefined;
  if (points) {
    points.setData(buildTyphoonPointsCollection(records));
  }
}

/** 清空台风数据 */
export function clearTyphoonData(map: MapLibreMap): void {
  setTyphoonData(map, []);
}

/** 台风图层显示 / 隐藏 */
export function setTyphoonVisible(
  map: MapLibreMap,
  visible: boolean
): void {
  const value = visible ? "visible" : "none";
  for (const layerId of Object.values(TYPHOON_LAYER_IDS)) {
    if (map.getLayer(layerId)) {
      map.setLayoutProperty(layerId, "visibility", value);
    }
  }
}
