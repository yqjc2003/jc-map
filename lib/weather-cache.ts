/**
 * 天气城市本地缓存
 *
 * - 城市列表存 localStorage，最多 5 个（超出时淘汰最早添加的）
 * - 天气数据也缓存一份，带 TTL，切回面板时不必重新请求
 */

import {
  normalizeCityName,
  normalizeProvinceName,
  type CityInfo,
} from "@/lib/data/china-cities";
import type { CityWeather } from "@/lib/api/weather";

const CITIES_KEY = "jc-map:weather-cities";
const DATA_KEY = "jc-map:weather-data";

/** 最多可缓存的城市数 */
export const MAX_WEATHER_CITIES = 5;

/** 天气数据缓存有效期（毫秒）——10 分钟 */
export const WEATHER_TTL_MS = 10 * 60 * 1000;

/** 缓存的城市条目 */
export interface StoredCity extends CityInfo {
  /** 添加时间戳（ms），用于淘汰最旧的 */
  addedAt: number;
}

function readJSON<T>(key: string, fallback: T): T {
  if (typeof window === "undefined") return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeJSON(key: string, value: unknown): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // 隐私模式下 localStorage 可能不可用，忽略即可
  }
}

/** 读取已缓存的城市列表 */
export function loadCities(): StoredCity[] {
  const list = readJSON<StoredCity[]>(CITIES_KEY, []);
  if (!Array.isArray(list)) return [];
  return list
    .filter(
      (item): item is StoredCity =>
        Boolean(item) && typeof item.id === "string" && typeof item.lat === "number"
    )
    // 统一名称风格：老缓存里可能是「阳泉市」「山西省」，这里归一化成「阳泉」「山西」
    .map((item) => ({
      ...item,
      name: normalizeCityName(item.name),
      province: normalizeProvinceName(item.province ?? ""),
    }));
}

/** 写入城市列表 */
export function saveCities(cities: StoredCity[]): void {
  writeJSON(CITIES_KEY, cities);
}

/**
 * 添加城市（同 id 视为已存在则移到最前）
 * 超过上限时淘汰最早添加的城市
 */
export function addCity(city: CityInfo): StoredCity[] {
  const existing = loadCities().filter((item) => item.id !== city.id);
  const entry: StoredCity = {
    ...city,
    name: normalizeCityName(city.name),
    province: normalizeProvinceName(city.province ?? ""),
    addedAt: Date.now(),
  };
  const next = [entry, ...existing].slice(0, MAX_WEATHER_CITIES);
  saveCities(next);
  return next;
}

/** 移除城市，同时清掉它的天气数据 */
export function removeCity(cityId: string): StoredCity[] {
  const removed = loadCities().find((item) => item.id === cityId);
  const next = loadCities().filter((item) => item.id !== cityId);
  saveCities(next);

  if (removed) {
    const data = readJSON<Record<string, CityWeather>>(DATA_KEY, {});
    delete data[cacheKey(removed)];
    writeJSON(DATA_KEY, data);
  }

  return next;
}

/** 缓存 key 用城市名 + 坐标，避免不同城市 id 撞车 */
function cacheKey(city: { name: string; lon: number; lat: number }): string {
  return `${city.name}@${city.lon.toFixed(2)},${city.lat.toFixed(2)}`;
}

/** 读取某城市的缓存天气（过期返回 null） */
export function loadCachedWeather(city: CityInfo): CityWeather | null {
  const data = readJSON<Record<string, CityWeather>>(DATA_KEY, {});
  const cached = data[cacheKey(city)];
  if (!cached) return null;
  if (Date.now() - cached.fetchedAt > WEATHER_TTL_MS) return null;
  return cached;
}

/** 写入天气数据缓存 */
export function saveWeather(weather: CityWeather): void {
  const data = readJSON<Record<string, CityWeather>>(DATA_KEY, {});
  data[cacheKey({ name: weather.cityName, lon: weather.lon, lat: weather.lat })] = weather;
  writeJSON(DATA_KEY, data);
}
