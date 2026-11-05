"use client";

/**
 * CesiumViewer - Cesium 2D 地图容器
 *
 * 核心职责:
 * 1. 在 useEffect 中动态 import("cesium")，确保仅在浏览器端加载
 * 2. 设置 window.CESIUM_BASE_URL 指向 /cesium（postinstall 拷贝的资源）
 * 3. 创建 Viewer（2D 模式），配置中国区域默认相机视角
 * 4. 通过 Context 将 viewer + Cesium 模块传递给子图层组件
 * 5. 组件卸载时销毁 Viewer，释放 WebGL 资源
 */

import { useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import { CesiumContext, type CesiumContextValue } from "@/lib/cesium-context";
import {
  VIEWER_OPTIONS,
  CESIUM_BASE_URL,
} from "@/lib/cesium-config";

export default function CesiumViewer({ children }: { children: ReactNode }) {
  const containerRef = useRef<HTMLDivElement>(null);
  const viewerRef = useRef<any>(null);
  const [ctxValue, setCtxValue] = useState<CesiumContextValue>({
    viewer: null,
    Cesium: null,
  });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;

    (async () => {
      // 1. 设置 Cesium 静态资源基址（必须在创建 Viewer 之前）
      //    对应 public/cesium 目录（postinstall 脚本拷贝）
      window.CESIUM_BASE_URL = CESIUM_BASE_URL;

      // 2. 动态导入 Cesium（打包器无关，仅浏览器端执行）
      const Cesium = await import("cesium");

      // 3. 设置 Ion 访问令牌（可选，用于高级地形/影像）
      const ionToken = process.env.NEXT_PUBLIC_CESIUM_ION_TOKEN;
      if (ionToken) {
        Cesium.Ion.defaultAccessToken = ionToken;
      }

      if (cancelled || !containerRef.current) return;

      // 4. 构建基础影像图层
      //    使用 GeoVisEarth 正射影像卫星底图
      const viewerOptions: Record<string, any> = {
        ...VIEWER_OPTIONS,
      };

      try {
        const geoVisProvider = new Cesium.UrlTemplateImageryProvider({
          url: "https://tiles{s}.geovisearth.com/base/v1/img/{z}/{x}/{y}?format=webp&tmsIds=w&token=d6f3256546f352fa2b2d9180c378e098fb958fa9f509e7387a97e86e0795c361",
          subdomains: ["1", "2", "3"],
          maximumLevel: 18,
        });
        viewerOptions.baseLayer = new Cesium.ImageryLayer(geoVisProvider);
      } catch {
        console.warn("[cesium] GeoVisEarth 底图创建失败，使用默认底图");
      }

      // 5. 创建 Viewer（已配置 sceneMode: SCENE2D）
      const viewer = new Cesium.Viewer(containerRef.current, viewerOptions);

      // 6. 叠加 GeoVisEarth 国境线/道路标注图层（CIA 透明 PNG）
      try {
        const ciaProvider = new Cesium.UrlTemplateImageryProvider({
          url: "https://tiles{s}.geovisearth.com/base/v1/cia/{z}/{x}/{y}?format=png&tmsIds=w&token=d6f3256546f352fa2b2d9180c378e098fb958fa9f509e7387a97e86e0795c361",
          subdomains: ["1", "2", "3"],
          maximumLevel: 18,
        });
        viewer.imageryLayers.addImageryProvider(ciaProvider);
      } catch {
        console.warn("[cesium] CIA 标注图层创建失败");
      }

      // 7. 设置相机视角为中国区域（2D 模式使用 Rectangle 视图）
      viewer.camera.setView({
        destination: Cesium.Rectangle.fromDegrees(
          72,  // west
          2,   // south
          140, // east
          56   // north
        ),
      });

      viewerRef.current = viewer;
      setLoading(false);
      setCtxValue({ viewer, Cesium });
    })().catch((err) => {
      console.error("[cesium] Viewer 初始化失败:", err);
      setLoading(false);
    });

    return () => {
      cancelled = true;
      if (viewerRef.current && !viewerRef.current.isDestroyed()) {
        viewerRef.current.destroy();
        viewerRef.current = null;
      }
    };
  }, []);

  return (
    <CesiumContext.Provider value={ctxValue}>
      <div className="cesium-container">
        <div ref={containerRef} className="cesium-widget" />
        {loading && (
          <div className="cesium-loading">
            <div className="cesium-loading-spinner" />
            <span>正在加载地图…</span>
          </div>
        )}
        {!loading && children}
      </div>
    </CesiumContext.Provider>
  );
}
