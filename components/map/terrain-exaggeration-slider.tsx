"use client";

/**
 * 地形夸张拖动条（1 ~ 10 倍）
 *
 * 挂在「图层」这一行的展开区里，和「地名标注」「3D 地形」两个开关并排：
 * 「3D 地形」决定**开不开**地形，这条滑块决定**地形有多夸张**。
 *
 * 倍率是**垂直方向的高程放大倍数**：1 倍 = DEM 原始高程，
 * 10 倍 = 同样的山在地图上拉高十倍。它只影响视觉，
 * 比例尺、逆地理编码等按真实高程算的东西不受影响。
 *
 * 三个交互细节：
 *
 * 1. **UI 逐帧跟手，只节流地图调用**
 *    受控 input 的 value 必须每次输入都更新，否则 React 会用旧值
 *    把 thumb 拽回去，快速拖动时会看到滑块「一顿一顿」地挣脱手指。
 *    昂贵的是 `map.setTerrain()`（每次都重建整条地形管线），
 *    所以把节流放在「写地图」这一侧，见 onApply。
 * 2. **拖动期间整行不收起**
 *    桌面端鼠标离开就回缩整行，拖着滑块拖到行外再松手的话滑块会当场消失。
 *    拖动开始 / 结束分别回调 onDragStart / onDragEnd，由外层冻结回缩。
 * 3. **不可用时整条禁用**：没开 3D 地形、或地图还没加载完，滑块置灰。
 */

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { MoveVertical } from "lucide-react";
import {
  TERRAIN_APPLY_INTERVAL,
  TERRAIN_EXAGGERATION_MAX,
  TERRAIN_EXAGGERATION_MIN,
  TERRAIN_EXAGGERATION_STEP,
  clampExaggeration,
  exaggerationPercent,
  formatExaggeration,
} from "@/lib/map/terrain";

interface TerrainExaggerationSliderProps {
  /** 当前倍率（受控，由父组件持有；每次都跟手更新） */
  value: number;
  /**
   * 真正写进地图的倍率
   *
   * 与 onChange 分开：onChange 逐次触发（保 UI 跟手），
   * onApply 由本组件节流后调用（保护地形管线不被反复重建）。
   */
  onApply: (value: number) => void;
  /** 倍率变化（立即触发，用于更新受控值） */
  onChange: (value: number) => void;
  /** 拖动开始（外层据此冻结整行的「移开即收起」） */
  onDragStart: () => void;
  /** 拖动结束（外层恢复「移开即收起」） */
  onDragEnd: () => void;
  /** 是否不可用（地图未就绪 / 没开 3D 地形） */
  disabled?: boolean;
}

