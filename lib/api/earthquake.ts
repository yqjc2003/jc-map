/**
 * 地震数据 API
 *
 * 数据源: USGS Earthquake Hazards Program (FDSN API)
 * - 免费、无需 API Key
 * - 覆盖全球地震数据（含中国区域）
 * - 官方文档: https://earthquake.usgs.gov/fdsnws/event/1/
 *
 * 备选数据源（需后端代理）:
 * - 中国地震台网中心 CENC: https://news.ceic.ac.cn
 * - 需注意跨域 CORS 限制，建议通过 Next.js API Route 代理
 */

import type { EarthquakeRecord, EarthquakeQuery } from "@/lib/types";
import { CHINA_BOUNDS } from "@/lib/types";
import { daysAgo, today } from "@/lib/utils";

interface UsgsFeature {
  id: string;
  properties: {
    mag: number;
    place: string;
    time: number;
    url: string;
    tsunami: number;
  };
  geometry: {
    type: string;
    coordinates: [number, number, number]; // [lon, lat, depth]
  };
}

interface UsgsResponse {
  type: string;
  features: UsgsFeature[];
}

/**
 * 查询地震记录（中国区域）
 */
export async function fetchEarthquakes(
  query?: EarthquakeQuery
): Promise<EarthquakeRecord[]> {
  const bounds = query?.bounds ?? CHINA_BOUNDS;
  const params = new URLSearchParams({
    format: "geojson",
    starttime: query?.startDate ?? daysAgo(30),
    endtime: query?.endDate ?? today(),
    minmagnitude: String(query?.minMagnitude ?? 3.0),
    minlatitude: String(bounds.minLat),
    maxlatitude: String(bounds.maxLat),
    minlongitude: String(bounds.minLon),
    maxlongitude: String(bounds.maxLon),
    orderby: "time-asc",
  });

  const url = `https://earthquake.usgs.gov/fdsnws/event/1/query?${params.toString()}`;

  try {
    const res = await fetch(url, {
      // Next.js 服务端 fetch 缓存
      next: { revalidate: 300 }, // 5 分钟缓存
    });

    if (!res.ok) {
      throw new Error(`USGS API 返回 ${res.status}`);
    }

    const data: UsgsResponse = await res.json();

    return data.features.map((f) => ({
      id: f.id,
      magnitude: f.properties.mag ?? 0,
      depth: f.geometry.coordinates[2] ?? 0,
      lon: f.geometry.coordinates[0],
      lat: f.geometry.coordinates[1],
      place: f.properties.place ?? "未知位置",
      time: new Date(f.properties.time).toISOString(),
    }));
  } catch (error) {
    console.error("[earthquake] 获取地震数据失败:", error);
    return [];
  }
}
