"use client";

/**
 * 图层开关（桌面右上角第 3、4 行）
 *
 * 拆成**两行独立开关**，而不是挤在同一行（规范 §5.4）：
 *
 * - **道路标注**：天地图 cia / cva 注记（影像注记 / 矢量注记），
 *   默认开启，且图层永远位于底图之上。它跟地形没有任何关系，单独占一行。
 * - **3D 地形**：栅格 DEM（Terrarium）驱动 MapLibre 的 terrain，
 *   用于替代天地图「三维地形服务」——后者只提供 Cesium 插件接口。
 * - **地形夸张**：1 ~ 10 倍的垂直拉伸，滑块挂在 3D 地形这一行的展开区里，
 *   **紧贴开关左侧** —— 它是 3D 地形的附属参数，
 *   挂在行的最左边会让人以为它是另一组控件。
 *   只在 3D 地形开启时可用（没地形就没有可拉伸的对象）。
 *
 * 两行都是**单开关行**：触发按钮点一下直接开 / 关，不展开出第二个入口。
 *
 * 本组件只管 UI：地形的落地统一由 `TerrainController` 负责，
 * 这样桌面这行控件与移动端「视图」抽屉里的开关走同一条路径，
 * 不会出现「哪一端渲染了才生效」。
 *
 * 注记图层的可见性由 BasemapLayers 统一处理（它才知道当前底图是哪种，
 * 注记要跟着底图切换 cia / cva），本组件只负责按钮与状态。
 */

import { useCallback, useMemo, useState } from "react";
import { IconMountainFilled, IconRoadSign } from "@/lib/icons";
import { useMap } from "./map-context";
import { CollapsibleRow } from "./collapsible-row";
import { TerrainExaggerationSlider } from "./terrain-exaggeration-slider";
import { hasTiandituKey } from "@/lib/map/basemaps";
import { clampExaggeration } from "@/lib/map/terrain";

interface LayerSwitchProps {
  /** 是否开启道路标注（注记图层） */
  annotation: boolean;
  /** 切换道路标注 */
  onAnnotationChange: (value: boolean) => void;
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
  annotation,
  onAnnotationChange,
  terrain,
  onTerrainChange,
  exaggeration,
  onExaggerationChange,
  onExaggerationApply,
}: LayerSwitchProps) {
  const { ready } = useMap();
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

  return (
    <>
      {/* 第 3 行：道路标注（独立开关，与地形无关） */}
      <CollapsibleRow
        label="道路标注"
        triggerIcon={<IconRoadSign size={16} />}
        triggerLabel="道路标注（天地图 cia / cva 注记，始终位于底图之上）"
        triggerActive={annotation && hasTiandituKey}
        triggerDisabled={!ready || !hasTiandituKey}
        toggleOnTrigger
        onToggle={() => onAnnotationChange(!annotation)}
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
