/**
 * 限飞区数据 API（客户端）
 *
 * 数据源: 大疆 FlySafe 地理围栏查询（经 Next.js Route Handler 代理）
 *
 * 调用链路:
 *   前端 → /api/nfz?bounds=... → DJI in_rectangle 接口
 *
 * 代理层负责了两件上游约束相关的事：
 *   - CORS（上游只放行 DJI 官网自己的域名）
 *   - 检索矩形对角线 ≤ 1000km，并裁剪到中国大陆范围内
 */

import type { NfzArea } from "@/lib/nfz/types";

/** 检索矩形 */
export interface NfzBounds {
  west: number;
  south: number;
  east: number;
  north: number;
}

/** /api/nfz 的响应 */
export interface NfzQueryResult {
  count: number;
  areas: NfzArea[];
  /** 实际检索范围（可能被裁剪 / 缩小） */
  bounds: NfzBounds;
  center: { lng: number; lat: number };
  /** 检索范围是否因为上游 1000km 限制被缩小 */
  truncated: boolean;
}

/** 查询参数 */
export interface NfzQueryOptions {
  /** 直接指定检索矩形 */
  bounds?: NfzBounds;
  /** 或：中心点 + 半径（km） */
  lon?: number;
  lat?: number;
  radius?: number;
}

/** 把检索矩形序列化成 bounds 查询参数 */
function serializeBounds(bounds: NfzBounds): string {
  const { west, south, east, north } = bounds;
  return [west, south, east, north].map((n) => n.toFixed(6)).join(",");
}

/**
 * 查询限飞区
 *
 * 失败时抛错，由调用方决定怎么提示。
 */
export async function fetchNfzAreas(
  options: NfzQueryOptions
): Promise<NfzQueryResult> {
  const params = new URLSearchParams();

  if (options.bounds) {
    params.set("bounds", serializeBounds(options.bounds));
  } else if (
    typeof options.lon === "number" &&
    typeof options.lat === "number"
  ) {
    params.set("lon", String(options.lon));
    params.set("lat", String(options.lat));
    params.set("radius", String(options.radius ?? 50));
  } else {
    throw new Error("缺少查询范围");
  }

  const res = await fetch(`/api/nfz?${params.toString()}`);

  let payload: (NfzQueryResult & { error?: string }) | null = null;
  try {
    payload = (await res.json()) as NfzQueryResult & { error?: string };
  } catch {
    throw new Error(`限飞区接口返回异常状态 ${res.status}`);
  }

  if (!res.ok) {
    throw new Error(payload?.error || `限飞区接口返回 ${res.status}`);
  }

  return {
    count: payload?.count ?? 0,
    areas: payload?.areas ?? [],
    bounds: payload?.bounds ?? {
      west: 0,
      south: 0,
      east: 0,
      north: 0,
    },
    center: payload?.center ?? { lng: 0, lat: 0 },
    truncated: payload?.truncated ?? false,
  };
}
