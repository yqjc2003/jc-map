/**
 * 台风数据类型
 *
 * 供 NMC 解析器、MapLibre 图层与面板共用。
 */

/** 台风强度等级（中国气象局标准） */
export type TyphoonLevel =
  | "tropical_depression" // 热带低压 < 17.2 m/s
  | "tropical_storm" // 热带风暴 17.2–24.4
  | "severe_tropical_storm" // 强热带风暴 24.5–32.6
  | "typhoon" // 台风 32.7–41.4
  | "severe_typhoon" // 强台风 41.5–50.9
  | "super_typhoon"; // 超强台风 ≥ 51.0

/** 台风路径上的单个观测点 */
export interface TyphoonTrackPoint {
  /** 时间 ISO 8601 */
  time: string;
  /** 纬度 */
  lat: number;
  /** 经度 */
  lon: number;
  /** 中心最低气压 hPa */
  pressure: number;
  /** 近中心最大风速 m/s */
  windSpeed: number;
  /** 强度等级 */
  level: TyphoonLevel;
}

/** 单个台风 */
export interface TyphoonRecord {
  /** NMC 内部 ID */
  id: string;
  /** 台风编号（如 "2613"） */
  number?: string;
  /** 中文名 */
  name: string;
  /** 英文名 */
  nameEn?: string;
  /** 是否仍在活动 */
  active: boolean;
  /** 路径点 */
  track: TyphoonTrackPoint[];
}

/** 各强度等级的中文标签与配色 */
export const LEVEL_INFO: Record<
  TyphoonLevel,
  { label: string; color: string; short: string }
> = {
  tropical_depression: { label: "热带低压", color: "#4ade80", short: "TD" },
  tropical_storm: { label: "热带风暴", color: "#a3e635", short: "TS" },
  severe_tropical_storm: { label: "强热带风暴", color: "#fde047", short: "STS" },
  typhoon: { label: "台风", color: "#fb923c", short: "TY" },
  severe_typhoon: { label: "强台风", color: "#f87171", short: "STY" },
  super_typhoon: { label: "超强台风", color: "#e879f9", short: "SuperTY" },
};

/** 列表项 */
export interface TyphoonListItem {
  /** NMC 内部 ID */
  id: string;
  /** 台风编号 */
  number: string;
  /** 中文名 */
  nameZh: string;
  /** 英文名 */
  nameEn: string;
  /** 是否活跃 */
  active: boolean;
}
