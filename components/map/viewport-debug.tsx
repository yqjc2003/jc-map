"use client";

/**
 * 视口诊断面板（临时排查用）
 *
 * 只在 URL 带 ?debug=viewport 时出现，
 * 把 iOS Safari 的几个关键视口数值直接印在屏幕上，
 * 免得靠猜反复试 CSS。
 *
 * 排查结束后这个组件与对应样式一起删掉。
 */

import { useEffect, useRef, useState } from "react";

type Row = { label: string; value: string };

export function ViewportDebug() {
  const [rows, setRows] = useState<Row[]>([]);
  /** 四个视口单位探针：dvh / lvh / vh / svh */
  const probesRef = useRef<HTMLDivElement>(null);
  /** 安全区探针：padding 用 env(safe-area-inset-*) */
  const safeRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const read = () => {
      const canvas = document.querySelector<HTMLElement>(".map-canvas");
      const probe = document.querySelector<HTMLElement>(".map-viewport-probe");
      const vp = window.visualViewport;

      const probeHeights = probesRef.current
        ? Array.from(probesRef.current.children).map(
            (child) => (child as HTMLElement).clientHeight
          )
        : [];

      let safe = "-";
      if (safeRef.current) {
        const cs = getComputedStyle(safeRef.current);
        safe = `${cs.paddingTop} / ${cs.paddingRight} / ${cs.paddingBottom} / ${cs.paddingLeft}`;
      }

      const rect = canvas?.getBoundingClientRect();

      const out: Row[] = [
        { label: "innerHeight", value: String(window.innerHeight) },
        {
          label: "docEl.clientHeight",
          value: String(document.documentElement.clientHeight),
        },
        { label: "body.clientHeight", value: String(document.body.clientHeight) },
        { label: "visualViewport.h", value: vp ? String(vp.height) : "-" },
        { label: "visualViewport.top", value: vp ? String(vp.offsetTop) : "-" },
        { label: "screen.height", value: String(window.screen.height) },
        { label: "probe dvh/lvh/vh/svh", value: probeHeights.join(" / ") },
        { label: "canvas rect.top", value: rect ? String(rect.top) : "-" },
        { label: "canvas rect.height", value: rect ? String(rect.height) : "-" },
        { label: "canvas clientHeight", value: canvas ? String(canvas.clientHeight) : "-" },
        { label: "probe(100dvh) h", value: probe ? String(probe.clientHeight) : "-" },
        { label: "safe-area insets", value: safe },
      ];
      setRows(out);
    };

    read();
    const timer = window.setInterval(read, 800);
    window.addEventListener("resize", read);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("resize", read);
    };
  }, []);

  return (
    <>
      {/* 视口单位探针：不参与布局，只用来量高度 */}
      <div ref={probesRef} className="viewport-debug-probes" aria-hidden="true">
        <div style={{ height: "100dvh" }} />
        <div style={{ height: "100lvh" }} />
        <div style={{ height: "100vh" }} />
        <div style={{ height: "100svh" }} />
      </div>
      {/* 安全区探针：padding 取 env(safe-area-inset-*) */}
      <div ref={safeRef} className="viewport-debug-safe" aria-hidden="true" />

      <div className="viewport-debug">
        {rows.map((row) => (
          <div key={row.label}>
            <span>{row.label}</span>
            <b>{row.value}</b>
          </div>
        ))}
      </div>
    </>
  );
}
