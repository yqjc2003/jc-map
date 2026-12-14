import { NextRequest } from "next/server";
import type { Flight, Flights } from "@/lib/api/observations";
import { cached, failure, result, upstream } from "@/lib/server/feed";

const snapshots = cached<Pick<Flights, "source" | "now" | "aircraft">>(15000, 48);
const wrap = (lon: number) => ((lon + 180) % 360 + 360) % 360 - 180;

async function query(lat: number, lon: number, radius: number) {
  const sources = [
    ["adsb.lol", `https://api.adsb.lol/v2/point/${lat}/${lon}/${radius}`],
    ["adsb.fi", `https://opendata.adsb.fi/api/v3/lat/${lat}/lon/${lon}/dist/${radius}`],
  ];
  let empty;
  for (const [source, url] of sources) {
    try {
      const data = await (await upstream(url, 5500)).json();
      if (!Array.isArray(data.ac) || (data.msg && data.msg !== "No error")) continue;
      const aircraft: Flight[] = [];
      for (const ac of data.ac) {
        if (typeof ac?.hex !== "string" || !Number.isFinite(ac.lat) || !Number.isFinite(ac.lon)
          || Math.abs(ac.lat) > 90 || Math.abs(ac.lon) > 180 || ac.seen_pos > 90) continue;
        const { hex, lat, lon, alt_baro, gs, track, squawk, emergency, t, seen_pos } = ac;
        aircraft.push({ hex, lat, lon, flight: String(ac.flight ?? "").trim(), t,
          alt_baro, gs, track, squawk, emergency, seen_pos });
      }
      const now = Number(data.now) || Date.now();
      const snapshot = { source, aircraft, now: now < 1e12 ? now * 1000 : now };
      if (aircraft.length) return snapshot;
      empty = snapshot;
    } catch { /* 尝试下一家接收网络 */ }
  }
  if (empty) return empty;
  throw new Error("无可用接收网络");
}

export async function GET(request: NextRequest) {
  const fields = request.nextUrl.searchParams.get("bounds")?.split(",");
  if (fields?.length !== 4 || fields.some(v => !v.trim() || !Number.isFinite(Number(v)))) {
    return failure("需要西、南、东、北四个坐标。", 400);
  }
  const [west, south, east, north] = fields.map(Number);
  const width = east < west ? east + 360 - west : east - west;
  if (Math.abs(west) > 180 || Math.abs(east) > 180 || width <= 0 ||
      south < -90 || north > 90 || north <= south) return failure("地图范围无效。", 400);

  const lat = +((south + north) / 2).toFixed(3);
  const lon = +wrap(west + width / 2).toFixed(3);
  const span = Math.cos(Math.max(0, south, -north) * Math.PI / 180) * width;
  const needed = Math.ceil(30.1 * Math.hypot(north - south, span));
  const radius = Math.max(1, Math.min(250, needed));
  try {
    const { value } = await snapshots([lat, lon, radius].join(), () => query(lat, lon, radius));
    const aircraft = value.aircraft.filter(a => a.lat >= south && a.lat <= north &&
      (east >= west ? a.lon >= west && a.lon <= east : a.lon >= west || a.lon <= east));
    return result({ ...value, aircraft, radius, limited: needed > radius, center: { lat, lon } }, 10);
  } catch {
    return failure("两个 ADS-B 数据源都暂时不可用，请稍后重试。");
  }
}
