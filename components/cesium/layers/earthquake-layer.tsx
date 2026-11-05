"use client";

/**
 * 地震图层
 *
 * 在地图上以圆点标注地震位置:
 * - 圆点大小 = 震级
 * - 圆点颜色 = 震级等级
 * - 外圈颜色 = 震源深度
 * - 点击可查看详细信息
 *
 * 近期 vs 历史地震:
 * - 近期地震（7 天内）: 正常大小 + 标注震级
 * - 历史地震（7 天前）: 半透明 + 更小 + 无标注（减少视觉干扰）
 */

import { useEffect, useRef } from "react";
import { useCesium } from "@/lib/cesium-context";
import {
  magnitudeToColor,
  magnitudeToSize,
  depthToColor,
  formatDateTime,
} from "@/lib/utils";
import type { EarthquakeRecord } from "@/lib/types";

/** 判定历史地震的天数阈值 */
const HISTORICAL_DAYS = 7;

/** 判断是否为历史地震（超过阈值天数） */
function isHistorical(eq: EarthquakeRecord): boolean {
  const ageMs = Date.now() - new Date(eq.time).getTime();
  return ageMs > HISTORICAL_DAYS * 24 * 60 * 60 * 1000;
}

interface EarthquakeLayerProps {
  data: EarthquakeRecord[];
  /** 是否显示历史地震（7 天前），默认 false */
  showHistorical?: boolean;
}

export function EarthquakeLayer({
  data,
  showHistorical = false,
}: EarthquakeLayerProps) {
  const { viewer, Cesium } = useCesium();
  const entityIds = useRef<string[]>([]);

  useEffect(() => {
    if (!viewer || !Cesium) return;

    entityIds.current.forEach((id) => viewer.entities.removeById(id));
    entityIds.current = [];

    // 按近期/历史过滤
    const visibleData = data.filter(
      (eq) => !isHistorical(eq) || showHistorical
    );

    visibleData.forEach((eq) => {
      const historical = isHistorical(eq);
      const id = `eq-${eq.id}`;
      const magColor = Cesium.Color.fromCssColorString(
        magnitudeToColor(eq.magnitude)
      );
      const depthColor = Cesium.Color.fromCssColorString(
        depthToColor(eq.depth)
      );

      // 历史地震: 更小 + 半透明
      const sizeScale = historical ? 0.6 : 1.0;
      const alpha = historical ? 0.5 : 1.0;

      viewer.entities.add({
        id,
        name: `M${eq.magnitude.toFixed(1)} ${eq.place}${historical ? "（历史）" : ""}`,
        position: Cesium.Cartesian3.fromDegrees(eq.lon, eq.lat),
        point: {
          pixelSize: magnitudeToSize(eq.magnitude) * sizeScale,
          color: magColor.withAlpha(alpha),
          outlineColor: depthColor.withAlpha(alpha),
          outlineWidth: 2,
          disableDepthTestDistance: Number.POSITIVE_INFINITY,
        },
        label: !historical
          ? {
              text: `M${eq.magnitude.toFixed(1)}`,
              font: "12px sans-serif",
              fillColor: Cesium.Color.WHITE,
              outlineColor: Cesium.Color.BLACK,
              outlineWidth: 2,
              style: Cesium.LabelStyle.FILL_AND_OUTLINE,
              pixelOffset: new Cesium.Cartesian2(0, -14),
              showBackground: true,
              backgroundColor: new Cesium.Color(0, 0, 0, 0.6),
              backgroundPadding: new Cesium.Cartesian2(6, 3),
              pixelOffsetScaleByDistance: new Cesium.NearFarScalar(
                1e5,
                1.0,
                5e6,
                0.0
              ),
              translucencyFilterByDistance: new Cesium.NearFarScalar(
                1e5,
                1.0,
                8e6,
                0.0
              ),
              disableDepthTestDistance: Number.POSITIVE_INFINITY,
            }
          : undefined,
        description: `
          <h3>地震详情${historical ? "（历史）" : ""}</h3>
          <table>
            <tr><td>震级</td><td><strong>${eq.magnitude}</strong></td></tr>
            <tr><td>震源深度</td><td>${eq.depth} km</td></tr>
            <tr><td>位置</td><td>${eq.place}</td></tr>
            <tr><td>经度</td><td>${eq.lon.toFixed(2)}</td></tr>
            <tr><td>纬度</td><td>${eq.lat.toFixed(2)}</td></tr>
            <tr><td>时间</td><td>${formatDateTime(eq.time)}</td></tr>
          </table>
        `,
      });
      entityIds.current.push(id);
    });

    return () => {
      entityIds.current.forEach((id) => viewer.entities.removeById(id));
      entityIds.current = [];
    };
  }, [viewer, Cesium, data, showHistorical]);

  return null;
}
