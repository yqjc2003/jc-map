"use client";

/**
 * 右下角功能面板入口（天气 / 台风 / 限飞区 / 天地图 API）
 *
 * 位置在地图**右下角**，竖向排列，位于「定位到当前位置」按钮的正上方，
 * 两个组件一起构成右下角的五个竖排按钮。
 *
 * 与右上角工具栏分开的原因：
 * 右上角放「地图呈现方式」（投影 / 底图 / 图层），
 * 右下角放「功能面板入口」+ 定位，两组互不干扰，也不会互相遮挡。
 */

import { CloudSun, MapPinned, Plane, Tornado } from "lucide-react";

/** 可打开的面板 */
export type PanelKind = "services" | "weather" | "typhoon" | "nfz";

interface PanelToolsProps {
  /** 当前打开的面板 */
  activePanel: PanelKind | null;
  /** 面板切换回调 */
  onPanelChange: (panel: PanelKind | null) => void;
}

export function PanelTools({ activePanel, onPanelChange }: PanelToolsProps) {
  const toggle = (panel: PanelKind) => {
    onPanelChange(activePanel === panel ? null : panel);
  };

  return (
    <div className="map-panel-tools" role="group" aria-label="功能面板">
      <button
        type="button"
        className={activePanel === "weather" ? "icon-btn active" : "icon-btn"}
        onClick={() => toggle("weather")}
        title="城市天气"
        aria-label="城市天气"
        aria-pressed={activePanel === "weather"}
      >
        <CloudSun size={16} strokeWidth={1.75} />
      </button>
      <button
        type="button"
        className={activePanel === "typhoon" ? "icon-btn active" : "icon-btn"}
        onClick={() => toggle("typhoon")}
        title="台风路径"
        aria-label="台风路径"
        aria-pressed={activePanel === "typhoon"}
      >
        <Tornado size={16} strokeWidth={1.75} />
      </button>
      <button
        type="button"
        className={activePanel === "nfz" ? "icon-btn active" : "icon-btn"}
        onClick={() => toggle("nfz")}
        title="限飞区查询"
        aria-label="限飞区查询"
        aria-pressed={activePanel === "nfz"}
      >
        <Plane size={16} strokeWidth={1.75} />
      </button>
      <button
        type="button"
        className={activePanel === "services" ? "icon-btn active" : "icon-btn"}
        onClick={() => toggle("services")}
        title="天地图 API 功能"
        aria-label="天地图 API 功能"
        aria-pressed={activePanel === "services"}
      >
        <MapPinned size={16} strokeWidth={1.75} />
      </button>
    </div>
  );
}
