"use client";

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { IconLoader2 } from "@/lib/icons";
import { useMap } from "./map-context";
import { fitMapBounds } from "./camera";
import { PanelFrame } from "./panel-frame";

export type FeedProps = { onClose: () => void; variant: "sheet" | "card" };

export const localTime = (time: number, date = false) =>
  time > 0 && Number.isFinite(time) ? new Date(time).toLocaleString("zh-CN", {
    timeZone: "Asia/Shanghai", hourCycle: "h23", hour: "2-digit", minute: "2-digit",
    ...(date ? { month: "2-digit", day: "2-digit" } : {}),
  }) : "时间未知";

export function useFeed<T>(url: string | (() => string) | null, interval = 0) {
  const [data, setData] = useState<T>();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [cleared, setCleared] = useState(false);
  const request = useRef<AbortController>();

  const refresh = useCallback(async () => {
    if (!url) return;
    request.current?.abort();
    const controller = new AbortController();
    request.current = controller;
    setCleared(false);
    setLoading(true);
    setError("");
    try {
      const res = await fetch(typeof url === "function" ? url() : url, { signal: controller.signal });
      const payload = await res.json();
      if (controller.signal.aborted) return;
      if (!res.ok) {
        setError(payload.error || "请求失败，请稍后刷新。");
        return;
      }
      setData(payload);
    } catch {
      if (!controller.signal.aborted) setError("无法获取数据，请检查网络后刷新。");
    } finally {
      if (!controller.signal.aborted) setLoading(false);
    }
  }, [url]);

  const clear = useCallback(() => {
    request.current?.abort();
    setCleared(true);
    setData(undefined);
    setLoading(false);
    setError("");
  }, []);

  useEffect(() => {
    clear();
    void refresh();
    return () => request.current?.abort();
  }, [clear, refresh]);

  useEffect(() => {
    if (!interval || cleared || !url) return;
    const check = () => { if (!document.hidden) void refresh(); };
    const timer = window.setInterval(check, interval);
    document.addEventListener("visibilitychange", check);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", check);
    };
  }, [interval, cleared, url, refresh]);

  return { data, loading, error, cleared, refresh, clear };
}

export function FeedPanel({ feed, children, title, meta, ...props }: FeedProps & {
  title: string; meta: string; children: ReactNode; feed: ReturnType<typeof useFeed<unknown>>;
}) {
  return (
    <PanelFrame {...props} title={title} meta={meta} onRefresh={feed.refresh}
      refreshing={feed.loading} onClear={feed.clear} clearDisabled={feed.cleared}
      clearLabel="清除图层和结果" refreshLabel="刷新数据">
      {feed.loading && <p className="busy" role="status"><IconLoader2 />正在获取数据…</p>}
      {feed.error && <p className="err" role="alert">{feed.error}{feed.data ? " 当前仍显示上次结果。" : ""}</p>}
      {feed.cleared && <p className="empty" role="status">已清除，点击刷新重新加载。</p>}
      {children}
    </PanelFrame>
  );
}

export function OverviewButton({ global = false }: { global?: boolean }) {
  const { map } = useMap();
  return <button type="button" className="feed-overview" disabled={!map}
    onClick={() => map && fitMapBounds(map, global ? [[-179, -64], [179, 75]] : [[73, 18], [135, 54]])}>
    {global ? "查看全球" : "查看全国"}
  </button>;
}

export function SwitchRow({ label, value, onChange }: {
  label: string; value: boolean; onChange: (next: boolean) => void;
}) {
  return <div className="switchrow"><span>{label}</span>
    <button className="tgl" type="button" aria-label={label} aria-pressed={value}
      onClick={() => onChange(!value)} />
  </div>;
}

export function Results<T>({ items, render, empty, limit = 40 }: {
  items: T[]; render: (item: T) => ReactNode; empty: string; limit?: number;
}) {
  const [count, setCount] = useState(limit);
  if (!items.length) return <p className="empty" role="status">{empty}</p>;
  return <>
    <ul className="list">{items.slice(0, count).map(render)}</ul>
    {count < items.length && <button className="btn" onClick={() => setCount(c => c + limit)}>
      显示更多（剩余 {items.length - count} 条）
    </button>}
  </>;
}
