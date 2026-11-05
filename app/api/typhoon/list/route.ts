/**
 * 台风列表代理路由
 *
 * GET /api/typhoon/list?year=2025
 *   - 不传 year: 获取当前活跃台风列表
 *   - 传 year:    获取指定年份历史台风列表
 *
 * 代理中国气象局台风网 API，剥离 JSONP 包裹后返回纯 JSON。
 */

import { NextRequest, NextResponse } from "next/server";
import { buildListUrl, NMC_HEADERS, NMC_TIMEOUT_MS } from "@/lib/nmc/nmc-config";
import { parseTyphoonList } from "@/lib/nmc/typhoon-parser";

export const dynamic = "force-dynamic";
export const revalidate = 300; // 5 分钟缓存

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const yearParam = searchParams.get("year");
  const year = yearParam ? parseInt(yearParam, 10) : undefined;

  if (yearParam && (isNaN(year!) || year! < 1949 || year! > 2100)) {
    return NextResponse.json(
      { error: "无效的年份参数" },
      { status: 400 }
    );
  }

  const url = buildListUrl(year);

  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), NMC_TIMEOUT_MS);

    const res = await fetch(url, {
      headers: NMC_HEADERS,
      signal: controller.signal,
    });

    clearTimeout(timeout);

    if (!res.ok) {
      return NextResponse.json(
        { error: `NMC API 返回 ${res.status}` },
        { status: res.status }
      );
    }

    const text = await res.text();
    const list = parseTyphoonList(text);

    return NextResponse.json({
      count: list.length,
      year: year ?? "current",
      data: list,
    });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "未知错误";
    console.error("[api/typhoon/list] 获取台风列表失败:", message);

    return NextResponse.json(
      { error: `获取台风列表失败: ${message}` },
      { status: 502 }
    );
  }
}
