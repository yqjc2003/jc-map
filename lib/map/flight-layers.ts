import type { Flight } from "@/lib/api/observations";
import type { FeatureCollection, LineString } from "geojson";

// 等距航向短线只表示方向，不预测未来位置。随地图层级调整长度。
export function headings(aircraft: Flight[], zoom: number): FeatureCollection<LineString> {
  const lines: FeatureCollection<LineString> = { type: "FeatureCollection", features: [] };
  const span = 360 * 18 / (512 * 2 ** zoom);
  for (const { lat, lon, track } of aircraft) {
    if (typeof track !== "number" || !Number.isFinite(track)) continue;
    const angle = track * Math.PI / 180;
    const dx = span * Math.sin(angle);
    const dy = span * Math.cos(angle) * Math.cos(lat * Math.PI / 180);
    lines.features.push({
      type: "Feature", properties: {},
      geometry: { type: "LineString", coordinates: [[lon, lat], [lon + dx, lat + dy]] },
    });
  }
  return lines;
}
