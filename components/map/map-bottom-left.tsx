"use client";

/**
 * 左下角控件组
 *
 * 两件东西从上到下竖排：
 * - 比例尺（刻度 + 距离数值）
 * - 版权 ⓘ（点开显示版权声明）
 *
 * 为什么自己建容器，而不是塞进 MapLibre 的 .maplibregl-ctrl-bottom-left：
 * 那个容器里的控件是「浮动 + 逆序」排布的，
 * 塞进去两个控件很难稳定控制「谁在上、谁在下」，
 * 而且我们的比例尺是自绘的（MapLibre 内置 ScaleControl 没有独立刻度线元素）。
 * 自己建容器后，顺序完全由 flex 决定，位置也和其他自绘控件（右下角那一列）一致。
 */

import { ScaleBar } from "./scale-bar";
import { CopyrightToggle } from "./copyright-toggle";
import type { BasemapKind } from "@/lib/map/basemaps";

export function MapBottomLeft({ basemap }: { basemap: BasemapKind }) {
  return (
    <div className="map-bottom-left">
      <ScaleBar />
      <CopyrightToggle basemap={basemap} />
    </div>
  );
}
