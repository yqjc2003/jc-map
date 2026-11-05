"use client";

/**
 * GlobeScene - 2D 地图场景入口
 *
 * 使用 next/dynamic + ssr:false 动态加载 CesiumViewer，
 * 确保 Cesium 代码仅在浏览器端执行，不参与 SSR 预渲染。
 *
 * 用法:
 * <GlobeScene>
 *   <TemperatureLayer data={tempData} />
 *   <EarthquakeLayer data={eqData} />
 * </GlobeScene>
 */

import dynamic from "next/dynamic";
import type { ReactNode } from "react";

const CesiumViewer = dynamic(() => import("./cesium-viewer"), {
  ssr: false,
  loading: () => (
    <div className="cesium-loading">
      <div className="cesium-loading-spinner" />
      <span>正在加载地图…</span>
    </div>
  ),
});

interface GlobeSceneProps {
  children?: ReactNode;
}

export default function GlobeScene({ children }: GlobeSceneProps) {
  return <CesiumViewer>{children}</CesiumViewer>;
}
