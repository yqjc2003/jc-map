"use client";

/**
 * 折叠式工具栏行
 *
 * 收起时整行只留一个触发按钮（36×36），展开时把本行的全部选项
 * 横向铺开在触发按钮**左侧**，因此整列的右边缘始终保持对齐。
 *
 * 两种交互按设备能力自动切换：
 *
 * - **桌面端**（支持真 hover）：鼠标移入展开，鼠标移开自动回缩成单个图标。
 *   此时点击触发按钮不做事 —— 展开状态完全由鼠标位置决定。
 * - **触摸端**：轻点触发按钮展开，再点一次收起；选中某个选项后立即回缩。
 *
 * 为什么不用纯 CSS 的 :hover：
 * 移动端浏览器在 tap 时会补发一组 mouseover / mouseenter 事件，
 * 纯 CSS 方案会「展开后立刻又被 click 收掉」；
 * 这里用 matchMedia("(hover: hover)") 区分设备，两套逻辑互不干扰。
 *
 * 需要滑块这类「不是开关」的控件时，用 extra 挂到**触发按钮紧左侧**
 * （地形夸张滑块就是这样：它是 3D 地形的附属参数，必须和开关挨在一起）。
 *
 * **单开关行**（toggleOnTrigger）：触发按钮本身就是那个开关，
 * 点它直接开 / 关，不再展开出第二个入口。「3D 地形」这行就是这样；
 * 「道路标注」则是和投影 / 底图一样的互斥行（OpenFreeMap / 天地图）。
 *
 * 视觉（规范 §5.4）：触发按钮 36×36，1px `--rule-2` 边 + 4px 圆角 + `--paper` 底；
 * 「当前启用」在工具栏里**只用图标着 accent 色**表达，不用实底蓝块 ——
 * 实底蓝在右下角工具箱已经表示「该面板正在打开」，复用同一套语义会混淆。
 */

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { useHoverCapable } from "@/lib/hooks/use-media-query";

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
  options?: ToolbarOption[];
  /**
   * 展开时铺在**触发按钮紧左侧**的附加控件
   *
   * 「地形夸张」滑块就挂在这里：它不是一个开关，
   * 但属于「3D 地形」这一组，必须和开关挨在一起，
   * 挂在最左边会让人以为它是另一组控件。
   */
  extra?: ReactNode;
  /**
   * 触发按钮是否直接作为开关
   *
   * 单开关行用：触发按钮点一下就开 / 关，
   * 不再像互斥行那样只当「当前状态指示器」。
   */
  toggleOnTrigger?: boolean;
  /** 触发按钮作为开关时执行的回调 */
  onToggle?: () => void;
  /**
   * 触发按钮是否处于「当前启用」的高亮态
   *
   * 互斥行（投影 / 底图）恒为 true —— 触发图标就是当前项；
   * 单开关行（道路标注 / 3D 地形）跟随开关本身的状态。
   */
  triggerActive?: boolean;
  /** 触发按钮是否不可点击 */
  triggerDisabled?: boolean;
  /**
   * 是否强制保持展开（拖动滑块期间）
   *
   * 桌面端靠鼠标离开回缩：拖着滑块一路拖到行外再松手，
   * 鼠标一旦离开本行，整行（连同滑块）会当场收起来，手感很别扭。
   * 拖动期间把这个值置为 true，松手后再放开。
   */
  pinOpen?: boolean;
}

export function CollapsibleRow({
  label,
  triggerIcon,
  triggerLabel,
  options = [],
  extra,
  toggleOnTrigger = false,
  onToggle,
  triggerActive = false,
  triggerDisabled = false,
  pinOpen = false,
}: CollapsibleRowProps) {
  const [expanded, setExpanded] = useState(false);
  const [keyboard, setKeyboard] = useState(false);
  /** 设备是否支持真 hover（桌面端） */
  const hoverCapable = useHoverCapable();
  /** 行容器，用于判断点击是否落在本行内 */
  const rowRef = useRef<HTMLDivElement>(null);

  /** 这一行有没有「可以展开出来的东西」——没有就别展开，省得空点一下 */
  const hasReveal = options.length > 0 || Boolean(extra);

  /** 桌面端：鼠标移入展开 */
  const handleMouseEnter = useCallback(() => {
    if (hoverCapable && hasReveal) setExpanded(true);
  }, [hoverCapable, hasReveal]);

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

  /** 触发按钮点击 */
  const handleTriggerClick = useCallback(() => {
    // 单开关行：点它就是开 / 关
    if (toggleOnTrigger) {
      onToggle?.();
      // 触摸端没有「鼠标移开」这个动作，
      // 开关的同时把这一行附带的控件（地形夸张滑块）露出来，
      // 否则触摸端永远够不到滑块。
      if (!hoverCapable && hasReveal) setExpanded(true);
      return;
    }
    // 触摸端：轻点触发按钮展开 / 再点收起
    if (!hoverCapable) setExpanded((prev) => !prev);
  }, [toggleOnTrigger, onToggle, hoverCapable, hasReveal]);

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
    return () => document.removeEventListener("pointerdown", handlePointerDown);
  }, [expanded, hoverCapable]);

  const open = expanded || keyboard || pinOpen;
  return (
    <div
      ref={rowRef}
      onFocus={(event) => setKeyboard(hasReveal && event.target.matches(":focus-visible"))}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setKeyboard(false);
      }}
      onPointerDown={() => setKeyboard(false)}
      className={open ? "toolbar-row is-open" : "toolbar-row"}
      role="group"
      aria-label={label}
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
    >
      {/*
       * 互斥行用 aria-expanded 反映展开态；
       * 单开关行用 aria-pressed 反映开关状态，不给 aria-expanded（规范 §8）。
       */}
      <button
        type="button"
        className={
          triggerActive ? "ibtn toolbar-trigger is-on" : "ibtn toolbar-trigger"
        }
        title={triggerLabel}
        aria-label={triggerLabel}
        aria-expanded={toggleOnTrigger ? undefined : open}
        aria-pressed={toggleOnTrigger ? triggerActive : undefined}
        disabled={triggerDisabled}
        onClick={handleTriggerClick}
      >
        {triggerIcon}
      </button>
      {/* 选项铺在触发按钮左侧：展开时整列右边缘依然对齐 */}
      <div className="toolbar-options">
        {options.map((option) => (
          <button
            key={option.key}
            type="button"
            className={option.active ? "ibtn is-on" : "ibtn"}
            disabled={option.disabled}
            title={option.label}
            aria-label={option.label}
            aria-pressed={option.active}
            onClick={() => handleSelect(option)}
          >
            {option.icon}
          </button>
        ))}

        {/* extra 紧贴触发按钮：开关与它的附属控件挨在一起 */}
        {extra}
      </div>
    </div>
  );
}
