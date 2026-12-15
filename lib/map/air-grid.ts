import type { FeatureCollection, Polygon } from "geojson";
import { airColor, gridSize, gridStep, type AirSample } from "@/lib/api/air-quality";

function fade(position: number) {
  const t = Math.min(1, position, gridSize - 1 - position);
  return t * t * (3 - 2 * t);
}

// 以网格编号定位四角。缺测单元留空，避免把缺失值当成 0 或在边缘外推。
export function airGrid(samples: AirSample[]): FeatureCollection<Polygon> {
  const features: FeatureCollection<Polygon>["features"] = [];
  const grid = new Map(samples.map(s => [Number(s.id.split("-").pop()), s]));
  const divisions = 8;
  const step = gridStep / divisions;
  for (let i = 0; i < gridSize * (gridSize - 1); i++) {
    if (i % gridSize === gridSize - 1) continue;
    const a = grid.get(i), b = grid.get(i + 1), c = grid.get(i + gridSize), d = grid.get(i + gridSize + 1);
    if (a?.us == null || b?.us == null || c?.us == null || d?.us == null) continue;
    for (let x = 0; x < divisions; x++) {
      const u = (x + 0.5) / divisions;
      const south = a.us * (1 - u) + b.us * u;
      const north = c.us * (1 - u) + d.us * u;
      for (let y = 0; y < divisions; y++) {
        const v = (y + 0.5) / divisions;
        const color = airColor(Math.round(south * (1 - v) + north * v));
        const w = a.lon + x * step, s = a.lat + y * step;
        // 在最外一格内平滑过渡到透明，四角同时沿两个方向衰减。
        const opacity = 0.48 * fade(i % gridSize + u) * fade(Math.floor(i / gridSize) + v);
        features.push({ type: "Feature", properties: { color, opacity }, geometry: { type: "Polygon",
          coordinates: [[[w, s], [w+step, s], [w+step, s+step], [w, s+step], [w, s]]] } });
      }
    }
  }
  return { type: "FeatureCollection", features };
}
