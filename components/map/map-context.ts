"use client";

/**
 * MapLibre React Context
 *
 * 把 Map 实例传给子组件（图层、投影切换、底图切换、服务面板等）使用。
 * Map 实例在 map-view.tsx 中于浏览器端创建，SSR 阶段为 null。
 */

import { createContext, useContext } from "react";
import type { Map as MapLibreMap, MapLayerMouseEvent } from "maplibre-gl";

export interface MapContextValue {
  /** MapLibre Map 实例（样式加载完成后可用） */
  map: MapLibreMap | null;
  /** 样式是否已加载完成 */
  ready: boolean;
  /** 致命错误信息（worker 加载失败、超时等） */
  error: string | null;
  /**
   * 注册业务图层
   *
   * 点击命中这些图层时不再弹逆地理编码气泡 ——
   * 否则业务面板自己弹的气泡会和地址气泡叠在一起。
   */
  registerInteractiveLayer: (layerId: string) => void;
  /** 注销业务图层 */
  unregisterInteractiveLayer: (layerId: string) => void;
}

const defaultValue: MapContextValue = {
  map: null,
  ready: false,
  error: null,
  registerInteractiveLayer: () => {},
  unregisterInteractiveLayer: () => {},
};

export const MapContext = createContext<MapContextValue>(defaultValue);

/** 获取当前 Map 实例 */
export function useMap(): MapContextValue {
  return useContext(MapContext);
}

// 已关闭面板保留的图层让位于上方的实时数据点，避免同一次点击弹出两个气泡。
export function hitsObservation(event: MapLayerMouseEvent) {
  return event.target.queryRenderedFeatures(event.point).some(({ layer }) =>
    (layer.metadata as { observation?: boolean } | undefined)?.observation
  );
}
