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
 * 折叠为一枚图标：收起时显示**当前底图**的图标，
 * 桌面端鼠标移入展开本行选项、移开自动回缩，触摸端轻点展开、选中后回缩。
 */

import { useEffect, useMemo, useState } from "react";
import {
  Globe2,
  Map as MapIcon,
  Mountain,
  Satellite,
  type LucideIcon,
} from "lucide-react";
import { useMap } from "./map-context";
import { CollapsibleRow, type ToolbarOption } from "./collapsible-row";
import { LAYER_IDS } from "@/lib/map/basemaps";
import type { BasemapKind } from "@/lib/map/basemaps";

export type { BasemapKind };

/** 各底图对应的图标 */
const BASEMAP_ICONS: Record<BasemapKind, LucideIcon> = {
  imagery: Satellite,
  vector: MapIcon,
  hillshade: Mountain,
  esri: Globe2,
};

/** 各底图的提示文案 */
const BASEMAP_LABELS: Record<BasemapKind, string> = {
  imagery: "卫星影像底图（天地图 img_w）",
  vector: "矢量地图（天地图 vec_w）",
  hillshade: "地形晕染（天地图 ter_w）",
  esri: "Esri 影像（World Imagery，免 key 公开源）",
};

/** 未配置天地图 key 时，这三个底图图层根本不存在 */
const TIANDITU_KINDS: BasemapKind[] = ["imagery", "vector", "hillshade"];

interface BasemapSwitchProps {
  /** 当前底图 */
  value: BasemapKind;
  /** 切换回调 */
  onChange: (kind: BasemapKind) => void;
}

export function BasemapSwitch({ value, onChange }: BasemapSwitchProps) {
  const { map, ready } = useMap();
  /** 各底图图层是否存在（未配置 key 时天地图那几个不存在，按钮不可用） */
  const [available, setAvailable] = useState<Record<BasemapKind, boolean>>({
    imagery: false,
    vector: false,
    hillshade: false,
    esri: true,
  });

  useEffect(() => {
    if (!map || !ready) return;
    setAvailable({
      imagery: Boolean(map.getLayer(LAYER_IDS.imagery)),
      vector: Boolean(map.getLayer(LAYER_IDS.vector)),
      hillshade: Boolean(map.getLayer(LAYER_IDS.hillshade)),
      esri: Boolean(map.getLayer(LAYER_IDS.esri)),
    });
  }, [map, ready]);

  const options = useMemo<ToolbarOption[]>(
    () =>
      (Object.keys(BASEMAP_ICONS) as BasemapKind[]).map((kind) => {
        const Icon = BASEMAP_ICONS[kind];
        const missing =
          TIANDITU_KINDS.includes(kind) && !available[kind];
        return {
          key: kind,
          icon: <Icon size={16} strokeWidth={1.75} />,
          label: missing ? "未配置天地图 key，无此底图" : BASEMAP_LABELS[kind],
          active: value === kind,
          disabled: missing,
          onSelect: () => onChange(kind),
        };
      }),
    [value, onChange, available]
  );

  // 收起态显示当前底图的图标
  const CurrentIcon = BASEMAP_ICONS[value];

  return (
    <CollapsibleRow
      label="底图"
      triggerIcon={<CurrentIcon size={16} strokeWidth={1.75} />}
      triggerLabel={`当前底图：${BASEMAP_LABELS[value]}`}
      triggerActive
      options={options}
    />
  );
}
