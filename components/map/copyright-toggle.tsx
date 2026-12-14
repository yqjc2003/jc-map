"use client";

/**
 * 版权信息开关（左下角 ⓘ）
 *
 * 天地图要求必须展示版权声明，但一整条版权栏会占掉左下角很大一块地方，
 * 所以默认只留一枚 30×30 的 ⓘ 按钮，需要时点开查看完整版权。
 *
 * 为什么不用 MapLibre 自带的 AttributionControl：
 * 它的 compact 模式用 `<details>` + class 切换两套状态互相配合，
 * 实测点击后并不会真正展开。这里改成自己实现，展开 / 收起完全可控：
 * - 初始收起，只显示 ⓘ
 * - 点击 ⓘ 展开版权全文
 * - 再次点击 ⓘ（或点展开后的 ×）收起
 *
 * 位置：与比例尺一起挂在 `.map-bottom-left` 容器里（见 map-bottom-left.tsx），
 * 比例尺在上、ⓘ 在下。
 *
 * 展开方向：版权面板绝对定位浮在 ⓘ **右侧**（样式见 globals.css）。
 * 如果让它留在文档流里向上撑开，左下角这一列就会变高，
 * 比例尺会被顶得往上跑。
 *
 * 视觉按新令牌：`--paper` 底 + 1px `--rule-2` 边 + 4px 圆角，无投影无模糊。
 */

import { useEffect, useState } from "react";
import { IconInfoCircle, IconX } from "@/lib/icons";
import type { BasemapKind } from "@/lib/map/basemaps";

/** 各底图的版权声明 */
const ATTRIBUTIONS: Record<BasemapKind, string> = {
  imagery: "© 国家地理信息公共服务平台 天地图",
  vector: "© 国家地理信息公共服务平台 天地图",
  hillshade: "© 国家地理信息公共服务平台 天地图",
  esri: "Tiles © Esri — Esri, Maxar, Earthstar Geographics, and the GIS User Community",
};

/** 高程数据来源（3D 地形用的 Terrarium 公开数据集） */
const ELEVATION_ATTRIBUTION = "高程数据：Terrarium（AWS Open Data）";

export function CopyrightToggle({ basemap }: { basemap: BasemapKind }) {
  const [open, setOpen] = useState(false);
  const [diagnostics, setDiagnostics] = useState<string[]>([]);

  useEffect(() => {
    if (!open) return;
    const measure = () => {
      const map = document.querySelector<HTMLElement>(".map-canvas");
      const canvas = map?.querySelector("canvas");
      const safeArea = document.querySelector<HTMLElement>(".viewport-safe-area-probe");
      const rect = map?.getBoundingClientRect();
      const canvasRect = canvas?.getBoundingClientRect();
      const visual = window.visualViewport;
      const iosStandalone = (navigator as Navigator & { standalone?: boolean }).standalone;
      const mode = matchMedia("(display-mode: standalone)").matches ? "standalone"
        : matchMedia("(display-mode: fullscreen)").matches ? "fullscreen"
        : matchMedia("(display-mode: minimal-ui)").matches ? "minimal-ui" : "browser";
      const round = (value: number | undefined) => value == null ? "?" : Math.round(value * 10) / 10;
      const safe = safeArea ? getComputedStyle(safeArea).paddingBottom : "?";
      setDiagnostics([
        `屏幕 ${screen.width}×${screen.height}；窗口 ${innerWidth}×${innerHeight}`,
        `可视区 ${round(visual?.width)}×${round(visual?.height)}，顶部 ${round(visual?.offsetTop)}`,
        `地图顶/底 ${round(rect?.top)}/${round(rect?.bottom)}，高度 ${round(rect?.height)}`,
        `画布顶/底 ${round(canvasRect?.top)}/${round(canvasRect?.bottom)}；底部安全区 ${safe}`,
        `模式 ${mode}；iOS 独立 ${iosStandalone == null ? "未知" : iosStandalone ? "是" : "否"}；像素比 ${devicePixelRatio}`,
      ]);
    };
    measure();
    window.addEventListener("resize", measure);
    window.visualViewport?.addEventListener("resize", measure);
    return () => {
      window.removeEventListener("resize", measure);
      window.visualViewport?.removeEventListener("resize", measure);
    };
  }, [open]);

  return (
    <div className={open ? "map-copyright is-open" : "map-copyright"}>
      {open && (
        <div className="map-copyright-body">
          <span className="map-copyright-text">
            {ATTRIBUTIONS[basemap]}
            <br />
            {ELEVATION_ATTRIBUTION}
            <br />
            构建版本：{process.env.NEXT_PUBLIC_BUILD_COMMIT || "未知"}
            <details>
              <summary>屏幕诊断</summary>
              <span className="viewport-safe-area-probe" aria-hidden="true" />
              {diagnostics.map((line) => <span key={line}>{line}<br /></span>)}
            </details>
          </span>
          <button
            type="button"
            className="map-copyright-close"
            onClick={() => setOpen(false)}
            title="收起版权信息"
            aria-label="收起版权信息"
          >
            <IconX size={13} />
          </button>
        </div>
      )}

      <button
        type="button"
        className="map-copyright-button"
        onClick={() => setOpen((prev) => !prev)}
        title="版权信息"
        aria-label={open ? "收起版权信息" : "展开版权信息"}
        aria-expanded={open}
      >
        <IconInfoCircle size={16} />
      </button>
    </div>
  );
}