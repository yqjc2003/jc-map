import { CHINA_CITIES, normalizeCityName, type CityInfo } from "@/lib/data/china-cities";
import { hasTiandituKey } from "@/lib/map/tianditu/api";
import { searchAdministrativeAreas, searchByGeocode } from "./city-search";
import type { Location } from "./observations";

export type AlarmPosition = Location & { note: string; name?: string };
type Entry = { point: AlarmPosition | null; expires: number };
const cache = new Map<string, Entry>();
const cachePrefix = "jc:alarm:v3:";

// 城市表中各省第一项是省会、首府或直辖市。
const capitals = new Map<string, CityInfo>();
for (const c of CHINA_CITIES) {
  if (!capitals.has(c.province)) capitals.set(c.province, c);
}
const provinces = [...capitals.keys(), "香港", "澳门"];

/** 省用短名，市、县保留原后缀供天地图逐级比对，避免把县级市当成地级市。 */
export function parseAdminRegion(region: string) {
  const text = region.trim();
  const province = provinces.find(p => text.startsWith(p) &&
    (capitals.get(p)?.name === p || !/^(?:市|区|县|旗|自治州)/.test(text.slice(p.length)))) ?? "";
  const municipality = capitals.get(province)?.name === province;
  const suffix = municipality ? /^市/ : /^(?:特别行政区|(?:壮族|回族|维吾尔族?)?自治区|省)/;
  const rest = province ? text.slice(province.length).replace(suffix, "") : text;
  if (municipality) return { province, city: province, county: rest };

  const city = rest.match(/^.{2,}?(?:自治州|地区|盟|市)/)?.[0];
  if (city) return { province, city, county: rest.slice(city.length) };
  if (/(?:自治县|自治旗|县|区|旗)$/.test(rest)) return { province, city: "", county: rest };
  return { province, city: rest, county: "" };
}

export function localAlarmPosition(region: string) {
  if (!region.trim() || region.length > 60) return null;
  const { province, city } = parseAdminRegion(region);
  const name = normalizeCityName(city);
  const match = CHINA_CITIES.find(c => (!province || c.province === province) && name === c.name);
  const center = match ?? capitals.get(province);
  if (!center) return null;
  return { lon: center.lon, lat: center.lat, name: center.name, note: match ? "城市中心" : "省会示意" };
}

function valid(p: Location) {
  return Number.isFinite(p.lon) && Number.isFinite(p.lat) && Math.abs(p.lon) <= 180 && Math.abs(p.lat) <= 90;
}

async function resolve(region: string, signal: AbortSignal): Promise<AlarmPosition | null> {
  const { city, county } = parseAdminRegion(region);
  const areas = await searchAdministrativeAreas(region, signal);
  const names = [region, county, city, normalizeCityName(city)].filter(Boolean);
  for (const name of names) {
    const hit = areas.find(a => a.name === name && valid(a));
    if (hit) return { lat: hit.lat, lon: hit.lon, note: "行政区示意" };
  }
  signal.throwIfAborted();
  const hit = await searchByGeocode(region, signal);
  return hit && valid(hit) ? { lat: hit.lat, lon: hit.lon, note: "行政区示意" } : null;
}

// undefined 才需要网络查询。缓存的未命中不消耗本页的失败额度。
export function lookupAlarm(region: string): AlarmPosition | null | undefined {
  const direct = localAlarmPosition(region);
  if (direct || !hasTiandituKey || !region.trim() || region.length > 60) return direct;
  const key = cachePrefix + region;
  let saved = cache.get(key);
  if (!saved) {
    try { saved = JSON.parse(localStorage.getItem(key) ?? "null"); } catch { /* 存储不可用 */ }
  }
  if (saved && saved.expires > Date.now() && (saved.point === null || (saved.point && valid(saved.point)))) {
    return saved.point;
  }
}

/** 每页最多三个并行任务。每个任务遇到一次失败就退出，三次后不再发请求。 */
export async function locateMissingAlarms(regions: string[], signal: AbortSignal) {
  const results = new Map<string, AlarmPosition | null>();
  const missing = [];
  for (const region of new Set(regions)) {
    const position = lookupAlarm(region);
    if (position === undefined) missing.push(region);
    else results.set(region, position);
  }
  const queue = missing.values();
  async function worker() {
    while (!signal.aborted) {
      const next = queue.next();
      if (next.done) return;
      const region = next.value;
      let point: AlarmPosition | null;
      try {
        point = await resolve(region, signal);
      } catch {
        if (signal.aborted) return;
        point = null;
      }
      if (signal.aborted) return;
      const key = cachePrefix + region;
      const entry = { point, expires: Date.now() + (point ? 30 * 86400000 : 900000) };
      cache.set(key, entry);
      try { localStorage.setItem(key, JSON.stringify(entry)); } catch { /* 仍使用内存缓存 */ }
      results.set(region, point);
      if (!point) return;
    }
  }
  await Promise.all([worker(), worker(), worker()]);
  for (const region of queue) results.set(region, null);
  return results;
}
