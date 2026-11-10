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

import { useEffect } from "react";
import { Diamond, Globe, Square, type LucideIcon } from "lucide-react";
import { useMap } from "./map-context";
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

  return (
    <div className="icon-group" role="group" aria-label="投影模式">
      {Object.entries(PROJECTION_MODES).map(([key, config]) => {
        const isActive = mode === key;
        const Icon = MODE_ICONS[key as ProjectionMode];
        return (
          <button
            key={key}
            type="button"
            className={isActive ? "icon-btn active" : "icon-btn"}
            disabled={!ready}
            onClick={() => onChange(key as ProjectionMode)}
            title={config.label}
            aria-label={config.label}
            aria-pressed={isActive}
          >
            <Icon size={16} strokeWidth={1.75} />
          </button>
        );
      })}
    </div>
  );
}
