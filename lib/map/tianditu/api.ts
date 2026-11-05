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
  DrivePostStr,
  DriveResult,
  GeoCodingResult,
  ReverseGeoCodingResult,
  SearchPostStr,
  SearchResult,
  StaticImageParams,
  TransitPostStr,
  TransitResult,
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
    "域名不匹配：请到天地图 API 控制台把当前域名（含 localhost 与 Vercel 域名）加入该 token 的域名白名单",
  301012: "Key 权限类型为浏览器端，请使用浏览器访问",
  300000: "天地图服务异常，请稍后再试",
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
  params: Record<string, string | number | undefined>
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

  try {
    const response = await fetch(url.toString(), {
      headers: { Accept: "application/json, text/xml, */*" },
    });
    text = await response.text();
    try {
      payload = JSON.parse(text) as TiandituErrorBody;
    } catch {
      payload = null;
    }

    if (!response.ok) {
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
    throw new TiandituError(
      err instanceof Error ? err.message : "天地图网络请求失败",
    );
  }

  // 业务错误：HTTP 200 但响应体带错误码
  if (payload && typeof payload.code === "number" && payload.code >= 300000) {
    throw new TiandituError(
      ERROR_HINTS[payload.code] ?? payload.resolve ?? payload.msg ?? "天地图服务返回错误",
      payload.code
    );
  }

  return text;
}

/** 发起一次天地图请求并按 JSON 解析 */
async function request<T>(
  path: string,
  params: Record<string, string | number | undefined>
): Promise<T> {
  const text = await requestText(path, params);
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
export function searchPlaces(params: SearchPostStr): Promise<SearchResult> {
  return request<SearchResult>("/v2/search", {
    type: "query",
    postStr: JSON.stringify(params),
  });
}

/* ============================================================
 *  地理编码 / 逆地理编码
 * ============================================================ */

/** 正向地理编码：地址 → 坐标 */
export function geocode(keyWord: string): Promise<GeoCodingResult> {
  return request<GeoCodingResult>("/geocoder", {
    ds: JSON.stringify({ keyWord }),
  });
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

/* ============================================================
 *  驾车 / 公交
 * ============================================================ */

/**
 * 驾车路线规划
 *
 * 注意：天地图驾车规划返回的是 **XML**（不是其它接口通用的 JSON），
 * 见 doc/天地图-api.md 第 6 节。这里统一解析成 DriveResult 结构。
 */
export async function planDriving(params: DrivePostStr): Promise<DriveResult> {
  const text = await requestText("/drive", {
    type: "search",
    postStr: JSON.stringify(params),
  });

  const trimmed = text.trim();

  // 少数情况下会返回 JSON，兼容处理
  if (trimmed.startsWith("{")) {
    try {
      return JSON.parse(trimmed) as DriveResult;
    } catch {
      // 落到 XML 解析
    }
  }

  return parseDriveXml(trimmed);
}

/** 取出 XML 元素文本 */
function xmlTagText(xml: string, tag: string): string | undefined {
  const match = new RegExp(`<${tag}\\b[^>]*>([\\s\\S]*?)<\\/${tag}>`, "i").exec(xml);
  return match ? match[1].trim() : undefined;
}

/** 取出 XML 属性值 */
function xmlAttr(xml: string, name: string): string | undefined {
  const match = new RegExp(`\\b${name}\\s*=\\s*["']([^"']*)["']`, "i").exec(xml);
  return match ? match[1] : undefined;
}

/**
 * 解析驾车规划返回的 XML
 *
 * 结构大致如下（字段可能随版本略有差异，这里做容错处理）：
 * ```xml
 * <result orig='..' mid='..' dest='..'>
 *   <parameters>...</parameters>
 *   <routes>
 *     <route>
 *       <distance>1234</distance>
 *       <time>300</time>
 *       <points>116.35,39.92;116.36,39.91</points>
 *     </route>
 *   </routes>
 * </result>
 * ```
 */
export function parseDriveXml(xml: string): DriveResult {
  const routeBlocks = xml.match(/<route\b[\s\S]*?<\/route>/gi) ?? [];
  const blocks = routeBlocks.length > 0 ? routeBlocks : [xml];

  const routes: NonNullable<DriveResult["routes"]> = [];

  for (const block of blocks) {
    const pointsText = xmlTagText(block, "points") ?? xmlAttr(block, "points");
    if (!pointsText) continue;

    const distanceRaw = xmlTagText(block, "distance") ?? xmlAttr(block, "distance");
    const timeRaw = xmlTagText(block, "time") ?? xmlAttr(block, "time");

    const distance = distanceRaw ? Number(distanceRaw) : NaN;
    const time = timeRaw ? Number(timeRaw) : NaN;

    routes.push({
      points: pointsText,
      distance: Number.isFinite(distance) ? distance : undefined,
      time: Number.isFinite(time) ? time : undefined,
    });
  }

  const first = routes[0];
  return {
    resultCode: routes.length > 0 ? 0 : 1,
    distance: first?.distance,
    time: first?.time,
    points: first?.points,
    routes,
  };
}

/** 公交路线规划 */
export function planTransit(params: TransitPostStr): Promise<TransitResult> {
  return request<TransitResult>("/transit", {
    type: "busline",
    postStr: JSON.stringify(params),
  });
}

/* ============================================================
 *  静态地图
 * ============================================================ */

/**
 * 构造静态地图 URL
 *
 * 该接口直接返回 PNG 图片本体，可作为 <img src> 使用。
 */
export function staticImageUrl(params: StaticImageParams = {}): string {
  const url = new URL("/staticimage", TIANDITU_API_BASE);
  url.searchParams.set("tk", TIANDITU_KEY);
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined) url.searchParams.set(key, String(value));
  }
  return url.toString();
}

