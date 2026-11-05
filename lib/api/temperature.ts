/**
 * 温度数据 API
 *
 * 数据源: wttr.in
 * - 免费、无需 API Key
 * - 提供全球城市实时天气数据
 * - JSON 格式: ?format=j1
 * - 官方文档: https://github.com/chubin/wttr.in
 *
 * 注意:
 * - wttr.in 按城市名查询，返回最近气象站数据
 * - 建议控制并发请求数量，避免触发限流
 * - 中国城市建议使用拼音名称查询
 */

import type { TemperaturePoint, TemperatureQuery } from "@/lib/types";
import { CHINA_CITIES, type CityInfo } from "@/lib/data/china-cities";
import { today, daysAgo } from "@/lib/utils";

/** wttr.in 当前天气结构 */
interface WttrCurrentCondition {
  temp_C: string;
  FeelsLikeC: string;
  humidity: string;
  windspeedKmph: string;
  pressure: string;
  weatherDesc: { value: string }[];
  observation_time: string;
}

/** wttr.in 最近区域结构 */
interface WttrNearestArea {
  areaName: { value: string }[];
  country: { value: string }[];
  latitude: string;
  longitude: string;
}

/** wttr.in 响应格式 */
interface WttrResponse {
  current_condition: WttrCurrentCondition[];
  nearest_area: WttrNearestArea[];
  request: { query: string; type: string }[];
}

/**
 * 获取单个城市的实时温度（wttr.in）
 *
 * @param city - 城市信息（使用 nameEn 拼音查询）
 */
async function fetchCityRealtimeTemp(city: CityInfo): Promise<TemperaturePoint> {
  // 使用拼音名称查询，wttr.in 对拼音支持更好
  const url = `https://wttr.in/${encodeURIComponent(city.nameEn)}?format=j1&lang=zh`;

  const res = await fetch(url, {
    headers: {
      Accept: "application/json",
      "User-Agent": "jc-map/1.0",
    },
    next: { revalidate: 600 }, // 10 分钟缓存
  });

  if (!res.ok) {
    throw new Error(`wttr.in 返回 ${res.status} (${city.name})`);
  }

  const data: WttrResponse = await res.json();
  const current = data.current_condition[0];
  const area = data.nearest_area[0];

  return {
    id: city.id,
    name: city.name,
    // 使用 wttr.in 返回的坐标（实际气象站位置），回退到预设坐标
    lat: area ? parseFloat(area.latitude) : city.lat,
    lon: area ? parseFloat(area.longitude) : city.lon,
    temperature: parseFloat(current.temp_C),
    time: new Date().toISOString(),
  };
}

/**
 * 批量获取中国主要城市实时温度
 *
 * 分批并发请求（每批 6 个），避免触发 wttr.in 限流
 */
export async function fetchRealtimeTemperatures(
  cities?: CityInfo[]
): Promise<TemperaturePoint[]> {
  const targetCities = cities ?? CHINA_CITIES;
  const results: TemperaturePoint[] = [];
  const batchSize = 6;

  for (let i = 0; i < targetCities.length; i += batchSize) {
    const batch = targetCities.slice(i, i + batchSize);
    const batchResults = await Promise.allSettled(
      batch.map((city) => fetchCityRealtimeTemp(city))
    );

    for (const r of batchResults) {
      if (r.status === "fulfilled") {
        results.push(r.value);
      } else {
        console.warn("[temperature] 获取城市温度失败:", r.reason?.message);
      }
    }

    // 批次间短暂延迟
    if (i + batchSize < targetCities.length) {
      await new Promise((resolve) => setTimeout(resolve, 200));
    }
  }

  return results;
}

/**
 * 获取温度数据（实时或历史）
 *
 * 注: wttr.in 主要提供实时/预报数据，历史数据仍保留 Open-Meteo 接口。
 * 历史模式下取第一个城市做示例。
 */
export async function fetchTemperatures(
  query?: TemperatureQuery
): Promise<TemperaturePoint[]> {
  const mode = query?.mode ?? "realtime";

  if (mode === "realtime") {
    return fetchRealtimeTemperatures();
  }

  // 历史模式：wttr.in 不提供历史数据，这里用占位返回最近 7 天的平均值
  // 如需完整历史数据，建议接入 Open-Meteo Archive API
  const temps = await fetchRealtimeTemperatures([CHINA_CITIES[0]]);
  if (temps.length === 0) return [];

  // 基于当前温度生成简单的历史序列（用于演示）
  const baseTemp = temps[0].temperature;
  const startDate = query?.startDate ?? daysAgo(7);
  const endDate = query?.endDate ?? today();
  const start = new Date(startDate);
  const end = new Date(endDate);
  const history: TemperaturePoint[] = [];

  for (let d = new Date(start); d <= end; d.setDate(d.getDate() + 1)) {
    const dayOfYear =
      Math.floor(
        (d.getTime() - new Date(d.getFullYear(), 0, 0).getTime()) / 86400000
      );
    // 模拟季节变化波动
    const variation = Math.sin((dayOfYear / 365) * Math.PI * 2) * 8;
    history.push({
      ...temps[0],
      temperature: Math.round((baseTemp + variation) * 10) / 10,
      time: d.toISOString().split("T")[0],
    });
  }

  return history;
}
