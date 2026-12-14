"use client";

import { useEffect, useRef, type PointerEvent } from "react";

/** 非模态浮层。地图仍可操作，只有功能菜单在点击外部时关闭。 */
export function useOverlay(onClose: () => void, opener: "menu" | "views", menu = false) {
  const ref = useRef<HTMLDivElement>(null);
  const startY = useRef<number | null>(null);

  useEffect(() => {
    const root = ref.current;
    if (!root) return;
    const trigger = document.querySelector<HTMLElement>('[data-opener="' + opener + '"]');
    const initial = menu ? root.querySelector<HTMLElement>("button") : root.querySelector<HTMLElement>("h2");
    initial?.focus({ preventScroll: true });

    const escape = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !event.defaultPrevented) onClose();
    };
    const outside = (event: globalThis.PointerEvent) => {
      const target = event.target as Node;
      if (!root.contains(target) && !trigger?.contains(target)) onClose();
    };
    document.addEventListener("keydown", escape);
    if (menu) document.addEventListener("pointerdown", outside);
    return () => {
      document.removeEventListener("keydown", escape);
      document.removeEventListener("pointerdown", outside);
      if (document.activeElement === document.body || root.contains(document.activeElement)) {
        trigger?.focus({ preventScroll: true });
      }
    };
  }, [onClose, opener, menu]);

  const reset = () => {
    startY.current = null;
    ref.current?.style.removeProperty("transform");
  };
  // 仅把手捕获指针，不影响列表滚动和地图手势。
  const grip = {
    onPointerDown(event: PointerEvent<HTMLDivElement>) {
      if (!event.isPrimary || event.button !== 0) return;
      event.currentTarget.setPointerCapture(event.pointerId);
      startY.current = event.clientY;
    },
    onPointerMove(event: PointerEvent<HTMLDivElement>) {
      if (!event.isPrimary || startY.current === null || !ref.current) return;
      const y = Math.max(0, event.clientY - startY.current);
      ref.current.style.transform = "translateY(" + y + "px)";
    },
    onPointerUp(event: PointerEvent<HTMLDivElement>) {
      if (!event.isPrimary || startY.current === null) return;
      if (event.clientY - startY.current >= 64) onClose();
      reset();
    },
    onLostPointerCapture: reset,
  };

  return { ref, grip };
}
