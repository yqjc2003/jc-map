/**
 * wttr.in 天气客户端
 *
 * 用途：
 * - 城市检索的兜底解析器（能识别「阳泉市」「山西省阳泉市」这类中文地名）
 * - 天气数据的备用源（open-meteo 失败时兜底）
 *
 * 跨域：wttr.in 本身返回 `Access-Control-Allow-Origin: *`，但**不能直连**——
 * 它的响应带 `Transfer-Encoding: chunked`，这个头在 HTTP/2 里非法，
 * 浏览器默认走 HTTP/2 会拿到 `net::ERR_CONNECTION_CLOSED`。
 * 所以统一走同源代理 `/api/wttr`（服务端 Node fetch 是 HTTP/1.1），
 * 详见 app/api/wttr/route.ts。
 *
 * 另外两个坑：
 * 1. `lang=zh` 实测**仍然返回英文描述**（翻译只覆盖部分端点），
 *    所以天气描述统一按天气码走我们自己的中文码表。
 * 2. 上游 opencage 偶发 500（`upstream error: opencage: invalid response`），
 *    所以所有调用都要有超时和失败兜底。
 *
 * wttr.in 用的是 WWO（World Weather Online）天气码，
 * 而 open-meteo 用的是 WMO 码。为了让前端只维护一份中文码表
 * （见 lib/api/weather.ts 的 WMO_CODES），这里在适配层把 WWO 码折算成 WMO 码。
 */

import type { CityWeather } from "./weather";

/**
 * WWO 天气码 → WMO 天气码
 *
 * 完整的 WWO 码表见 https://www.worldweatheronline.com/feed/wwoConditionCodes.txt
 * （113 晴 / 116 多云 / 119 阴 / 122 阴 / 125 霾 / 143 轻雾 / 176 局部有雨 …）。
 *
 * WMO 没有「雨夹雪」这种细分，向上取到雪；冻雨保留 WMO 的 66/67。
 */
export const WWO_TO_WMO: Record<number, number> = {
  113: 0, // Clear/Sunny 晴
  116: 2, // Partly Cloudy 多云
  119: 3, // Cloudy 阴
  122: 3, // Overcast 阴
  125: 45, // Haze 霾
  128: 45, // Dust haze 尘霾
  131: 45, // Blowing dust 扬尘
  134: 45, // Dust storm 尘暴
  137: 45, // Sandstorm 沙尘暴
  140: 45, // Severe sandstorm 强沙尘暴
  143: 45, // Mist 轻雾
  146: 45, // Smoke 烟
  149: 45, // Smoky haze 烟霾
  152: 45, // Smog 烟雾
  155: 45, // Severe smog 强烟雾
  158: 45, // Saharan dust 沙尘
  161: 45, // Dust 浮尘
  176: 61, // Patchy rain nearby 局部有雨
  179: 71, // Patchy snow nearby 局部有雪
  182: 71, // Patchy sleet nearby 局部雨夹雪
  185: 56, // Patchy freezing drizzle nearby 局部冻毛毛雨
  200: 95, // Thundery outbreaks 雷阵雨
  227: 73, // Blowing snow 吹雪
  230: 75, // Blizzard 暴风雪
  248: 45, // Fog 雾
  260: 48, // Freezing fog 冻雾
  263: 51, // Patchy light drizzle 局部小毛毛雨
  266: 53, // Light drizzle 毛毛雨
  281: 56, // Freezing drizzle 冻毛毛雨
  284: 57, // Heavy freezing drizzle 强冻毛毛雨
  293: 61, // Patchy light rain 局部小雨
  296: 61, // Light rain 小雨
  299: 63, // Moderate rain at times 中到大雨
  302: 63, // Moderate rain 中雨
  305: 65, // Heavy rain at times 大雨
  308: 65, // Heavy rain 大雨
  311: 66, // Light freezing rain 小冻雨
  314: 67, // Moderate or heavy freezing rain 中到大冻雨
  317: 71, // Light sleet 小雨夹雪
  320: 73, // Moderate or heavy sleet 中到大雨夹雪
  323: 71, // Patchy light snow 局部小雪
  326: 71, // Light snow 小雪
  329: 73, // Patchy moderate snow 局部中雪
  332: 73, // Moderate snow 中雪
  335: 75, // Patchy heavy snow 局部大雪
  338: 75, // Heavy snow 大雪
  350: 77, // Ice pellets 冰粒
  353: 80, // Light rain shower 阵雨
  356: 81, // Moderate or heavy rain shower 中到大阵雨
  359: 82, // Torrential rain shower 暴雨
  362: 85, // Light sleet showers 阵性雨夹雪
  365: 86, // Moderate or heavy sleet showers 中到大阵性雨夹雪
  368: 85, // Light snow showers 阵雪
  371: 86, // Moderate or heavy snow showers 中到大阵雪
  374: 77, // Light showers of ice pellets 阵性冰粒
  377: 77, // Moderate or heavy showers of ice pellets 中到大阵性冰粒
  386: 95, // Patchy light rain with thunder 局部雷阵雨
  389: 95, // Moderate or heavy rain with thunder 强雷阵雨
  392: 95, // Patchy light snow with thunder 局部雷雪
  395: 99, // Moderate or heavy snow with thunder 强雷雪
};

/** WWO 码 → WMO 码，未知码回落到「多云」 */
export function toWmoCode(wwoCode: number): number {
  return WWO_TO_WMO[wwoCode] ?? 2;
}

