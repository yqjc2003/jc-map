"use client";

/**
 * 主页面 - 地图视图
 *
 * 只负责地图外壳：
 * - MapLibre 地图（天地图底图）
 * - 投影切换（2D / 倾斜 / 球体）
 * - 底图切换（影像 / 矢量）
 * - 图层开关（晕渲 / 注记 / 3D 地形）
 * - 天地图服务面板（搜索 / 路线 / 行政 / 导出）
 *
 * 业务图层接入点：在 <MapView> 内作为 children 挂载，
 * 通过 useMap() 拿到 map 实例后调用 map.addSource / map.addLayer。
 */

import { useEffect, useState } from "react";
import dynamic from "next/dynamic";
import { ProjectionSwitch } from "@/components/map/projection-switch";
import { BasemapSwitch, type BasemapKind } from "@/components/map/basemap-switch";
import { LayerSwitch } from "@/components/map/layer-switch";
import { ServicePanel } from "@/components/map/service-panel";
import { useMap } from "@/components/map/map-context";
import {
  DEFAULT_PROJECTION_MODE,
  PROJECTION_MODES,
  type ProjectionMode,
} from "@/lib/map/map-config";
import { hasTiandituKey, MISSING_KEY_NOTICE } from "@/lib/map/basemaps";

const MapView = dynamic(() => import("@/components/map/map-view"), {
  ssr: false,
  loading: () => (
    <div className="map-loading">
      <div className="map-loading-spinner" />
      <span>正在加载地图…</span>
    </div>
  ),
});

/**
 * 左下角状态条
 *
 * 渲染在 <MapView> 内部，因此可以读到 MapContext 里的提示信息
 * （例如天地图域名白名单未配置时的回退提示）。
 */
function MapStatus({
  mode,
  basemap,
  terrain,
}: {
  mode: ProjectionMode;
  basemap: BasemapKind;
  terrain: boolean;
}) {
  const { notice } = useMap();

  return (
    <div className="map-status">
      <span>
        {PROJECTION_MODES[mode].label} ·{" "}
        {basemap === "imagery" ? "卫星影像" : "矢量"}
        {terrain ? " · 3D 地形" : ""}
      </span>
      {!hasTiandituKey && (
        <span className="map-status-warn">{MISSING_KEY_NOTICE}</span>
      )}
      {notice && <span className="map-status-warn">{notice}</span>}
    </div>
  );
}

export default function HomePage() {
  const [mode, setMode] = useState<ProjectionMode>(DEFAULT_PROJECTION_MODE);
  const [basemap, setBasemap] = useState<BasemapKind>("imagery");
  const [hillshade, setHillshade] = useState(false);
  const [annotation, setAnnotation] = useState(true);
  const [terrain, setTerrain] = useState(false);
  const [panelOpen, setPanelOpen] = useState(false);

  // 支持用 URL 参数直接进入指定视图，方便分享：
  //   ?view=2d|tilt|globe    &basemap=imagery|vector
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const view = params.get("view");
    const base = params.get("basemap");

    if (view && view in PROJECTION_MODES) {
      setMode(view as ProjectionMode);
    }
    if (base === "imagery" || base === "vector") {
      setBasemap(base);
    }
  }, []);

  return (
    <main className="page-main">
      <MapView>
        <div className="map-toolbar">
          <ProjectionSwitch mode={mode} onChange={setMode} />
          <BasemapSwitch value={basemap} onChange={setBasemap} />
          <LayerSwitch
            hillshade={hillshade}
            onHillshadeChange={setHillshade}
            annotation={annotation}
            onAnnotationChange={setAnnotation}
            terrain={terrain}
            onTerrainChange={setTerrain}
          />
          <div className="switch-group">
            <button
              type="button"
              className={panelOpen ? "switch-btn active" : "switch-btn"}
              onClick={() => setPanelOpen((v) => !v)}
            >
              天地图服务
            </button>
          </div>
        </div>

        <ServicePanel open={panelOpen} onClose={() => setPanelOpen(false)} />

        <MapStatus mode={mode} basemap={basemap} terrain={terrain} />
      </MapView>
    </main>
  );
}
