/**
 * wttr.in 代理路由
 *
 * GET /api/wttr?city=阳泉市
 *
 * 为什么需要代理（而不是浏览器直连）：
 *
 * wttr.in 虽然返回 `Access-Control-Allow-Origin: *`，跨域本身是允许的，
 * 但它的响应头带 `Transfer-Encoding: chunked` —— 这个头在 HTTP/2 里是**非法**的
 * （HTTP/2 禁止 Transfer-Encoding）。浏览器默认用 HTTP/2 访问 https，
 * 于是连接会被 wttr.in 直接掐掉：
 *
 *     net::ERR_CONNECTION_CLOSED
 *
 * 实测同一台机器上 curl（走 HTTP/1.1）正常返回 200，
 * Chrome 走 HTTP/2 则连接被关闭。
 *
 * 服务端 Node 的 fetch（undici）默认走 HTTP/1.1，所以在这里代理一次，
 * 浏览器只跟同源的 /api/wttr 说话，问题就绕开了。
 */

import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";
export const revalidate = 60; // 1 分钟缓存

/** wttr.in 上游地址 */
const WTTR_BASE = "https://wttr.in";

/** 上游超时（毫秒） */
const UPSTREAM_TIMEOUT_MS = 12_000;

/**
 * 尝试次数
 *
 * wttr.in 的上游 opencage 偶尔会返回 500
 * （`upstream error: opencage: invalid response`），实测失败率不低，
 * 所以失败时重试一次。
 */
const MAX_ATTEMPTS = 2;

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const city = searchParams.get("city")?.trim();

  if (!city) {
    return NextResponse.json({ error: "缺少参数：city" }, { status: 400 });
  }

  if (city.length > 100) {
    return NextResponse.json({ error: "city 参数过长" }, { status: 400 });
  }

  const url = `${WTTR_BASE}/${encodeURIComponent(city)}?format=j1`;

  let lastError = "";

  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), UPSTREAM_TIMEOUT_MS);

    try {
      const res = await fetch(url, {
        headers: { Accept: "application/json" },
        signal: controller.signal,
      });

      clearTimeout(timeout);

      if (res.ok) {
        const text = await res.text();
        return new NextResponse(text, {
          status: 200,
          headers: {
            "Content-Type": "application/json; charset=utf-8",
            "Cache-Control": "public, max-age=60",
          },
        });
      }

      lastError = `wttr.in 返回 ${res.status}`;
      // 4xx 是请求本身的问题，重试也没用
      if (res.status < 500) break;
    } catch (err) {
      clearTimeout(timeout);
      lastError = err instanceof Error ? err.message : "未知错误";
    }

    if (attempt < MAX_ATTEMPTS) {
      await new Promise((resolve) => setTimeout(resolve, 400));
    }
  }

  console.error("[api/wttr] 获取天气失败:", lastError);
  return NextResponse.json(
    { error: `获取天气失败: ${lastError}` },
    { status: 502 }
  );
}
