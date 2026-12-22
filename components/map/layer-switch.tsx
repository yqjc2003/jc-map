"use client";

/**
 * 图层切换（桌面右上角第 3、4 行）
 *
 * - **道路标注**（互斥行，三选一）：天地图栅格注记（cia / cva，默认）/
 *   OpenFreeMap 矢量路名（倾斜视角文字朝向屏幕）/ 关闭（不显示任何道路标注）。
 *   与投影、底图两行同样是「展开后点选」，收起时只显示当前选项的图标。
 *   天地图注记依赖天地图 key，未配置 key 时该选项置灰。它跟地形没有任何关系，单独占一行。
 * - **3D 地形**（单开关行）：栅格 DEM（Terrarium）驱动 MapLibre 的 terrain，
 *   用于替代天地图「三维地形服务」——后者只提供 Cesium 插件接口。
 * - **地形夸张**：1 ~ 10 倍的垂直拉伸，滑块挂在 3D 地形这一行的展开区里，
 *   **紧贴开关左侧** —— 它是 3D 地形的附属参数，
 *   挂在行的最左边会让人以为它是另一组控件。
 *   只在 3D 地形开启时可用（没地形就没有可拉伸的对象）。
 *
 * 本组件只管 UI：地形的落地统一由 `TerrainController` 负责，
 * 道路标注的可见性由 `BasemapLayers` → `applyBasemap()` 统一处理，
 * 桌面这行与移动端「视图」抽屉走同一份状态，不会出现哪一端改了没生效。
 */

import { useCallback, useMemo, useState } from "react";
import {
  IconMap2,
  IconMountainFilled,
  IconRoadOff,
  IconRoadSign,
  type IconComponent,
} from "@/lib/icons";
import { useMap } from "./map-context";
import { CollapsibleRow, type ToolbarOption } from "./collapsible-row";
import { TerrainExaggerationSlider } from "./terrain-exaggeration-slider";
import { clampExaggeration } from "@/lib/map/terrain";
import type { RoadLabelKind } from "@/lib/map/basemaps";
import { useBasemapAvailability } from "@/lib/hooks/use-basemap-availability";

/** 三种道路标注选项的短名（移动端 chip 与提示文案用） */
export const ROAD_LABEL_NAMES: Record<RoadLabelKind, string> = {
  tianditu: "天地图",
  openfreemap: "OpenFreeMap",
  off: "关闭",
};

/** 三种道路标注选项的完整提示文案 */
export const ROAD_LABEL_LABELS: Record<RoadLabelKind, string> = {
  tianditu: "天地图栅格注记（cia / cva，文字方向固定）",
  openfreemap: "OpenFreeMap 矢量路名（倾斜视角文字朝向屏幕）",
  off: "关闭道路标注（不显示任何路名）",
};

/** 各道路标注选项的图标（对象键顺序即界面选项顺序） */
export const ROAD_LABEL_ICONS: Record<RoadLabelKind, IconComponent> = {
  tianditu: IconMap2,
  openfreemap: IconRoadSign,
  off: IconRoadOff,
};

interface LayerSwitchProps {
  /** 当前道路标注选项（天地图 / OpenFreeMap / off） */
  roadLabels: RoadLabelKind;
  /** 切换道路标注选项 */
  onRoadLabelsChange: (value: RoadLabelKind) => void;
  /** 是否开启 3D 地形 */
  terrain: boolean;
  /** 切换 3D 地形 */
  onTerrainChange: (value: boolean) => void;
  /** 地形夸张倍率（1 ~ 10，UI 跟手值） */
  exaggeration: number;
  /** 调整地形夸张倍率（UI 逐次回调） */
  onExaggerationChange: (value: number) => void;
  /** 节流后的夸张倍率（真正写进地图） */
  onExaggerationApply: (value: number) => void;
}

export function LayerSwitch({
  roadLabels,
  onRoadLabelsChange,
  terrain,
  onTerrainChange,
  exaggeration,
  onExaggerationChange,
  onExaggerationApply,
}: LayerSwitchProps) {
  const { ready } = useMap();
  const available = useBasemapAvailability();
  /** 拖动滑块期间冻结「移开即收起」，松手后恢复 */
  const [pinned, setPinned] = useState(false);

  /** 拖动条逐次回调：只更新受控值（UI 跟手） */
  const handleExaggeration = useCallback(
    (next: number) => {
      onExaggerationChange(clampExaggeration(next));
    },
    [onExaggerationChange]
  );

  const handleDragStart = useCallback(() => setPinned(true), []);
  const handleDragEnd = useCallback(() => setPinned(false), []);

  /** 道路标注选项（天地图 / OpenFreeMap / 关闭） */
  const roadLabelOptions = useMemo<ToolbarOption[]>(
    () =>
      (Object.keys(ROAD_LABEL_ICONS) as RoadLabelKind[]).map((kind) => {
        const Icon = ROAD_LABEL_ICONS[kind];
        // 天地图栅格注记与天地图底图同生共死：没配 key 时图层压根没建
        const missing = kind === "tianditu" && !available.imagery;
        return {
          key: kind,
          icon: <Icon size={16} />,
          label: missing
            ? ROAD_LABEL_LABELS[kind] + "（未配置天地图）"
            : ROAD_LABEL_LABELS[kind],
          active: roadLabels === kind,
          disabled: !ready || missing,
          onSelect: () => onRoadLabelsChange(kind),
        };
      }),
    [roadLabels, onRoadLabelsChange, available, ready]
  );

  /**
   * 展开区左侧的滑块
   *
   * 没有开 3D 地形时禁用：夸张倍率没有可拉伸的对象，
   * 让它可拖只会让用户以为改了却没反应。地图还没 ready 时同理。
   */
  const slider = useMemo(
    () => (
      <TerrainExaggerationSlider
        value={exaggeration}
        onChange={handleExaggeration}
        onApply={onExaggerationApply}
        onDragStart={handleDragStart}
        onDragEnd={handleDragEnd}
        disabled={!ready || !terrain}
      />
    ),
    [exaggeration, handleExaggeration, onExaggerationApply, handleDragStart, handleDragEnd, ready, terrain]
  );

  const CurrentRoadLabelIcon = ROAD_LABEL_ICONS[roadLabels];

  return (
    <>
      {/* 第 3 行：道路标注（互斥行：天地图 / OpenFreeMap / 关闭） */}
      <CollapsibleRow
        label="道路标注"
        triggerIcon={<CurrentRoadLabelIcon size={16} />}
        triggerLabel={`当前道路标注：${ROAD_LABEL_NAMES[roadLabels]}`}
        triggerActive
        triggerDisabled={!ready}
        options={roadLabelOptions}
      />

      {/* 第 4 行：3D 地形 + 地形夸张滑块（开关与滑块紧挨着） */}
      <CollapsibleRow
        label="3D 地形"
        /* 实心山体：区别于「底图 · 地形晕染」的线稿山体，
           一个表示实体高程，一个表示平面等高线晕渲 */
        triggerIcon={<IconMountainFilled size={16} />}
        triggerLabel="3D 地形（栅格 DEM 高程）"
        triggerActive={terrain}
        triggerDisabled={!ready}
        toggleOnTrigger
        onToggle={() => onTerrainChange(!terrain)}
        extra={slider}
        pinOpen={pinned}
      />
    </>
  );
}
