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
  DriveSegment,
  DriveStep,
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
  options: { timeoutMs?: number } = {}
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
      signal: controller.signal,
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
  options: { timeoutMs?: number } = {}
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
export function searchPlaces(params: SearchPostStr): Promise<SearchResult> {
  return request<SearchResult>("/v2/search", {
    type: "query",
    postStr: JSON.stringify(params),
  });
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
  return Array.isArray(area) ? area : [area];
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

/** 取出 XML 块的直接子节点文本（用于 <item> 这类容器） */
function xmlItemBlocks(block: string): string[] {
  return block.match(/<item\b[^>]*>[\s\S]*?<\/item>/gi) ?? [];
}

/** 取出 XML 块本身（不含子节点内容） */
function xmlBlock(xml: string, tag: string): string | undefined {
  const match = new RegExp(`<${tag}\\b[^>]*>([\\s\\S]*?)<\\/${tag}>`, "i").exec(xml);
  return match ? match[1] : undefined;
}

/**
 * 解析驾车规划返回的 XML
 *
 * 实测结构（天地图 /drive?type=search）：
 * ```xml
 * <result orig='116.35,39.92' mid='' dest='116.39,39.90'>
 *   <parameters>…</parameters>
 *   <routes count='11' time='0.0'>
 *     <item id='0'>
 *       <strguide>从阜成门内大街向西出发,…</strguide>
 *       <signage/><streetName>阜成门内大街</streetName>
 *       <nextStreetName/><tollStatus>0</tollStatus>
 *       <turnlatlon>116.35506,39.92249</turnlatlon>
 *     </item>
 *   </routes>
 *   <simple>
 *     <item id='0'>
 *       <streetNames/><lastStreetName/><linkStreetName/>
 *       <streetLatLon>116.35506,39.92249;…</streetLatLon>
 *       <streetDistance>31.0</streetDistance><segmentNumber>0</segmentNumber>
 *     </item>
 *   </simple>
 *   <distance>7.5</distance>          ← 公里
 *   <duration>542.0</duration>        ← 秒
 *   <routelatlon>116.35506,39.92277;…</routelatlon>
 *   <mapinfo><center/><scale/></mapinfo>
 * </result>
 * ```
 *
 * 单位是容易踩的坑：`<distance>` 是**公里**，`<duration>` 是**秒**，
 * 而 `<simple>` 里每个路段的 `<streetDistance>` 是**米**。
 */
export function parseDriveXml(xml: string): DriveResult {
  const result: DriveResult = {};

  const orig = xmlAttr(xml, "orig");
  const dest = xmlAttr(xml, "dest");
  if (orig) result.orig = orig;
  if (dest) result.dest = dest;

  // 路线主折线
  const points = xmlTagText(xml, "routelatlon");
  if (points) result.points = points;

  // 总里程（公里）与总耗时（秒）
  const distanceRaw = xmlTagText(xml, "distance");
  const distance = distanceRaw ? Number(distanceRaw) : NaN;
  if (Number.isFinite(distance)) result.distance = distance;

  const durationRaw = xmlTagText(xml, "duration");
  const duration = durationRaw ? Number(durationRaw) : NaN;
  if (Number.isFinite(duration)) result.duration = duration;

  // <routes> 下的 item 是转向步骤
  const routesBlock = xmlBlock(xml, "routes");
  if (routesBlock) {
    const steps: DriveStep[] = [];
    for (const item of xmlItemBlocks(routesBlock)) {
      steps.push({
        id: xmlAttr(item, "id"),
        guide: xmlTagText(item, "strguide"),
        streetName: xmlTagText(item, "streetName"),
        nextStreetName: xmlTagText(item, "nextStreetName"),
        signage: xmlTagText(item, "signage"),
        tollStatus: xmlTagText(item, "tollStatus"),
        turnLatLon: xmlTagText(item, "turnlatlon"),
      });
    }
    if (steps.length > 0) result.steps = steps;
  }

  // <simple> 下的 item 是简化路段
  const simpleBlock = xmlBlock(xml, "simple");
  if (simpleBlock) {
    const segments: DriveSegment[] = [];
    for (const item of xmlItemBlocks(simpleBlock)) {
      const streetDistanceRaw = xmlTagText(item, "streetDistance");
      const streetDistance = streetDistanceRaw ? Number(streetDistanceRaw) : NaN;
      const segmentNumberRaw = xmlTagText(item, "segmentNumber");
      const segmentNumber = segmentNumberRaw ? Number(segmentNumberRaw) : NaN;

      segments.push({
        streetNames: xmlTagText(item, "streetNames"),
        streetLatLon: xmlTagText(item, "streetLatLon"),
        distance: Number.isFinite(streetDistance) ? streetDistance : undefined,
        segmentNumber: Number.isFinite(segmentNumber) ? segmentNumber : undefined,
      });
    }
    if (segments.length > 0) result.segments = segments;
  }

  // 有坐标串才算规划成功
  result.resultCode = result.points ? 0 : 1;

  return result;
}

/**
 * 公交路线规划
 *
 * 注意：天地图的公交服务目前很不稳定（实测常年 CloudWAF 504），
 * 所以给一个较短的超时，并把超时 / 504 转成人话提示。
 */
export async function planTransit(
  params: TransitPostStr
): Promise<TransitResult> {
  try {
    return await request<TransitResult>(
      "/transit",
      {
        type: "busline",
        postStr: JSON.stringify(params),
      },
      { timeoutMs: 20_000 }
    );
  } catch (err) {
    if (err instanceof TiandituError && err.message.includes("超时")) {
      throw new TiandituError(
        "天地图公交服务当前不可用（请求超时）。可稍后重试，或改用驾车 / 步行路线规划"
      );
    }
    throw err;
  }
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
 * 从驾车 / 步行响应中提取路线
 *
 * 注意单位：天地图 XML 的 `<distance>` 是**公里**，`<duration>` 是**秒**。
 */
export function extractDrivingPath(result: DriveResult): {
  points: [number, number][];
  /** 总里程（公里） */
  distanceKm?: number;
  /** 总耗时（秒） */
  durationSec?: number;
  /** 转向步骤 */
  steps: DriveStep[];
  /** 简化路段 */
  segments: DriveSegment[];
} {
  let points = parseCoordinateString(result.points);

  // 主折线缺失时，用简化路段的坐标串按顺序拼起来
  if (points.length < 2) {
    const merged: [number, number][] = [];
    for (const segment of result.segments ?? []) {
      merged.push(...parseCoordinateString(segment.streetLatLon));
    }
    points = merged;
  }

  return {
    points,
    distanceKm: result.distance,
    durationSec: result.duration,
    steps: result.steps ?? [],
    segments: result.segments ?? [],
  };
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
