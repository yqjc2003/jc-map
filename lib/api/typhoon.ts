/**
 * 台风数据 API（客户端）
 *
 * 数据源: 中国气象局台风网 (typhoon.nmc.cn)
 * - 免费、无需 API Key
 * - 通过 Next.js Route Handler 代理（解决 CORS + 剥离 JSONP）
 *
 * 调用链路:
 *   前端 → /api/typhoon/list → NMC list API
 *   前端 → /api/typhoon/detail?id=xxx → NMC view API
 */

import type { TyphoonRecord, TyphoonListItem } from "@/lib/nmc/types";

/** 列表代理响应 */
interface ListResponse {
  count: number;
  year: number | string;
  data: TyphoonListItem[];
}

/** fetch 选项 */
interface FetchTyphoonOptions {
  /** 指定年份 */
  year?: number;
  /** 仅活跃台风 */
  activeOnly?: boolean;
}

/** 获取台风列表（不含路径） */
export async function fetchTyphoonList(
  options?: FetchTyphoonOptions
): Promise<TyphoonListItem[]> {
  const params = options?.year ? `?year=${options.year}` : "";

  const res = await fetch(`/api/typhoon/list${params}`);
  if (!res.ok) throw new Error("台风列表获取失败，请稍后刷新。");
  const data = (await res.json()) as ListResponse;
  if (!Array.isArray(data.data)) throw new Error("台风列表格式异常，请稍后刷新。");
  return data.data;
}

/** 获取单个台风详情（含路径） */
export async function fetchTyphoonDetail(
  id: string
): Promise<TyphoonRecord | null> {
  try {
    const res = await fetch(`/api/typhoon/detail?id=${encodeURIComponent(id)}`);
    if (!res.ok) {
      console.error(`[typhoon] 获取台风 ${id} 详情失败:`, res.status);
      return null;
    }
    return (await res.json()) as TyphoonRecord;
  } catch (err) {
    console.error(`[typhoon] 获取台风 ${id} 详情异常:`, err);
    return null;
  }
}

/**
 * 获取台风数据（含路径）
 *
 * 活跃台风排在前面，再按编号降序。
 */
export async function fetchTyphoons(
  options?: FetchTyphoonOptions
): Promise<TyphoonRecord[]> {
  const list = await fetchTyphoonList(options);
  if (list.length === 0) return [];

  const filtered = options?.activeOnly
    ? list.filter((t) => t.active)
    : list;

  // 限制并发数量（避免请求过多详情接口）
  const toFetch = filtered.slice(0, 20);

  const results = await Promise.allSettled(
    toFetch.map((item) => fetchTyphoonDetail(item.id))
  );

  const records: TyphoonRecord[] = [];
  for (const r of results) {
    if (r.status === "fulfilled" && r.value) {
      records.push(r.value);
    }
  }

  if (toFetch.length && !records.length) {
    throw new Error("台风路径加载失败，请稍后刷新。");
  }

  records.sort((a, b) => {
    // 活跃台风排最前
    if (a.active !== b.active) return a.active ? -1 : 1;
    // 其次按路径末点时间倒序（最近的影响系统在前）
    const aTime = lastTrackTime(a);
    const bTime = lastTrackTime(b);
    if (aTime !== bTime) return bTime - aTime;
    return b.id.localeCompare(a.id);
  });

  return records;
}

/** 取路径最后一个点的时间戳（毫秒），没有路径时返回 0 */
function lastTrackTime(record: TyphoonRecord): number {
  const last = record.track[record.track.length - 1];
  if (!last) return 0;
  const t = new Date(last.time).getTime();
  return Number.isNaN(t) ? 0 : t;
}
