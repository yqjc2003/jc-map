"use client";

/**
 * 功能入口登记表
 *
 * 界面上的功能入口全部从这一份表来：桌面右下「全部功能」弹层、
 * 移动端底栏第三格打开的宫格，两处渲染的是同一张表（规范 §6.4）。
 *
 * **为什么要这张表**
 *
 * 原来的底栏按「当前有几个面板」排格子，加一个功能就多一格 —— 五格之后
 * 图标和文字已经挤成一条，再往上加必然要改布局。现在底栏固定三格
 * （视图 / 定位 / 全部），所有业务功能收进「全部功能」的分组宫格：
 * **加功能 = 在这张表里加一行，布局不动**。
 *
 * **域 → 成员**
 *
 * 分组按「功能属于哪个域」划分，而不是按实现顺序堆：
 * 地图 / 气象 / 航空 / 环境 / 地学。新增功能在对应分组登记目标面板即可。
 *
 * `label` 与面板可见标题**逐字一致**（规范 §8：aria-label 与可见标题对齐）。
 * 「地点搜索」「行政区划」是天地图服务面板的两个页签，作为两个独立入口
 * 直接落到对应页签，所以带 `target.tab`。
 */

import {
  IconActivity,
  IconVector,
  IconAlertTriangle,
  IconApps,
  IconCloudSun,
  IconDrone,
  IconMapPin,
  IconMapSearch,
  IconPlane,
  IconRadar2,
  IconWhirl,
  IconWind,
  type IconComponent,
} from "@/lib/icons";

/** 已实现的业务面板 */
export type PanelKind = "services" | "weather" | "typhoon" | "nfz" | "flights" | "alert" | "aqi" | "quakes" | "radar" | "gis";

/** 天地图服务面板的两个页签（由 app/page.tsx 受控） */
export type ServiceTab = "search" | "admin";

/** 入口状态：已实现 / 规划中 */
export type FeatureStatus = "ready" | "planned";

/** 一个功能入口 */
export interface FeatureEntry {
  /** 稳定键（React key 用，也是未来埋点的标识） */
  key: string;
  /** 入口名（与面板可见标题逐字一致） */
  label: string;
  /** 图标（全部来自 lib/icons.tsx，映射见规范 §5.5.3） */
  icon: IconComponent;
  /** 规划中的条目不渲染成按钮，只占位说明扩展方向 */
  status: FeatureStatus;
  /** 已实现功能声明打开哪个面板、哪个页签 */
  target?: { panel: PanelKind; tab?: ServiceTab };
}

/** 一个领域分组 */
export interface FeatureGroup {
  /** 稳定键 */
  domain: string;
  /** 分组标题（宫格里的小标题） */
  title: string;
  items: FeatureEntry[];
}

/** 域 → 成员，顺序即界面顺序 */
export const FEATURE_GROUPS: FeatureGroup[] = [
  {
    domain: "map",
    title: "地图",
    items: [
      {
        key: "search",
        label: "地点搜索",
        icon: IconMapSearch,
        status: "ready",
        target: { panel: "services", tab: "search" },
      },
      {
        key: "admin",
        label: "行政区划",
        icon: IconMapPin,
        status: "ready",
        target: { panel: "services", tab: "admin" },
      },
      {
        key: "gis",
        label: "文本导入",
        icon: IconVector,
        status: "ready",
        target: { panel: "gis" },
      },
    ],
  },
  {
    domain: "weather",
    title: "气象",
    items: [
      {
        key: "typhoon",
        label: "台风路径",
        icon: IconWhirl,
        status: "ready",
        target: { panel: "typhoon" },
      },
      {
        key: "alert",
        label: "灾害预警信号",
        icon: IconAlertTriangle,
        status: "ready",
        target: { panel: "alert" },
      },
      {
        key: "radar",
        label: "雷达回波拼图",
        icon: IconRadar2,
        status: "ready",
        target: { panel: "radar" },
      },
    ],
  },
  {
    domain: "aviation",
    title: "航空",
    items: [
      {
        key: "nfz",
        label: "限飞区查询",
        icon: IconDrone,
        status: "ready",
        target: { panel: "nfz" },
      },
      {
        key: "flights",
        label: "实时航班态势",
        icon: IconPlane,
        status: "ready",
        target: { panel: "flights" },
      },
    ],
  },
  {
    domain: "env",
    title: "环境",
    items: [
      {
        key: "weather",
        label: "城市天气",
        icon: IconCloudSun,
        status: "ready",
        target: { panel: "weather" },
      },
      {
        key: "aqi",
        label: "空气质量 AQI",
        icon: IconWind,
        status: "ready",
        target: { panel: "aqi" },
      },
    ],
  },
  {
    domain: "geo",
    title: "地学",
    items: [
      {
        key: "quakes",
        label: "地震目录",
        icon: IconActivity,
        status: "ready",
        target: { panel: "quakes" },
      },
    ],
  },
];

/** 全部功能的总条数（弹层标题右侧的计数） */
export const FEATURE_COUNT = FEATURE_GROUPS.reduce(
  (sum, group) => sum + group.items.length,
  0
);

/** 移动端底栏第三格 / 桌面右下第一枚：全部功能 */
export const ALL_FEATURES = {
  label: "全部功能",
  short: "全部",
  icon: IconApps,
} as const;