export function TerrainExaggerationSlider({
  value,
  onApply,
  onChange,
  onDragStart,
  onDragEnd,
  disabled = false,
}: TerrainExaggerationSliderProps) {
  /** 还没写进地图的最新倍率 */
  const pendingRef = useRef(clampExaggeration(value));
  /** 已经写进地图的倍率 */
  const appliedRef = useRef(clampExaggeration(value));
  /**
   * 本组件最后一次抛给外层的值
   *
   * 受控组件里 onChange 之后 value 会原样回来一次，
   * 那次回流**不是**外部改动，不能借机绕过节流；靠它把两者区分开。
   */
  const emittedRef = useRef<number | null>(null);
  /** 节流计时器 */
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  /** 是否正在拖动（决定走节流还是立即落地） */
  const draggingRef = useRef(false);

  /** 清掉待执行的节流，避免组件卸载后再去回调 */
  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
      timerRef.current = null;
    };
  }, []);

  /** 立即把最新倍率写进地图（松手时调用），并清掉挂起的节流 */
  const flush = useCallback(() => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    const next = clampExaggeration(pendingRef.current);
    if (next === appliedRef.current) return;
    appliedRef.current = next;
    onApply(next);
  }, [onApply]);

  /** 拖动中：把最近一次的位置合并成一次写入 */
  const schedule = useCallback(() => {
    if (timerRef.current) return;
    timerRef.current = setTimeout(() => {
      timerRef.current = null;
      const next = clampExaggeration(pendingRef.current);
      if (next === appliedRef.current) return;
      appliedRef.current = next;
      onApply(next);
    }, TERRAIN_APPLY_INTERVAL);
  }, [onApply]);

  /** 输入变化：键盘 / 点击轨道 / 拖动都会走到这里 */
  const handleChange = useCallback(
    (event: React.ChangeEvent<HTMLInputElement>) => {
      const next = clampExaggeration(Number(event.target.value));
      pendingRef.current = next;
      emittedRef.current = next;
      // 受控值立即更新：thumb 与读数必须逐帧跟手
      onChange(next);
      // 地图写入则按需节流：拖动中合并，键盘单次点击直接落地
      if (draggingRef.current) schedule();
      else flush();
    },
    [onChange, flush, schedule]
  );

  const handlePointerDown = useCallback(() => {
    draggingRef.current = true;
    onDragStart();
  }, [onDragStart]);

  /** 松手：结束拖动并把最终值补上去 */
  const handlePointerUp = useCallback(() => {
    if (!draggingRef.current) return;
    draggingRef.current = false;
    flush();
    onDragEnd();
  }, [flush, onDragEnd]);

  /**
   * 指针在滑块外面松开（拖出窗口 / 拖到行外）
   *
   * pointerup 只在指针还压在元素上时触发，拖到外面松手拿不到，
   * 这里在 window 上兜一层，否则会一直停在「拖动中」，
   * 整行也就再也不收起了。
   */
  useEffect(() => {
    const handle = () => {
      if (!draggingRef.current) return;
      draggingRef.current = false;
      flush();
      onDragEnd();
    };
    window.addEventListener("pointerup", handle);
    window.addEventListener("pointercancel", handle);
    return () => {
      window.removeEventListener("pointerup", handle);
      window.removeEventListener("pointercancel", handle);
    };
  }, [flush, onDragEnd]);

  /** 键盘操作结束时（方向键抬起 / 失去焦点）也立即落地 */
  const handleKeyUp = useCallback(() => {
    if (draggingRef.current) return;
    flush();
  }, [flush]);

  /**
   * 受控值从外部被改掉时（URL 参数 / 复位 / 初始挂载）
   *
   * 同步内部基准，并顺手把地图对齐到新值 —— 否则这个新值
   * 会被当成「已经写过了」而永远不落地。
   *
   * 本组件自己 emit 出去又回流的那一次要排除掉（见 emittedRef），
   * 否则每次拖动都会被误判成外部改动，节流就白做了。
   */
  useEffect(() => {
    const next = clampExaggeration(value);

    if (emittedRef.current === next) {
      // 自己抛出去的值回来了，什么都不用做
      emittedRef.current = null;
      return;
    }

    pendingRef.current = next;
    if (next === appliedRef.current) return;
    appliedRef.current = next;
    onApply(next);
  }, [value, onApply]);

  const percent = useMemo(() => exaggerationPercent(value), [value]);

  return (
    <label
      className={disabled ? "terrain-slider is-disabled" : "terrain-slider"}
      title={`地形夸张：${formatExaggeration(value)}（${TERRAIN_EXAGGERATION_MIN}~${TERRAIN_EXAGGERATION_MAX} 倍）`}
    >
      <MoveVertical size={14} strokeWidth={1.75} aria-hidden="true" />

      {/*
       * 原生 range：键盘方向键、点击轨道、移动端点按都能用，
       * 自绘 thumb / 填充条交给 CSS（--terrain-fill 传已填充百分比）。
       */}
      <input
        type="range"
        className="terrain-slider-range"
        min={TERRAIN_EXAGGERATION_MIN}
        max={TERRAIN_EXAGGERATION_MAX}
        step={TERRAIN_EXAGGERATION_STEP}
        value={value}
        disabled={disabled}
        style={{ "--terrain-fill": `${percent}%` } as React.CSSProperties}
        aria-label="地形夸张倍率"
        aria-valuemin={TERRAIN_EXAGGERATION_MIN}
        aria-valuemax={TERRAIN_EXAGGERATION_MAX}
        aria-valuenow={value}
        aria-valuetext={formatExaggeration(value)}
        onChange={handleChange}
        onPointerDown={handlePointerDown}
        onPointerUp={handlePointerUp}
        onKeyUp={handleKeyUp}
        onBlur={handleKeyUp}
      />

      <span className="terrain-slider-value" aria-hidden="true">
        {formatExaggeration(value)}
      </span>
    </label>
  );
}
