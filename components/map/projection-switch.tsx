"use client";

/**
 * 投影切换（2D / 倾斜 / 3D）
 *
 * 基于 MapLibre 原生 setProjection()：
 * - 2D    mercator，pitch 0
 * - 倾斜  mercator + 俯仰，2.5D 观感
 * - 3D    globe，真地球球面
 *
 * 投影状态由父组件持有，ProjectionController 在 mode 变化时把地图切到对应档位，
 * 因此 URL 参数（?view=globe）也能直接生效。
 *
 * 收起态只显示**当前投影**的图标（触发按钮是状态指示器，
 * 桌面端点击它不做事，展开完全由鼠标位置控制）。
 */

import { useEffect, useMemo } from "react";
import {
  IconCube3dSphere,
  IconPerspective,
  IconSquareDashed,
  type IconComponent,
} from "@/lib/icons";
import { useMap } from "./map-context";
import { CollapsibleRow, type ToolbarOption } from "./collapsible-row";
import {
  PROJECTION_MODES,
  PROJECTION_ANIMATION_DURATION,
  type ProjectionMode,
} from "@/lib/map/map-config";

/**
 * 各档位对应的图标
 *
 * 这三个图标是「地图投影」最直观的三个视觉隐喻（规范 §5.5.3）：
 * 虚线方框 = 正射俯视的平面栅格；透视框 = 倾斜后的透视投影；
 * 线框立方体球 = 可旋转到背面的真地球球面。
 */
export const MODE_ICONS: Record<ProjectionMode, IconComponent> = {
  "2d": IconSquareDashed,
  tilt: IconPerspective,
  globe: IconCube3dSphere,
};

interface ProjectionSwitchProps {
  /** 当前档位 */
  mode: ProjectionMode;
  /** 切换回调 */
  onChange: (mode: ProjectionMode) => void;
}

export function ProjectionController({ mode }: Pick<ProjectionSwitchProps, "mode">) {
  const { map, ready } = useMap();

  useEffect(() => {
    if (!map || !ready) return;

    const config = PROJECTION_MODES[mode];

    map.setProjection(config.projection);
    map.easeTo({
      pitch: config.pitch,
      bearing: config.bearing,
      duration: PROJECTION_ANIMATION_DURATION,
    });
  }, [map, ready, mode]);

  return null;
}

export function ProjectionSwitch({ mode, onChange }: ProjectionSwitchProps) {
  const { ready } = useMap();
  const options = useMemo<ToolbarOption[]>(
    () =>
      Object.entries(PROJECTION_MODES).map(([key, config]) => {
        const Icon = MODE_ICONS[key as ProjectionMode];
        return {
          key,
          icon: <Icon size={16} />,
          label: config.label,
          active: mode === key,
          disabled: !ready,
          onSelect: () => onChange(key as ProjectionMode),
        };
      }),
    [mode, onChange, ready]
  );

  const CurrentIcon = MODE_ICONS[mode];

  return (
    <CollapsibleRow
      label="投影模式"
      triggerIcon={<CurrentIcon size={16} />}
      triggerLabel={`当前投影：${PROJECTION_MODES[mode].label}`}
      triggerDisabled={!ready}
      triggerActive
      options={options}
    />
  );
}
