/**
 * 台风详情代理路由
 *
 * GET /api/typhoon/detail?id=3289093
 *
 * 代理中国气象局台风网单台风详情 API，
 * 剥离 JSONP 包裹后返回转换后的 TyphoonRecord。
 */

import { NextRequest, NextResponse } from "next/server";
import { buildDetailUrl, NMC_HEADERS, NMC_TIMEOUT_MS } from "@/lib/nmc/nmc-config";
import { parseTyphoonDetail } from "@/lib/nmc/typhoon-parser";

export const dynamic = "force-dynamic";
export const revalidate = 300; // 5 分钟缓存

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const id = searchParams.get("id");

  if (!id) {
    return NextResponse.json(
      { error: "缺少 id 参数" },
      { status: 400 }
    );
  }

  const url = buildDetailUrl(id);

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
    const record = parseTyphoonDetail(text);

    if (!record) {
      return NextResponse.json(
        { error: "未能解析台风数据" },
        { status: 404 }
      );
    }

    return NextResponse.json(record);
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "未知错误";
    console.error("[api/typhoon/detail] 获取台风详情失败:", message);

    return NextResponse.json(
      { error: `获取台风详情失败: ${message}` },
      { status: 502 }
    );
  }
}
