import { CHINA_CITIES, normalizeCityName, normalizeProvinceName } from "@/lib/data/china-cities";
import { hasTiandituKey } from "@/lib/map/tianditu/api";
import { searchAdministrativeAreas, searchByGeocode } from "./city-search";
import type { Location } from "./observations";

type Position = Location & { note: string };
type Entry = { point: Position | null; expires: number };
const cache = new Map<string, Entry>();
const pending = new Map<string, Promise<Position | null>>();

function local(region: string): Position | null {
  const city = CHINA_CITIES.find(c => normalizeCityName(region) === c.name ||
    (region.startsWith(c.province) && normalizeCityName(region.slice(c.province.length).replace(/^(省|自治区)/, "")) === c.name));
  if (city) return { lon: city.lon, lat: city.lat, note: "城市中心" };
  const capital = CHINA_CITIES.find(c => c.province === normalizeProvinceName(region));
  return capital ? { lon: capital.lon, lat: capital.lat, note: "省会示意" } : null;
}

async function resolve(region: string) {
  const areas = await searchAdministrativeAreas(region);
  const hit = areas.find(a => region.endsWith(a.name)) ?? await searchByGeocode(region);
  if (!hit || Math.abs(hit.lon) > 180 || Math.abs(hit.lat) > 90) return null;
  return { lat: hit.lat, lon: hit.lon, note: "行政区示意" };
}

export async function locateAlarm(region: string): Promise<Position | null> {
  if (!region || region.length > 60) return null;
  const direct = local(region);
  if (direct || !hasTiandituKey) return direct;
  const key = "jc:alarm:v1:" + region;
  let saved = cache.get(key);
  if (!saved) {
    try { saved = JSON.parse(localStorage.getItem(key) ?? "null"); } catch { /* 存储不可用 */ }
  }
  if (saved && saved.expires > Date.now() && (!saved.point ||
    [saved.point.lat, saved.point.lon].every(Number.isFinite))) return saved.point;
  const running = pending.get(key);
  if (running) return running;
  const work = resolve(region).then(point => {
    const entry = { point, expires: Date.now() + (point ? 30 * 86400000 : 900000) };
    cache.set(key, entry);
    try { localStorage.setItem(key, JSON.stringify(entry)); } catch { /* 仍使用内存缓存 */ }
    return point;
  }).finally(() => pending.delete(key));
  pending.set(key, work);
  return work;
}
