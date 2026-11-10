"use client";

/**
 * 版权信息开关（左下角 ⓘ）
 *
 * 天地图要求必须展示版权声明，但一整条版权栏会占掉左下角很大一块地方，
 * 所以默认只留一枚 ⓘ 圆钮，需要时点开查看完整版权。
 *
 * 为什么不用 MapLibre 自带的 AttributionControl：
 * 它的 compact 模式用 `<details>` + class 切换两套状态互相配合，
 * 实测点击后并不会真正展开。这里改成自己实现，展开 / 收起完全可控：
 * - 初始收起，只显示 ⓘ
 * - 点击 ⓘ 展开版权全文
 * - 再次点击 ⓘ（或点展开后的 ×）收起
 *
 * 组件通过 portal 挂到 MapLibre 的 `.maplibregl-ctrl-bottom-left` 容器里，
 * 这样它会自动排在比例尺下方，不需要另写定位偏移。
 */

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { Info, X } from "lucide-react";
import { useMap } from "./map-context";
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
  const { map, ready } = useMap();
  const [host, setHost] = useState<HTMLElement | null>(null);
  const [open, setOpen] = useState(false);

  /**
   * 找到 MapLibre 的左下角控件容器
   *
   * 比例尺控件也在这个容器里，两者共用同一套定位与间距规则。
   */
  useEffect(() => {
    if (!map || !ready) return;
    const container = map
      .getContainer()
      .querySelector<HTMLElement>(".maplibregl-ctrl-bottom-left");
    if (container) setHost(container);
  }, [map, ready]);

  const node = (
    <div className={open ? "map-copyright is-open" : "map-copyright"}>
      {open && (
        <div className="map-copyright-body">
          <span className="map-copyright-text">
            {ATTRIBUTIONS[basemap]}
            <br />
            {ELEVATION_ATTRIBUTION}
          </span>
          <button
            type="button"
            className="map-copyright-close"
            onClick={() => setOpen(false)}
            title="收起版权信息"
            aria-label="收起版权信息"
          >
            <X size={13} strokeWidth={2} />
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
        <Info size={16} strokeWidth={1.75} />
      </button>
    </div>
  );

  if (!host) return null;
  return createPortal(node, host);
}
