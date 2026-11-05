"use client";

/**
 * 台风图层
 *
 * 在地球上绘制台风路径轨迹:
 * - 折线表示移动路径（按强度着色）
 * - 圆点标注各观测点
 * - 文字标注台风名称和最新风速
 *
 * 活跃 vs 历史台风:
 * - 活跃台风: 实线 + 正常透明度 + 最新点标注名称
 * - 历史台风: 虚线 + 半透明 + 无标注（减少视觉干扰）
 */

import { useEffect, useRef } from "react";
import { useCesium } from "@/lib/cesium-context";
import { typhoonLevelToColor, formatDateTime } from "@/lib/utils";
import type { TyphoonRecord } from "@/lib/types";

interface TyphoonLayerProps {
  data: TyphoonRecord[];
  /** 是否显示历史（已消散）台风，默认 false */
  showHistorical?: boolean;
}

export function TyphoonLayer({ data, showHistorical = false }: TyphoonLayerProps) {
  const { viewer, Cesium } = useCesium();
  const entityIds = useRef<string[]>([]);

  useEffect(() => {
    if (!viewer || !Cesium) return;

    entityIds.current.forEach((id) => viewer.entities.removeById(id));
    entityIds.current = [];

    // 按活跃状态过滤
    const visibleData = data.filter((t) => t.active || showHistorical);

    visibleData.forEach((typhoon) => {
      if (typhoon.track.length === 0) return;

      const isHistorical = !typhoon.active;
      const trackColor = typhoonLevelToColor(
        typhoon.track[typhoon.track.length - 1].level
      );

      // 1. 路径折线
      const positions = typhoon.track.map((p) =>
        Cesium.Cartesian3.fromDegrees(p.lon, p.lat)
      );
      const trackId = `typhoon-track-${typhoon.id}`;

      // 历史台风: 虚线 + 半透明; 活跃台风: 实线 + 不透明
      const lineColor = Cesium.Color.fromCssColorString(trackColor);
      const material = isHistorical
        ? new Cesium.PolylineDashMaterialProperty({
            color: lineColor.withAlpha(0.5),
            dashLength: 12,
          })
        : lineColor;

      viewer.entities.add({
        id: trackId,
        name: `${typhoon.name} 路径${isHistorical ? "（历史）" : ""}`,
        polyline: {
          positions,
          width: isHistorical ? 2 : 3,
          material,
          clampToGround: true,
        },
      });
      entityIds.current.push(trackId);

      // 2. 各观测点
      typhoon.track.forEach((point, idx) => {
        const pointColor = typhoonLevelToColor(point.level);
        const pointId = `typhoon-pt-${typhoon.id}-${idx}`;

        const isLatest = idx === typhoon.track.length - 1;

        // 历史台风: 更小更暗的点; 活跃台风: 正常大小
        const pixelSize = isHistorical
          ? (isLatest ? 6 : 3)
          : (isLatest ? 10 : 6);
        const colorAlpha = isHistorical ? 0.5 : 1.0;

        viewer.entities.add({
          id: pointId,
          position: Cesium.Cartesian3.fromDegrees(point.lon, point.lat),
          point: {
            pixelSize,
            color: Cesium.Color.fromCssColorString(pointColor).withAlpha(colorAlpha),
            outlineColor: Cesium.Color.WHITE.withAlpha(colorAlpha),
            outlineWidth: isLatest ? 2 : 1,
            disableDepthTestDistance: Number.POSITIVE_INFINITY,
          },
          label: isLatest && !isHistorical
            ? {
                text: `${typhoon.name}\n${point.windSpeed}m/s`,
                font: "13px sans-serif",
                fillColor: Cesium.Color.WHITE,
                outlineColor: Cesium.Color.BLACK,
                outlineWidth: 2,
                style: Cesium.LabelStyle.FILL_AND_OUTLINE,
                pixelOffset: new Cesium.Cartesian2(0, -28),
                showBackground: true,
                backgroundColor: new Cesium.Color(0, 0, 0, 0.7),
                backgroundPadding: new Cesium.Cartesian2(10, 6),
                disableDepthTestDistance: Number.POSITIVE_INFINITY,
              }
            : undefined,
        });
        entityIds.current.push(pointId);
      });

      // 3. 台风信息描述
      const trackEntity = viewer.entities.getById(`typhoon-track-${typhoon.id}`);
      if (trackEntity) {
        trackEntity.description = `
          <h3>${typhoon.name} (${typhoon.nameEn})</h3>
          <p>状态: ${typhoon.active ? "活跃中" : "已消散（历史）"}</p>
          <table>
            <tr><td>编号</td><td>${typhoon.id}</td></tr>
            <tr><td>路径点数</td><td>${typhoon.track.length}</td></tr>
            <tr><td>最新风速</td><td>${
              typhoon.track[typhoon.track.length - 1].windSpeed
            } m/s</td></tr>
            <tr><td>最低气压</td><td>${
              typhoon.track[typhoon.track.length - 1].pressure
            } hPa</td></tr>
            <tr><td>更新时间</td><td>${formatDateTime(
              typhoon.track[typhoon.track.length - 1].time
            )}</td></tr>
          </table>
        `;
      }
    });

    return () => {
      entityIds.current.forEach((id) => viewer.entities.removeById(id));
      entityIds.current = [];
    };
  }, [viewer, Cesium, data, showHistorical]);

  return null;
}
