"use client";

/**
 * 底图切换（卫星影像 / 矢量地图 / 地形晕染 / Esri 影像）
 *
 * 四者互斥，一次只显示一种底图。
 *
 * **不做任何自动回退**：选哪个就加载哪个。
 * 天地图拉不到（域名白名单不匹配等）时用户看到的就是一片空白，
 * 不会偷偷换成别的底图，也不会弹提示框。
 *
 * 图层可见性由 BasemapLayers 统一处理，本组件只负责按钮与状态：
 * 两个组件都去 setLayoutProperty 同一批图层会互相覆盖，
 * 所以可见性逻辑只保留一处。
 */

import { useEffect, useState } from "react";
import { Globe2, Map as MapIcon, Mountain, Satellite } from "lucide-react";
import { useMap } from "./map-context";
import { LAYER_IDS } from "@/lib/map/basemaps";
import type { BasemapKind } from "@/lib/map/basemaps";

export type { BasemapKind };

interface BasemapSwitchProps {
  /** 当前底图 */
  value: BasemapKind;
  /** 切换回调 */
  onChange: (kind: BasemapKind) => void;
}

export function BasemapSwitch({ value, onChange }: BasemapSwitchProps) {
  const { map, ready } = useMap();
  /** 天地图图层是否存在（未配置 key 时不存在，这几个按钮不可用） */
  const [hasImagery, setHasImagery] = useState(false);
  const [hasVector, setHasVector] = useState(false);
  const [hasHillshade, setHasHillshade] = useState(false);

  useEffect(() => {
    if (!map || !ready) return;
    setHasImagery(Boolean(map.getLayer(LAYER_IDS.imagery)));
    setHasVector(Boolean(map.getLayer(LAYER_IDS.vector)));
    setHasHillshade(Boolean(map.getLayer(LAYER_IDS.hillshade)));
  }, [map, ready]);

  const missingNotice = "未配置天地图 key，无此底图";

  return (
    <div className="icon-group" role="group" aria-label="底图">
      <button
        type="button"
        className={value === "imagery" ? "icon-btn active" : "icon-btn"}
        disabled={!ready || !hasImagery}
        title={hasImagery ? "卫星影像底图（天地图 img_w）" : missingNotice}
        aria-label="卫星影像底图"
        aria-pressed={value === "imagery"}
        onClick={() => onChange("imagery")}
      >
        <Satellite size={16} strokeWidth={1.75} />
      </button>
      <button
        type="button"
        className={value === "vector" ? "icon-btn active" : "icon-btn"}
        disabled={!ready || !hasVector}
        title={hasVector ? "矢量地图（天地图 vec_w）" : missingNotice}
        aria-label="矢量地图"
        aria-pressed={value === "vector"}
        onClick={() => onChange("vector")}
      >
        <MapIcon size={16} strokeWidth={1.75} />
      </button>
      <button
        type="button"
        className={value === "hillshade" ? "icon-btn active" : "icon-btn"}
        disabled={!ready || !hasHillshade}
        title={hasHillshade ? "地形晕染（天地图 ter_w）" : missingNotice}
        aria-label="地形晕染"
        aria-pressed={value === "hillshade"}
        onClick={() => onChange("hillshade")}
      >
        <Mountain size={16} strokeWidth={1.75} />
      </button>
      <button
        type="button"
        className={value === "esri" ? "icon-btn active" : "icon-btn"}
        disabled={!ready}
        title="Esri 影像（World Imagery，免 key 公开源）"
        aria-label="Esri 影像"
        aria-pressed={value === "esri"}
        onClick={() => onChange("esri")}
      >
        <Globe2 size={16} strokeWidth={1.75} />
      </button>
    </div>
  );
}
