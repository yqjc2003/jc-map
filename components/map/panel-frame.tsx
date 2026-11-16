"use client";

/**
 * 面板外壳
 *
 * 四个业务面板（天地图服务 / 城市天气 / 台风路径 / 限飞区）共用同一套外壳，
 * 保证交互一致：
 *
 * - 桌面端：左上角的悬浮卡片
 * - 移动端：底部抽屉（bottom sheet），顶部有拖拽把手，
 *   向下拖动即可关闭 —— 这是 iOS 上最自然的「关掉浮层」手势
 * - 标题栏右侧统一放操作按钮 + 关闭按钮
 */

import { useCallback, useRef, useState, type ReactNode } from "react";
import { ChevronDown, ChevronUp, X } from "lucide-react";

/** 向下拖动超过这个距离（px）就关闭抽屉 */
const DISMISS_THRESHOLD = 64;

interface PanelFrameProps {
  /** 无障碍标签，同时作为测试选择器 */
  label: string;
  /** 标题栏文字 */
  title: string;
  /** 关闭回调 */
  onClose: () => void;
  /** 标题栏右侧的自定义操作按钮 */
  actions?: ReactNode;
  /** 额外类名（例如点选模式下缩小高度） */
  className?: string;
  /** 面板主体 */
  children: ReactNode;
}

export function PanelFrame({
  label,
  title,
  onClose,
  actions,
  className,
  children,
}: PanelFrameProps) {
  const [expanded, setExpanded] = useState(false);
  const panelRef = useRef<HTMLElement>(null);
  const dragRef = useRef<{ startY: number; dy: number } | null>(null);

  const handleTouchStart = useCallback((event: React.TouchEvent) => {
    const touch = event.touches[0];
    if (!touch) return;
    dragRef.current = { startY: touch.clientY, dy: 0 };
    const el = panelRef.current;
    if (el) el.style.opacity = "";
  }, []);

  const handleTouchMove = useCallback((event: React.TouchEvent) => {
    const drag = dragRef.current;
    const touch = event.touches[0];
    if (!drag || !touch) return;

    // 只处理向下拖；向上拖是列表滚动，不拦截
    const dy = touch.clientY - drag.startY;
    if (dy <= 0) return;

    drag.dy = dy;
    const el = panelRef.current;
    if (el) el.style.transform = `translateY(${dy}px)`;
  }, []);

  const handleTouchEnd = useCallback(() => {
    const drag = dragRef.current;
    dragRef.current = null;

    const el = panelRef.current;
    if (!el) return;

    if (drag && drag.dy > DISMISS_THRESHOLD) {
      el.style.transition = "transform 0.2s ease, opacity 0.2s ease";
      el.style.transform = "translateY(100%)";
      el.style.opacity = "0";
      window.setTimeout(onClose, 180);
      return;
    }

    el.style.transition = "transform 0.2s ease, max-height 0.25s ease";
    el.style.transform = "";
  }, [onClose]);

  return (
    <aside
      ref={panelRef}
      className={["service-panel", expanded && "is-expanded", className].filter(Boolean).join(" ")}
      aria-label={label}
    >
      {/* 移动端底部抽屉的拖拽把手（桌面端隐藏） */}
      <div
        className="service-panel-grab"
        aria-hidden="true"
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
        onTouchCancel={handleTouchEnd}
      />

      <header className="service-panel-header">
        <h3>{title}</h3>
        <div className="panel-header-actions">
          {actions}
          <button
            type="button"
            className="btn-close panel-expand"
            onClick={() => setExpanded((value) => !value)}
            aria-label={expanded ? "缩小面板" : "展开面板"}
            aria-expanded={expanded}
          >
            {expanded ? <ChevronDown size={18} /> : <ChevronUp size={18} />}
          </button>
          <button
            type="button"
            className="btn-close"
            onClick={onClose}
            aria-label="关闭面板"
          >
            <X size={16} strokeWidth={1.75} />
          </button>
        </div>
      </header>

      {children}
    </aside>
  );
}
