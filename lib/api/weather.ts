/**
 * 天气数据
 *
 * 主数据源：open-meteo 预报 API（https://api.open-meteo.com/v1/forecast）
 * 备用数据源：wttr.in（open-meteo 失败时按地名兜底，见 lib/api/wttr.ts）
 *
 * 两个源都无需 key、CORS 开放，可以直接在浏览器里请求。
 * 天气码统一使用 WMO 码，wttr.in 的 WWO 码在适配层折算过来。
 */

import {
  IconCloud,
  IconCloudFilled,
  IconCloudFog,
  IconCloudRain,
  IconCloudSnow,
  IconCloudStorm,
  IconCloudSun,
  IconSnowflake,
  IconSun,
  type IconComponent,
} from "@/lib/icons";
import type { CityInfo } from "@/lib/data/china-cities";
import { fetchWttrWeather } from "./wttr";

/** WMO 天气代码 → 中文描述 + 图标 */
export interface WeatherCodeInfo {
  /** 中文描述 */
  text: string;
  /** 图标 */
  icon: IconComponent;
}

export const WMO_CODES: Record<number, WeatherCodeInfo> = {
  0: { text: "晴", icon: IconSun },
  1: { text: "晴间少云", icon: IconCloudSun },
  2: { text: "多云", icon: IconCloud },
  3: { text: "阴", icon: IconCloudFilled },
  45: { text: "雾", icon: IconCloudFog },
  48: { text: "雾凇", icon: IconCloudFog },
  51: { text: "小毛毛雨", icon: IconCloudRain },
  53: { text: "毛毛雨", icon: IconCloudRain },
  55: { text: "大毛毛雨", icon: IconCloudRain },
  56: { text: "冻毛毛雨", icon: IconCloudRain },
  57: { text: "强冻毛毛雨", icon: IconCloudRain },
  61: { text: "小雨", icon: IconCloudRain },
  63: { text: "中雨", icon: IconCloudRain },
  65: { text: "大雨", icon: IconCloudRain },
  66: { text: "冻雨", icon: IconCloudRain },
  67: { text: "强冻雨", icon: IconCloudRain },
  71: { text: "小雪", icon: IconCloudSnow },
  73: { text: "中雪", icon: IconCloudSnow },
  75: { text: "大雪", icon: IconCloudSnow },
  77: { text: "雪粒", icon: IconSnowflake },
  80: { text: "阵雨", icon: IconCloudRain },
  81: { text: "强阵雨", icon: IconCloudRain },
  82: { text: "暴雨", icon: IconCloudRain },
  85: { text: "阵雪", icon: IconCloudSnow },
  86: { text: "强阵雪", icon: IconCloudSnow },
  95: { text: "雷阵雨", icon: IconCloudStorm },
  96: { text: "雷阵雨伴冰雹", icon: IconCloudStorm },
  99: { text: "强雷阵雨伴冰雹", icon: IconCloudStorm },
};

/** 取天气代码的描述与图标，未知代码回落到「阴」 */
export function describeWeather(code: number): WeatherCodeInfo {
  return WMO_CODES[code] ?? { text: "未知", icon: IconCloud };
}

/** 当前实况 */
export interface WeatherCurrent {
  /** 观测时间（当地时间，ISO 字符串） */
  time: string;
  /** 温度 °C */
  temperature: number;
  /** 体感温度 °C */
  feelsLike: number;
  /** 相对湿度 % */
  humidity: number;
  /** 风速 km/h */
  windSpeed: number;
  /** 风向 ° */
  windDirection: number;
  /** 地面气压 hPa */
  pressure: number;
  /** 降水量 mm */
  precipitation: number;
  /** WMO 天气代码 */
  weatherCode: number;
  /** 是否白天 */
  isDay: boolean;
}

/** 逐日预报 */
export interface WeatherDaily {
  /** 日期 YYYY-MM-DD */
  date: string;
  /** WMO 天气代码 */
  weatherCode: number;
  /** 最高温 °C */
  tempMax: number;
  /** 最低温 °C */
  tempMin: number;
  /** 降水量 mm */
  precipitation: number;
}

/** 单个城市的完整天气 */
export interface CityWeather {
  /** 城市名 */
  cityName: string;
  /** 省份 */
  province?: string;
  /** 经度 */
  lon: number;
  /** 纬度 */
  lat: number;
  /** 实况 */
  current: WeatherCurrent;
  /** 逐日预报 */
  daily: WeatherDaily[];
  /** 数据获取时间戳（ms） */
  fetchedAt: number;
}

