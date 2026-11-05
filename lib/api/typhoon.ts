/**
 * 台风数据 API
 *
 * 数据源: 中国气象局台风网 (typhoon.nmc.cn)
 * - 免费、无需 API Key
 * - 同时支持实时和历史台风路径数据
 * - 通过 Next.js Route Handler 代理（解决 CORS + 剥离 JSONP）
 *
 * 调用链路:
 *   前端/SSR → /api/typhoon/list → NMC list API
 *   前端/SSR → /api/typhoon/detail?id=xxx → NMC view API
 *
 * 数据流程:
 *   1. 获取台风列表（含每个台风的 NMC 内部 ID 和活跃状态）
 *   2. 对每个台风请求详情（路径轨迹点）
 *   3. 合并为 TyphoonRecord[] 返回
 *
 * SSR 说明:
 *   SSR 预渲染时 fetch 需要绝对 URL，
 *   由调用方（Server Component）通过 baseUrl 参数传入。
 *   客户端调用时不传 baseUrl，使用相对路径即可。
 */

import type { TyphoonRecord, TyphoonQuery } from "@/lib/types";
import type { TyphoonListItem } from "@/lib/nmc/typhoon-parser";

/** 列表代理响应 */
interface ListResponse {
  count: number;
  year: number | string;
  data: TyphoonListItem[];
}

/** fetch 选项 */
interface FetchTyphoonOptions {
  /** SSR 时需传入绝对基址（如 http://localhost:3000），客户端省略 */
  baseUrl?: string;
  /** 指定年份 */
  year?: number;
  /** 仅活跃台风 */
  activeOnly?: boolean;
}

/**
 * 获取台风列表（内部代理）
 */
async function fetchTyphoonList(
  options?: FetchTyphoonOptions
): Promise<TyphoonListItem[]> {
  const { baseUrl = "", year } = options ?? {};
  const params = year ? `?year=${year}` : "";
  const url = `${baseUrl}/api/typhoon/list${params}`;

  const res = await fetch(url, {
    next: { revalidate: 300 }, // 5 分钟缓存
  });

  if (!res.ok) {
    console.error("[typhoon] 获取台风列表失败:", res.status);
    return [];
  }

  const data: ListResponse = await res.json();
  return data.data ?? [];
}

/**
 * 获取单个台风详情（内部代理）
 */
async function fetchTyphoonDetail(
  id: string,
  baseUrl?: string
): Promise<TyphoonRecord | null> {
  const url = `${baseUrl ?? ""}/api/typhoon/detail?id=${id}`;

  const res = await fetch(url, {
    next: { revalidate: 300 },
  });

  if (!res.ok) {
    console.error(`[typhoon] 获取台风 ${id} 详情失败:`, res.status);
    return null;
  }

  return res.json();
}

/**
 * 获取台风数据
 *
 * @param options.baseUrl - SSR 时传入绝对基址（客户端调用省略）
 * @param options.year - 指定年份（不传则获取当前年份）
 * @param options.activeOnly - 仅返回活跃台风
 */
export async function fetchTyphoons(
  options?: FetchTyphoonOptions
): Promise<TyphoonRecord[]> {
  // 兼容旧的 query 参数格式
  const query: TyphoonQuery | undefined = options
    ? {
        year: options.year,
        activeOnly: options.activeOnly,
      }
    : undefined;

  // 1. 获取台风列表
  const list = await fetchTyphoonList(options);

  if (list.length === 0) {
    return [];
  }

  // 2. 过滤活跃台风
  let filtered = list;
  if (query?.activeOnly) {
    filtered = list.filter((t) => t.active);
  }

  // 3. 限制并发数量（避免请求过多详情接口）
  const limit = Math.min(filtered.length, 20);
  const toFetch = filtered.slice(0, limit);

  // 4. 并发获取每个台风的详情
  const results = await Promise.allSettled(
    toFetch.map((item) => fetchTyphoonDetail(item.id, options?.baseUrl))
  );

  // 5. 过滤成功结果
  const records: TyphoonRecord[] = [];
  for (const r of results) {
    if (r.status === "fulfilled" && r.value) {
      records.push(r.value);
    }
  }

  // 6. 按 active 优先排序，再按编号降序
  records.sort((a, b) => {
    if (a.active !== b.active) return a.active ? -1 : 1;
    return b.id.localeCompare(a.id);
  });

  return records;
}
