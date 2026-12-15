/**
 * 天地图 Web 服务 API 客户端
 *
 * 覆盖账号已开通的服务：
 * - 搜索服务 v2.0    /v2/search?type=query
 * - 地理编码          /geocoder?ds=
 * - 逆地理编码        /geocoder?type=geocode&postStr=
 * - 行政区划          /v2/administrative
 * - 驾车规划          /drive?type=search
 * - 公交规划          /transit?type=busline
 * - 静态地图          /staticimage
 *
 * 天地图的 token 是「浏览器端」类型，服务端会校验请求来源的域名白名单，
 * 因此这些请求只能在浏览器里发起（也可以在 Next.js 服务端路由里代理转发）。
 */

import type {
  AdministrativeParams,
  AdministrativeResult,
  GeoCodingResult,
  ReverseGeoCodingResult,
  SearchPoi,
  SearchPostStr,
  SearchResult,
} from "./types";

/** 天地图 API 根地址 */
export const TIANDITU_API_BASE = "https://api.tianditu.gov.cn";

/**
 * 天地图 token
 * NEXT_PUBLIC_* 是构建期内联的常量，必须以字面量方式引用
 */
export const TIANDITU_KEY = process.env.NEXT_PUBLIC_TIANDITU_KEY ?? "";

/** 是否已配置 token */
export const hasTiandituKey = TIANDITU_KEY.length > 0;

/** 天地图业务错误码 → 可读提示 */
const ERROR_HINTS: Record<number, string> = {
  301007:
    "天地图域名不匹配。本地请用 127.0.0.1 访问，线上请核对应用的域名白名单",
  301012: "Key 权限类型为浏览器端，请使用浏览器访问",
  300000: "天地图服务异常，请稍后再试",
  302010: "天地图请求过于频繁（token 已限流），请稍后再试",
  2002: "天地图参数解析异常（搜索范围非法），请缩小地图范围后重试",
};

/** 天地图业务错误 */
export class TiandituError extends Error {
  /** 天地图业务错误码 */
  code?: number;

  constructor(message: string, code?: number) {
    super(message);
    this.name = "TiandituError";
    this.code = code;
  }
}

/** 天地图错误响应体结构 */
interface TiandituErrorBody {
  code?: number;
  msg?: string;
  resolve?: string;
}

/** 单次请求的默认超时（毫秒） */
const DEFAULT_TIMEOUT_MS = 20_000;

/**
 * 发起一次天地图请求，返回原始文本
 *
 * 大部分接口返回 JSON，但驾车规划返回 XML，
 * 所以这里先拿到文本，由调用方决定怎么解析。
 *
 * 天地图把错误放在响应体里（HTTP 200 + code 字段），
 * 或者直接用 4xx + JSON 错误体，两种情况都要处理。
 */
async function requestText(
  path: string,
  params: Record<string, string | number | undefined>,
  options: { timeoutMs?: number; signal?: AbortSignal } = {}
): Promise<string> {
  if (!hasTiandituKey) {
    throw new TiandituError("未配置 NEXT_PUBLIC_TIANDITU_KEY，无法调用天地图服务");
  }

  const url = new URL(path, TIANDITU_API_BASE);
  url.searchParams.set("tk", TIANDITU_KEY);
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined) url.searchParams.set(key, String(value));
  }

  let text: string;
  let payload: TiandituErrorBody | null = null;

  const controller = new AbortController();
  const timeout = setTimeout(
    () => controller.abort(),
    options.timeoutMs ?? DEFAULT_TIMEOUT_MS
  );

  try {
    const response = await fetch(url.toString(), {
      headers: { Accept: "application/json, text/xml, */*" },
      signal: options.signal ? AbortSignal.any([controller.signal, options.signal]) : controller.signal,
    });
    text = await response.text();
    try {
      payload = JSON.parse(text) as TiandituErrorBody;
    } catch {
      payload = null;
    }

    if (!response.ok) {
      // 天地图部分服务（目前实测是公交规划）会被 CloudWAF 网关直接超时，
      // 返回 504 HTML，这类情况要给出可操作的提示而不是裸 HTTP 码。
      if (response.status === 504) {
        throw new TiandituError(
          "天地图该服务当前不可用（服务端网关超时 504）。可稍后重试，或改用驾车 / 步行路线规划"
        );
      }
      const code = payload?.code;
      throw new TiandituError(
        ERROR_HINTS[code ?? 0] ??
          payload?.msg ??
          `天地图请求失败（HTTP ${response.status}）`,
        code
      );
    }
  } catch (err) {
    if (err instanceof TiandituError) throw err;
    if (err instanceof DOMException && err.name === "AbortError") {
      throw new TiandituError(
        `天地图请求超时（${Math.round(
          (options.timeoutMs ?? DEFAULT_TIMEOUT_MS) / 1000
        )} 秒）`
      );
    }
    throw new TiandituError(
      err instanceof Error ? err.message : "天地图网络请求失败",
    );
  } finally {
    clearTimeout(timeout);
  }

  // 业务错误：HTTP 200 但响应体带错误码
  if (payload && typeof payload.code === "number" && payload.code >= 300000) {
    throw new TiandituError(
      ERROR_HINTS[payload.code] ?? payload.resolve ?? payload.msg ?? "天地图服务返回错误",
      payload.code
    );
  }

  // 另一类业务错误：错误码放在 status.infocode 里（没有 code 字段）
  // 例如搜索范围非法时返回
  //   {"count":0,"resultType":1,"status":{"cndesc":"mapBound 解析异常","infocode":2002}}
  const infocode = (payload as { status?: { infocode?: number; cndesc?: string } } | null)
    ?.status?.infocode;
  if (typeof infocode === "number" && infocode >= 2000) {
    throw new TiandituError(
      ERROR_HINTS[infocode] ??
        (payload as { status?: { cndesc?: string } } | null)?.status?.cndesc ??
        "天地图服务返回错误",
      infocode
    );
  }

  return text;
}

