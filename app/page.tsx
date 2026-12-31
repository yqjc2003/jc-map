"use client";

/**
 * 主页面 - 地图视图
 *
 * 只负责地图外壳与两端骨架的分派：
 *
 * **桌面（≥ 769px）**
 * - 右上角：四行折叠工具条（投影 / 底图 / 道路标注 / 3D 地形）
 * - 左上角：业务面板浮层卡片（宽 352px，与地图并置）
 * - 左下角：比例尺 + 版权 ⓘ
 * - 右下角：「全部功能」+「定位」两枚按钮（功能入口收在一个弹层里）
 *
 * **移动（≤ 768px）**
 * - 底部工具栏 3 格：视图 / 定位到当前位置 / 全部
 * - 底部抽屉：停靠在工具栏之上，最大高度保证地图始终有可见区域
 * - 「视图」抽屉：投影 / 底图 / 标注 / 地形 + 整宽滑块
 * - 「全部功能」宫格：从底栏向上展开，业务功能按域分组
 *
 * 两端的差异不是「缩小版」，是分工不同（规范 §6.3）：
 * 桌面用 hover 展开管「地图长什么样」，移动用点选管；
 * 桌面把功能入口贴边放，移动放到拇指可达的底栏。
 *
 * **入口只有一个来源**：`components/map/panel-kinds.ts` 的功能表。
 * 加一个功能 = 在那张表里加一行，桌面弹层与移动宫格同时出现，
 * 底栏宽度不变（规范 §6.4）。
 *
 * **两端按断点条件渲染**，不是用 CSS 藏起来（规范 §8）——
 * 隐藏的按钮依然是可聚焦元素，键盘 Tab 会停在看不见的东西上。
 *
 * 业务图层接入点：在 <MapView> 内作为 children 挂载，
 * 通过 useMap() 拿到 map 实例后调用 map.addSource / map.addLayer。
 */

import { useCallback, useEffect, useState } from "react";
import dynamic from "next/dynamic";
import { IconX } from "@/lib/icons";
import { Toolbar, type MapViewControls } from "@/components/map/toolbar";
import { ServicePanel } from "@/components/map/service-panel";
import { GisPanel } from "@/components/map/gis-panel";
import type { GisEntry } from "@/lib/map/gis-text";
import { WeatherPanel } from "@/components/map/weather-panel";
import { TyphoonPanel } from "@/components/map/typhoon-panel";
import { NfzPanel } from "@/components/map/nfz-panel";
import { ViewDrawer } from "@/components/map/view-drawer";
import { MobileTabbar } from "@/components/map/mobile-tabbar";
import { LocateButton } from "@/components/map/locate-button";
import { MapBottomLeft } from "@/components/map/map-bottom-left";
import { FeatureMenu } from "@/components/map/feature-menu";
import { TerrainController } from "@/components/map/terrain-controller";
import {
  ALL_FEATURES,
  type PanelKind,
  type ServiceTab,
} from "@/components/map/panel-kinds";
import { useIsMobile } from "@/lib/hooks/use-media-query";
import { BasemapLayers } from "@/components/map/basemap-layers";
import { ProjectionController } from "@/components/map/projection-switch";
import {
  DEFAULT_BASEMAP,
  DEFAULT_ROAD_LABELS,
  resolveBasemapKind,
  resolveRoadLabelKind,
  type BasemapKind,
  type RoadLabelKind,
} from "@/lib/map/basemaps";
import {
  DEFAULT_PROJECTION_MODE,
  PROJECTION_MODES,
  type ProjectionMode,
} from "@/lib/map/map-config";
import {
  DEFAULT_TERRAIN_EXAGGERATION,
  clampExaggeration,
} from "@/lib/map/terrain";

