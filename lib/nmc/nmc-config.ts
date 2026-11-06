/**
 * NMC 台风网 API 常量与配置
 *
 * 数据源: 中国气象局台风网 (typhoon.nmc.cn)
 * - 免费、无需 API Key
 * - 同时支持实时和历史台风数据
 * - 响应格式为 JSONP（需服务端代理剥离）
 */

/** NMC 台风 API 基址 */
export const NMC_BASE_URL = "https://typhoon.nmc.cn/weatherservice/typhoon/jsons";

/** 请求超时（毫秒） */
export const NMC_TIMEOUT_MS = 10_000;

/** 通用请求头（模拟浏览器，避免被拦截） */
export const NMC_HEADERS: Record<string, string> = {
  Accept: "*/*",
  Referer: "https://typhoon.nmc.cn/",
  "User-Agent":
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36",
};

/**
 * 构建台风列表请求 URL
 * @param year 年份，不传则获取当前年份（list_default）
 */
export function buildListUrl(year?: number): string {
  if (year) {
    return `${NMC_BASE_URL}/list_${year}`;
  }
  return `${NMC_BASE_URL}/list_default`;
}

/**
 * 构建单个台风详情请求 URL
 * @param id NMC 内部台风 ID
 */
export function buildDetailUrl(id: string): string {
  return `${NMC_BASE_URL}/view_${id}`;
}

/**
 * 获取最新有数据的年份
 */
export function buildMaxYearUrl(): string {
  return `${NMC_BASE_URL}/maxYear`;
}
