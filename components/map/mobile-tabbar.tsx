"use client";

/**
 * 移动端底部工具栏（3 格）
 *
 * 视图 / 定位到当前位置 / 全部 —— 拇指可达，取代桌面右下角那两枚按钮
 * （规范 §6.2 / §6.3）。
 *
 * **为什么固定三格**
 *
 * 前两格是「动作」，不是「面板」：视图开抽屉、定位直接落到当前位置；
 * 第三格是唯一的分发点，所有业务功能都在「全部功能」宫格里。
 * 这样底栏宽度永不随功能数量增长 —— 未来加实时航班、灾害预警、
 * 雷达回波、空气质量、地震目录，都只是宫格里多一行（panel-kinds.ts）。
 *
 * 两端分工不是缩小版：
 * - 桌面：右下「全部功能 + 定位」两枚按钮 + 右上折叠行（悬停展开，适合鼠标）
 * - 移动：底部工具栏三格 +「视图」抽屉（点选，适合手指）
 *
 * 选中态用 `aria-pressed` + 顶部 2px 短横线（不是色块，规范 §3.2 原则 2）。
 * 「定位」是一次性动作，没有选中态，因此不带 `aria-pressed`。
 *
 * 只在移动断点渲染（由 app/page.tsx 用 useIsMobile 决定），
 * 不留一个 `display:none` 的可聚焦按钮在 DOM 里（规范 §8）。
 */

import { IconStack2 } from "@/lib/icons";
import { ALL_FEATURES } from "./panel-kinds";
import { LocateButton } from "./locate-button";

interface MobileTabbarProps {
  /** 「视图」抽屉是否展开 */
  viewsOpen: boolean;
  /** 「全部功能」是否展开 */
  allOpen: boolean;
  /** 开合「视图」抽屉 */
  onToggleViews: () => void;
  /** 开合「全部功能」 */
  onToggleAll: () => void;
}

export function MobileTabbar({
  viewsOpen,
  allOpen,
  onToggleViews,
  onToggleAll,
}: MobileTabbarProps) {
  const AllIcon = ALL_FEATURES.icon;

  return (
    <nav className="mobile-tabbar" aria-label="功能导航">
      <button
        type="button"
        onClick={onToggleViews}
        aria-expanded={viewsOpen}
        aria-haspopup="dialog"
        data-opener="views"
        aria-label="地图视图"
        title="地图视图"
      >
        <IconStack2 size={19} />
        <span>视图</span>
      </button>

      <LocateButton variant="tab" />

      <button
        type="button"
        onClick={onToggleAll}
        aria-expanded={allOpen}
        aria-haspopup="dialog"
        data-opener="menu"
        aria-label={ALL_FEATURES.label}
        title={ALL_FEATURES.label}
      >
        <AllIcon size={19} />
        <span>{ALL_FEATURES.short}</span>
      </button>
    </nav>
  );
}
