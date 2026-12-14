"use client";

/**
 * 折叠式工具栏行
 *
 * 收起时整行只留一个触发按钮（显示当前启用的那个图标），
 * 展开时把本行的全部选项横向铺开在触发按钮左侧。
 *
 * 两种交互按设备能力自动切换：
 *
 * - **桌面端**（支持真 hover）：鼠标移入展开，鼠标移开自动回缩成单个图标。
 *   此时点击触发按钮不做事 —— 展开状态完全由鼠标位置决定。
 * - **触摸端**：轻点触发按钮展开，再点一次收起；
 *   选中某个选项后立即回缩，只留下新的当前图标。
 *
 * 为什么不用纯 CSS 的 :hover：
 * 移动端浏览器在 tap 时会补发一组 mouseover / mouseenter 事件，
 * 纯 CSS 方案会「展开后立刻又被 click 收掉」；
 * 这里用 matchMedia("(hover: hover)") 区分设备，两套逻辑互不干扰。
 *
 * 展开时选项从触发按钮左侧铺开，因此整列的右边缘始终保持对齐。
 * 需要滑块这类「不是开关」的控件时，用 extra 挂到选项左侧，
 * 拖动期间靠 pinOpen 保住展开态（详见 props 注释）。
 */

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";

/** 行内的一个选项 */
export interface ToolbarOption {
  /** 唯一标识 */
  key: string;
  /** 图标 */
  icon: ReactNode;
  /** 提示文案（同时用作无障碍名称） */
  label: string;
  /** 是否为当前启用项 */
  active?: boolean;
  /** 是否不可点击 */
  disabled?: boolean;
  /** 选中回调 */
  onSelect: () => void;
}

interface CollapsibleRowProps {
  /** 分组名称（无障碍标签） */
  label: string;
  /** 收起态触发按钮显示的图标 */
  triggerIcon: ReactNode;
  /** 收起态触发按钮的提示文案 */
  triggerLabel: string;
  /** 展开后的选项 */
  options: ToolbarOption[];
  /**
   * 展开时铺在选项**左侧**的附加控件（本行里带滑块的场景）
   *
   * 「地形夸张」拖动条就挂在这里：它不是一个开关，
   * 但属于「图层」这一组，收起时不占位置，展开时和开关并排。
   */
  extra?: ReactNode;
  /**
   * 触发按钮是否处于「当前启用」的高亮态
   *
   * 互斥行（投影 / 底图）恒为 true —— 触发图标就是当前项；
   * 多开关行（图层）则跟随其中某一个开关的状态。
   */
  triggerActive?: boolean;
  /**
   * 触发按钮是否带状态小圆点
   *
   * 用于「一行里多个独立开关」的场景：触发图标固定，
   * 用小圆点提示本组里还有别的项处于开启状态。
   */
  indicator?: boolean;
  /**
   * 是否强制保持展开（拖动滑块期间）
   *
   * 桌面端靠鼠标离开回缩：拖着滑块一路拖到行外再松手，
   * 鼠标一旦离开本行，整行（连同滑块）会当场收起来，
   * 手感很别扭。拖动期间把这个值置为 true，
   * 松手后再放开，让「移开才收起」恢复正常。
   */
  pinOpen?: boolean;
}

export function CollapsibleRow({
  label,
  triggerIcon,
  triggerLabel,
  options,
  extra,
  triggerActive = false,
  indicator = false,
  pinOpen = false,
}: CollapsibleRowProps) {
  const [expanded, setExpanded] = useState(false);
  /** 设备是否支持真 hover（桌面端） */
  const [hoverCapable, setHoverCapable] = useState(true);
  /** 行容器，用于判断点击是否落在本行内 */
  const rowRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const mq = window.matchMedia("(hover: hover)");
    const update = () => setHoverCapable(mq.matches);
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);

  /** 桌面端：鼠标移入展开 */
  const handleMouseEnter = useCallback(() => {
    if (hoverCapable) setExpanded(true);
  }, [hoverCapable]);

  /** 桌面端：鼠标移开自动回缩（拖动滑块期间不回缩） */
  const handleMouseLeave = useCallback(() => {
    if (hoverCapable && !pinOpen) setExpanded(false);
  }, [hoverCapable, pinOpen]);

  /** 拖动结束（pinOpen 由 true 变 false）时补一次回缩判断 */
  useEffect(() => {
    if (pinOpen) return;
    if (!hoverCapable) return;
    // 松手时鼠标可能已经不在本行内，此时按「鼠标不在」处理
    const row = rowRef.current;
    if (!row) return;
    if (!row.matches(":hover")) setExpanded(false);
  }, [pinOpen, hoverCapable]);

  /** 触摸端：轻点触发按钮展开 / 再点收起 */
  const handleTriggerClick = useCallback(() => {
    if (!hoverCapable) setExpanded((prev) => !prev);
  }, [hoverCapable]);

  /** 触摸端：选中某个选项 */
  const handleSelect = useCallback(
    (option: ToolbarOption) => {
      option.onSelect();
      // 触摸端选完就收起（桌面端由鼠标移开触发收起）
      if (!hoverCapable) setExpanded(false);
    },
    [hoverCapable]
  );

  /**
   * 触摸端：点到行外就收起
   *
   * 触摸设备没有「鼠标移开」这个动作，
   * 所以展开后必须靠点击别处来收起，否则会一直挂着。
   */
  useEffect(() => {
    if (!expanded || hoverCapable) return;

    const handlePointerDown = (event: PointerEvent) => {
      const target = event.target as Node | null;
      if (target && rowRef.current?.contains(target)) return;
      setExpanded(false);
    };

    document.addEventListener("pointerdown", handlePointerDown);
    return () =>
      document.removeEventListener("pointerdown", handlePointerDown);
  }, [expanded, hoverCapable]);

  return (
    <div
      ref={rowRef}
      className={expanded ? "toolbar-row is-open" : "toolbar-row"}
      role="group"
      aria-label={label}
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
    >
      {/* 选项铺在触发按钮左侧：展开时整列右边缘依然对齐 */}
      <div className="toolbar-options">
        {extra}

        {options.map((option) => (
          <button
            key={option.key}
            type="button"
            className={option.active ? "icon-btn active" : "icon-btn"}
            disabled={option.disabled}
            title={option.label}
            aria-label={option.label}
            aria-pressed={option.active}
            onClick={() => handleSelect(option)}
          >
            {option.icon}
          </button>
        ))}
      </div>

      <button
        type="button"
        className={
          triggerActive ? "icon-btn toolbar-trigger active" : "icon-btn toolbar-trigger"
        }
        title={triggerLabel}
        aria-label={triggerLabel}
        aria-expanded={expanded}
        onClick={handleTriggerClick}
      >
        {triggerIcon}
        {indicator && <span className="toolbar-indicator" aria-hidden="true" />}
      </button>
    </div>
  );
}
