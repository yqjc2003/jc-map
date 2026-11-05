"use client";

/**
 * 温度图层
 *
 * 在地球上以彩色圆点标注各城市当前/历史温度，
 * 颜色映射: 蓝(冷) -> 青 -> 绿 -> 黄 -> 红(热)
 */

import { useEffect, useRef } from "react";
import { useCesium } from "@/lib/cesium-context";
import { temperatureToColor, temperatureToSize } from "@/lib/utils";
import type { TemperaturePoint } from "@/lib/types";

interface TemperatureLayerProps {
  data: TemperaturePoint[];
}

export function TemperatureLayer({ data }: TemperatureLayerProps) {
  const { viewer, Cesium } = useCesium();
  const entityIds = useRef<string[]>([]);

  useEffect(() => {
    if (!viewer || !Cesium) return;

    // 清除上一轮实体
    entityIds.current.forEach((id) => viewer.entities.removeById(id));
    entityIds.current = [];

    data.forEach((point) => {
      const id = `temp-${point.id}`;
      const colorStr = temperatureToColor(point.temperature);
      const color = Cesium.Color.fromCssColorString(colorStr);

      viewer.entities.add({
        id,
        name: point.name,
        position: Cesium.Cartesian3.fromDegrees(point.lon, point.lat),
        point: {
          pixelSize: temperatureToSize(point.temperature),
          color,
          outlineColor: Cesium.Color.WHITE,
          outlineWidth: 1,
          disableDepthTestDistance: Number.POSITIVE_INFINITY,
        },
        label: {
          text: `${point.temperature.toFixed(1)}°C`,
          font: "13px sans-serif",
          fillColor: Cesium.Color.WHITE,
          outlineColor: Cesium.Color.BLACK,
          outlineWidth: 2,
          style: Cesium.LabelStyle.FILL_AND_OUTLINE,
          pixelOffset: new Cesium.Cartesian2(0, -18),
          showBackground: true,
          backgroundColor: color.withAlpha(0.75),
          backgroundPadding: new Cesium.Cartesian2(8, 4),
          disableDepthTestDistance: Number.POSITIVE_INFINITY,
        },
        description: `
          <h3>${point.name} 温度</h3>
          <table>
            <tr><td>温度</td><td>${point.temperature.toFixed(1)} °C</td></tr>
            <tr><td>经度</td><td>${point.lon.toFixed(2)}</td></tr>
            <tr><td>纬度</td><td>${point.lat.toFixed(2)}</td></tr>
            <tr><td>时间</td><td>${point.time}</td></tr>
          </table>
        `,
      });
      entityIds.current.push(id);
    });

    return () => {
      entityIds.current.forEach((id) => viewer.entities.removeById(id));
      entityIds.current = [];
    };
  }, [viewer, Cesium, data]);

  return null;
}