/** 发起一次天地图请求并按 JSON 解析 */
async function request<T>(
  path: string,
  params: Record<string, string | number | undefined>,
  options: { timeoutMs?: number; signal?: AbortSignal } = {}
): Promise<T> {
  const text = await requestText(path, params, options);
  try {
    return JSON.parse(text) as T;
  } catch {
    throw new TiandituError("天地图返回了无法解析的响应");
  }
}

/* ============================================================
 *  搜索服务 v2.0
 * ============================================================ */

/** 地名搜索 V2.0 */
export function searchPlaces(params: SearchPostStr, signal?: AbortSignal): Promise<SearchResult> {
  return request<SearchResult>("/v2/search", {
    type: "query",
    postStr: JSON.stringify(params),
  }, { signal });
}

/**
 * 归一化搜索结果里的行政区列表
 *
 * 天地图在 resultType=3 时，`area` 字段实测有时是单个对象、有时是数组，
 * 这里统一成数组，避免调用方各写一遍判断。
 */
export function extractSearchAreas(result: SearchResult): {
  name: string;
  lonlat: string;
  adminCode?: number;
  bound?: string;
}[] {
  const area = result.area;
  if (!area) return [];
  // 部分行政区的 lonlat 落在其自身 bound 之外，丢弃后由调用方继续地名搜索或地理编码。
  return (Array.isArray(area) ? area : [area]).filter(({ lonlat, bound }) => {
    if (!lonlat) return false;
    const [lon, lat] = lonlat.split(",").map(Number);
    if (!Number.isFinite(lon) || !Number.isFinite(lat) || Math.abs(lon) > 180 || Math.abs(lat) > 90) return false;
    if (!bound) return true;
    const [west, south, east, north] = bound.split(",").map(Number);
    if (!(west < east && south < north)) return true;
    return west <= lon && lon <= east && south <= lat && lat <= north;
  });
}

/** 搜索地名时行政区代表点放在 area 中，可能没有 pois。 */
export function searchPoints(result: SearchResult): SearchPoi[] {
  if (result.pois?.length) return result.pois;
  return extractSearchAreas(result)
    .filter(area => area.name)
    .map(({ name, lonlat }) => ({ name, lonlat, address: "行政区中心" }));
}

/* ============================================================
 *  地理编码 / 逆地理编码
 * ============================================================ */

/** 正向地理编码：地址 → 坐标 */
export function geocode(keyWord: string, signal?: AbortSignal): Promise<GeoCodingResult> {
  return request<GeoCodingResult>("/geocoder", {
    ds: JSON.stringify({ keyWord }),
  }, { signal });
}

/** 坐标点 */
export interface GeoPoint {
  lon: number;
  lat: number;
}

/**
 * 正向地理编码并归一化成数值坐标
 *
 * 天地图返回的 lon / lat 是字符串，需要转成 number 才能直接喂给 MapLibre。
 */
export async function geocodePoint(keyWord: string): Promise<GeoPoint | null> {
  const result = await geocode(keyWord);
  const location = result.location;
  if (!location) return null;

  const lon = Number(location.lon);
  const lat = Number(location.lat);
  if (!Number.isFinite(lon) || !Number.isFinite(lat)) return null;

  return { lon, lat };
}

/** 逆地理编码：坐标 → 地址 */
export function reverseGeocode(
  lon: number,
  lat: number
): Promise<ReverseGeoCodingResult> {
  return request<ReverseGeoCodingResult>("/geocoder", {
    type: "geocode",
    postStr: JSON.stringify({ ver: 1, lon, lat }),
  });
}

/* ============================================================
 *  行政区划
 * ============================================================ */

/** 行政区划查询（含轮廓数据） */
export function queryAdministrative(
  params: AdministrativeParams
): Promise<AdministrativeResult> {
  return request<AdministrativeResult>("/v2/administrative", {
    keyword: params.keyword,
    childLevel: params.childLevel,
    // 天地图用 1 / 0 表示是否返回轮廓
    extensions:
      params.extensions === undefined ? undefined : params.extensions ? 1 : 0,
  });
}
