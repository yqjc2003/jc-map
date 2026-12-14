/**
 * 在线城市检索
 *
 * 本地内置列表（lib/data/china-cities.ts）只有 70 多个主要城市，
 * 「阳泉市」这类地级市查不到，所以这里补一条在线检索链路：
 *
 * 1. 天地图行政区划搜索（/v2/search queryType=1）
 *    —— 中文行政区划覆盖最全，命中后直接给出「阳泉市」这样的标准名称，
 *    国外城市也能命中（"London" → "伦敦"）
 * 2. 天地图正向地理编码（/geocoder?ds=）
 *    —— 行政区划搜索没命中时兜底。**只接受行政区划级别的结果**：
 *    天地图的地理编码对英文地名经常命中同名 POI（"London" 会命中
 *    内蒙古的一个叫「London」的景点），level 字段是「兴趣点」时要丢掉
 * 3. 逆地理编码（/geocoder?type=geocode）
 *    —— 给首选候选补上省份 / 区县
 * 4. wttr.in
 *    —— 天地图查不到时兜底，支持全球地名（英文 / 拼音）
 *
 * 天地图的 token 是浏览器端 key，wttr.in 需要走同源代理
 * （见 app/api/wttr/route.ts），两者都能在浏览器里直接用。
 */

import {
  extractSearchAreas,
  geocode,
  hasTiandituKey,
  reverseGeocode,
  searchPlaces,
} from "@/lib/map/tianditu/api";
import { CHINA_SEARCH_BOUNDS } from "@/lib/map/map-config";
import {
  isSameCity,
  normalizeCityName,
  normalizeProvinceName,
  type CityInfo,
} from "@/lib/data/china-cities";
import { resolveWttrLocation } from "./wttr";

/** 检索候选（兼容本地列表里的 CityInfo） */
export interface CityCandidate extends CityInfo {
  /** 候选来源 */
  source: "tianditu" | "wttr";
  /** 区县名（逆地理编码拿到时才有） */
  district?: string;
}

/** 最多返回的候选数量 */
const MAX_CANDIDATES = 8;

/** 用坐标生成稳定的候选 id */
function candidateId(source: string, lon: number, lat: number): string {
  return `${source}:${lon.toFixed(4)},${lat.toFixed(4)}`;
}

/** 解析 "lon,lat" 形式的坐标串 */
function parseLonLat(text?: string): { lon: number; lat: number } | null {
  if (!text) return null;
  const [lonText, latText] = text.split(",");
  const lon = Number(lonText);
  const lat = Number(latText);
  if (!Number.isFinite(lon) || !Number.isFinite(lat)) return null;
  return { lon, lat };
}

/**
 * 天地图行政区划搜索
 *
 * queryType=1 需要同时给 mapBound 与 level，level=12 表示「城市」级别。
 * mapBound 固定用中国境内的范围（见 lib/map/map-config.ts）。
 */
export async function searchAdministrativeAreas(
  keyword: string
): Promise<{ name: string; lon: number; lat: number }[]> {
  try {
    const result = await searchPlaces({
      keyWord: keyword,
      queryType: 1,
      start: 0,
      count: 10,
      level: 12,
      mapBound: `${CHINA_SEARCH_BOUNDS.west},${CHINA_SEARCH_BOUNDS.south},${CHINA_SEARCH_BOUNDS.east},${CHINA_SEARCH_BOUNDS.north}`,
      show: 1,
    });

    return extractSearchAreas(result)
      .map((area) => {
        const point = parseLonLat(area.lonlat);
        if (!point || !area.name) return null;
        return { name: area.name, lon: point.lon, lat: point.lat };
      })
      .filter(
        (item): item is { name: string; lon: number; lat: number } => item !== null
      );
  } catch {
    // 天地图不可用（含限流）时静默降级，交给下一级数据源
    return [];
  }
}

