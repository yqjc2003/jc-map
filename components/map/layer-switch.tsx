"use client";

/**
 * 图层开关（地名标注 / 3D 地形 / 地形夸张）
 *
 * - 地名注记：天地图 cia / cva 注记（影像注记 / 矢量注记），
 *   默认开启，且图层永远位于底图（卫星影像 / 矢量地图 / 地形晕染）之上
 * - 3D 地形：栅格 DEM（Terrarium）驱动 MapLibre 的 terrain，
 *   用于替代天地图「三维地形服务」——后者只提供 Cesium 插件接口，
 *   MapLibre 无法直接消费。
 * - 地形夸张：1 ~ 10 倍的垂直拉伸，拖动条挂在展开区里；
 *   只在 3D 地形开启时可用（没地形就没有可拉伸的对象）。
 *
 * 注记图层的可见性由 BasemapLayers 统一处理（它才知道当前底图是哪种，
 * 注记要跟着底图切换 cia / cva），本组件只负责按钮与状态。
 */

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Box, Tags } from "lucide-react";
import { useMap } from "./map-context";
import { CollapsibleRow, type ToolbarOption } from "./collapsible-row";
import { TerrainExaggerationSlider } from "./terrain-exaggeration-slider";
import {
  clampExaggeration,
  disableTerrain,
  setTerrainExaggeration,
} from "@/lib/map/terrain";

interface LayerSwitchProps {
  /** 是否开启地名注记 */
  annotation: boolean;
  /** 切换地名注记 */
  onAnnotationChange: (value: boolean) => void;
  /** 是否开启 3D 地形 */
  terrain: boolean;
  /** 切换 3D 地形 */
  onTerrainChange: (value: boolean) => void;
  /** 地形夸张倍率（1 ~ 10） */
  exaggeration: number;
  /** 调整地形夸张倍率 */
  onExaggerationChange: (value: number) => void;
}

export function LayerSwitch({
  annotation,
  onAnnotationChange,
  terrain,
  onTerrainChange,
  exaggeration,
  onExaggerationChange,
}: LayerSwitchProps) {
  const { map, ready } = useMap();
  /** 拖动滑块期间冻结「移开即收起」，松手后恢复 */
  const [pinned, setPinned] = useState(false);

  /**
   * 真正应用到地图上的倍率
   *
   * 和受控的 exaggeration 分开：
   * - exaggeration 每次拖动都变（UI 跟手，读数和 thumb 才不卡顿）
   * - applied 只在地图真正该重算时才变 —— 拖动条那边已经按
   *   TERRAIN_APPLY_INTERVAL 把高频输入合并过了
   *
   * 这里用 state 而不是直接调 map，是为了让「应用倍率」也走 React 的
   * effect 路径：地图晚一步 ready、或 3D 地形刚被重新打开时，
   * 都能自动把当前倍率补上去，不用在每个入口各写一遍。
   */
  const [applied, setApplied] = useState(() => clampExaggeration(exaggeration));

  /** exaggeration 变化时，把它作为「待应用」倍率 */
  const lastValueRef = useRef(exaggeration);
  useEffect(() => {
    if (lastValueRef.current === exaggeration) return;
    lastValueRef.current = exaggeration;
    setApplied(clampExaggeration(exaggeration));
  }, [exaggeration]);

  /**
   * 应用 3D 地形与夸张倍率
   *
   * 由受控属性驱动，而不是只在点击按钮时执行 ——
   * 这样「默认开启 3D 地形」这种初始状态也能真正作用到地图上，
   * 拖动滑块改倍率时也走同一条路径（倍率没变的话内部会跳过）。
   */
  useEffect(() => {
    if (!map || !ready) return;
    try {
      if (terrain) {
        setTerrainExaggeration(map, applied);
      } else {
        disableTerrain(map);
      }
    } catch (err) {
      console.error("[map] 切换 3D 地形失败:", err);
    }
  }, [map, ready, terrain, applied]);

  const handleTerrain = useCallback(
    (next: boolean) => {
      onTerrainChange(next);
    },
    [onTerrainChange]
  );

  /** 拖动条逐次回调：只更新受控值（UI 跟手） */
  const handleExaggeration = useCallback(
    (next: number) => {
      onExaggerationChange(clampExaggeration(next));
    },
    [onExaggerationChange]
  );

  /** 拖动条节流后回调：这个值才真正写进地图 */
  const handleApply = useCallback((next: number) => {
    setApplied(clampExaggeration(next));
  }, []);

  const handleDragStart = useCallback(() => setPinned(true), []);
  const handleDragEnd = useCallback(() => setPinned(false), []);

  const options = useMemo<ToolbarOption[]>(
    () => [
      {
        key: "annotation",
        icon: <Tags size={16} strokeWidth={1.75} />,
        label: "地名标注（天地图 cia / cva，始终位于底图之上）",
        active: annotation,
        disabled: !ready,
        onSelect: () => onAnnotationChange(!annotation),
      },
      {
        key: "terrain",
        icon: <Box size={16} strokeWidth={1.75} />,
        label: "3D 地形（栅格 DEM 高程）",
        active: terrain,
        disabled: !ready,
        onSelect: () => handleTerrain(!terrain),
      },
    ],
    [annotation, terrain, ready, onAnnotationChange, handleTerrain]
  );

  /**
   * 展开区左侧的滑块
   *
   * 没有开 3D 地形时禁用：夸张倍率没有可拉伸的对象，
   * 让它可拖只会让用户以为改了却没反应。地图还没 ready 时同理。
   */
  const slider = (
    <TerrainExaggerationSlider
      value={exaggeration}
      onChange={handleExaggeration}
      onApply={handleApply}
      onDragStart={handleDragStart}
      onDragEnd={handleDragEnd}
      disabled={!ready || !terrain}
    />
  );

  return (
    <CollapsibleRow
      label="图层"
      /* 收起态固定显示「地名标注」的图标 */
      triggerIcon={<Tags size={16} strokeWidth={1.75} />}
      triggerLabel="图层（地名标注 / 3D 地形 / 地形夸张）"
      /* 地名标注开着时触发按钮高亮 */
      triggerActive={annotation}
      /* 3D 地形另外开着时，用小圆点提示本组还有其他项生效 */
      indicator={terrain}
      extra={slider}
      pinOpen={pinned}
      options={options}
    />
  );
}
