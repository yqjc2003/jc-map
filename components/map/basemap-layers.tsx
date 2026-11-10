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
 * | 地形晕染 | 显示    | 隐藏   | 显示      | 隐藏 | cia（影像注记） |
 * | Esri 影像| 隐藏    | 隐藏   | 隐藏      | 显示 | 无注记图层      |
 *
 * 注记图层在 style 数组里排在最后（见 lib/map/basemaps.ts），
 * 因此「地名标注」永远压在底图之上，不会被地形晕染盖住。
 *
 * 地形晕染沿用天地图的用法：晕渲瓦片叠在卫星影像之上，
 * 因此这一档同时打开 imagery 与 hillshade 两层。
 */

import { useEffect } from "react";
import { useMap } from "./map-context";
import { BASEMAP_BACKGROUND, LAYER_IDS } from "@/lib/map/basemaps";
import type { BasemapKind } from "@/lib/map/basemaps";

interface BasemapLayersProps {
  /** 当前底图 */
  basemap: BasemapKind;
  /** 是否显示地名标注 */
  annotation: boolean;
}

export function BasemapLayers({ basemap, annotation }: BasemapLayersProps) {
  const { map, ready } = useMap();

  useEffect(() => {
    if (!map || !ready) return;

    const setVisibility = (layerId: string, visible: boolean) => {
      if (!map.getLayer(layerId)) return;
      map.setLayoutProperty(
        layerId,
        "visibility",
        visible ? "visible" : "none"
      );
    };

    // 底图四选一
    setVisibility(LAYER_IDS.imagery, basemap === "imagery");
    setVisibility(LAYER_IDS.vector, basemap === "vector");
    setVisibility(LAYER_IDS.hillshade, basemap === "hillshade");
    setVisibility(LAYER_IDS.esri, basemap === "esri");

    /*
     * 底色跟着当前底图走
     *
     * 这层底是瓦片还没加载出来时露出来的，颜色必须和即将出现的底图同色调，
     * 否则切底图时会闪一下异色。
     * 页面根背景色（--bg-base）也是同一套色板，见 lib/map/basemaps.ts。
     */
    if (map.getLayer(LAYER_IDS.background)) {
      map.setPaintProperty(
        LAYER_IDS.background,
        "background-color",
        BASEMAP_BACKGROUND[basemap]
      );
    }

    // 注记跟随底图类型，且只有一层可见（否则两套注记会叠在一起）
    const useVectorAnnotation = basemap === "vector";
    setVisibility(
      LAYER_IDS.imageryAnnotation,
      annotation && !useVectorAnnotation
    );
    setVisibility(LAYER_IDS.vectorAnnotation, annotation && useVectorAnnotation);
  }, [map, ready, basemap, annotation]);

  return null;
}
