"use client";

/**
 * 断点 / 媒体查询 Hook
 *
 * 为什么需要它：规范 §8 明确要求「桌面隐藏的展开按钮 —— 改为按断点条件渲染，
 * 不要留隐藏的可聚焦元素」。用 CSS 的 display:none 藏一个 <button>，
 * 它依然是 DOM 里的可聚焦元素，键盘 Tab 会停在看不见的东西上。
 *
 * 因此两端骨架（桌面卡片 / 移动抽屉、右上折叠行 / 底部工具栏）都由
 * 这里返回的布尔值决定**渲不渲染**，而不是靠 CSS 藏起来。
 *
 * 首帧返回 false（等价桌面），挂载后再校正：
 * 服务端渲染时拿不到 matchMedia，返回固定值才能避免 hydration 不一致。
 * 首帧的那一次跳变发生在水合之前，用户看不到。
 */

import { useEffect, useState } from "react";

export function useMediaQuery(query: string): boolean {
  const [matches, setMatches] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia(query);
    const update = () => setMatches(mq.matches);

    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, [query]);

  return matches;
}

/** 移动端断点：≤ 768px（与 globals.css 里的媒体查询保持一致） */
export const MOBILE_QUERY = "(max-width: 768px)";

/** 当前是否为移动端骨架 */
export function useIsMobile(): boolean {
  return useMediaQuery(MOBILE_QUERY);
}

/**
 * 设备是否支持真 hover（桌面端）
 *
 * 移动浏览器在 tap 时会补发一组 mouseover / mouseenter 事件，
 * 折叠行的展开逻辑必须区分两者，否则会「展开后立刻又被 click 收掉」。
 */
export function useHoverCapable(): boolean {
  return useMediaQuery("(hover: hover)");
}
