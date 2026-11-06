"use client";

/**
 * 图层开关
 *
 * - 地形晕渲：天地图 ter_w 晕渲底图，作为叠加层显示
 * - 地名注记：天地图 cia / cva 注记（影像注记 / 矢量注记）
 * - 3D 地形：栅格 DEM（Terrarium）驱动 MapLibre 的 terrain，
 *   用于替代天地图「三维地形服务」——后者只提供 Cesium 插件接口，
 *   MapLibre 无法直接消费。
 */

import { useCallback, useEffect } from "react";
import { Mountain, Tags, Triangle } from "lucide-react";
import { useMap } from "./map-context";
import { LAYER_IDS } from "@/lib/map/basemaps";

/** DEM source id */
const DEM_SOURCE_ID = "jc-dem-src";

/** Terrarium 高程瓦片（公开数据集，CORS 开放） */
const DEM_TILES = [
  "https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png",
];

/** DEM 覆盖的最大层级（Terrarium 数据到 14 级） */
const DEM_MAX_ZOOM = 14;

/** 确保 DEM source 存在 */
function ensureDemSource(map: import("maplibre-gl").Map): void {
  if (map.getSource(DEM_SOURCE_ID)) return;
  map.addSource(DEM_SOURCE_ID, {
    type: "raster-dem",
    tiles: DEM_TILES,
    tileSize: 256,
    encoding: "terrarium",
    maxzoom: DEM_MAX_ZOOM,
  });
}

interface LayerSwitchProps {
  /** 是否开启地形晕渲 */
  hillshade: boolean;
  /** 切换地形晕渲 */
  onHillshadeChange: (value: boolean) => void;
  /** 是否开启地名注记 */
  annotation: boolean;
  /** 切换地名注记 */
  onAnnotationChange: (value: boolean) => void;
  /** 是否开启 3D 地形 */
  terrain: boolean;
  /** 切换 3D 地形 */
  onTerrainChange: (value: boolean) => void;
}

export function LayerSwitch({
  hillshade,
  onHillshadeChange,
  annotation,
  onAnnotationChange,
  terrain,
  onTerrainChange,
}: LayerSwitchProps) {
  const { map, ready } = useMap();

  const handleHillshade = useCallback(
    (next: boolean) => {
      if (!map || !ready) return;
      // 未配置天地图 key 时没有晕渲图层
      if (!map.getLayer(LAYER_IDS.hillshade)) return;
      map.setLayoutProperty(
        LAYER_IDS.hillshade,
        "visibility",
        next ? "visible" : "none"
      );
      onHillshadeChange(next);
    },
    [map, ready, onHillshadeChange]
  );

  const handleAnnotation = useCallback(
    (next: boolean) => {
      if (!map || !ready) return;

      const imageryAnnotation = map.getLayer(LAYER_IDS.imageryAnnotation);
      if (imageryAnnotation) {
        map.setLayoutProperty(
          LAYER_IDS.imageryAnnotation,
          "visibility",
          next ? "visible" : "none"
        );
      }

      const vectorAnnotation = map.getLayer(LAYER_IDS.vectorAnnotation);
      if (vectorAnnotation) {
        map.setLayoutProperty(
          LAYER_IDS.vectorAnnotation,
          "visibility",
          next ? "visible" : "none"
        );
      }

      onAnnotationChange(next);
    },
    [map, ready, onAnnotationChange]
  );

  /**
   * 应用 3D 地形
   *
   * 由受控的 terrain 属性驱动，而不是只在点击按钮时执行 ——
   * 这样「默认开启 3D 地形」这种初始状态也能真正作用到地图上。
   */
  useEffect(() => {
    if (!map || !ready) return;
    try {
      if (terrain) {
        ensureDemSource(map);
        map.setTerrain({ source: DEM_SOURCE_ID, exaggeration: 1.2 });
      } else {
        map.setTerrain(null);
      }
    } catch (err) {
      console.error("[map] 切换 3D 地形失败:", err);
    }
  }, [map, ready, terrain]);

  const handleTerrain = useCallback(
    (next: boolean) => {
      onTerrainChange(next);
    },
    [onTerrainChange]
  );

  return (
    <div className="icon-group" role="group" aria-label="图层">
      <button
        type="button"
        className={hillshade ? "icon-btn active" : "icon-btn"}
        disabled={!ready}
        onClick={() => handleHillshade(!hillshade)}
        title="地形晕渲（天地图 ter_w）"
        aria-label="地形晕渲"
        aria-pressed={hillshade}
      >
        <Mountain size={16} strokeWidth={1.75} />
      </button>
      <button
        type="button"
        className={annotation ? "icon-btn active" : "icon-btn"}
        disabled={!ready}
        onClick={() => handleAnnotation(!annotation)}
        title="地名注记（天地图 cia / cva）"
        aria-label="地名注记"
        aria-pressed={annotation}
      >
        <Tags size={16} strokeWidth={1.75} />
      </button>
      <button
        type="button"
        className={terrain ? "icon-btn active" : "icon-btn"}
        disabled={!ready}
        onClick={() => handleTerrain(!terrain)}
        title="3D 地形（栅格 DEM 高程）"
        aria-label="3D 地形"
        aria-pressed={terrain}
      >
        <Triangle size={16} strokeWidth={1.75} />
      </button>
    </div>
  );
}
