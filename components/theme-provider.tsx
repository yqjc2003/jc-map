"use client";

/**
 * 昼夜主题 Provider
 *
 * 职责：
 * 1. 按系统本地时间判定白天 / 黑夜，并把结果写到 <html data-theme>，
 *    CSS 变量据此整体换肤（所以视觉切换不依赖 React 重渲染）
 * 2. 到下一个切换点（06:00 / 18:00）自动重新判定；
 *    页面从后台切回、设备唤醒时也会重新核对（休眠会让定时器漂移）
 * 3. 同步导航栏与浏览器主题色。
 */

import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import {
  THEME_META,
  msUntilNextSwitch,
  resolveTheme,
  type ThemeMode,
} from "@/lib/theme/day-night";

const ThemeContext = createContext<ThemeMode>("night");

/** 读取当前昼夜模式（组件必须位于 ThemeProvider 内部） */
export function useTheme(): ThemeMode {
  return useContext(ThemeContext);
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  // 初始值固定为 night：服务端渲染与客户端首帧必须一致，
  // 否则 <html data-theme> 相关的 DOM 会出现 hydration 不一致。
  // 真实时间在挂载后的 effect 里修正（内联脚本已提前把属性写好，
  // 所以用户看到的是「无闪烁」的切换）。
  const [theme, setTheme] = useState<ThemeMode>("night");

  // 首次挂载、定时切换和回到前台时均直接使用本地时间，避免写入初始占位主题。
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;

    const sync = () => {
      const current = resolveTheme();
      document.documentElement.dataset.theme = current;
      const meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
      if (meta) meta.content = THEME_META[current].themeColor;
      setTheme(current);
    };

    const schedule = () => {
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => {
        sync();
        schedule();
      }, msUntilNextSwitch());
    };

    sync();
    schedule();

    // 页面回到前台 / 窗口重新获得焦点时重新核对
    const onWake = () => {
      if (document.visibilityState !== "visible") return;
      sync();
      schedule();
    };

    document.addEventListener("visibilitychange", onWake);
    window.addEventListener("focus", onWake);

    return () => {
      if (timer) clearTimeout(timer);
      document.removeEventListener("visibilitychange", onWake);
      window.removeEventListener("focus", onWake);
    };
  }, []);

  return (
    <ThemeContext.Provider value={theme}>{children}</ThemeContext.Provider>
  );
}
