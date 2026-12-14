"use client";

/**
 * 主页面 - 地图视图
 *
 * 只负责地图外壳：
 * - MapLibre 地图（天地图底图）
 * - 右上角图标工具栏（投影 / 底图 / 图层 / 面板入口）
 * - 左侧抽屉面板（天地图服务 / 城市天气 / 台风路径 / 限飞区）
 * - 右下角定位按钮
 *
 * 业务图层接入点：在 <MapView> 内作为 children 挂载，
 * 通过 useMap() 拿到 map 实例后调用 map.addSource / map.addLayer。
 */

import { useEffect, useState } from "react";
import dynamic from "next/dynamic";
import { Toolbar } from "@/components/map/toolbar";
import { ServicePanel } from "@/components/map/service-panel";
import { WeatherPanel } from "@/components/map/weather-panel";
import { TyphoonPanel } from "@/components/map/typhoon-panel";
import { NfzPanel } from "@/components/map/nfz-panel";
import { LocateButton } from "@/components/map/locate-button";
import { MapBottomLeft } from "@/components/map/map-bottom-left";
import { PanelTools, type PanelKind } from "@/components/map/panel-tools";
import {
  DEFAULT_BASEMAP,
  BASEMAP_BROWSER_COLOR,
  resolveBasemapKind,
  type BasemapKind,
} from "@/lib/map/basemaps";
import {
  DEFAULT_PROJECTION_MODE,
  PROJECTION_MODES,
  type ProjectionMode,
} from "@/lib/map/map-config";
import { DEFAULT_TERRAIN_EXAGGERATION } from "@/lib/map/terrain";

const MapView = dynamic(() => import("@/components/map/map-view"), {
  ssr: false,
  loading: () => (
    <div className="map-loading">
      <div className="map-loading-spinner" />
      <span>正在加载地图…</span>
    </div>
  ),
});

export default function HomePage() {
  const [mode, setMode] = useState<ProjectionMode>(DEFAULT_PROJECTION_MODE);
  // 未配置天地图 key 时没有天地图底图，默认落在 Esri 影像上
  const [basemap, setBasemap] = useState<BasemapKind>(DEFAULT_BASEMAP);
  const [annotation, setAnnotation] = useState(true);
  const [terrain, setTerrain] = useState(true);
  /* 地形夸张倍率：1 倍 = 原始高程，默认略微拉伸 */
  const [exaggeration, setExaggeration] = useState(DEFAULT_TERRAIN_EXAGGERATION);
  const [activePanel, setActivePanel] = useState<PanelKind | null>(null);

  useEffect(() => {
    const ios = /iPhone|iPad|iPod/.test(navigator.userAgent);
    const standalone = (navigator as Navigator & { standalone?: boolean }).standalone === true
      || matchMedia("(display-mode: standalone)").matches
      || matchMedia("(display-mode: fullscreen)").matches;
    if (ios && !standalone) document.documentElement.dataset.iosBrowser = "true";
    return () => { delete document.documentElement.dataset.iosBrowser; };
  }, []);

  /**
   * 底图色板：<html data-basemap> 决定页面根背景色
   *
   * iOS Safari 浏览器模式下，文档只渲染在布局视口里，
   * 状态栏区和底部工具栏预留带由 Safari 拿页面根背景色去补，
   * 所以这个属性必须跟着当前底图走，否则预留带会露出主题色的白边。
   */
  useEffect(() => {
    document.documentElement.dataset.basemap = basemap;
    document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]')
      .forEach((meta) => meta.setAttribute("content", BASEMAP_BROWSER_COLOR[basemap]));
  }, [basemap]);

  // 支持用 URL 参数直接进入指定视图，方便分享：
  //   ?view=2d|tilt|globe    &basemap=imagery|vector|hillshade|esri
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const view = params.get("view");
    const base = params.get("basemap");

    if (view && view in PROJECTION_MODES) {
      setMode(view as ProjectionMode);
    }
    if (
      base === "imagery" ||
      base === "vector" ||
      base === "hillshade" ||
      base === "esri"
    ) {
      // 没有天地图 key 时这些底图根本不存在，落到 Esri 上
      setBasemap(resolveBasemapKind(base));
    }
  }, []);

  return (
    <main className="page-main">
      <MapView initialBasemap={basemap}>
        <Toolbar
          mode={mode}
          onModeChange={setMode}
          basemap={basemap}
          onBasemapChange={setBasemap}
          annotation={annotation}
          onAnnotationChange={setAnnotation}
          terrain={terrain}
          onTerrainChange={setTerrain}
          exaggeration={exaggeration}
          onExaggerationChange={setExaggeration}
        />

        <ServicePanel
          open={activePanel === "services"}
          onClose={() => setActivePanel(null)}
        />

        <WeatherPanel
          open={activePanel === "weather"}
          onClose={() => setActivePanel(null)}
        />

        {/* 台风面板默认关闭；打开时才请求台风路径接口 */}
        <TyphoonPanel
          open={activePanel === "typhoon"}
          onClose={() => setActivePanel(null)}
        />

        {/* 限飞区面板默认关闭；打开时才查询大疆地理围栏 */}
        <NfzPanel
          open={activePanel === "nfz"}
          onClose={() => setActivePanel(null)}
        />

        {/*
         * 左下角：比例尺（刻度 + 数值）在上，版权 ⓘ 在下
         */}
        <MapBottomLeft basemap={basemap} />

        {/*
         * 右下角：四个功能面板入口 + 定位按钮，五个竖排。
         * 面板入口放在定位按钮正上方，两组按钮共用同一个右下角容器。
         */}
        <div className="map-bottom-right">
          <PanelTools
            activePanel={activePanel}
            onPanelChange={setActivePanel}
          />

          <LocateButton />
        </div>
      </MapView>
    </main>
  );
}
