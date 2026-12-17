"use client";

/**
 * 底图 / 注记图层可见性管理
 *
 * 集中在一处处理，避免「底图切换」和「图层切换」两个组件同时改同一批图层的
 * 可见性而互相覆盖。
 *
 * 底图四选一（互斥）：
 *
 * | 底图     | imagery | vector | hillshade | esri |
 * |----------|---------|--------|-----------|------|
 * | 卫星影像 | 显示    | 隐藏   | 隐藏      | 隐藏 |
 * | 矢量地图 | 隐藏    | 显示   | 隐藏      | 隐藏 |
 * | 地形晕染 | 隐藏    | 隐藏   | 显示      | 隐藏 |
 * | Esri 影像| 隐藏    | 隐藏   | 隐藏      | 显示 |
 *
 * 道路标注来源二选一（互斥）：
 * - `openfreemap`（默认）→ 只显示 OpenFreeMap 矢量路名（symbol 图层）
 * - `tianditu`            → 只显示天地图栅格注记（矢量底图用 cva，其余用 cia）
 *
 * 注记图层在 style 数组里排在最后（见 lib/map/basemaps.ts），
 * 因此「道路标注」永远压在底图之上，不会被地形晕染盖住。
 */

import { useEffect } from "react";
import { useMap } from "./map-context";
import { applyBasemap, type BasemapKind, type RoadLabelKind } from "@/lib/map/basemaps";

interface BasemapLayersProps {
  /** 当前底图 */
  basemap: BasemapKind;
  /** 当前道路标注来源：OpenFreeMap 矢量路名 / 天地图栅格注记 */
  roadLabels: RoadLabelKind;
}

export function BasemapLayers({ basemap, roadLabels }: BasemapLayersProps) {
  const { map, ready } = useMap();

  useEffect(() => {
    if (map && ready) applyBasemap(map, basemap, roadLabels);
  }, [map, ready, basemap, roadLabels]);

  return null;
}
