"use client";

/**
 * 地图工具栏（右上角）
 *
 * 按「互斥关系」分成四行，从上到下：
 *
 * 1. 投影模式（互斥）：2D（默认） / 倾斜 / 3D
 * 2. 底图（互斥）：卫星影像（默认） / 矢量地图 / 地形晕染
 * 3. 图层（不互斥，默认全开）：地名标注 / 3D 地形
 * 4. 业务面板：天气 / 台风 / 限飞区 / 天地图 API
 *
 * 全部使用 lucide-react 图标：
 * - 投影模式（2D / 倾斜 / 3D）
 * - 底图（卫星影像 / 矢量地图 / 地形晕染）
 * - 图层（地名标注 / 3D 地形）
 * - 面板入口（天气 / 台风 / 限飞区 / 天地图 API）
 */

import { CloudSun, MapPinned, Plane, Tornado } from "lucide-react";
import { ProjectionSwitch } from "./projection-switch";
import { BasemapSwitch, type BasemapKind } from "./basemap-switch";
import { LayerSwitch } from "./layer-switch";
import { BasemapLayers } from "./basemap-layers";
import type { ProjectionMode } from "@/lib/map/map-config";

/** 可打开的面板 */
export type PanelKind = "services" | "weather" | "typhoon" | "nfz";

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
  /* 面板 */
  activePanel: PanelKind | null;
  onPanelChange: (panel: PanelKind | null) => void;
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
  activePanel,
  onPanelChange,
}: ToolbarProps) {
  const toggle = (panel: PanelKind) => {
    onPanelChange(activePanel === panel ? null : panel);
  };

  return (
    <div className="map-toolbar">
      {/* 第 1 行：投影模式（互斥） */}
      <ProjectionSwitch mode={mode} onChange={onModeChange} />

      {/* 第 2 行：底图（互斥，卫星影像 / 矢量地图 / 地形晕染） */}
      <BasemapSwitch value={basemap} onChange={onBasemapChange} />

      {/* 第 3 行：图层（不互斥，默认全部开启） */}
      <LayerSwitch
        annotation={annotation}
        onAnnotationChange={onAnnotationChange}
        terrain={terrain}
        onTerrainChange={onTerrainChange}
      />

      {/* 第 4 行：业务面板入口 */}
      <div className="icon-group" role="group" aria-label="功能面板">
        <button
          type="button"
          className={activePanel === "weather" ? "icon-btn active" : "icon-btn"}
          onClick={() => toggle("weather")}
          title="城市天气"
          aria-label="城市天气"
          aria-pressed={activePanel === "weather"}
        >
          <CloudSun size={16} strokeWidth={1.75} />
        </button>
        <button
          type="button"
          className={activePanel === "typhoon" ? "icon-btn active" : "icon-btn"}
          onClick={() => toggle("typhoon")}
          title="台风路径"
          aria-label="台风路径"
          aria-pressed={activePanel === "typhoon"}
        >
          <Tornado size={16} strokeWidth={1.75} />
        </button>
        <button
          type="button"
          className={activePanel === "nfz" ? "icon-btn active" : "icon-btn"}
          onClick={() => toggle("nfz")}
          title="限飞区查询"
          aria-label="限飞区查询"
          aria-pressed={activePanel === "nfz"}
        >
          <Plane size={16} strokeWidth={1.75} />
        </button>
        <button
          type="button"
          className={activePanel === "services" ? "icon-btn active" : "icon-btn"}
          onClick={() => toggle("services")}
          title="天地图 API 功能"
          aria-label="天地图 API 功能"
          aria-pressed={activePanel === "services"}
        >
          <MapPinned size={16} strokeWidth={1.75} />
        </button>
      </div>

      {/*
       * 底图 / 注记图层的可见性统一在这里应用：
       * 注记层永远排在底图之上，且跟随当前底图类型切换 cia / cva。
       */}
      <BasemapLayers basemap={basemap} annotation={annotation} />
    </div>
  );
}
