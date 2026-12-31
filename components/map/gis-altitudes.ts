import { LngLat, type Map as MapLibreMap } from "maplibre-gl";
import type { RaisedPoint } from "@/lib/map/gis-layers";

// MapLibre 6 的 map.project 只投影地面。沿用其相机变换，为顶点提供指定海拔，
// 让球面与近距离墨卡托投影使用各自的透视、地平线和遮挡计算。
export function drawRaisedPoints(map: MapLibreMap, points: RaisedPoint[]) {
  const canvas = document.createElement("canvas");
  canvas.className = "gis-altitudes";
  canvas.setAttribute("aria-hidden", "true");
  const ctx = canvas.getContext("2d")!;
  const positions = points.map(p => ({ ...p, location: new LngLat(p.lng, p.lat) }));
  map.getCanvasContainer().appendChild(canvas);

  function draw() {
    const base = map.getCanvas();
    if (canvas.width !== base.width || canvas.height !== base.height) {
      canvas.width = base.width;
      canvas.height = base.height;
    }
    if (!base.clientWidth || !base.clientHeight) return;
    ctx.setTransform(base.width / base.clientWidth, 0, 0, base.height / base.clientHeight, 0, 0);
    ctx.clearRect(0, 0, base.clientWidth, base.clientHeight);
    const transform = map._camera.transform;
    for (const { location, color, height } of positions) {
      const ground = map.queryTerrainElevation(location) ?? 0;
      const altitude = ground + height;
      if (transform.isLocationOccluded(location, map.terrain, altitude)) continue;
      const elevation: Pick<MapLibreMap["terrain"], "getElevationForLngLat"> = {
        getElevationForLngLat: () => altitude,
      };
      const top = transform.locationToScreenPoint(location, elevation as MapLibreMap["terrain"]);
      const foot = map.project(location);
      if (!transform.isLocationOccluded(location, map.terrain, ground)) {
        ctx.beginPath();
        ctx.moveTo(foot.x, foot.y);
        ctx.lineTo(top.x, top.y);
        ctx.setLineDash([5, 4]);
        ctx.lineWidth = 3.5;
        ctx.strokeStyle = "rgba(255,255,255,.9)";
        ctx.stroke();
        ctx.lineWidth = 2;
        ctx.strokeStyle = color;
        ctx.stroke();
        ctx.setLineDash([]);
      }
      ctx.beginPath();
      ctx.arc(top.x, top.y, 7, 0, 2 * Math.PI);
      ctx.fillStyle = color;
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = "#fff";
      ctx.stroke();
    }
  }

  map.on("render", draw);
  draw();
  return () => {
    map.off("render", draw);
    canvas.remove();
  };
}
