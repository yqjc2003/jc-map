"use client";

/**
 * 左下角比例尺
 *
 * 为什么不直接用 MapLibre 的 ScaleControl：
 * 1. v6 的 ScaleControl 不再生成独立的刻度线元素（`.maplibregl-ctrl-scale-line`），
 *    刻度线是靠控件容器自身的 border 画出来的，想自定义就得连边框一起接管，
 *    很容易和「透明背景」的要求打架；
 * 2. 它的文字和刻度线绑死在同一个元素里，刻度尺没法做成「数值在上、刻度在下」两行。
 *
 * 所以这里自己实现：
 * - 监听地图 move / resize，实时换算「当前缩放下 1 像素对应多少米」；
 * - 从 1/2/5 × 10ⁿ 里挑一个「整数感」的距离当刻度尺全长，
 *   刻度尺的实际像素长度随之变化（这是比例尺的意义：长度可变，代表的距离固定）；
 * - 渲染成「数值在上、刻度尺在下」，刻度尺两端各一根竖线、中间一根。
 *
 * 视觉按新令牌（规范 §5.4）：数值改**等宽字体**（`tabular-nums`，纵向对齐不跳动），
 * 颜色改 `--ink-2`；刻度线同样走 `--ink-2`。
 * 不做描边光晕 —— 纸感底图本身够浅，`--ink-2` 已经读得清；
 * 夜间主题下 `--ink-2` 会自动变浅，两套主题都成立。
 */

import { useEffect, useRef, useState } from "react";
import { useMap } from "./map-context";

/** 刻度尺的最大像素长度（实际长度会随选取的距离在 80%~120% 之间浮动） */
const MAX_WIDTH = 100;

/** 刻度尺本体高度（像素） */
const RULER_HEIGHT = 9;

/** 刻度尺竖线的长度（像素） */
const TICK_HEIGHT = 6;/** 一个刻度状态：刻度尺像素长度 + 对应的距离文字 */
interface ScaleState {
  /** 刻度尺的像素长度 */
  px: number;
  /** 距离文字，例如 "500 km" */
  label: string;
}

/**
 * 把任意长度收成 1/2/5 × 10ⁿ 的「整数感」数值
 *
 * 比例尺代表的距离必须是好读的整数（50 m / 200 m / 5 km），
 * 否则 "483.7 m" 这种数字挂在地图上没有任何参考价值。
 */
function niceDistance(meters: number): number {
  if (!Number.isFinite(meters) || meters <= 0) return 0;

  const exp = Math.floor(Math.log10(meters));
  const base = 10 ** exp;
  const ratio = meters / base;

  // 1 / 2 / 5 三档就够用了，再细分会让刻度尺显得琐碎
  const step = ratio >= 5 ? 5 : ratio >= 2 ? 2 : 1;
  return step * base;
}

/**
 * 格式化距离文字
 *
 * 一公里以内用米，一公里以上用公里；公里数不是整数时保留一位小数。
 */
function formatDistance(meters: number): string {
  if (meters >= 1000) {
    const km = meters / 1000;
    return `${Number.isInteger(km) ? km : km.toFixed(1)} km`;
  }
  return `${Math.max(1, Math.round(meters))} m`;
}

export function ScaleBar() {
  const { map, ready } = useMap();
  const [scale, setScale] = useState<ScaleState | null>(null);
  /** 记录上一次的结果，避免地图每动一下就重渲染一次 */
  const lastRef = useRef<string>("");

  useEffect(() => {
    if (!map || !ready) return;

    let frame = 0;

    const update = () => {
      const canvas = map.getCanvas();
      const width = canvas.clientWidth;
      const height = canvas.clientHeight;
      if (!width || !height) return;

      /*
       * 量一段固定像素跨度（MAX_WIDTH）在当前视野下到底有多远，
       * 换算出「每像素多少米」。
       *
       * 用 unproject + distanceTo 而不是写死
       * "156543.03392 × cos(lat) / 2^zoom"：
       * 那个公式只对 Web 墨卡托成立，而本项目还支持球面（globe），
       * unproject 的结果在两种投影下都是对的。
       */
      const half = MAX_WIDTH / 2;
      const from = map.unproject([width / 2 - half, height / 2]);
      const to = map.unproject([width / 2 + half, height / 2]);
      const spanPx = Math.abs(map.project(to).x - map.project(from).x);
      if (!spanPx) return;

      const metersPerPx = from.distanceTo(to) / spanPx;
      if (!Number.isFinite(metersPerPx) || metersPerPx <= 0) return;

      // 候选距离：目标长度附近上下各取几档，挑像素长度最接近 MAX_WIDTH 的
      const target = metersPerPx * MAX_WIDTH;
      const exp = Math.floor(Math.log10(target));
      let best = 0;
      let bestDiff = Infinity;
      for (let k = exp - 1; k <= exp + 1; k++) {
        for (const step of [1, 2, 5]) {
          const candidate = step * 10 ** k;
          const diff = Math.abs(candidate / metersPerPx - MAX_WIDTH);
          if (diff < bestDiff) {
            bestDiff = diff;
            best = candidate;
          }
        }
      }
      if (!best) return;

      const px = Math.round(best / metersPerPx);
      const label = formatDistance(best);
      const key = `${px}|${label}`;
      if (key === lastRef.current) return;
      lastRef.current = key;
      setScale({ px, label });
    };

    /** 地图拖动时事件很密集，用 rAF 合并成一次更新 */
    const schedule = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(update);
    };

    update();
    map.on("move", schedule);
    map.on("resize", schedule);

    return () => {
      cancelAnimationFrame(frame);
      map.off("move", schedule);
      map.off("resize", schedule);
    };
  }, [map, ready]);

  if (!scale) return null;

  return (
    <div className="map-scale" role="img" aria-label={`比例尺 ${scale.label}`}>
      <span className="map-scale-label">{scale.label}</span>
      <svg
        className="map-scale-ruler"
        width={scale.px}
        height={RULER_HEIGHT}
        aria-hidden="true"
      >
        {/* 底边横线 */}
        <line
          x1={0}
          y1={RULER_HEIGHT - 0.5}
          x2={scale.px}
          y2={RULER_HEIGHT - 0.5}
        />
        {/* 左右两根端点竖线 */}
        <line
          x1={0}
          y1={RULER_HEIGHT - TICK_HEIGHT}
          x2={0}
          y2={RULER_HEIGHT}
        />
        <line
          x1={scale.px}
          y1={RULER_HEIGHT - TICK_HEIGHT}
          x2={scale.px}
          y2={RULER_HEIGHT}
        />
        {/* 正中间的竖线：把刻度尺一分为二，读起来更像一把尺子 */}
        <line
          x1={scale.px / 2}
          y1={RULER_HEIGHT - TICK_HEIGHT / 2}
          x2={scale.px / 2}
          y2={RULER_HEIGHT}
        />
      </svg>
    </div>
  );
}
