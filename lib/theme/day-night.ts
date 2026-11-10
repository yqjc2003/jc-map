/**
 * 昼夜主题判定（跟随系统本地时间）
 *
 * UI 的白天 / 黑夜模式不看 `prefers-color-scheme`，
 * 而是直接看浏览器所在时区的本地时间：
 * - 白天：06:00 ~ 18:00（不含 18:00）
 * - 黑夜：18:00 ~ 次日 06:00
 *
 * 判定放在纯函数里，客户端组件、SSR 内联脚本共用同一套规则，
 * 不会出现「首屏和运行时判定不一致」的闪烁。
 */

export type ThemeMode = "day" | "night";

/** 白天开始时间（本地小时） */
export const DAY_START_HOUR = 6;

/** 白天结束时间（本地小时，不含该时刻） */
export const DAY_END_HOUR = 18;

/** 各主题的展示元信息 */
export interface ThemeMeta {
  /** 中文名 */
  label: string;
  /** 浏览器地址栏 / 状态栏颜色（theme-color） */
  themeColor: string;
}

/**
 * 主题元信息表
 *
 * 注意：地图底色不在这里 —— 它跟的是**底图**而不是昼夜主题
 * （卫星影像本身是暗的，页面底色也必须跟着暗），
 * 见 lib/map/basemaps.ts 的 BASEMAP_BACKGROUND。
 */
export const THEME_META: Record<ThemeMode, ThemeMeta> = {
  day: {
    label: "白天模式",
    themeColor: "#f8fafc",
  },
  night: {
    label: "黑夜模式",
    themeColor: "#0a0e17",
  },
};

/**
 * 根据本地时间判定当前是白天还是黑夜
 *
 * 用 getHours() 取本地小时，自动跟随系统时区（含夏令时）。
 */
export function resolveTheme(date: Date = new Date()): ThemeMode {
  const hour = date.getHours();
  return hour >= DAY_START_HOUR && hour < DAY_END_HOUR ? "day" : "night";
}

/**
 * 距离下一次昼夜切换还有多少毫秒
 *
 * 依次检查今天 / 明天的 06:00 与 18:00，取第一个晚于当前时刻的点。
 * 返回值上限 1 小时：设备休眠、系统改时间后定时器会漂移，
 * 定时检查能自动纠偏。
 */
export function msUntilNextSwitch(date: Date = new Date()): number {
  const now = date.getTime();
  const candidates: number[] = [];

  for (const dayOffset of [0, 1]) {
    for (const hour of [DAY_START_HOUR, DAY_END_HOUR]) {
      const candidate = new Date(date);
      candidate.setDate(candidate.getDate() + dayOffset);
      candidate.setHours(hour, 0, 0, 0);
      candidates.push(candidate.getTime());
    }
  }

  const next = candidates.find((time) => time > now) ?? now + 60 * 60 * 1000;
  return Math.min(next - now, 60 * 60 * 1000);
}