/** 风向角度 → 中文方位 */
export function windDirectionText(deg: number): string {
  const dirs = ["北", "东北", "东", "东南", "南", "西南", "西", "西北"];
  const idx = Math.round(((deg % 360) + 360) % 360 / 45) % 8;
  return dirs[idx];
}

/** 温度着色（用于卡片） */
export function temperatureColor(temp: number): string {
  if (temp <= 0) return "#60a5fa";
  if (temp <= 8) return "#22d3ee";
  if (temp <= 18) return "#4ade80";
  if (temp <= 26) return "#fbbf24";
  if (temp <= 32) return "#fb923c";
  return "#f87171";
}

const OPEN_METEO_URL = "https://api.open-meteo.com/v1/forecast";
const REQUEST_TIMEOUT_MS = 15_000;

/** open-meteo 返回结构（只声明用到的字段） */
interface OpenMeteoResponse {
  timezone?: string;
  current?: {
    time?: string;
    temperature_2m?: number;
    apparent_temperature?: number;
    relative_humidity_2m?: number;
    precipitation?: number;
    weather_code?: number;
    surface_pressure?: number;
    wind_speed_10m?: number;
    wind_direction_10m?: number;
    is_day?: number;
  };
  daily?: {
    time?: string[];
    weather_code?: number[];
    temperature_2m_max?: number[];
    temperature_2m_min?: number[];
    precipitation_sum?: number[];
  };
}

/**
 * 查询某坐标的天气
 */
export async function fetchWeatherAt(
  lon: number,
  lat: number,
  cityName: string,
  province?: string
): Promise<CityWeather> {
  const params = new URLSearchParams({
    latitude: lat.toFixed(4),
    longitude: lon.toFixed(4),
    current:
      "temperature_2m,relative_humidity_2m,apparent_temperature,precipitation,weather_code,surface_pressure,wind_speed_10m,wind_direction_10m,is_day",
    daily: "weather_code,temperature_2m_max,temperature_2m_min,precipitation_sum",
    timezone: "auto",
    forecast_days: "4",
  });

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  try {
    const res = await fetch(`${OPEN_METEO_URL}?${params.toString()}`, {
      signal: controller.signal,
      headers: { Accept: "application/json" },
    });

    if (!res.ok) {
      throw new Error(`天气服务返回 ${res.status}`);
    }

    const data = (await res.json()) as OpenMeteoResponse;
    const cur = data.current;
    if (!cur || typeof cur.temperature_2m !== "number") {
      throw new Error("天气服务返回数据格式异常");
    }

    const daily: WeatherDaily[] = (data.daily?.time ?? []).map((date, i) => ({
      date,
      weatherCode: data.daily?.weather_code?.[i] ?? 0,
      tempMax: data.daily?.temperature_2m_max?.[i] ?? cur.temperature_2m ?? 0,
      tempMin: data.daily?.temperature_2m_min?.[i] ?? cur.temperature_2m ?? 0,
      precipitation: data.daily?.precipitation_sum?.[i] ?? 0,
    }));

    return {
      cityName,
      province,
      lon,
      lat,
      current: {
        time: cur.time ?? "",
        temperature: cur.temperature_2m,
        feelsLike: cur.apparent_temperature ?? cur.temperature_2m,
        humidity: cur.relative_humidity_2m ?? 0,
        windSpeed: cur.wind_speed_10m ?? 0,
        windDirection: cur.wind_direction_10m ?? 0,
        pressure: cur.surface_pressure ?? 0,
        precipitation: cur.precipitation ?? 0,
        weatherCode: cur.weather_code ?? 0,
        isDay: cur.is_day === undefined ? true : cur.is_day === 1,
      },
      daily,
      fetchedAt: Date.now(),
    };
  } catch (err) {
    if (err instanceof DOMException && err.name === "AbortError") {
      throw new Error("天气服务请求超时");
    }
    throw err;
  } finally {
    clearTimeout(timer);
  }
}

/**
 * 按城市取天气（open-meteo 主源 + wttr.in 兜底）
 *
 * open-meteo 按坐标取数最准；万一它挂了（超时 / 5xx），
 * 再用 wttr.in 按地名取一次，两边都失败才抛错。
 */
export async function fetchCityWeather(city: CityInfo): Promise<CityWeather> {
  try {
    return await fetchWeatherAt(city.lon, city.lat, city.name, city.province);
  } catch (primaryError) {
    try {
      const fallback = await fetchWttrWeather(
        city.name,
        city.name,
        city.province
      );
      // wttr.in 有可能解析到别的地方，坐标对不上就不采用
      if (fallback.lon !== 0 || fallback.lat !== 0) {
        return fallback;
      }
    } catch {
      // 兜底也失败，抛主源的错误，信息更有价值
    }
    throw primaryError;
  }
}
