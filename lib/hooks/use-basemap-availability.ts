"use client";

/**
 * 底图可用性
 *
 * 天地图的三档底图（卫星影像 / 矢量 / 地形晕染）只有在配置了
 * `NEXT_PUBLIC_TIANDITU_KEY` 时才会被建进 MapLibre style。
 * 没配 key 时那三档**根本不存在**，界面必须把它们置灰，
 * 否则用户点下去什么都不会发生（而不是「自动回退到 Esri」——
 * 规范与 README 都明确「不做自动回退」）。
 *
 * 判断依据是地图上有没有对应的图层，而不是读环境变量：
 * 图层在 style 构建时才决定，以地图的实际状态为准最可靠。
 *
 * 抽成 hook 是因为两个地方要用：桌面右上角的底图折叠行（basemap-switch.tsx）
 * 和移动端「视图」抽屉里的 chip 组（view-drawer.tsx）。
 * 两处各写一份的话，一旦一边忘了更新就会出现「桌面上是灰的、手机上却能点」。
 */

import { useEffect, useState } from "react";
import { useMap } from "@/components/map/map-context";
import { LAYER_IDS, type BasemapKind } from "@/lib/map/basemaps";

/** 未配置天地图 key 时，这三档底图图层根本不存在 */
export const TIANDITU_BASEMAPS: BasemapKind[] = [
  "imagery",
  "vector",
  "hillshade",
];

const INITIAL: Record<BasemapKind, boolean> = {
  imagery: false,
  vector: false,
  hillshade: false,
  // Esri World Imagery 免 key，始终可用
  esri: true,
};

export function useBasemapAvailability(): Record<BasemapKind, boolean> {
  const { map, ready } = useMap();
  const [available, setAvailable] = useState<Record<BasemapKind, boolean>>(INITIAL);

  useEffect(() => {
    if (!map || !ready) return;
    setAvailable({
      imagery: Boolean(map.getLayer(LAYER_IDS.imagery)),
      vector: Boolean(map.getLayer(LAYER_IDS.vector)),
      hillshade: Boolean(map.getLayer(LAYER_IDS.hillshade)),
      esri: Boolean(map.getLayer(LAYER_IDS.esri)),
    });
  }, [map, ready]);

  return available;
}

/** 某一档底图当前是否可用（未配置 key 的天地图底图返回 false） */
export function isBasemapAvailable(
  kind: BasemapKind,
  available: Record<BasemapKind, boolean>
): boolean {
  if (!TIANDITU_BASEMAPS.includes(kind)) return true;
  return available[kind];
}
