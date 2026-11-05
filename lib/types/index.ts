/**
 * 全局类型定义
 * 覆盖温度、台风、地震三大数据领域
 */

// ============================================================
//  通用
// ============================================================

/** 中国地理范围（用于数据查询过滤） */
export const CHINA_BOUNDS = {
  minLon: 73,
  maxLon: 135,
  minLat: 18,
  maxLat: 53,
} as const;

/** 图层类型枚举 */
export type LayerType = "temperature" | "typhoon" | "earthquake";

/** 图层开关配置 */
export interface LayerState {
  type: LayerType;
  enabled: boolean;
  label: string;
}

// ============================================================
//  温度数据
// ============================================================

/** 温度观测点 */
export interface TemperaturePoint {
  /** 站点/城市标识 */
  id: string;
  /** 站点/城市名称 */
  name: string;
  /** 纬度 */
  lat: number;
  /** 经度 */
  lon: number;
  /** 温度（摄氏度） */
  temperature: number;
  /** 观测时间 ISO 8601 */
  time: string;
}

/** 温度数据查询参数 */
export interface TemperatureQuery {
  /** 起始日期 YYYY-MM-DD */
  startDate?: string;
  /** 结束日期 YYYY-MM-DD */
  endDate?: string;
  /** 历史模式 vs 实时模式 */
  mode?: "realtime" | "history";
}

// ============================================================
//  台风数据
// ============================================================

/** 台风强度等级（中国气象局标准） */
export type TyphoonLevel =
  | "tropical_depression"   // 热带低压 < 17.2 m/s
  | "tropical_storm"        // 热带风暴 17.2–24.4
  | "severe_tropical_storm" // 强热带风暴 24.5–32.6
  | "typhoon"              // 台风 32.7–41.4
  | "severe_typhoon"       // 强台风 41.5–50.9
  | "super_typhoon";       // 超强台风 ≥ 51.0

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
  /** 最大风速 m/s */
  windSpeed: number;
  /** 强度等级 */
  level: TyphoonLevel;
}

/** 台风记录 */
export interface TyphoonRecord {
  /** 台风编号（如 "202408"） */
  id: string;
  /** 中文名 */
  name: string;
  /** 英文名 */
  nameEn: string;
  /** 是否活跃中 */
  active: boolean;
  /** 路径轨迹点 */
  track: TyphoonTrackPoint[];
}

/** 台风数据查询参数 */
export interface TyphoonQuery {
  /** 年份 */
  year?: number;
  /** 仅活跃台风 */
  activeOnly?: boolean;
}

// ============================================================
//  地震数据
// ============================================================

/** 地震记录 */
export interface EarthquakeRecord {
  /** 事件 ID */
  id: string;
  /** 震级 */
  magnitude: number;
  /** 震源深度 km */
  depth: number;
  /** 纬度 */
  lat: number;
  /** 经度 */
  lon: number;
  /** 位置描述 */
  place: string;
  /** 发震时间 ISO 8601 */
  time: string;
}

/** 地震数据查询参数 */
export interface EarthquakeQuery {
  /** 起始时间 YYYY-MM-DD */
  startDate?: string;
  /** 结束时间 YYYY-MM-DD */
  endDate?: string;
  /** 最小震级 */
  minMagnitude?: number;
  /** 区域范围 */
  bounds?: typeof CHINA_BOUNDS;
}
