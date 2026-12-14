/**
 * 3D 地形（栅格 DEM）与「地形夸张」
 *
 * 天地图的「三维地形服务」（mapservice/swdx）只提供 Cesium 插件接口，
 * MapLibre 无法直接消费，所以这里改用公开的 Terrarium 栅格高程瓦片
 * 驱动 MapLibre 原生的 `map.setTerrain()`。
 *
 * 高程瓦片 → 地形网格 → 按倍率拉伸，这三步的口径全部集中在本文件：
 * 工具栏的「3D 地形」开关与「地形夸张」拖动条都调这里的函数，
 * 避免两处各写一份 source id / 倍率区间而慢慢跑偏。
 */

import type { Map as MapLibreMap } from "maplibre-gl";

/** DEM source id */
export const DEM_SOURCE_ID = "jc-dem-src";

/** Terrarium 高程瓦片（公开数据集，CORS 开放） */
const DEM_TILES = [
  "https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png",
];

/** DEM 覆盖的最大层级（Terrarium 数据到 14 级） */
const DEM_MAX_ZOOM = 14;

/** 地形夸张倍率下限（1 = DEM 原始高程，不做拉伸） */
export const TERRAIN_EXAGGERATION_MIN = 1;

/**
 * 地形夸张倍率上限
 *
 * 10 倍已经是「一眼就能看出山有多高」的量级：
 * 再往上，平原上的微小起伏会被拉成一片丘陵，高程读数也没法看了。
 */
export const TERRAIN_EXAGGERATION_MAX = 10;

/** 拖动条步长（0.1 倍足够细腻，也能精确落在默认的 3 倍上） */
export const TERRAIN_EXAGGERATION_STEP = 0.1;

/**
 * 默认夸张倍率
 *
 * 3 倍：山体轮廓一眼就能看出来，缩放级别低时也不会把地形压成一片平面。
 * 轨道是线性的，这个值落在 (3−1)/(10−1) ≈ 22% 处，thumb 不会贴着左端，
 * 看起来既不是"被关掉了"，也不夸张到失真。
 */
export const DEFAULT_TERRAIN_EXAGGERATION = 3;

/**
 * 夸张倍率写入地图的最小间隔（毫秒）
 *
 * `map.setTerrain()` 每次调用都会**整体重建地形渲染管线**：
 * 销毁旧的 FBO / 深度纹理 / 网格缓存 / RTT 瓦片，再重新建一套，
 * 实测单次要几十毫秒到上百毫秒。拖动滑块时倍率每秒会变几十次，
 * 逐次跟随等于反复拆建 GPU 资源，在中低端设备上会明显掉帧、甚至闪一下。
 *
 * 所以合并成「至少间隔这么久才真正写一次」（约 11 次/秒，
 * 肉眼看仍然是连续变化），最后一次一定补上，最终值不会丢。
 *
 * 注意节流的是**写地图**，不是 UI 状态：
 * 拖动条的读数和 thumb 必须逐帧跟手，只有这里这么慢。
 */
export const TERRAIN_APPLY_INTERVAL = 90;

/** 把倍率夹到合法区间，并按步长对齐（避免浮点尾数进到地图里） */
export function clampExaggeration(value: number): number {
  if (!Number.isFinite(value)) return DEFAULT_TERRAIN_EXAGGERATION;
  const clamped = Math.min(
    TERRAIN_EXAGGERATION_MAX,
    Math.max(TERRAIN_EXAGGERATION_MIN, value)
  );
  // 先按步长取整再加回下限，去掉 0.30000000000000004 这类尾数
  const stepped =
    Math.round((clamped - TERRAIN_EXAGGERATION_MIN) / TERRAIN_EXAGGERATION_STEP) *
      TERRAIN_EXAGGERATION_STEP +
    TERRAIN_EXAGGERATION_MIN;
  return Number(stepped.toFixed(2));
}

/** 倍率的显示文案，如 "3.0×" */
export function formatExaggeration(value: number): string {
  return `${clampExaggeration(value).toFixed(1)}×`;
}

/** 当前倍率在区间内的位置（0~100，给拖动条的已填充部分用） */
export function exaggerationPercent(value: number): number {
  const span = TERRAIN_EXAGGERATION_MAX - TERRAIN_EXAGGERATION_MIN;
  return ((clampExaggeration(value) - TERRAIN_EXAGGERATION_MIN) / span) * 100;
}

/** 确保 DEM source 存在 */
export function ensureDemSource(map: MapLibreMap): void {
  if (map.getSource(DEM_SOURCE_ID)) return;
  map.addSource(DEM_SOURCE_ID, {
    type: "raster-dem",
    tiles: DEM_TILES,
    tileSize: 256,
    encoding: "terrarium",
    maxzoom: DEM_MAX_ZOOM,
  });
}

/** 当前是否已经用本模块的 DEM source 开了 3D 地形 */
export function isTerrainEnabled(map: MapLibreMap): boolean {
  return map.getTerrain()?.source === DEM_SOURCE_ID;
}

/**
 * 按指定倍率开启 / 更新 3D 地形
 *
 * 倍率没变时直接返回：`setTerrain()` 的重建代价不低，
 * 而 React 的 effect 有机会因为别的原因再跑一遍，不必每次都动它。
 */
export function setTerrainExaggeration(
  map: MapLibreMap,
  exaggeration: number
): void {
  const value = clampExaggeration(exaggeration);
  ensureDemSource(map);

  const current = map.getTerrain();
  if (
    current &&
    current.source === DEM_SOURCE_ID &&
    current.exaggeration === value
  ) {
    return;
  }

  map.setTerrain({ source: DEM_SOURCE_ID, exaggeration: value });
}

/** 关闭 3D 地形（已经关着就什么都不做） */
export function disableTerrain(map: MapLibreMap): void {
  if (!map.getTerrain()) return;
  map.setTerrain(null);
}