const FlightPanel = dynamic(() => import("@/components/map/flight-panel").then(m => m.FlightPanel), { ssr: false });
const AlarmPanel = dynamic(() => import("@/components/map/alarm-panel").then(m => m.AlarmPanel), { ssr: false });
const AirQualityPanel = dynamic(() => import("@/components/map/air-quality-panel").then(m => m.AirQualityPanel), { ssr: false });
const QuakePanel = dynamic(() => import("@/components/map/quake-panel").then(m => m.QuakePanel), { ssr: false });
const RadarPanel = dynamic(() => import("@/components/map/radar-panel").then(m => m.RadarPanel), { ssr: false });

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
  // 道路标注选项：默认天地图栅格注记；没有天地图 key 时自动回落到 OpenFreeMap
  const [roadLabels, setRoadLabels] = useState<RoadLabelKind>(() =>
    resolveRoadLabelKind(DEFAULT_ROAD_LABELS)
  );
  const [fallbackNotice, setFallbackNotice] = useState(false);
  const handleTileFailure = useCallback(() => {
    setBasemap("esri");
    // 天地图连瓦片都拉不到时，栅格注记同样不可用 —— 道路标注回落到 OpenFreeMap；
    // 用户主动选择的「关闭」保持不变
    setRoadLabels(prev => (prev === "tianditu" ? "openfreemap" : prev));
    setFallbackNotice(true);
  }, []);
  const [terrain, setTerrain] = useState(true);
  /* 地形夸张倍率：UI 跟手值 */
  const [exaggeration, setExaggeration] = useState(DEFAULT_TERRAIN_EXAGGERATION);
  /* 地形夸张倍率：节流后真正写进地图的值 */
  const [appliedExaggeration, setAppliedExaggeration] = useState(
    DEFAULT_TERRAIN_EXAGGERATION
  );
  // 业务面板、视图和宫格互斥。打开宫格时记住来源，仅用于高亮。
  const [overlay, setOverlay] = useState<PanelKind | "views" | "menu" | null>(null);
  const [menuSource, setMenuSource] = useState<PanelKind | null>(null);
  const allMenuOpen = overlay === "menu";
  const viewDrawerOpen = overlay === "views";
  const activePanel = overlay === "views" || overlay === "menu" ? null : overlay;
  /** 天地图服务面板的页签（受控：宫格里两个入口要落到不同页签） */
  const [serviceTab, setServiceTab] = useState<ServiceTab>("search");
  const [gisEntries, setGisEntries] = useState<GisEntry[]>([]);

  const isMobile = useIsMobile();

  useEffect(() => {
    const isIOS = /iPhone|iPad|iPod/.test(navigator.userAgent);
    const standalone =
      (navigator as Navigator & { standalone?: boolean }).standalone === true ||
      matchMedia("(display-mode: standalone)").matches ||
      matchMedia("(display-mode: fullscreen)").matches;
    if (isIOS && !standalone) document.documentElement.dataset.iosBrowser = "true";
    return () => {
      delete document.documentElement.dataset.iosBrowser;
    };
  }, []);

  // 支持用 URL 参数直接进入指定视图，方便分享：
  //   ?view=2d|tilt|globe    &basemap=imagery|vector|hillshade|esri
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const view = params.get("view");
    const base = params.get("basemap");

    if (view && Object.hasOwn(PROJECTION_MODES, view)) {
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

  /* ---------------- 地形夸张 ---------------- */

  const handleExaggerationChange = useCallback((next: number) => {
    setExaggeration(clampExaggeration(next));
  }, []);

  const handleExaggerationApply = useCallback((next: number) => {
    setAppliedExaggeration(clampExaggeration(next));
  }, []);

  const handlePickFeature = (panel: PanelKind, tab?: ServiceTab) => {
    if (tab) setServiceTab(tab);
    setOverlay(panel);
  };

  const toggleViews = () => setOverlay(viewDrawerOpen ? null : "views");
  const toggleAllMenu = () => {
    setMenuSource(activePanel);
    setOverlay(allMenuOpen ? null : "menu");
  };
  const closePanel = useCallback(() => setOverlay(null), []);

  useEffect(() => {
    if (!isMobile && viewDrawerOpen) closePanel();
  }, [isMobile, viewDrawerOpen, closePanel]);

  const panelVariant = isMobile ? "sheet" : "card";
  const AllFeaturesIcon = ALL_FEATURES.icon;
  const controls: MapViewControls = {
    mode,
    onModeChange: setMode,
    basemap,
    onBasemapChange: kind => { setFallbackNotice(false); setBasemap(kind); },
    roadLabels,
    onRoadLabelsChange: value => { setFallbackNotice(false); setRoadLabels(value); },
    terrain,
    onTerrainChange: setTerrain,
    exaggeration,
    onExaggerationChange: handleExaggerationChange,
    onExaggerationApply: handleExaggerationApply,
  };

  return (
    <main className="page-main">
      <MapView
        initialBasemap={basemap}
        roadLabels={roadLabels}
        onTileFailure={handleTileFailure}
      >
        {fallbackNotice && (
          <div className="map-notice" role="status">
            <span>天地图加载失败，已切换至 Esri 影像。</span>
            <button type="button" aria-label="关闭底图提示" onClick={() => setFallbackNotice(false)}>
              <IconX size={16} />
            </button>
          </div>
        )}
        {/* 地图控制器始终挂载，切换布局、关闭抽屉均不影响地图。 */}
        <ProjectionController mode={mode} />
        <BasemapLayers basemap={basemap} roadLabels={roadLabels} />
        <TerrainController
          terrain={terrain}
          appliedExaggeration={appliedExaggeration}
        />

        {/* 桌面：右上四行折叠工具条（移动端由「视图」抽屉取代） */}
        {!isMobile && <Toolbar {...controls} />}

        {/* 业务面板：骨架由 variant 决定（桌面卡片 / 移动抽屉） */}
        <GisPanel open={activePanel === "gis"} variant={panelVariant} onClose={closePanel}
          entries={gisEntries} onChange={setGisEntries} globe={mode === "globe"} />
        <ServicePanel
          open={activePanel === "services"}
          onClose={closePanel}
          variant={panelVariant}
          tab={serviceTab}
          onTabChange={setServiceTab}
        />

        <WeatherPanel
          open={activePanel === "weather"}
          onClose={closePanel}
          variant={panelVariant}
        />

        {/* 台风面板默认关闭；打开时才请求台风路径接口 */}
        <TyphoonPanel
          open={activePanel === "typhoon"}
          onClose={closePanel}
          variant={panelVariant}
        />

        {/* 限飞区面板默认关闭；打开时才查询大疆地理围栏 */}
        <NfzPanel
          open={activePanel === "nfz"}
          onClose={closePanel}
          variant={panelVariant}
        />

        {/* 数据面板按需挂载，关闭即释放图层和轮询。 */}
        {activePanel === "flights" && <FlightPanel variant={panelVariant} onClose={closePanel} />}
        {activePanel === "alert" && <AlarmPanel variant={panelVariant} onClose={closePanel} />}
        {activePanel === "aqi" && <AirQualityPanel variant={panelVariant} onClose={closePanel} />}
        {activePanel === "quakes" && <QuakePanel variant={panelVariant} onClose={closePanel} />}
        {activePanel === "radar" && <RadarPanel variant={panelVariant} onClose={closePanel} />}

        {/* 移动端「视图」抽屉：投影 / 底图 / 标注 / 地形 */}
        {isMobile && (
          <ViewDrawer {...controls} open={viewDrawerOpen} onClose={closePanel} />
        )}

        {/*
         * 左下角：比例尺（刻度 + 数值）在上，版权 ⓘ 在下
         */}
        <MapBottomLeft basemap={basemap} />

        {/* 桌面：右下角「全部功能」+「定位」两枚按钮 */}
        {!isMobile && (
          <div className="map-bottom-right">
            <button
              type="button"
              className={allMenuOpen ? "ibtn is-on" : "ibtn"}
              onClick={toggleAllMenu}
              aria-expanded={allMenuOpen}
              aria-haspopup="dialog"
              data-opener="menu"
              aria-label={ALL_FEATURES.label}
              title={ALL_FEATURES.label}
            >
              <AllFeaturesIcon size={16} />
            </button>
            <LocateButton />
          </div>
        )}

        {/* 移动：底部工具栏 3 格（视图 / 定位 / 全部） */}
        {isMobile && (
          <MobileTabbar
            viewsOpen={viewDrawerOpen}
            allOpen={allMenuOpen}
            onToggleViews={toggleViews}
            onToggleAll={toggleAllMenu}
          />
        )}

        {allMenuOpen && (
          <FeatureMenu
            variant={isMobile ? "sheet" : "popover"}
            onClose={closePanel}
            activePanel={menuSource}
            serviceTab={serviceTab}
            onPick={handlePickFeature}
          />
        )}
      </MapView>
    </main>
  );
}
