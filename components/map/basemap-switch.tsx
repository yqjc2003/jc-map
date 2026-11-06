"use client";

/**
 * 底图切换（卫星影像 / 矢量）
 *
 * 通过切换栅格图层的可见性实现，不重建 source，
 * 因此切换是瞬时的，也不会重新拉取瓦片。
 *
 * 底图状态由父组件持有，本组件在 value 变化时同步图层可见性。
 */

import { useEffect, useState } from "react";
import { Map as MapIcon, Satellite } from "lucide-react";
import { useMap } from "./map-context";
import { LAYER_IDS } from "@/lib/map/basemaps";

/** 底图类型 */
export type BasemapKind = "imagery" | "vector";

interface BasemapSwitchProps {
  /** 当前底图 */
  value: BasemapKind;
  /** 切换回调 */
  onChange: (kind: BasemapKind) => void;
}

export function BasemapSwitch({ value, onChange }: BasemapSwitchProps) {
  const { map, ready } = useMap();
  const [hasVector, setHasVector] = useState(false);

  useEffect(() => {
    if (!map || !ready) return;

    // 未配置天地图 key（或已回退到 Esri）时没有矢量底图
    const vectorExists = Boolean(map.getLayer(LAYER_IDS.vector));
    setHasVector(vectorExists);

    if (value === "vector" && !vectorExists) return;

    map.setLayoutProperty(
      LAYER_IDS.imagery,
      "visibility",
      value === "imagery" ? "visible" : "none"
    );

    if (vectorExists) {
      map.setLayoutProperty(
        LAYER_IDS.vector,
        "visibility",
        value === "vector" ? "visible" : "none"
      );
    }
  }, [map, ready, value]);

  return (
    <div className="icon-group" role="group" aria-label="底图">
      <button
        type="button"
        className={value === "imagery" ? "icon-btn active" : "icon-btn"}
        disabled={!ready}
        onClick={() => onChange("imagery")}
        title="卫星影像底图"
        aria-label="卫星影像底图"
        aria-pressed={value === "imagery"}
      >
        <Satellite size={16} strokeWidth={1.75} />
      </button>
      <button
        type="button"
        className={value === "vector" ? "icon-btn active" : "icon-btn"}
        disabled={!ready || !hasVector}
        title={hasVector ? "矢量底图" : "当前使用回退影像源，无矢量底图"}
        aria-label="矢量底图"
        aria-pressed={value === "vector"}
        onClick={() => onChange("vector")}
      >
        <MapIcon size={16} strokeWidth={1.75} />
      </button>
    </div>
  );
}
