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
 * 折叠为一枚图标（36×36）：收起时显示**当前底图**的图标，
 * 桌面端鼠标移入展开本行选项、移开自动回缩，触摸端轻点展开、选中后回缩。
 *
 * 「当前启用」只用图标着 accent 色表达，不用实底蓝块 ——
 * 实底蓝在右下角工具箱已经表示「该面板正在打开」（见 collapsible-row.tsx）。
 *
 * 底图可用性走 `useBasemapAvailability`，与移动端「视图」抽屉共用同一份判断，
 * 不会出现「桌面上是灰的、手机上却能点」。
 */

import { useMemo } from "react";
import {
  IconMap2,
  IconMountain,
  IconSatellite,
  IconWorld,
  type IconComponent,
} from "@/lib/icons";
import { useMap } from "./map-context";
import { CollapsibleRow, type ToolbarOption } from "./collapsible-row";
import type { BasemapKind } from "@/lib/map/basemaps";
import {
  isBasemapAvailable,
  useBasemapAvailability,
} from "@/lib/hooks/use-basemap-availability";

export type { BasemapKind };

/**
 * 各底图对应的图标
 *
 * 卫星 / 折叠地图 / 线稿山体 / 地球 —— 四个图标分别对应四种底图的数据形态，
 * 而不是四张「不同的地图」，看图标就能预判这一档画出来是什么样。
 * 「地形晕染」用线稿山体，「3D 地形」用实心山体（见 layer-switch.tsx），
 * 一实一线，两者不会混。
 */
export const BASEMAP_ICONS: Record<BasemapKind, IconComponent> = {
  imagery: IconSatellite,
  vector: IconMap2,
  hillshade: IconMountain,
  esri: IconWorld,
};

/** 各底图的提示文案 */
export const BASEMAP_LABELS: Record<BasemapKind, string> = {
  imagery: "卫星影像底图（天地图 img_w）",
  vector: "矢量地图（天地图 vec_w）",
  hillshade: "地形晕染（天地图 ter_w）",
  esri: "Esri 影像（World Imagery，免 key 公开源）",
};

interface BasemapSwitchProps {
  /** 当前底图 */
  value: BasemapKind;
  /** 切换回调 */
  onChange: (kind: BasemapKind) => void;
}

export function BasemapSwitch({ value, onChange }: BasemapSwitchProps) {
  const { ready } = useMap();
  const available = useBasemapAvailability();

  const options = useMemo<ToolbarOption[]>(
    () =>
      (Object.keys(BASEMAP_ICONS) as BasemapKind[]).map((kind) => {
        const Icon = BASEMAP_ICONS[kind];
        const missing = !isBasemapAvailable(kind, available);
        return {
          key: kind,
          icon: <Icon size={16} />,
          label: missing ? BASEMAP_LABELS[kind] + "（未配置天地图）" : BASEMAP_LABELS[kind],
          active: value === kind,
          disabled: !ready || missing,
          onSelect: () => onChange(kind),
        };
      }),
    [value, onChange, available, ready]
  );

  // 收起态显示当前底图的图标
  const CurrentIcon = BASEMAP_ICONS[value];

  return (
    <CollapsibleRow
      label="底图"
      triggerIcon={<CurrentIcon size={16} />}
      triggerLabel={`当前底图：${BASEMAP_LABELS[value]}`}
      triggerActive
      triggerDisabled={!ready}
      options={options}
    />
  );
}
