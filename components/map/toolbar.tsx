"use client";

/**
 * 地图工具栏（右上角）
 *
 * 全部使用 lucide-react 图标：
 * - 投影模式（2D / 倾斜 / 球体）
 * - 底图（卫星影像 / 矢量）
 * - 图层（晕渲 / 注记 / 3D 地形）
 * - 面板入口（天地图服务 / 天气 / 台风 / 限飞区）
 */

import { CloudSun, MapPinned, ShieldAlert, Tornado } from "lucide-react";
import { ProjectionSwitch } from "./projection-switch";
import { BasemapSwitch, type BasemapKind } from "./basemap-switch";
import { LayerSwitch } from "./layer-switch";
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
  hillshade: boolean;
  onHillshadeChange: (value: boolean) => void;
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
  hillshade,
  onHillshadeChange,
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
      <ProjectionSwitch mode={mode} onChange={onModeChange} />
      <BasemapSwitch value={basemap} onChange={onBasemapChange} />
      <LayerSwitch
        hillshade={hillshade}
        onHillshadeChange={onHillshadeChange}
        annotation={annotation}
        onAnnotationChange={onAnnotationChange}
        terrain={terrain}
        onTerrainChange={onTerrainChange}
      />

      <div className="icon-group" role="group" aria-label="功能面板">
        <button
          type="button"
          className={activePanel === "services" ? "icon-btn active" : "icon-btn"}
          onClick={() => toggle("services")}
          title="天地图服务"
          aria-label="天地图服务"
          aria-pressed={activePanel === "services"}
        >
          <MapPinned size={16} strokeWidth={1.75} />
        </button>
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
          <ShieldAlert size={16} strokeWidth={1.75} />
        </button>
      </div>
    </div>
  );
}
