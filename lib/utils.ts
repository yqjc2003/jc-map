/**
 * 通用工具函数
 * 包含颜色映射、日期格式化等辅助方法
 */

// ============================================================
//  颜色映射 — 返回 Cesium.Color.fromCssColorString 兼容的字符串
// ============================================================

/**
 * 温度 -> 颜色
 * -30°C 深蓝 -> 0°C 青色 -> 15°C 绿色 -> 25°C 黄色 -> 40°C+ 红色
 */
export function temperatureToColor(temp: number): string {
  if (temp <= -20) return "#1e3a8a";
  if (temp <= -10) return "#2563eb";
  if (temp <= 0) return "#06b6d4";
  if (temp <= 10) return "#10b981";
  if (temp <= 20) return "#84cc16";
  if (temp <= 28) return "#eab308";
  if (temp <= 35) return "#f97316";
  return "#dc2626";
}

/**
 * 地震震级 -> 颜色
 */
export function magnitudeToColor(mag: number): string {
  if (mag < 3) return "#84cc16";
  if (mag < 5) return "#eab308";
  if (mag < 6) return "#f97316";
  if (mag < 7) return "#ea580c";
  return "#dc2626";
}

/**
 * 地震震源深度 -> 颜色
 */
export function depthToColor(depth: number): string {
  if (depth < 30) return "#dc2626";   // 浅源
  if (depth < 70) return "#f97316";   // 中浅源
  if (depth < 300) return "#eab308";  // 中源
  return "#3b82f6";                   // 深源
}

/**
 * 台风强度等级 -> 颜色
 */
export function typhoonLevelToColor(level: string): string {
  const map: Record<string, string> = {
    tropical_depression: "#64748b",
    tropical_storm: "#06b6d4",
    severe_tropical_storm: "#10b981",
    typhoon: "#eab308",
    severe_typhoon: "#f97316",
    super_typhoon: "#dc2626",
  };
  return map[level] ?? "#8b5cf6";
}

/**
 * 根据风速判定台风等级
 */
export function windSpeedToLevel(windSpeed: number): string {
  if (windSpeed < 17.2) return "tropical_depression";
  if (windSpeed < 24.5) return "tropical_storm";
  if (windSpeed < 32.7) return "severe_tropical_storm";
  if (windSpeed < 41.5) return "typhoon";
  if (windSpeed < 51.0) return "severe_typhoon";
  return "super_typhoon";
}

// ============================================================
//  日期工具
// ============================================================

/** 格式化日期为 YYYY-MM-DD */
export function formatDate(date: Date | string): string {
  const d = typeof date === "string" ? new Date(date) : date;
  return d.toISOString().split("T")[0];
}

/** 获取当前日期 YYYY-MM-DD */
export function today(): string {
  return formatDate(new Date());
}

/** 获取 N 天前的日期 YYYY-MM-DD */
export function daysAgo(n: number): string {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return formatDate(d);
}

/** 格式化日期时间为本地可读格式 */
export function formatDateTime(iso: string): string {
  const d = new Date(iso);
  return d.toLocaleString("zh-CN", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
}

// ============================================================
//  数值工具
// ============================================================

/** 限制数值在范围内 */
export function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

/** 地震震级 -> 像素大小（用于 Cesium 点位） */
export function magnitudeToSize(mag: number): number {
  return clamp(mag * 3, 6, 40);
}

/** 温度 -> 像素大小 */
export function temperatureToSize(temp: number): number {
  return clamp(Math.abs(temp) / 3 + 8, 8, 25);
}
