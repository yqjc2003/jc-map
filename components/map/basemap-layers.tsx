"use client";

/**
 * 底图 / 注记图层可见性管理
 *
 * 集中在一处处理，避免「底图切换」和「图层开关」两个组件同时改同一批图层的
 * 可见性而互相覆盖。
 *
 * 底图四选一（互斥）：
 *
 * | 底图     | imagery | vector | hillshade | esri | 注记层          |
 * |----------|---------|--------|-----------|------|-----------------|
 * | 卫星影像 | 显示    | 隐藏   | 隐藏      | 隐藏 | cia（影像注记） |
 * | 矢量地图 | 隐藏    | 显示   | 隐藏      | 隐藏 | cva（矢量注记） |
 * | 地形晕染 | 隐藏    | 隐藏   | 显示      | 隐藏 | cia（影像注记） |
 * | Esri 影像| 隐藏    | 隐藏   | 隐藏      | 显示 | cia（若可用）      |
 *
 * 注记图层在 style 数组里排在最后（见 lib/map/basemaps.ts），
 * 因此「地名标注」永远压在底图之上，不会被地形晕染盖住。
 *
 * 道路标注现在由 OpenFreeMap 矢量路名图层承担；天地图栅格注记 cia / cva
 * 代码保留但默认关闭。两者的可见性都统一走 applyBasemap，
 * 避免底图切换和图层开关互相覆盖。
 */

import { useEffect } from "react";
import { useMap } from "./map-context";
import { applyBasemap } from "@/lib/map/basemaps";
import type { BasemapKind } from "@/lib/map/basemaps";

interface BasemapLayersProps {
  /** 当前底图 */
  basemap: BasemapKind;
  /** 是否显示标注（保留的天地图栅格注记 cia / cva） */
  annotation: boolean;
  /** 是否显示 OpenFreeMap 矢量道路标注，默认跟随 annotation */
  roadLabels?: boolean;
}

export function BasemapLayers({
  basemap,
  annotation,
  roadLabels = annotation,
}: BasemapLayersProps) {
  const { map, ready } = useMap();

  useEffect(() => {
    if (map && ready) applyBasemap(map, basemap, annotation, roadLabels);
  }, [map, ready, basemap, annotation, roadLabels]);

  return null;
}
