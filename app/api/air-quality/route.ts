import { NextRequest } from "next/server";
import { gridSize, gridStep, type AirReport, type AirSample } from "@/lib/api/air-quality";
import { CHINA_CITIES } from "@/lib/data/china-cities";
import { cached, failure, result, upstream } from "@/lib/server/feed";
import { WEATHER_TTL_MS } from "@/lib/weather-cache";

const reports = cached<AirReport>(WEATHER_TTL_MS, 100);
const measurement = (n: unknown) => typeof n === "number" && Number.isFinite(n) && n >= 0 ? n : null;

export async function GET(request: NextRequest) {
  const id = request.nextUrl.searchParams.get("city");
  const city = CHINA_CITIES.find(c => c.id === id);
  if (id !== null && !city) return failure("请选择支持的城市。", 400);
  try {
    const { value } = await reports(id ?? "national", async () => {
      // 固定网格和城市集合使不同访客命中同一批缓存，拖图不会生成新请求。
      const points = city ? Array.from({ length: gridSize ** 2 }, (_, i) => {
        const half = (gridSize - 1) / 2;
        const lat = city.lat + (Math.floor(i / gridSize) - half) * gridStep;
        const lon = city.lon + (i % gridSize - half) * gridStep;
        return { id: city.id + "-" + i, lat, lon,
          name: i === half * gridSize + half ? city.name : lat.toFixed(2) + "°N " + lon.toFixed(2) + "°E" };
      }) : CHINA_CITIES;
      const key = process.env.OPEN_METEO_API_KEY;
      const host = key ? "customer-air-quality-api.open-meteo.com" : "air-quality-api.open-meteo.com";
      const params = new URLSearchParams({
        latitude: points.map(p => p.lat.toFixed(4)).join(","),
        longitude: points.map(p => p.lon.toFixed(4)).join(","),
        current: "pm2_5,us_aqi,european_aqi",
        timeformat: "unixtime",
      });
      if (key) params.set("apikey", key);
      const raw = await (await upstream("https://" + host + "/v1/air-quality?" + params)).json();
      if (!Array.isArray(raw)) throw new Error();
      const samples: AirSample[] = [];
      for (const [index, row] of raw.entries()) {
        // 首条经常省略 location_id (0)。
        const point = points[row.location_id ?? index];
        const c = row.current;
        if (!point || !c) continue;
        const { id, lat, lon, name } = point;
        samples.push({ id, name, lat, lon, time: Number.isFinite(c.time) ? c.time * 1000 : 0,
          pm: measurement(c.pm2_5), us: measurement(c.us_aqi), eu: measurement(c.european_aqi) });
      }
      if (!samples.length) throw new Error();
      return { samples, fetched: Date.now(), center: city ? { lat: city.lat, lon: city.lon } : undefined };
    });
    return result(value, Math.max(1, Math.floor((value.fetched + WEATHER_TTL_MS - Date.now()) / 1000)));
  } catch {
    return failure("空气质量数据暂时不可用，请稍后刷新。");
  }
}
