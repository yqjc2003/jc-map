"use client";

/**
 * 3D 地形控制器（无 UI）
 *
 * 把「地形开不开 / 夸张多少」真正写到地图上。
 *
 * 为什么单独抽一个无 UI 组件：地形与夸张倍率的两端控件形态不同 ——
 * 桌面是右上角第 4 行的单开关 + 紧贴左侧的滑块，移动端是「视图」抽屉里
 * 的开关 + 整宽滑块。如果把 `map.setTerrain()` 的调用写在控件里，
 * 就会变成「哪一端渲染了才生效」，两端切换时状态对不上。
 *
 * 所以：
 * - 控件只负责改 React 状态（见 app/page.tsx 的 terrain / exaggeration）
 * - 状态到地图的落地统一在这里，两端共用同一条路径
 *
 * 两个受控值分开的原因（与 lib/map/terrain.ts 的 TERRAIN_APPLY_INTERVAL 配合）：
 * - `exaggeration` 每次拖动都变，只驱动 UI（读数与 thumb 逐帧跟手）
 * - `appliedExaggeration` 由滑块节流后才更新，才是真正写进地图的值
 *   —— `map.setTerrain()` 每次都会整体重建地形渲染管线，逐帧调用会掉帧
 */

import { useEffect } from "react";
import { useMap } from "./map-context";
import {
  clampExaggeration,
  disableTerrain,
  setTerrainExaggeration,
} from "@/lib/map/terrain";

interface TerrainControllerProps {
  /** 是否开启 3D 地形 */
  terrain: boolean;
  /** 真正要写进地图的夸张倍率（已由滑块节流） */
  appliedExaggeration: number;
}

export function TerrainController({
  terrain,
  appliedExaggeration,
}: TerrainControllerProps) {
  const { map, ready } = useMap();

  useEffect(() => {
    if (!map || !ready) return;
    try {
      if (terrain) {
        setTerrainExaggeration(map, clampExaggeration(appliedExaggeration));
      } else {
        disableTerrain(map);
      }
    } catch (err) {
      console.error("[map] 切换 3D 地形失败:", err);
    }
  }, [map, ready, terrain, appliedExaggeration]);

  return null;
}
