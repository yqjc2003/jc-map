"use client";

/**
 * 图层开关
 *
 * - 地名注记：天地图 cia / cva 注记（影像注记 / 矢量注记），
 *   默认开启，且图层永远位于底图（卫星影像 / 矢量地图 / 地形晕染）之上
 * - 3D 地形：栅格 DEM（Terrarium）驱动 MapLibre 的 terrain，
 *   用于替代天地图「三维地形服务」——后者只提供 Cesium 插件接口，
 *   MapLibre 无法直接消费。
 *
 * 注记图层的可见性由 BasemapLayers 统一处理（它才知道当前底图是哪种，
 * 注记要跟着底图切换 cia / cva），本组件只负责按钮与状态。
 */

import { useCallback, useEffect, useMemo } from "react";
import { Box, Tags } from "lucide-react";
import { useMap } from "./map-context";
import { CollapsibleRow, type ToolbarOption } from "./collapsible-row";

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
  annotation,
  onAnnotationChange,
  terrain,
  onTerrainChange,
}: LayerSwitchProps) {
  const { map, ready } = useMap();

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

  const options = useMemo<ToolbarOption[]>(
    () => [
      {
        key: "annotation",
        icon: <Tags size={16} strokeWidth={1.75} />,
        label: "地名标注（天地图 cia / cva，始终位于底图之上）",
        active: annotation,
        disabled: !ready,
        onSelect: () => onAnnotationChange(!annotation),
      },
      {
        key: "terrain",
        icon: <Box size={16} strokeWidth={1.75} />,
        label: "3D 地形（栅格 DEM 高程）",
        active: terrain,
        disabled: !ready,
        onSelect: () => handleTerrain(!terrain),
      },
    ],
    [annotation, terrain, ready, onAnnotationChange, handleTerrain]
  );

  return (
    <CollapsibleRow
      label="图层"
      /* 收起态固定显示「地名标注」的图标 */
      triggerIcon={<Tags size={16} strokeWidth={1.75} />}
      triggerLabel="图层（地名标注 / 3D 地形）"
      /* 地名标注开着时触发按钮高亮 */
      triggerActive={annotation}
      /* 3D 地形另外开着时，用小圆点提示本组还有其他项生效 */
      indicator={terrain}
      options={options}
    />
  );
}
