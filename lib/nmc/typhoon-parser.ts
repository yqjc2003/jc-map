/**
 * NMC 台风数据解析模块
 *
 * 将中国气象局台风网的 JSONP + 数组格式数据
 * 转换为项目内部使用的 TyphoonRecord 类型。
 *
 * NMC API 数据结构参考:
 * - 列表: { typhoonList: [[id, nameEn, nameZh, number, ..., status], ...] }
 * - 详情: { typhoon: [[id, nameEn, nameZh, number, ..., status, trackPoints[], ...]] }
 * - 路径点: [pointId, timeStr, timestamp, level, lon, lat, pressure, windSpeed, moveDir, moveSpd, windRadius, forecast, nextUpdate]
 */

import type {
  TyphoonRecord,
  TyphoonTrackPoint,
  TyphoonLevel,
} from "@/lib/types";

/** NMC 强度等级代码 -> 项目内部等级 */
const LEVEL_MAP: Record<string, TyphoonLevel> = {
  TD: "tropical_depression",
  TS: "tropical_storm",
  STS: "severe_tropical_storm",
  TY: "typhoon",
  STY: "severe_typhoon",
  SuperTY: "super_typhoon",
};

/**
 * 从 JSONP 响应中提取 JSON 并解析
 *
 * NMC 返回两种 JSONP 格式:
 *   list 端点:  typhoon_jsons_list_2025(({"typhoonList":[...]}))    — 双括号 ((...))
 *   view 端点:  typhoon_jsons_view_123({"typhoon":[...]})           — 单括号 (...)
 *
 * 策略: 找到第一个 "(" 后的 "{" 起始位置，匹配到最后一个 "}" 结束位置。
 */
export function parseJsonpResponse<T = unknown>(text: string): T {
  // 优先尝试双括号格式 ((...))
  const doubleStart = text.indexOf("((");
  const doubleEnd = text.lastIndexOf("))");

  if (doubleStart !== -1 && doubleEnd !== -1 && doubleEnd > doubleStart) {
    const jsonStr = text.substring(doubleStart + 2, doubleEnd);
    return JSON.parse(jsonStr) as T;
  }

  // 回退到单括号格式 (...)
  const braceStart = text.indexOf("{");
  const braceEnd = text.lastIndexOf("}");

  if (braceStart !== -1 && braceEnd !== -1 && braceEnd > braceStart) {
    const jsonStr = text.substring(braceStart, braceEnd + 1);
    return JSON.parse(jsonStr) as T;
  }

  // 可能已经是纯 JSON，尝试直接解析
  return JSON.parse(text) as T;
}

// ============================================================
//  列表数据解析
// ============================================================

/** NMC 列表项原始数组格式 */
type NmcListEntry = [
  id: number,
  nameEn: string,
  nameZh: string,
  number: string,
  numberAlt: string,
  ...rest: unknown[]
];

interface NmcListResponse {
  typhoonList: NmcListEntry[];
}

/** 解析后的台风列表项 */
export interface TyphoonListItem {
  /** NMC 内部 ID */
  id: string;
  /** 台风编号（如 "2613"） */
  number: string;
  /** 中文名 */
  nameZh: string;
  /** 英文名 */
  nameEn: string;
  /** 是否活跃 */
  active: boolean;
}

/**
 * 解析 NMC 台风列表响应
 */
export function parseTyphoonList(text: string): TyphoonListItem[] {
  const data = parseJsonpResponse<NmcListResponse>(text);
  if (!data.typhoonList) return [];

  return data.typhoonList.map((entry) => {
    // 状态字段位置: 列表项 [7] 为状态 "start"/"stop"
    const status = (entry[7] as string) ?? "stop";

    return {
      id: String(entry[0]),
      number: String(entry[3] ?? ""),
      nameZh: (entry[2] as string) ?? "",
      nameEn: (entry[1] as string) ?? "",
      active: status === "start",
    };
  });
}

// ============================================================
//  详情数据解析
// ============================================================

/** NMC 路径点原始数组格式 */
type NmcTrackPoint = [
  pointId: number,
  timeStr: string,       // "YYYYMMDDHHmm"
  timestamp: number,     // ms
  level: string,         // TD/TS/STS/TY/STY/SuperTY
  lon: number,
  lat: number,
  pressure: number,      // hPa
  windSpeed: number,     // m/s
  moveDir: string | number,
  moveSpd: number,
  windRadius: unknown[],
  forecast: Record<string, unknown>,
  nextUpdate: unknown[]
];

/**
 * NMC 台风详情响应
 *
 * view 端点返回的 typhoon 字段本身就是单个台风的数组（不是嵌套数组）:
 *   [id, nameEn, nameZh, number, numberAlt, code, nameMeaning, status, trackPoints[], ...]
 */
interface NmcDetailResponse {
  typhoon: unknown[];
}

/**
 * 将 NMC 时间字符串 "YYYYMMDDHHmm" 转为 ISO 8601
 */
function parseNmcTime(timeStr: string, timestamp?: number): string {
  if (timestamp && timestamp > 0) {
    return new Date(timestamp).toISOString();
  }
  // 手动解析 YYYYMMDDHHmm
  const y = timeStr.substring(0, 4);
  const mo = timeStr.substring(4, 6);
  const d = timeStr.substring(6, 8);
  const h = timeStr.substring(8, 10);
  const mi = timeStr.substring(10, 12);
  return `${y}-${mo}-${d}T${h}:${mi}:00+08:00`;
}

/**
 * 解析 NMC 单个台风详情响应，转换为 TyphoonRecord
 *
 * NMC view 端点 JSON 结构:
 *   { "typhoon": [id, nameEn, nameZh, number, ..., status, trackPoints[], ...] }
 */
export function parseTyphoonDetail(text: string): TyphoonRecord | null {
  const data = parseJsonpResponse<NmcDetailResponse>(text);
  if (!data.typhoon || !Array.isArray(data.typhoon) || data.typhoon.length === 0) {
    return null;
  }

  // typhoon 本身就是单台风数据数组
  const entry = data.typhoon;

  // 通过索引安全访问 NMC 数组格式
  const id = entry[0] as number;
  const nameEn = (entry[1] as string) ?? "";
  const nameZh = (entry[2] as string) ?? "";
  const number = entry[3] as number;
  const status = (entry[7] as string) ?? "stop";
  const trackRaw = entry[8] as NmcTrackPoint[];

  // 解析路径点
  const track: TyphoonTrackPoint[] = (trackRaw ?? []).map((pt) => {
    const levelCode = (pt[3] as string) ?? "TD";
    return {
      time: parseNmcTime(pt[1] as string, pt[2] as number),
      lat: pt[5] as number,
      lon: pt[4] as number,
      pressure: pt[6] as number,
      windSpeed: pt[7] as number,
      level: LEVEL_MAP[levelCode] ?? "tropical_depression",
    };
  });

  return {
    id: String(number ?? id),
    name: nameZh || "未命名",
    nameEn,
    active: status === "start",
    track,
  };
}
