"use client";

/**
 * 面板外壳（PanelFrame）
 *
 * 四个业务面板（天地图服务 / 城市天气 / 台风路径 / 限飞区查询）
 * 以及移动端的「地图视图」抽屉共用这一套外壳，头部契约完全统一（规范 §5.1）：
 *
 *   ┌────────────────────────────────────────┐
 *   │ 城市天气                    🗑  ⟳  ✕    │  ← 标题 + 操作组
 *   │ 3 个城市 · 数据 10 分钟前更新            │  ← 摘要行（面板级上下文）
 *   ├────────────────────────────────────────┤  ← 1px 发丝线
 *   │  （面板主体，可滚动）                    │
 *   └────────────────────────────────────────┘
 *
 * **两端骨架由 props 决定，不是 CSS 藏的**：
 * - 桌面：`variant="card"` —— 左上浮层卡片
 * - 移动：`variant="sheet"` —— 停靠在底部工具栏之上的抽屉，带拖拽把手
 *
 * 规范 §8 要求「桌面隐藏的展开按钮改为按断点条件渲染，不要留隐藏的可聚焦元素」，
 * 所以桌面端 DOM 里**根本不会出现**那个展开按钮。
 *
 * 操作组固定顺序（从左往右）：清除 → 刷新 → 关闭。
 * 关闭永远在组内最右、ghost 样式；无对应能力的面板不传该按钮，
 * 但组内相对位置保持一致（因为顺序由这里统一渲染，不是面板自己拼）。
 */

import { useState, type ReactNode } from "react";
import { useOverlay } from "./use-overlay";
import { IconChevronUp, IconChevronDown, IconLoader2, IconRefresh, IconTrash, IconX } from "@/lib/icons";

const SIZES = {
  auto: { next: "peek", label: "收起至预览" },
  peek: { next: "half", label: "展开至半屏" },
  half: { next: "full", label: "展开至最大高度" },
  full: { next: "peek", label: "收起至预览" },
} as const;

export interface PanelFrameProps {
  /** 面板标题（15px / 600） */
  title: string;
  /** 摘要行文案（12px / --ink-3），一行放完 */
  meta?: ReactNode;
  /** 关闭回调 */
  onClose: () => void;
  /** 清除回调；不传则不显示清除按钮 */
  onClear?: () => void;
  /** 清除按钮是否可用 */
  clearDisabled?: boolean;
  /** 清除按钮的无障碍文案（如「清除搜索结果」） */
  clearLabel?: string;
  /** 刷新回调；不传则不显示刷新按钮 */
  onRefresh?: () => void;
  /** 刷新按钮是否处于加载态（图标转圈 + 禁用） */
  refreshing?: boolean;
  /** 刷新按钮是否可用 */
  refreshDisabled?: boolean;
  /** 刷新按钮的无障碍文案 */
  refreshLabel?: string;
  /** 骨架：桌面卡片 / 移动抽屉 */
  variant?: "card" | "sheet";
  /** 页签区（渲染在头部与主体之间，本身不滚动） */
  tabs?: ReactNode;
  /** 面板主体 */
  children: ReactNode;
  opener?: "views" | "menu";
  /** 额外类名 */
  className?: string;
}

export function PanelFrame({
  title,
  meta,
  onClose,
  onClear,
  clearDisabled = false,
  clearLabel = "清除",
  onRefresh,
  refreshing = false,
  refreshDisabled = false,
  refreshLabel = "刷新",
  variant = "card",
  tabs,
  children,
  opener = "menu",
  className,
}: PanelFrameProps) {
  const { ref, grip } = useOverlay(onClose, opener);
  const [size, setSize] = useState<keyof typeof SIZES>("auto");
  const resize = SIZES[size];

  const actions = (
    <div className="pn-head-acts">
      {onClear ? (
        <button
          type="button"
          className="ibtn ibtn--ghost"
          onClick={onClear}
          disabled={clearDisabled}
          title={clearLabel}
          aria-label={clearLabel}
        >
          <IconTrash size={15} />
        </button>
      ) : null}

      {onRefresh ? (
        <button
          type="button"
          className="ibtn ibtn--ghost"
          onClick={onRefresh}
          disabled={refreshing || refreshDisabled}
          title={refreshLabel}
          aria-label={refreshLabel}
        >
          {refreshing ? (
            <IconLoader2 size={15} className="icon-spin" />
          ) : (
            <IconRefresh size={15} />
          )}
        </button>
      ) : null}

      {variant === "sheet" && (
        <button
          type="button"
          className="ibtn ibtn--ghost"
          aria-label={resize.label}
          title={resize.label}
          onClick={() => setSize(resize.next)}
        >
          {resize.next === "peek" ? <IconChevronDown /> : <IconChevronUp />}
        </button>
      )}

      {/* 关闭：永远是组内最右，ghost 样式 */}
      <button
        type="button"
        className="ibtn ibtn--ghost"
        onClick={onClose}
        title="关闭面板"
        aria-label="关闭面板"
      >
        <IconX size={16} />
      </button>
    </div>
  );

  const sheet = variant === "sheet";
  return (
    <div
      ref={ref}
      className={["pn", sheet ? "pn-sheet" : "pn--desktop", className].filter(Boolean).join(" ")}
      role={sheet ? "dialog" : "region"}
      aria-label={title}
      data-size={sheet ? size : undefined}
    >
      {sheet && <div className="pn-grab" aria-hidden {...grip}><span /></div>}
      <div className="pn-head">
        <h2 className="pn-title" tabIndex={-1}>{title}</h2>
        {actions}
        {meta && <p className="pn-meta" role="status">{meta}</p>}
      </div>
      {tabs && <div className="pn-tabs">{tabs}</div>}
      <div className="pn-body">{children}</div>
    </div>
  );
}
