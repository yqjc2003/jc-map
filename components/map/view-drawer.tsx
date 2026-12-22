"use client";

/**
 * 移动端「视图」抽屉
 *
 * 桌面端「地图长什么样」由右上角四行折叠控件管（悬停展开，适合鼠标）；
 * 移动端没有 hover，也不能在 104px 的横向空间里操作滑块，
 * 所以整组控件搬进这个抽屉，改成**点选式**的 chip 组 + 整宽滑块（规范 §6.2 / §6.3）：
 *
 * - 投影：chip 组（2D / 倾斜 / 3D 球体）
 * - 底图：chip 组（卫星影像 / 矢量地图 / 地形晕染 / Esri 影像）
 * - 标注：chip 组（天地图 / OpenFreeMap / 关闭），与桌面「道路标注」互斥行同一份状态
 * - 地形：3D 地形开关 + **整宽**的地形夸张滑块紧跟其下（不再是 104px 横挤）
 *
 * 复用桌面那套状态与回调（app/page.tsx 的 mode / basemap / roadLabels / terrain /
 * exaggeration），所以两端切换时状态完全一致，不存在「手机上改了桌面上没变」。
 *
 * 抽屉外壳复用 `PanelFrame` 的 sheet 骨架，头部摘要行说明它管什么。
 */

import { useMap } from "./map-context";
import type { MapViewControls } from "./toolbar";
import { PanelFrame } from "./panel-frame";
import { TerrainExaggerationSlider } from "./terrain-exaggeration-slider";
import { BASEMAP_ICONS, BASEMAP_LABELS, type BasemapKind } from "./basemap-switch";
import { MODE_ICONS } from "./projection-switch";
import {
  ROAD_LABEL_ICONS,
  ROAD_LABEL_LABELS,
  ROAD_LABEL_NAMES,
} from "./layer-switch";
import { PROJECTION_MODES, type ProjectionMode } from "@/lib/map/map-config";
import { isBasemapAvailable, useBasemapAvailability } from "@/lib/hooks/use-basemap-availability";
import type { RoadLabelKind } from "@/lib/map/basemaps";

/** 投影档位在抽屉里的短名（工具栏用的是「2D / 倾斜 / 3D」，这里补足上下文） */
const MODE_SHORT: Record<ProjectionMode, string> = {
  "2d": "2D",
  tilt: "倾斜",
  globe: "3D 球体",
};

/** 底图在抽屉里的短名 */
const BASEMAP_SHORT: Record<BasemapKind, string> = {
  imagery: "卫星影像",
  vector: "矢量地图",
  hillshade: "地形晕染",
  esri: "Esri 影像",
};

interface ViewDrawerProps extends MapViewControls {
  /** 是否打开 */
  open: boolean;
  /** 关闭回调 */
  onClose: () => void;
}

export function ViewDrawer({
  open,
  onClose,
  mode,
  onModeChange,
  basemap,
  onBasemapChange,
  roadLabels,
  onRoadLabelsChange,
  terrain,
  onTerrainChange,
  exaggeration,
  onExaggerationChange,
  onExaggerationApply,
}: ViewDrawerProps) {
  const { ready } = useMap();

  const basemapAvailable = useBasemapAvailability();
  if (!open) return null;

  return (
    <PanelFrame
      title="地图视图"
      meta="投影 · 底图 · 标注 · 地形"
      onClose={onClose}
      variant="sheet"
      opener="views"
    >
      <div className="view-rows">
        {/* 投影 */}
        <div className="vrow">
          <div className="vlabel">投影</div>
          <div className="chips" role="group" aria-label="投影模式">
            {(Object.keys(PROJECTION_MODES) as ProjectionMode[]).map((key) => {
              const Icon = MODE_ICONS[key];
              return (
                <button
                  key={key}
                  type="button"
                  className="chip"
                  disabled={!ready}
                  aria-pressed={mode === key}
                  onClick={() => onModeChange(key)}
                  title={PROJECTION_MODES[key].label}
                >
                  <Icon size={14} />
                  {MODE_SHORT[key]}
                </button>
              );
            })}
          </div>
        </div>

        {/* 底图 */}
        <div className="vrow">
          <div className="vlabel">底图</div>
          <div className="chips chips--basemaps" role="group" aria-label="底图">
            {(Object.keys(BASEMAP_ICONS) as BasemapKind[]).map((kind) => {
              const Icon = BASEMAP_ICONS[kind];
              const missing = !isBasemapAvailable(kind, basemapAvailable);
              return (
                <button
                  key={kind}
                  type="button"
                  className="chip"
                  aria-pressed={basemap === kind}
                  onClick={() => onBasemapChange(kind)}
                  disabled={!ready || missing}
                  title={missing ? "未配置天地图 key，无此底图" : BASEMAP_LABELS[kind]}
                >
                  <Icon size={14} />
                  {BASEMAP_SHORT[kind]}
                </button>
              );
            })}
          </div>
        </div>

        {/* 标注：三选一（天地图栅格注记 / OpenFreeMap 矢量路名 / 关闭） */}
        <div className="vrow">
          <div className="vlabel">标注</div>
          <div className="chips" role="group" aria-label="道路标注">
            {(Object.keys(ROAD_LABEL_ICONS) as RoadLabelKind[]).map((kind) => {
              const Icon = ROAD_LABEL_ICONS[kind];
              // 天地图栅格注记依赖天地图 key，没配 key 时该图层不存在
              const missing = kind === "tianditu" && !basemapAvailable.imagery;
              return (
                <button
                  key={kind}
                  type="button"
                  className="chip"
                  aria-pressed={roadLabels === kind}
                  onClick={() => onRoadLabelsChange(kind)}
                  disabled={!ready || missing}
                  title={missing ? "未配置天地图 key，无此标注" : ROAD_LABEL_LABELS[kind]}
                >
                  <Icon size={14} />
                  {ROAD_LABEL_NAMES[kind]}
                </button>
              );
            })}
          </div>
        </div>

        {/* 地形：开关 + 整宽滑块紧跟其下 */}
        <div className="vrow">
          <div className="vlabel">地形</div>
          <div className="switchrow">
            <span>3D 地形</span>
            <button
              type="button"
              className="tgl"
              aria-pressed={terrain}
              aria-label="3D 地形"
              onClick={() => onTerrainChange(!terrain)}
              disabled={!ready}
            />
          </div>
          <div className="view-exaggeration">
            <span>地形夸张</span>
            <TerrainExaggerationSlider
              value={exaggeration}
              onChange={onExaggerationChange}
              onApply={onExaggerationApply}
              disabled={!ready || !terrain}
              layout="block"
            />
          </div>
        </div>
      </div>
    </PanelFrame>
  );
}