/* ============================================================
 *  坐标解析辅助
 * ============================================================ */

/**
 * 解析坐标串
 *
 * 兼容多种分隔写法：
 * - "lng,lat;lng,lat"（驾车规划 XML 的 points）
 * - "lng lat lng lat"（公交规划各段的 linePoint）
 */
export function parseCoordinateString(text?: string): [number, number][] {
  if (!text) return [];

  const tokens = text
    .split(/[;,\s]+/)
    .filter((token) => token.length > 0)
    .map(Number);

  const points: [number, number][] = [];
  for (let i = 0; i + 1 < tokens.length; i += 2) {
    const lon = tokens[i];
    const lat = tokens[i + 1];
    if (Number.isFinite(lon) && Number.isFinite(lat)) {
      points.push([lon, lat]);
    }
  }

  return points;
}

/**
 * 解析 "lng lat lng lat"（空格分隔）形式的坐标串
 */
export function parseSpaceCoordinateString(
  text?: string
): [number, number][] {
  if (!text) return [];
  const nums = text
    .trim()
    .split(/\s+/)
    .map(Number)
    .filter((n) => Number.isFinite(n));
  const points: [number, number][] = [];
  for (let i = 0; i + 1 < nums.length; i += 2) {
    points.push([nums[i], nums[i + 1]]);
  }
  return points;
}

/**
 * 从驾车响应中提取路线坐标
 *
 * 天地图未公开完整响应结构，因此按常见字段名依次尝试，
 * 找不到时再对整个响应做一次坐标串扫描。
 */
export function extractDrivingPath(result: DriveResult): {
  points: [number, number][];
  distance?: number;
  time?: number;
} {
  const routes = result.routes ?? [];
  for (const route of routes) {
    const points = parseCoordinateString(route.points);
    if (points.length > 1) {
      return { points, distance: route.distance, time: route.time };
    }
  }

  // 兜底：在顶层找坐标串
  const direct = parseCoordinateString(
    typeof result.points === "string" ? result.points : undefined
  );
  if (direct.length > 1) {
    return { points: direct, distance: result.distance, time: result.time };
  }

  // 最后兜底：递归扫描任意长字符串
  // （要求至少 4 个点，避免把返回体里的其它数字误当成坐标）
  const scanned = findCoordinateString(result);
  if (scanned.length >= 4) {
    return { points: scanned, distance: result.distance, time: result.time };
  }

  return { points: [], distance: result.distance, time: result.time };
}

/** 在任意对象里递归寻找形如 "lng,lat;lng,lat" 的长坐标串 */
function findCoordinateString(value: unknown): [number, number][] {
  if (typeof value === "string") {
    const points = parseCoordinateString(value);
    if (points.length > 1) return points;
  } else if (Array.isArray(value)) {
    for (const item of value) {
      const found = findCoordinateString(item);
      if (found.length > 1) return found;
    }
  } else if (value && typeof value === "object") {
    for (const item of Object.values(value)) {
      const found = findCoordinateString(item);
      if (found.length > 1) return found;
    }
  }
  return [];
}

/**
 * 从公交响应中提取线路
 */
export function extractTransitLines(result: TransitResult): {
  name: string;
  points: [number, number][];
  distance: number;
}[] {
  const lines: {
    name: string;
    points: [number, number][];
    distance: number;
  }[] = [];

  for (const group of result.results ?? []) {
    for (const line of group.lines ?? []) {
      const points: [number, number][] = [];
      let distance = 0;
      for (const segment of line.segments ?? []) {
        points.push(...parseSpaceCoordinateString(segment.segmentLine?.linePoint));
        distance += segment.segmentLine?.segmentDistance ?? 0;
      }
      if (points.length > 1) {
        lines.push({ name: line.lineName ?? "公交线路", points, distance });
      }
    }
  }

  return lines;
}
