/**
 * 限飞区（禁飞区）查询代理路由
 *
 * GET /api/nfz?bounds=west,south,east,north
 * GET /api/nfz?lon=116.4&lat=39.9&radius=100        （radius 单位：km）
 *
 * 上游接口：
 *   https://flysafe-api.dji.com/api/qep/geo/feedback/areas/in_rectangle
 *
 * 为什么必须走代理：上游只对 https://fly-safe.dji.com 返回
 * Access-Control-Allow-Origin，浏览器直连会被 CORS 拦掉；
 * 服务端转发没有这个限制。
 *
 * 上游有两个限制，这里在服务端先兜住：
 *   1. 检索矩形的**对角线**不能超过约 1000km，超过后上游直接返回
 *      {"code":1,...,"data":"search distance greater than 1000 km"}。
 *      上游返回的 data.radius（米）就是矩形对角线的一半，可以用来验证。
 *   2. 矩形必须按「左上角 / 右下角」表达：
 *      ltlat=左上纬度(北) ltlng=左上经度(西) rblat=右下纬度(南) rblng=右下经度(东)
 *
 * 按需求只查询中国大陆：检索矩形会被裁剪到大陆范围内，
 * 返回结果再按 country === "CN" 过滤一次（矩形跨境时上游会把邻国一起返回）。
 */

import { NextRequest, NextResponse } from "next/server";
import type { NfzArea } from "@/lib/nfz/types";

export const dynamic = "force-dynamic";
export const revalidate = 600; // 10 分钟缓存

/** 上游接口 */
const DJI_API =
  "https://flysafe-api.dji.com/api/qep/geo/feedback/areas/in_rectangle";

/** 查询的等级（与 DJI 官网一致：警告/授权/禁飞/加强警告/管制限制/已批准/特殊限高） */
const LEVELS = "0,1,2,3,7,8,10";

/** 中国大陆检索范围（超出部分不查） */
const MAINLAND = { west: 73.0, south: 17.5, east: 135.5, north: 53.6 };

/** 检索矩形对角线上限（km）。上游硬限制 1000km，这里留一点余量 */
const MAX_DIAGONAL_KM = 900;

/** 超时（毫秒） */
const TIMEOUT_MS = 12_000;

/** 检索矩形 */
interface Bounds {
  west: number;
  south: number;
  east: number;
  north: number;
}

/** 球面距离（km） */
function distanceKm(a: [number, number], b: [number, number]): number {
  const R = 6371;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(b[1] - a[1]);
  const dLng = toRad(b[0] - a[0]);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(a[1])) * Math.cos(toRad(b[1])) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}

/** 矩形对角线长度（km） */
function diagonalKm(b: Bounds): number {
  return distanceKm([b.west, b.south], [b.east, b.north]);
}

/**
 * 裁剪检索矩形
 *
 * - 先与大陆范围求交集（完全在外就返回 null）
 * - 再按对角线上限等比缩小（超出时返回 clamped=true，让界面能提示用户）
 */
function clampBounds(input: Bounds): { bounds: Bounds; clamped: boolean } | null {
  let west = Math.max(input.west, MAINLAND.west);
  let east = Math.min(input.east, MAINLAND.east);
  let south = Math.max(input.south, MAINLAND.south);
  let north = Math.min(input.north, MAINLAND.north);

  if (west >= east || south >= north) return null;

  let clamped = false;
  const diag = diagonalKm({ west, south, east, north });

  if (diag > MAX_DIAGONAL_KM) {
    const ratio = MAX_DIAGONAL_KM / diag;
    const cx = (west + east) / 2;
    const cy = (south + north) / 2;
    west = cx - (cx - west) * ratio;
    east = cx + (east - cx) * ratio;
    south = cy - (cy - south) * ratio;
    north = cy + (north - cy) * ratio;
    clamped = true;
  }

  return { bounds: { west, south, east, north }, clamped };
}

/** 解析 bounds 参数：west,south,east,north */
function parseBoundsParam(raw: string): Bounds | null {
  const parts = raw.split(",").map((p) => Number(p.trim()));
  if (parts.length !== 4 || parts.some((n) => !Number.isFinite(n))) return null;
  const [west, south, east, north] = parts;
  return { west, south, east, north };
}

/** 解析 lon/lat/radius 参数，构造以该点为中心的正方形检索框 */
function parsePointParam(
  lon: number,
  lat: number,
  radiusKm: number
): Bounds | null {
  if (!Number.isFinite(lon) || !Number.isFinite(lat)) return null;
  const half = Math.max(0.5, Math.min(radiusKm, MAX_DIAGONAL_KM));
  const dLat = half / 111.32;
  const dLng = half / (111.32 * Math.max(0.1, Math.cos((lat * Math.PI) / 180)));
  return {
    west: lon - dLng,
    east: lon + dLng,
    south: lat - dLat,
    north: lat + dLat,
  };
}

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);

  let requested: Bounds | null = null;

  const boundsParam = searchParams.get("bounds");
  if (boundsParam) {
    requested = parseBoundsParam(boundsParam);
  } else if (
    searchParams.get("lon") !== null &&
    searchParams.get("lat") !== null
  ) {
    const lon = Number(searchParams.get("lon"));
    const lat = Number(searchParams.get("lat"));
    const radius = Number(searchParams.get("radius") ?? 50);
    if (Number.isFinite(lon) && Number.isFinite(lat)) {
      requested = parsePointParam(lon, lat, Number.isFinite(radius) ? radius : 50);
    }
  }

  if (!requested) {
    return NextResponse.json(
      { error: "缺少检索范围参数（bounds 或 lon/lat/radius）" },
      { status: 400 }
    );
  }

  const clamped = clampBounds(requested);
  if (!clamped) {
    return NextResponse.json(
      { error: "检索范围不在中国大陆境内" },
      { status: 400 }
    );
  }

  const { bounds, clamped: shrunk } = clamped;
  const url =
    `${DJI_API}?ltlat=${bounds.north}&ltlng=${bounds.west}` +
    `&rblat=${bounds.south}&rblng=${bounds.east}` +
    `&zones_mode=flysafe_website&level=${LEVELS}`;

  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), TIMEOUT_MS);

    const res = await fetch(url, {
      headers: { accept: "application/json" },
      signal: controller.signal,
      cache: "no-store",
    });

    clearTimeout(timeout);

    if (!res.ok) {
      return NextResponse.json(
        { error: `大疆接口返回 ${res.status}` },
        { status: 502 }
      );
    }

    const payload = (await res.json()) as {
      code?: number;
      message?: { chinese?: string; english?: string };
      data?: { areas?: NfzArea[] } | string;
    };

    if (payload.code !== 0 || typeof payload.data !== "object") {
      const reason =
        typeof payload.data === "string"
          ? payload.data
          : payload.message?.chinese ||
            payload.message?.english ||
            "未知错误";
      return NextResponse.json(
        { error: `大疆接口返回错误：${reason}` },
        { status: 502 }
      );
    }

    const areas = (payload.data.areas ?? []).filter(
      (area: NfzArea) => area?.country === "CN"
    );

    return NextResponse.json({
      count: areas.length,
      areas,
      bounds,
      center: {
        lng: (bounds.west + bounds.east) / 2,
        lat: (bounds.south + bounds.north) / 2,
      },
      /** 检索范围被上游的 1000km 限制缩小过 */
      truncated: shrunk,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "未知错误";
    console.error("[api/nfz] 限飞区查询失败:", message);

    return NextResponse.json(
      { error: `限飞区查询失败: ${message}` },
      { status: 502 }
    );
  }
}