const WTTR_TIMEOUT_MS = 12_000;

/**
 * 同源代理路由
 *
 * wttr.in 在 HTTP/2 下会把连接直接掐掉（它的响应带 `Transfer-Encoding: chunked`，
 * 而这个头在 HTTP/2 里非法），浏览器默认用 HTTP/2，所以不能直连。
 * 服务端代理走 HTTP/1.1 就没问题，详见 app/api/wttr/route.ts。
 */
const WTTR_PROXY = "/api/wttr";

/** wttr.in `?format=j1` 返回结构（只声明用到的字段） */
interface WttrResponse {
  current_condition?: {
    localObsDateTime?: string;
    temp_C?: string;
    FeelsLikeC?: string;
    humidity?: string;
    pressure?: string;
    precipMM?: string;
    weatherCode?: string;
    weatherDesc?: { value?: string }[];
    winddir16Point?: string;
    windspeedKmph?: string;
    is_day?: string;
  }[];
  nearest_area?: {
    areaName?: { value?: string }[];
    country?: { value?: string }[];
    region?: { value?: string }[];
    latitude?: string;
    longitude?: string;
  }[];
  weather?: {
    date?: string;
    mintempC?: string;
    maxtempC?: string;
    hourly?: { weatherCode?: string; precipMM?: string }[];
  }[];
}

/** 解析 wttr.in 的地名查询结果 */
function parseLocation(data: WttrResponse) {
  const area = data.nearest_area?.[0];
  if (!area) return null;

  const lon = Number(area.longitude);
  const lat = Number(area.latitude);
  if (!Number.isFinite(lon) || !Number.isFinite(lat)) return null;

  return {
    lon,
    lat,
    name: area.areaName?.[0]?.value ?? "",
    region: area.region?.[0]?.value ?? "",
    country: area.country?.[0]?.value ?? "",
  };
}

/**
 * 用地名查询 wttr.in
 *
 * @param query 地名，支持中文（「山西省阳泉市」）与拼音（「yangquan」）
 */
async function requestWttr(query: string): Promise<WttrResponse> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), WTTR_TIMEOUT_MS);

  try {
    const url = `${WTTR_PROXY}?city=${encodeURIComponent(query)}`;
    const res = await fetch(url, {
      signal: controller.signal,
      headers: { Accept: "application/json" },
    });

    if (!res.ok) {
      throw new Error(`wttr.in 返回 ${res.status}`);
    }

    return (await res.json()) as WttrResponse;
  } catch (err) {
    if (err instanceof DOMException && err.name === "AbortError") {
      throw new Error("wttr.in 请求超时");
    }
    throw err;
  } finally {
    clearTimeout(timer);
  }
}

/**
 * 解析地名 → 坐标（wttr.in 自带的地理库）
 */
export async function resolveWttrLocation(query: string): Promise<{
  lon: number;
  lat: number;
  name: string;
  region: string;
  country: string;
} | null> {
  const data = await requestWttr(query);
  return parseLocation(data);
}

/**
 * 按地名取天气（wttr.in）
 *
 * 返回的结构与 open-meteo 保持一致，天气码统一折算成 WMO 码。
 */
export async function fetchWttrWeather(
  query: string,
  displayName?: string,
  province?: string
): Promise<CityWeather> {
  const data = await requestWttr(query);
  const current = data.current_condition?.[0];
  if (!current) {
    throw new Error("wttr.in 返回数据格式异常");
  }

  const location = parseLocation(data);

  const num = (value?: string) => {
    const n = Number(value);
    return Number.isFinite(n) ? n : 0;
  };

  const daily = (data.weather ?? []).map((day) => {
    const hourly = day.hourly ?? [];
    // 取中午 12 点左右的时段（3 小时一档，第 5 档）作为当天的代表天气
    const representative = hourly[4] ?? hourly[0];
    return {
      date: day.date ?? "",
      weatherCode: toWmoCode(Number(representative?.weatherCode ?? 113)),
      tempMax: num(day.maxtempC),
      tempMin: num(day.mintempC),
      precipitation: hourly.reduce(
        (sum, item) => sum + num(item.precipMM),
        0
      ),
    };
  });

  return {
    cityName: displayName || location?.name || query,
    province,
    lon: location?.lon ?? 0,
    lat: location?.lat ?? 0,
    current: {
      time: current.localObsDateTime ?? "",
      temperature: num(current.temp_C),
      feelsLike: num(current.FeelsLikeC),
      humidity: num(current.humidity),
      windSpeed: num(current.windspeedKmph),
      // wttr.in 给的是 16 方位英文，转成角度统一处理
      windDirection: windPointToDegree(current.winddir16Point ?? ""),
      pressure: num(current.pressure),
      precipitation: num(current.precipMM),
      weatherCode: toWmoCode(num(current.weatherCode)),
      isDay: current.is_day === undefined ? true : current.is_day === "1",
    },
    daily,
    fetchedAt: Date.now(),
  };
}

/** 16 方位 → 角度 */
function windPointToDegree(point: string): number {
  const map: Record<string, number> = {
    N: 0, NNE: 22.5, NE: 45, ENE: 67.5,
    E: 90, ESE: 112.5, SE: 135, SSE: 157.5,
    S: 180, SSW: 202.5, SW: 225, WSW: 247.5,
    W: 270, WNW: 292.5, NW: 315, NNW: 337.5,
  };
  return map[point.toUpperCase()] ?? 0;
}
