"use client";

/**
 * 投影切换（2D / 倾斜 / 3D）
 *
 * 基于 MapLibre 原生 setProjection()：
 * - 2D    mercator，pitch 0
 * - 倾斜  mercator + 俯仰，2.5D 观感
 * - 3D    globe，真地球球面
 *
 * 投影状态由父组件持有，本组件在 mode 变化时把地图切到对应档位，
 * 因此 URL 参数（?view=globe）也能直接生效。
 */

import { useEffect, useMemo } from "react";
import { Diamond, Globe, Square, type LucideIcon } from "lucide-react";
import { useMap } from "./map-context";
import { CollapsibleRow, type ToolbarOption } from "./collapsible-row";
import {
  PROJECTION_MODES,
  PROJECTION_ANIMATION_DURATION,
  type ProjectionMode,
} from "@/lib/map/map-config";

/** 各档位对应的图标 */
const MODE_ICONS: Record<ProjectionMode, LucideIcon> = {
  "2d": Square,
  tilt: Diamond,
  globe: Globe,
};

interface ProjectionSwitchProps {
  /** 当前档位 */
  mode: ProjectionMode;
  /** 切换回调 */
  onChange: (mode: ProjectionMode) => void;
}

export function ProjectionSwitch({ mode, onChange }: ProjectionSwitchProps) {
  const { map, ready } = useMap();

  useEffect(() => {
    if (!map || !ready) return;

    const config = PROJECTION_MODES[mode];

    // setProjection 需要具体的字面量类型，因此在这里分支收敛
    const projection =
      config.projection.type === "globe"
        ? ({ type: "globe" } as const)
        : ({ type: "mercator" } as const);

    map.setProjection(projection);
    map.easeTo({
      pitch: config.pitch,
      bearing: config.bearing,
      duration: PROJECTION_ANIMATION_DURATION,
      essential: true,
    });
  }, [map, ready, mode]);

  const options = useMemo<ToolbarOption[]>(
    () =>
      Object.entries(PROJECTION_MODES).map(([key, config]) => {
        const Icon = MODE_ICONS[key as ProjectionMode];
        return {
          key,
          icon: <Icon size={16} strokeWidth={1.75} />,
          label: config.label,
          active: mode === key,
          disabled: !ready,
          onSelect: () => onChange(key as ProjectionMode),
        };
      }),
    [mode, onChange, ready]
  );

  // 收起态只显示当前投影的图标
  const CurrentIcon = MODE_ICONS[mode];

  return (
    <CollapsibleRow
      label="投影模式"
      triggerIcon={<CurrentIcon size={16} strokeWidth={1.75} />}
      triggerLabel={`当前投影：${PROJECTION_MODES[mode].label}`}
      triggerActive
      options={options}
    />
  );
}
