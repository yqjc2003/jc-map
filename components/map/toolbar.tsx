"use client";

/**
 * 地图工具栏（桌面右上角）
 *
 * 四行，从上到下（规范 §5.4 / §6.1）：
 *
 * 1. **投影模式**（互斥）：2D 墨卡托（默认）/ 倾斜 2.5D / 3D 球体
 * 2. **底图**（互斥）：卫星影像（默认）/ 矢量地图 / 地形晕染 / Esri 影像
 * 3. **道路标注**（互斥行，三选一）：天地图栅格注记（默认）/ OpenFreeMap 矢量路名 / 关闭
 * 4. **3D 地形**（单开关，默认开）：触发按钮即开关；展开时**紧贴开关左侧**
 *    露出地形夸张滑块 —— 滑块是 3D 地形的附属参数，不是独立控件
 *
 * 第 1、2 行是**互斥行**：触发按钮只作状态指示（显示当前选中项的图标），
 * 桌面端悬停展开、移开回缩；触摸端轻点展开、选中后回缩。
 * 第 3、4 行是**单开关行**：触发按钮本身就是开关，用 aria-pressed 而非 aria-expanded。
 *
 * 图标全部来自 `@/lib/icons`（Tabler 单图标子路径导入），语义映射见规范 §5.5.3：
 * - 投影：虚线方框（平面栅格）/ 透视框（倾斜）/ 线框球体（3D 球面）
 * - 底图：卫星 / 折叠地图 / 线稿山体（地形晕染）/ 地球（Esri）
 * - 图层：路牌（道路标注）/ 实心山体（3D 地形，与线稿山体形成实 / 线对照）
 *
 * 功能面板入口**不在这里**：桌面右下角只有「全部功能」+「定位」两枚按钮，
 * 所有入口按域收进 `feature-menu.tsx` 的宫格，数据来自 `panel-kinds.ts`；
 * 移动端整条工具栏收进「视图」抽屉（见 view-drawer.tsx），入口收进底栏的「全部」格。
 */

import { ProjectionSwitch } from "./projection-switch";
import { BasemapSwitch, type BasemapKind } from "./basemap-switch";
import { LayerSwitch } from "./layer-switch";
import type { ProjectionMode } from "@/lib/map/map-config";
import type { RoadLabelKind } from "@/lib/map/basemaps";

export interface MapViewControls {
  /* 投影 */
  mode: ProjectionMode;
  onModeChange: (mode: ProjectionMode) => void;
  /* 底图 */
  basemap: BasemapKind;
  onBasemapChange: (kind: BasemapKind) => void;
  /* 道路标注来源（OpenFreeMap 矢量路名 / 天地图栅格注记，与底图一样是互斥选项） */
  roadLabels: RoadLabelKind;
  onRoadLabelsChange: (value: RoadLabelKind) => void;
  /* 地形 */
  terrain: boolean;
  onTerrainChange: (value: boolean) => void;
  /* 地形夸张倍率（1 ~ 10，UI 跟手值） */
  exaggeration: number;
  /** 调整地形夸张倍率（UI 逐次回调） */
  onExaggerationChange: (value: number) => void;
  /** 节流后的夸张倍率（真正写进地图） */
  onExaggerationApply: (value: number) => void;
}

export function Toolbar({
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
}: MapViewControls) {
  return (
    <div className="map-toolbar">
      {/* 第 1 行：投影模式（互斥） */}
      <ProjectionSwitch mode={mode} onChange={onModeChange} />

      {/* 第 2 行：底图（互斥） */}
      <BasemapSwitch value={basemap} onChange={onBasemapChange} />

      {/* 第 3、4 行：道路标注（互斥三选一）/ 3D 地形（单开关） */}
      <LayerSwitch
        roadLabels={roadLabels}
        onRoadLabelsChange={onRoadLabelsChange}
        terrain={terrain}
        onTerrainChange={onTerrainChange}
        exaggeration={exaggeration}
        onExaggerationChange={onExaggerationChange}
        onExaggerationApply={onExaggerationApply}
      />
    </div>
  );
}