/**
 * 天地图正向地理编码（只接受行政区划级别的结果）
 *
 * 天地图的地理编码对英文地名经常命中同名 POI，
 * 例如 "London" 会命中内蒙古一个叫「London」的景点，
 * 所以必须检查 level 字段，只认「行政区划」。
 */
export async function searchByGeocode(
  keyword: string
): Promise<{ name: string; lon: number; lat: number } | null> {
  try {
    const result = await geocode(keyword);
    const location = result.location;
    if (!location) return null;

    // 兴趣点（POI）匹配不可信，丢掉
    if (!location.level || !location.level.includes("行政区划")) return null;

    const lon = Number(location.lon);
    const lat = Number(location.lat);
    if (!Number.isFinite(lon) || !Number.isFinite(lat)) return null;

    return { name: keyword, lon, lat };
  } catch {
    return null;
  }
}

/**
 * wttr.in 兜底（支持全球地名）
 */
async function searchByWttr(keyword: string): Promise<CityCandidate | null> {
  try {
    const location = await resolveWttrLocation(keyword);
    if (!location) return null;

    return {
      id: candidateId("wttr", location.lon, location.lat),
      name: normalizeCityName(location.name || keyword),
      nameEn: location.name,
      lat: location.lat,
      lon: location.lon,
      province: normalizeProvinceName(location.region || location.country),
      source: "wttr",
    };
  } catch {
    return null;
  }
}

/**
 * 在线检索城市
 *
 * @param keyword 用户输入
 * @returns 候选城市列表（按相关度排序）
 */
export async function searchCitiesOnline(
  keyword: string
): Promise<CityCandidate[]> {
  const key = keyword.trim();
  if (!key) return [];

  const candidates: CityCandidate[] = [];
  const seen = new Set<string>();

  const push = (candidate: CityCandidate) => {
    const dedupeKey = `${candidate.lon.toFixed(3)},${candidate.lat.toFixed(3)}`;
    if (seen.has(dedupeKey)) return;
    // 同一座城市的不同写法（「北京」/「北京市」）只保留先出现的那条
    if (candidates.some((item) => isSameCity(item, candidate))) return;
    seen.add(dedupeKey);
    candidates.push(candidate);
  };

  if (hasTiandituKey) {
    // 1) 行政区划搜索 —— 名称最标准
    const areas = await searchAdministrativeAreas(key);
    for (const area of areas) {
      push({
        id: candidateId("tianditu", area.lon, area.lat),
        name: normalizeCityName(area.name),
        nameEn: "",
        lat: area.lat,
        lon: area.lon,
        province: "",
        source: "tianditu",
      });
    }

    // 2) 没命中时用正向地理编码兜底
    if (areas.length === 0) {
      const hit = await searchByGeocode(key);
      if (hit) {
        push({
          id: candidateId("tianditu", hit.lon, hit.lat),
          name: normalizeCityName(hit.name),
          nameEn: "",
          lat: hit.lat,
          lon: hit.lon,
          province: "",
          source: "tianditu",
        });
      }
    }

    // 3) 给首选候选补省份 / 区县（只查一次，避免把 token 打爆）
    const primary = candidates[0];
    if (primary && !primary.province) {
      try {
        const reverse = await reverseGeocode(primary.lon, primary.lat);
        const component = reverse.result?.addressComponent;
        if (component) {
          primary.province = normalizeProvinceName(component.province ?? "");
          primary.district = component.county ?? undefined;
          // 直辖市等场景 city 为空，用 county 兜底
          if (!primary.name || primary.name === key) {
            primary.name = normalizeCityName(
              component.city || component.county || primary.name
            );
          }
        }
      } catch {
        // 逆地理编码失败不影响主流程，只是没有省 / 区县信息
      }
    }
  }

  // 4) wttr.in 兜底
  if (candidates.length === 0) {
    const hit = await searchByWttr(key);
    if (hit) push(hit);
  }

  return candidates.slice(0, MAX_CANDIDATES);
}
