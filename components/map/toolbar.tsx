"use client";

/**
 * 地图工具栏（右上角）
 *
 * 按「互斥关系」分成三行，从上到下：
 *
 * 1. 投影模式（互斥）：2D（默认） / 倾斜 / 3D
 * 2. 底图（互斥）：卫星影像（默认） / 矢量地图 / 地形晕染 / Esri 影像
 * 3. 图层（不互斥，默认全开）：地名标注 / 3D 地形 + 地形夸张拖动条
 *
 * 每一行都是**折叠式**：收起时只留一枚图标（显示当前启用项），
 * 桌面端鼠标移入展开本行选项、移开自动回缩；
 * 触摸端轻点展开，选中后回缩。
 *
 * 全部使用 lucide-react 图标：
 * - 投影模式（2D / 倾斜 / 3D）
 * - 底图（卫星影像 / 矢量地图 / 地形晕染 / Esri 影像）
 * - 图层（地名标注 / 3D 地形）+ 地形夸张倍率拖动条
 *
 * 功能面板入口（天气 / 台风 / 限飞区 / 天地图 API）不在这里，
 * 它们和「定位到当前位置」一起竖排在右下角（见 panel-tools.tsx）。
 */

import { ProjectionSwitch } from "./projection-switch";
import { BasemapSwitch, type BasemapKind } from "./basemap-switch";
import { LayerSwitch } from "./layer-switch";
import { BasemapLayers } from "./basemap-layers";
import type { ProjectionMode } from "@/lib/map/map-config";

interface ToolbarProps {
  /* 投影 */
  mode: ProjectionMode;
  onModeChange: (mode: ProjectionMode) => void;
  /* 底图 */
  basemap: BasemapKind;
  onBasemapChange: (kind: BasemapKind) => void;
  /* 图层 */
  annotation: boolean;
  onAnnotationChange: (value: boolean) => void;
  terrain: boolean;
  onTerrainChange: (value: boolean) => void;
  /* 地形夸张倍率（1 ~ 10） */
  exaggeration: number;
  onExaggerationChange: (value: number) => void;
}

export function Toolbar({
  mode,
  onModeChange,
  basemap,
  onBasemapChange,
  annotation,
  onAnnotationChange,
  terrain,
  onTerrainChange,
  exaggeration,
  onExaggerationChange,
}: ToolbarProps) {
  return (
    <div className="map-toolbar">
      {/* 第 1 行：投影模式（互斥） */}
      <ProjectionSwitch mode={mode} onChange={onModeChange} />

      {/* 第 2 行：底图（互斥，卫星影像 / 矢量地图 / 地形晕染 / Esri 影像） */}
      <BasemapSwitch value={basemap} onChange={onBasemapChange} />

      {/* 第 3 行：图层（不互斥，默认全部开启）+ 地形夸张拖动条 */}
      <LayerSwitch
        annotation={annotation}
        onAnnotationChange={onAnnotationChange}
        terrain={terrain}
        onTerrainChange={onTerrainChange}
        exaggeration={exaggeration}
        onExaggerationChange={onExaggerationChange}
      />

      {/*
       * 底图 / 注记图层的可见性统一在这里应用：
       * 注记层永远排在底图之上，且跟随当前底图类型切换 cia / cva。
       */}
      <BasemapLayers basemap={basemap} annotation={annotation} />
    </div>
  );
}
