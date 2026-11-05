/**
 * 温度热力图工具函数
 *
 * 在 Canvas 上基于城市温度点生成温度热力图，
 * 采用径向渐变叠加 + 高斯模糊的方式生成连续温度场。
 */

import type { TemperaturePoint } from "@/lib/types";
import { temperatureToColor } from "@/lib/utils";

/**
 * 生成温度热力图 Canvas
 *
 * 原理:
 * 1. 在中国区域矩形内，对每个城市温度点绘制径向渐变
 * 2. 温度值映射为颜色（蓝→青→绿→黄→红）
 * 3. 多个渐变叠加形成连续温度场
 * 4. 可选高斯模糊使过渡更自然
 *
 * @param points - 温度点数组
 * @param bounds - 经纬度范围 [minLon, minLat, maxLon, maxLat]
 * @param width - 输出 Canvas 宽度（像素）
 * @param height - 输出 Canvas 高度（像素）
 * @param radius - 每个点的影响半径（像素）
 * @returns Canvas 元素（可直接 toDataURL 作为图片纹理）
 */
export function generateHeatmapCanvas(
  points: TemperaturePoint[],
  bounds: [number, number, number, number], // [minLon, minLat, maxLon, maxLat]
  width = 1024,
  height = 1024,
  radius = 150
): HTMLCanvasElement | null {
  if (typeof window === "undefined") return null;
  if (points.length === 0) return null;

  const [minLon, minLat, maxLon, maxLat] = bounds;
  const lonRange = maxLon - minLon;
  const latRange = maxLat - minLat;

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;

  // 第一遍: 绘制加权灰度图（用于计算强度）
  // 每个点的权重 = 温度值（归一化后）
  const tempMin = Math.min(...points.map((p) => p.temperature));
  const tempMax = Math.max(...points.map((p) => p.temperature));
  const tempRange = tempMax - tempMin || 1;

  // 创建离屏 canvas 计算强度
  const intensityCanvas = document.createElement("canvas");
  intensityCanvas.width = width;
  intensityCanvas.height = height;
  const intensityCtx = intensityCanvas.getContext("2d");
  if (!intensityCtx) return null;

  intensityCtx.fillStyle = "#000";
  intensityCtx.fillRect(0, 0, width, height);

  // 绘制每个点的径向渐变（亮度 = 温度权重）
  for (const point of points) {
    const x = ((point.lon - minLon) / lonRange) * width;
    const y = ((maxLat - point.lat) / latRange) * height; // 纬度上北下南
    const weight = (point.temperature - tempMin) / tempRange; // 0-1

    const gradient = intensityCtx.createRadialGradient(x, y, 0, x, y, radius);
    gradient.addColorStop(0, `rgba(255, 255, 255, ${weight * 0.9})`);
    gradient.addColorStop(0.5, `rgba(255, 255, 255, ${weight * 0.3})`);
    gradient.addColorStop(1, "rgba(255, 255, 255, 0)");

    intensityCtx.fillStyle = gradient;
    intensityCtx.beginPath();
    intensityCtx.arc(x, y, radius, 0, Math.PI * 2);
    intensityCtx.fill();
  }

  // 第二遍: 根据灰度图的亮度映射为温度颜色
  const imageData = intensityCtx.getImageData(0, 0, width, height);
  const data = imageData.data;

  for (let i = 0; i < data.length; i += 4) {
    const intensity = data[i] / 255; // 0-1 强度（来自红色通道，灰度图三色相同）

    if (intensity < 0.05) {
      // 几乎没有温度数据，透明
      data[i + 3] = 0;
    } else {
      // 将强度映射回实际温度，再映射为颜色
      const temp = tempMin + intensity * tempRange;
      const color = tempToRgba(temp, intensity * 0.75); // alpha 随强度变化

      data[i] = color.r;
      data[i + 1] = color.g;
      data[i + 2] = color.b;
      data[i + 3] = color.a;
    }
  }

  ctx.putImageData(imageData, 0, 0);

  return canvas;
}

/**
 * 温度值转 RGBA 颜色
 */
function tempToRgba(temp: number, alpha: number): { r: number; g: number; b: number; a: number } {
  const cssColor = temperatureToColor(temp);
  // 将 #rrggbb 转换为 RGB
  const hex = cssColor.replace("#", "");
  const r = parseInt(hex.substring(0, 2), 16);
  const g = parseInt(hex.substring(2, 4), 16);
  const b = parseInt(hex.substring(4, 6), 16);
  return { r, g, b, a: Math.round(alpha * 255) };
}
