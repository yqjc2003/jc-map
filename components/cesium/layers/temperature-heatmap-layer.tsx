"use client";

/**
 * 温度热力图层
 *
 * 基于城市温度点生成 Canvas 热力图，
 * 作为单一图片图层（GroundPrimitive / ImageMaterialProperty）
 * 叠加到中国区域矩形上。
 *
 * 与 TemperatureLayer（离散点标注）的区别:
 * - TemperatureLayer: 每个城市一个圆点 + 温度标签
 * - TemperatureHeatmapLayer: 连续温度场热力图，半透明叠加
 */

import { useEffect, useRef, useMemo } from "react";
import { useCesium } from "@/lib/cesium-context";
import type { TemperaturePoint } from "@/lib/types";
import { generateHeatmapCanvas } from "@/lib/heatmap";
import { CHINA_BOUNDS } from "@/lib/types";

interface TemperatureHeatmapLayerProps {
  data: TemperaturePoint[];
  /** 热力图透明度 0-1，默认 0.6 */
  opacity?: number;
  /** 热力图分辨率（每边像素数），默认 1024 */
  resolution?: number;
  /** 每个城市温度点的影响半径（像素），默认 180 */
  radius?: number;
}

export function TemperatureHeatmapLayer({
  data,
  opacity = 0.6,
  resolution = 1024,
  radius = 180,
}: TemperatureHeatmapLayerProps) {
  const { viewer, Cesium } = useCesium();
  const imageLayerRef = useRef<any>(null);
  const providerRef = useRef<any>(null);

  // 中国区域边界
  const bounds = useMemo<[number, number, number, number]>(
    () => [CHINA_BOUNDS.minLon, CHINA_BOUNDS.minLat, CHINA_BOUNDS.maxLon, CHINA_BOUNDS.maxLat],
    []
  );

  useEffect(() => {
    if (!viewer || !Cesium) return;
    if (data.length === 0) return;

    // 1. 生成热力图 Canvas
    const canvas = generateHeatmapCanvas(
      data,
      bounds,
      resolution,
      resolution,
      radius
    );

    if (!canvas) return;

    // 2. 转换为 data URL
    const dataUrl = canvas.toDataURL("image/png");

    // 3. 创建自定义 ImageryProvider
    const rectangle = Cesium.Rectangle.fromDegrees(
      bounds[0], // west (minLon)
      bounds[1], // south (minLat)
      bounds[2], // east (maxLon)
      bounds[3]  // north (maxLat)
    );

    const provider = new Cesium.SingleTileImageryProvider({
      url: dataUrl,
      rectangle,
      tileWidth: resolution,
      tileHeight: resolution,
    });

    // 4. 添加到图像图层
    const layer = viewer.imageryLayers.addImageryProvider(provider);
    layer.alpha = opacity;

    imageLayerRef.current = layer;
    providerRef.current = provider;

    return () => {
      if (imageLayerRef.current && viewer.imageryLayers) {
        viewer.imageryLayers.remove(imageLayerRef.current);
        imageLayerRef.current = null;
      }
      if (providerRef.current) {
        providerRef.current = null;
      }
    };
  }, [viewer, Cesium, data, bounds, opacity, resolution, radius]);

  return null;
}
