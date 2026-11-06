"use client";

/**
 * MapLibre React Context
 *
 * 把 Map 实例传给子组件（图层、投影切换、底图切换、服务面板等）使用。
 * Map 实例在 map-view.tsx 中于浏览器端创建，SSR 阶段为 null。
 */

import { createContext, useContext } from "react";
import type { Map as MapLibreMap } from "maplibre-gl";

/** 地图点选目标（设置路线起终点） */
export type PickingTarget = "origin" | "destination";

/** 点选回调 */
export type PickCallback = (point: { lon: number; lat: number }) => void;

export interface MapContextValue {
  /** MapLibre Map 实例（样式加载完成后可用） */
  map: MapLibreMap | null;
  /** 样式是否已加载完成 */
  ready: boolean;
  /** 致命错误信息（worker 加载失败、超时等） */
  error: string | null;
  /** 非致命提示（如天地图域名白名单未配置而回退到 Esri） */
  notice: string | null;
  /** 当前点选模式，null 表示普通模式（点击地图 → 逆地理编码） */
  picking: PickingTarget | null;
  /** 进入点选模式 */
  setPicking: (target: PickingTarget | null) => void;
  /** 注册点选回调（组件卸载时传 null 注销） */
  onPick: (callback: PickCallback | null) => void;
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
  notice: null,
  picking: null,
  setPicking: () => {},
  onPick: () => {},
  registerInteractiveLayer: () => {},
  unregisterInteractiveLayer: () => {},
};

export const MapContext = createContext<MapContextValue>(defaultValue);

/** 获取当前 Map 实例 */
export function useMap(): MapContextValue {
  return useContext(MapContext);
}
