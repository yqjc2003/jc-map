import { NextResponse } from "next/server";

// 单实例限量缓存。同一个查询并发到达时共享请求；只缓存校验成功的结果。
export function cached<T>(ttl: number, limit = 16, grace = 0) {
  const entries = new Map<string, { value: T; time: number }>();
  const pending = new Map<string, Promise<{ value: T; stale: boolean }>>();
  return async (key: string, load: () => Promise<T>) => {
    const hit = entries.get(key);
    if (hit && Date.now() - hit.time < ttl) return { value: hit.value, stale: false };
    const running = pending.get(key);
    if (running) return running;

    const task = load().then((value) => {
      entries.delete(key);
      entries.set(key, { value, time: Date.now() });
      if (entries.size > limit) entries.delete(entries.keys().next().value!);
      return { value, stale: false };
    }).catch((error) => {
      if (hit && Date.now() - hit.time < ttl + grace) return { value: hit.value, stale: true };
      throw error;
    }).finally(() => pending.delete(key));
    pending.set(key, task);
    return task;
  };
}

export async function upstream(url: string, timeout = 10000) {
  const response = await fetch(url, {
    cache: "no-store",
    signal: AbortSignal.timeout(timeout),
    headers: { Accept: "application/json, image/png, text/html" },
  });
  if (!response.ok) throw new Error("上游响应 " + response.status);
  return response;
}

export function result(data: unknown, seconds: number) {
  return NextResponse.json(data, {
    headers: { "Cache-Control": "public, max-age=0, s-maxage=" + seconds },
  });
}

export function failure(error: string, status = 502) {
  return NextResponse.json({ error }, { status, headers: { "Cache-Control": "no-store" } });
}
