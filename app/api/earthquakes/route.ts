import { NextRequest } from "next/server";
import { cached, failure, result, upstream } from "@/lib/server/feed";
import { quakeLevels, quakePeriods, type Quakes, type Quake } from "@/lib/api/observations";

const feeds = cached<Quakes>(60000, 8);

export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const level = params.get("level") ?? "2.5";
  const period = params.get("period") ?? "day";
  if (!quakeLevels.includes(level) || !quakePeriods.includes(period)) {
    return failure("无效的震级或时间范围。", 400);
  }
  const key = level + "_" + period;
  try {
    const { value } = await feeds(key, async () => {
      const url = "https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/" + key + ".geojson";
      const data = await (await upstream(url, 18000)).json();
      if (data.type !== "FeatureCollection" || !Array.isArray(data.features)) throw new Error();
      const events: Quake[] = [];
      for (const f of data.features) {
        const p = f.properties;
        const [lon, lat, depth] = f.geometry?.coordinates ?? [];
        if (!f.id || ![lon, lat, p?.time].every(Number.isFinite)) continue;
        events.push({ id: f.id, lon, lat, depth: depth ?? null, time: p.time, place: p.place || "未命名地点",
          mag: p.mag ?? null, alert: p.alert ?? null, tsunami: p.tsunami, mmi: p.mmi ?? null,
          url: "https://earthquake.usgs.gov/earthquakes/eventpage/" + encodeURIComponent(f.id) });
      }
      return { events, generated: data.metadata?.generated ?? Date.now() };
    });
    return result(value, 60);
  } catch {
    return failure("USGS 地震目录获取失败，请稍后刷新。");
  }
}
